// Langfuse code evaluator: paste this file into Evaluators > New evaluator > Code > TypeScript
// and target observations named `docs-agent`. It scores whether the answer cites at least
// one langfuse.com page. Langfuse runs it on its own infrastructure with the standard
// library only, no network access and a 2 second limit.

type ToolCall = {
  id: string;
  name: string;
  arguments: unknown;
  type: string;
  index: number;
};

type EvaluationContext = {
  observation: {
    input: any;
    output: any;
    metadata: any;
    toolCalls: ToolCall[];
  };
  experiment:
    | {
        itemExpectedOutput: any;
        itemMetadata: any;
      }
    | undefined;
};

type ScoreBase = {
  name: string;
  comment?: string;
  configId?: string | null;
  metadata?: Record<string, unknown>;
};

type NumericScore = ScoreBase & { dataType: "NUMERIC"; value: number };
type BooleanScore = ScoreBase & { dataType: "BOOLEAN"; value: boolean };
type CategoricalScore = ScoreBase & { dataType: "CATEGORICAL"; value: string };
type TextScore = ScoreBase & { dataType: "TEXT"; value: string };
type Score = NumericScore | BooleanScore | CategoricalScore | TextScore;

type EvaluationResult = {
  scores: Score[];
};

const LANGFUSE_URL = /https:\/\/langfuse\.com\/[^\s)\]>"'`]+/g;

function evaluate({ observation: { output } }: EvaluationContext): EvaluationResult {
  const text = typeof output === "string" ? output : JSON.stringify(output ?? "");
  const urls = Array.from(new Set((text.match(LANGFUSE_URL) ?? []).map((url) => url.replace(/[.,;:]+$/, ""))));
  return {
    scores: [
      {
        name: "cites_docs",
        value: urls.length > 0,
        dataType: "BOOLEAN",
        comment: urls.length > 0 ? `Cites ${urls.join(", ")}` : "No langfuse.com URL in the answer.",
        metadata: { citedUrls: urls.length },
      },
    ],
  };
}
