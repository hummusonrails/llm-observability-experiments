import { DATASET_NAME, ITEMS } from "./dataset.ts";
import { langfuse } from "./prompts.ts";

// Creates the dataset if it is missing, then upserts every item by id.
try {
  await langfuse.api.datasets.get(DATASET_NAME);
} catch (error) {
  if ((error as { statusCode?: number }).statusCode !== 404) throw error;
  await langfuse.api.datasets.create({
    name: DATASET_NAME,
    description: "Langfuse questions with reference answers from the Langfuse docs.",
  });
  console.log(`Created dataset ${DATASET_NAME}.`);
}

for (const item of ITEMS) {
  await langfuse.dataset.createItem({ datasetName: DATASET_NAME, ...item });
}
console.log(`Upserted ${ITEMS.length} items into ${DATASET_NAME}.`);
