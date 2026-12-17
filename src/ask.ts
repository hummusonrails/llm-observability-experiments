import { otel } from "./instrumentation.ts";
import { answer } from "./agent.ts";
import { connectDocs } from "./docs-mcp.ts";

const question = process.argv.slice(2).join(" ").trim();
if (!question) {
  console.error('Usage: npm run ask -- "How do I add a session ID to a trace?"');
  process.exit(1);
}

const docs = await connectDocs();
try {
  const { text, traceId } = await answer(docs, question, [], {
    userId: process.env.DEMO_USER_ID ?? "demo-user",
    tags: ["ask"],
  });
  console.log(`${text}\n\ntrace: ${traceId}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await docs.close();
  // Spans are exported in batches: shutting down flushes the last ones before exit.
  await otel.shutdown();
}
