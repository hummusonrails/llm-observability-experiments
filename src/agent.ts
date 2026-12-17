import type { AssistantMessage, Context, Message, ToolCall } from "@earendil-works/pi-ai";
import type { TextPromptClient } from "@langfuse/client";
import { type LangfuseAgent, propagateAttributes, startActiveObservation, startObservation } from "@langfuse/tracing";
import { RETRIEVAL_TOOL, type DocsClient } from "./docs-mcp.ts";
import { model, models } from "./model.ts";
import { getSystemPrompt } from "./prompts.ts";

const MAX_STEPS = 6;

function textOf(message: AssistantMessage): string {
  return message.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("");
}

// One model request, recorded as a `generation` observation with the usage and cost
// pi-ai reports. Sending cost directly means Langfuse does not need a price for the model.
// Passing the prompt links the generation to that prompt version; a fallback prompt is
// not linked.
async function generate(context: Context, prompt: TextPromptClient, step: number): Promise<AssistantMessage> {
  const generation = startObservation(
    `llm-call-${step}`,
    { model: model.id, input: context.messages, modelParameters: { provider: model.provider }, prompt },
    { asType: "generation" },
  );
  const reply = await models.complete(model, context);
  const { usage } = reply;
  generation
    .update({
      output: reply.content,
      usageDetails: {
        input: usage.input,
        output: usage.output,
        cache_read_input_tokens: usage.cacheRead,
        total: usage.totalTokens,
      },
      costDetails: {
        input: usage.cost.input,
        output: usage.cost.output,
        cache_read_input_tokens: usage.cost.cacheRead,
        total: usage.cost.total,
      },
      ...(reply.stopReason === "error" ? { level: "ERROR" as const, statusMessage: reply.errorMessage } : {}),
    })
    .end();
  if (reply.stopReason === "error") throw new Error(`Model request failed: ${reply.errorMessage ?? "unknown error"}`);
  return reply;
}

// One tool call, recorded as a `retriever` (docs search) or `tool` (page fetch) observation.
async function runTool(docs: DocsClient, call: ToolCall): Promise<{ text: string; isError: boolean }> {
  const observation =
    call.name === RETRIEVAL_TOOL
      ? startObservation(call.name, { input: call.arguments }, { asType: "retriever" })
      : startObservation(call.name, { input: call.arguments }, { asType: "tool" });
  const result = await docs.call(call.name, call.arguments);
  observation
    .update({
      output: result.text,
      ...(result.isError ? { level: "ERROR" as const, statusMessage: result.text.slice(0, 500) } : {}),
    })
    .end();
  return result;
}

export interface TraceAttributes {
  readonly userId?: string;
  readonly sessionId?: string;
  readonly tags?: string[];
}

// One turn of the agent loop, recorded as one `agent` observation: the root of the trace.
// `history` carries earlier turns of a conversation and receives this turn's messages.
// propagateAttributes copies the user, session, tags and trace name onto every
// observation created inside it, which is what the session and user views filter on.
// Returns the trace ID with the answer so feedback can be attached to the trace later.
export async function answer(
  docs: DocsClient,
  question: string,
  history: Message[] = [],
  attributes: TraceAttributes = {},
): Promise<{ text: string; traceId: string }> {
  return propagateAttributes({ traceName: "docs-agent", ...attributes }, () =>
    startActiveObservation(
      "docs-agent",
      async (agent) => ({ text: await runTurn(agent, docs, question, history), traceId: agent.traceId }),
      { asType: "agent" },
    ),
  );
}

async function runTurn(agent: LangfuseAgent, docs: DocsClient, question: string, history: Message[]): Promise<string> {
  const prompt = await getSystemPrompt();
  agent.update({
    input: question,
    metadata: { systemPrompt: prompt.isFallback ? "fallback" : `${prompt.name} v${prompt.version}` },
  });
  history.push({ role: "user", content: question, timestamp: Date.now() });
  const context: Context = { systemPrompt: prompt.compile(), messages: history, tools: docs.tools };
  // Levels live on each observation and do not roll up to the root, so a run that
  // recovered from a failed tool call is marked WARNING here to stay visible in
  // root-only views.
  const failedTools: string[] = [];
  for (let step = 1; step <= MAX_STEPS; step++) {
    const reply = await generate(context, prompt, step);
    context.messages.push(reply);
    const calls = reply.content.filter((block): block is ToolCall => block.type === "toolCall");
    if (calls.length === 0) {
      const text = textOf(reply);
      agent.update({
        output: text,
        ...(failedTools.length > 0
          ? { level: "WARNING" as const, statusMessage: `Recovered from failed tool calls: ${failedTools.join(", ")}` }
          : {}),
      });
      return text;
    }
    for (const call of calls) {
      const result = await runTool(docs, call);
      if (result.isError) failedTools.push(call.name);
      context.messages.push({
        role: "toolResult",
        toolCallId: call.id,
        toolName: call.name,
        content: [{ type: "text", text: result.text }],
        isError: result.isError,
        timestamp: Date.now(),
      });
    }
  }
  agent.update({ level: "ERROR", statusMessage: `No answer after ${MAX_STEPS} model calls` });
  throw new Error(`No answer after ${MAX_STEPS} model calls`);
}
