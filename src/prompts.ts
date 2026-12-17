import { LangfuseClient, type TextPromptClient } from "@langfuse/client";

export const langfuse = new LangfuseClient();

export const SYSTEM_PROMPT_NAME = "docs-agent-system";

// Used when Langfuse is unreachable or the prompt does not exist yet, and as version 1
// when the prompt is created with `npm run prompt:create`.
export const DEFAULT_SYSTEM_PROMPT = `You answer questions about Langfuse using its official documentation.
Search the docs before answering, fetch a page when you need its exact content, and base the
answer only on what the tools return. Cite the docs URLs you used. If the docs do not answer
the question, say so instead of guessing.`;

// Fetches PROMPT_VERSION if set, otherwise the version carrying PROMPT_LABEL (default
// `production`). The SDK caches it for 60 seconds and serves the cached copy while
// refreshing in the background.
export function getSystemPrompt(): Promise<TextPromptClient> {
  const version = process.env.PROMPT_VERSION ? Number(process.env.PROMPT_VERSION) : undefined;
  return langfuse.prompt.get(SYSTEM_PROMPT_NAME, {
    type: "text",
    ...(version ? { version } : { label: process.env.PROMPT_LABEL ?? "production" }),
    fallback: DEFAULT_SYSTEM_PROMPT,
  });
}
