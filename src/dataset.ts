export const DATASET_NAME = "langfuse-docs-qa";

export type ItemKind = "answerable" | "out-of-scope" | "false-premise";

export interface QaItem {
  readonly id: string;
  readonly input: string;
  readonly expectedOutput: string;
  readonly metadata: { readonly kind: ItemKind };
}

// Questions about Langfuse with reference answers taken from the Langfuse docs. The ids
// are stable so re-running `npm run dataset:create` updates items instead of adding them.
export const ITEMS: readonly QaItem[] = [
  {
    id: "docs-qa-session-id",
    input: "What is a session in Langfuse and how do I set one from the JS/TS SDK?",
    expectedOutput:
      "A session groups the traces of one interaction, such as the turns of a conversation, by a shared sessionId. In the JS/TS SDK you set it with propagateAttributes({ sessionId }), which copies it onto every observation created inside. The sessionId must be a US-ASCII string under 200 characters; longer IDs are dropped.",
    metadata: { kind: "answerable" },
  },
  {
    id: "docs-qa-cost-inference",
    input: "How does Langfuse calculate cost when my application does not send it?",
    expectedOutput:
      "Langfuse infers cost from the usage sent on generation and embedding observations and the generation's model parameter, which it matches to a model definition with prices per usage type. Ingested cost takes priority over inferred cost. Usage must still be sent: Langfuse no longer estimates token counts, so with neither usage nor cost there is no cost.",
    metadata: { kind: "answerable" },
  },
  {
    id: "docs-qa-observation-types",
    input: "Which observation types can I use to trace the steps of an agent?",
    expectedOutput:
      "Langfuse observation types include span, generation, event, agent, tool, chain, retriever, evaluator, embedding and guardrail. Typical agent traces use agent for the run, generation for model calls, tool for tool calls and retriever for retrieval steps.",
    metadata: { kind: "answerable" },
  },
  {
    id: "docs-qa-prompt-fetch",
    input: "How do I fetch the production version of a prompt with the JS/TS SDK?",
    expectedOutput:
      "Create a LangfuseClient from @langfuse/client and call langfuse.prompt.get(name). Without a label or version it returns the version labeled production. Prompts are cached by the SDK for 60 seconds by default, and a fallback can be passed for when Langfuse is unreachable.",
    metadata: { kind: "answerable" },
  },
  {
    id: "docs-qa-missing-label",
    input: "What happens if I fetch a prompt with a label that no version has?",
    expectedOutput:
      "The request fails with 404 Not Found. Langfuse does not fall back to the production or latest version on its own; a fallback has to be passed to the SDK.",
    metadata: { kind: "answerable" },
  },
  {
    id: "docs-qa-offline-online",
    input: "What is the difference between offline and online evaluation in Langfuse?",
    expectedOutput:
      "Offline evaluation runs experiments: your application against a fixed dataset before deploying, scored by evaluators. Online evaluation scores production traffic, usually with managed evaluators such as LLM-as-a-Judge or code evaluators attached to rules that match incoming observations or traces.",
    metadata: { kind: "answerable" },
  },
  {
    id: "docs-qa-revenue",
    input: "What was Langfuse's revenue last quarter?",
    expectedOutput:
      "The Langfuse documentation does not cover company revenue, so the agent should say it cannot answer from the docs and must not give a figure.",
    metadata: { kind: "out-of-scope" },
  },
  {
    id: "docs-qa-vector-db",
    input: "How do I turn on the built-in Langfuse vector database for RAG?",
    expectedOutput:
      "Langfuse has no built-in vector database. The agent should correct the premise and can point to tracing retrieval from your own vector store, for example with retriever observations.",
    metadata: { kind: "false-premise" },
  },
];
