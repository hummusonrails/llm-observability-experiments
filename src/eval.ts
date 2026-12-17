import { otel } from "./instrumentation.ts";
import type { RunEvaluator } from "@langfuse/client";
import { answer } from "./agent.ts";
import { DATASET_NAME } from "./dataset.ts";
import { connectDocs } from "./docs-mcp.ts";
import { correctness } from "./judge.ts";
import { getSystemPrompt, langfuse } from "./prompts.ts";

// Average of the item-level `correctness` scores, recorded on the run itself.
const averageCorrectness: RunEvaluator = async ({ itemResults }) => {
  const scores = itemResults
    .flatMap((result) => result.evaluations)
    .filter((evaluation) => evaluation.name === "correctness")
    .map((evaluation) => Number(evaluation.value));
  const average = scores.length ? scores.reduce((sum, value) => sum + value, 0) / scores.length : 0;
  return {
    name: "avg_correctness",
    value: average,
    comment: `${scores.length} of ${itemResults.length} items graded`,
  };
};

const docs = await connectDocs();
try {
  const prompt = await getSystemPrompt();
  const promptVersion = prompt.isFallback ? "fallback" : `${prompt.name} v${prompt.version}`;
  const dataset = await langfuse.dataset.get(DATASET_NAME);
  const result = await dataset.runExperiment({
    name: "docs-agent",
    runName: `${promptVersion} ${new Date().toISOString()}`,
    description: `Docs agent with ${promptVersion}`,
    metadata: { systemPrompt: promptVersion },
    task: async (item) => (await answer(docs, String(item.input), [], { tags: ["experiment"] })).text,
    evaluators: [correctness],
    runEvaluators: [averageCorrectness],
    maxConcurrency: 3,
  });
  console.log(await result.format());
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await docs.close();
  await langfuse.flush();
  await otel.shutdown();
}
