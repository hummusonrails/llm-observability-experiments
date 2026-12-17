import { langfuse } from "./prompts.ts";

// Records a user's thumbs up or down on an answer as a `user-feedback` score on its trace,
// the way a frontend would after showing the answer. The score id is derived from the
// trace, so rating the same answer again replaces the earlier rating.
const [traceId, rating, ...commentWords] = process.argv.slice(2);
if (!traceId || (rating !== "up" && rating !== "down")) {
  console.error('Usage: npm run feedback -- <trace id> up|down "optional comment"');
  process.exit(1);
}

const comment = commentWords.join(" ").trim();
langfuse.score.create({
  id: `user-feedback-${traceId}`,
  traceId,
  name: "user-feedback",
  value: rating === "up" ? 1 : 0,
  dataType: "BOOLEAN",
  ...(comment ? { comment } : {}),
});
await langfuse.flush();
console.log(`Recorded ${rating} on trace ${traceId}.`);
