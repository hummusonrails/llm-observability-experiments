import { otel } from "./instrumentation.ts";
import { randomUUID } from "node:crypto";
import type { Message } from "@earendil-works/pi-ai";
import { answer } from "./agent.ts";
import { connectDocs } from "./docs-mcp.ts";

// Runs a scripted multi-turn conversation: each argument is one user turn. Every turn is
// its own trace, and all of them share one session ID so Langfuse groups them.
const turns = process.argv.slice(2).map((turn) => turn.trim()).filter(Boolean);
if (turns.length === 0) {
  console.error('Usage: npm run chat -- "first question" "follow-up" "another follow-up"');
  process.exit(1);
}

const userId = process.env.DEMO_USER_ID ?? "demo-user";
const sessionId = `chat-${randomUUID()}`;
const history: Message[] = [];

const docs = await connectDocs();
try {
  for (const turn of turns) {
    console.log(`\n> ${turn}\n`);
    const { text, traceId } = await answer(docs, turn, history, { userId, sessionId, tags: ["chat"] });
    console.log(`${text}\n\ntrace: ${traceId}`);
  }
  console.log(`\nsession: ${sessionId}  user: ${userId}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await docs.close();
  await otel.shutdown();
}
