import { DEFAULT_SYSTEM_PROMPT, SYSTEM_PROMPT_NAME, langfuse } from "./prompts.ts";

// Creates version 1 of the system prompt with the `production` label. Later versions are
// edited and promoted in the Langfuse UI.
try {
  const existing = await langfuse.prompt.get(SYSTEM_PROMPT_NAME, { type: "text", label: "latest", cacheTtlSeconds: 0 });
  console.log(`${SYSTEM_PROMPT_NAME} already exists (latest is version ${existing.version}). Nothing to do.`);
} catch {
  const created = await langfuse.prompt.create({
    name: SYSTEM_PROMPT_NAME,
    type: "text",
    prompt: DEFAULT_SYSTEM_PROMPT,
    labels: ["production"],
    commitMessage: "Initial system prompt",
  });
  console.log(`Created ${SYSTEM_PROMPT_NAME} version ${created.version} with the production label.`);
}
