import { readFile, writeFile } from "node:fs/promises";
import type { Credential, CredentialStore } from "@earendil-works/pi-ai";
import { builtinModels } from "@earendil-works/pi-ai/providers/all";

// `npm run login` stores OAuth credentials in ./auth.json. This store reads and
// refreshes them there, so a ChatGPT subscription can stand in for an API key.
const AUTH_FILE = new URL("../auth.json", import.meta.url);

async function load(): Promise<Record<string, Credential>> {
  try {
    return JSON.parse(await readFile(AUTH_FILE, "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw error;
  }
}

async function save(all: Record<string, Credential>): Promise<void> {
  await writeFile(AUTH_FILE, `${JSON.stringify(all, null, 2)}\n`, { mode: 0o600 });
}

let queue: Promise<unknown> = Promise.resolve();
function serialized<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task);
  queue = run.catch(() => undefined);
  return run;
}

const fileStore: CredentialStore = {
  async read(providerId) {
    return (await load())[providerId];
  },
  async list() {
    return Object.entries(await load()).map(([providerId, credential]) => ({ providerId, type: credential.type }));
  },
  modify(providerId, fn) {
    return serialized(async () => {
      const all = await load();
      const next = await fn(all[providerId]);
      if (next === undefined) return all[providerId];
      all[providerId] = next;
      await save(all);
      return next;
    });
  },
  delete(providerId) {
    return serialized(async () => {
      const all = await load();
      delete all[providerId];
      await save(all);
    });
  },
};

export const models = builtinModels({ credentials: fileStore });

const provider = process.env.MODEL_PROVIDER ?? "openai";
const modelId = process.env.MODEL_ID ?? "gpt-6.1-terra";
const found = models.getModel(provider, modelId);
if (!found) throw new Error(`Unknown model ${provider}/${modelId}`);
export const model = found;
