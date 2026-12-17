import { DEFAULT_SYSTEM_PROMPT, SYSTEM_PROMPT_NAME, langfuse } from "./prompts.ts";

// Creates version 1 of the system prompt with the `production` label. Later versions are
// edited and promoted in the Langfuse UI.
const { data } = await langfuse.api.prompts.list({ name: SYSTEM_PROMPT_NAME });
const existing = data.find((prompt) => prompt.name === SYSTEM_PROMPT_NAME);

if (existing) {
  console.log(`${SYSTEM_PROMPT_NAME} already exists (versions ${existing.versions.join(", ")}). Nothing to do.`);
} else {
  const created = await langfuse.prompt.create({
    name: SYSTEM_PROMPT_NAME,
    type: "text",
    prompt: DEFAULT_SYSTEM_PROMPT,
    labels: ["production"],
    commitMessage: "Initial system prompt",
  });
  console.log(`Created ${SYSTEM_PROMPT_NAME} version ${created.version} with the production label.`);
}
