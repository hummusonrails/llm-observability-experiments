import type { ToolCall } from "@earendil-works/pi-ai";
import type { Evaluator } from "@langfuse/client";
import { model, models } from "./model.ts";

const JUDGE_PROMPT = `You grade answers from an assistant that answers questions about Langfuse
from its documentation. Compare the answer with the reference answer.

Score 1 if the answer is correct and covers the key points of the reference. Extra correct
detail is fine. For questions the docs do not cover, or that rest on a false premise, score 1
if the answer declines or corrects the premise as the reference describes.
Score 0.5 if the answer is partly correct or misses a key point.
Score 0 if the answer is wrong, contradicts the reference or invents facts.

Call submit_grade exactly once.`;

const SUBMIT_GRADE = {
  name: "submit_grade",
  description: "Submit the grade for the answer.",
  parameters: {
    type: "object",
    properties: {
      score: { type: "number", enum: [0, 0.5, 1] },
      reasoning: { type: "string", description: "One or two sentences explaining the score." },
    },
    required: ["score", "reasoning"],
    additionalProperties: false,
  },
};

// LLM-as-a-judge that runs in the experiment process. The SDK records its result as a
// `correctness` score on the item's trace.
export const correctness: Evaluator = async ({ input, output, expectedOutput }) => {
  const reply = await models.complete(model, {
    systemPrompt: JUDGE_PROMPT,
    messages: [
      {
        role: "user",
        content: `Question:\n${input}\n\nReference answer:\n${expectedOutput}\n\nAnswer to grade:\n${output}`,
        timestamp: Date.now(),
      },
    ],
    tools: [SUBMIT_GRADE],
  });
  const call = reply.content.find((block): block is ToolCall => block.type === "toolCall");
  if (!call) throw new Error(`Judge did not call submit_grade (${reply.stopReason}: ${reply.errorMessage ?? "no error"})`);
  const { score, reasoning } = call.arguments as { score: number; reasoning: string };
  return {
    name: "correctness",
    value: score,
    dataType: "NUMERIC",
    comment: reasoning,
    metadata: { judgeModel: model.id, judgeCost: reply.usage.cost.total },
  };
};
