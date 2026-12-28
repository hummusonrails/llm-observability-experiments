import { otel } from "./instrumentation.ts";
import type { RunEvaluator } from "@langfuse/client";
import { answer } from "./agent.ts";
import { DATASET_NAME } from "./dataset.ts";
import { connectDocs } from "./docs-mcp.ts";
import { correctness } from "./judge.ts";
import { getSystemPrompt, langfuse } from "./prompts.ts";

// Average of the item-level `correctness` scores, recorded on the run itself. The SDK
// leaves out items whose task threw, so those are counted here as 0. Otherwise a prompt
// version that fails on the hard questions would score better than one that gets them wrong.
const averageCorrectness = (totalItems: number): RunEvaluator => async ({ itemResults }) => {
  const scores = itemResults
    .flatMap((result) => result.evaluations)
    .filter((evaluation) => evaluation.name === "correctness")
    .map((evaluation) => Number(evaluation.value));
  const failed = totalItems - itemResults.length;
  const counted = scores.length + failed;
  const average = counted ? scores.reduce((sum, value) => sum + value, 0) / counted : 0;
  return {
    name: "avg_correctness",
    value: average,
    comment: `${scores.length} of ${totalItems} items graded${failed ? `, ${failed} failed and count as 0` : ""}`,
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
    runEvaluators: [averageCorrectness(dataset.items.length)],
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
