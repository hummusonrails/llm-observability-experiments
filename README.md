<p align="center">
  <img src=".github/banner.svg" alt="llm-observability-experiments" width="100%">
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg?style=flat-square" alt="License"></a>
  <img src="https://img.shields.io/badge/node-%3E%3D24-339933.svg?style=flat-square&logo=node.js&logoColor=white" alt="Node 24+">
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6.svg?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/Langfuse%20SDK-v6-0A0A0A.svg?style=flat-square" alt="Langfuse SDK v6">
  <img src="https://img.shields.io/badge/OpenTelemetry-0.223-425CC7.svg?style=flat-square&logo=opentelemetry&logoColor=white" alt="OpenTelemetry">
  <a href="https://github.com/hummusonrails/llm-observability-experiments/pulls"><img src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=flat-square" alt="PRs Welcome"></a>
</p>

<p align="center">
  <strong>A tool-calling agent that answers Langfuse questions from the Langfuse docs, with every model call, retrieval and tool call traced in Langfuse.</strong>
  <br>
  <a href="https://langfuse.com/docs">Langfuse Docs</a> · <a href="#quick-start">Quick Start</a> · <a href="https://github.com/hummusonrails/llm-observability-experiments/issues">Report a Bug</a>
</p>

## What It Does

- **Answers** questions about Langfuse by searching the official docs through the Langfuse Docs MCP server and citing the pages it used.
- **Traces** each run as an `agent` observation with nested `generation`, `retriever` and `tool` observations, exported over OpenTelemetry by the Langfuse span processor.
- **Reports** token usage and cost on every generation, including cached input tokens, so cost shows up for models Langfuse has no price for.
- **Flags** failures where you can see them: a failed tool call is marked `ERROR` on its own observation, and the run that recovered from it is marked `WARNING` at the root.
- **Groups** multi-turn conversations into a Langfuse session, with a user ID, session ID, tags and a trace name on every observation in the run.
- **Fetches** its system prompt from Langfuse prompt management by label at runtime and links every generation to the prompt version it used, with a built-in fallback if Langfuse is unreachable.
- **Records** user feedback as a `user-feedback` score on the trace an answer came from.
- **Evaluates** the agent on a Langfuse dataset of docs questions with reference answers, scored by an LLM-as-a-judge in the experiment and by a code evaluator that Langfuse runs on experiments and live traffic alike.

## Quick Start

```bash
git clone https://github.com/hummusonrails/llm-observability-experiments.git
cd llm-observability-experiments
npm install
cp .env.example .env    # add your Langfuse keys
npm run login           # sign in with ChatGPT, writes auth.json
npm run prompt:create   # creates the system prompt in Langfuse, labeled production
npm run ask -- "How does Langfuse calculate cost when I do not send it?"
```

Open your Langfuse project and the run is in **Tracing**.

## Stack

| Layer | Tool | Notes |
|:------|:-----|:------|
| Runtime | Node 24 | Runs the TypeScript files directly with type stripping, no build step |
| Model calls | [pi-ai](https://www.npmjs.com/package/@earendil-works/pi-ai) | One `complete()` call per step; returns usage and cost per call |
| Retrieval | [Langfuse Docs MCP](https://langfuse.com/docs/docs-mcp) | `searchLangfuseDocs` and `getLangfuseDocsPage` over Streamable HTTP |
| Tracing | [`@langfuse/tracing`](https://langfuse.com/docs/observability/sdk/overview) | `startActiveObservation`, `startObservation` and `propagateAttributes` |
| Export | [`@langfuse/otel`](https://www.npmjs.com/package/@langfuse/otel) + OpenTelemetry Node SDK | `LangfuseSpanProcessor` batches spans and flushes on shutdown |

<details>
<summary><strong>Prerequisites</strong></summary>

- [Node.js 24](https://nodejs.org/) or later
- A [Langfuse Cloud](https://cloud.langfuse.com) project and its API keys, or a self-hosted Langfuse instance
- A ChatGPT account for `npm run login`, or any other provider pi-ai supports (set `MODEL_PROVIDER`, `MODEL_ID` and that provider's key in `.env`)

</details>

## Configuration

| Variable | Default | Purpose |
|:---------|:--------|:--------|
| `LANGFUSE_PUBLIC_KEY` | none | Project public key (`pk-lf-...`) |
| `LANGFUSE_SECRET_KEY` | none | Project secret key (`sk-lf-...`) |
| `LANGFUSE_BASE_URL` | `https://cloud.langfuse.com` | Use `https://us.cloud.langfuse.com` for the US region, or your own host |
| `MODEL_PROVIDER` | `openai` | Any pi-ai provider |
| `MODEL_ID` | `gpt-6.1-terra` | Any model that provider offers |
| `PROMPT_LABEL` | `production` | Which version of the `docs-agent-system` prompt to fetch |
| `PROMPT_VERSION` | none | Fetch this prompt version number instead of a label |
| `DEMO_USER_ID` | `demo-user` | User ID attached to every run |

## Usage

Ask one question. Each run is one trace, tagged `ask`:

```bash
npm run ask -- "What observation types does Langfuse support?"
```

Have a conversation. Each argument is one turn. Every turn is its own trace, and all turns share one session ID and carry the history forward:

```bash
npm run chat -- "What is a session in Langfuse?" \
  "How do I set one from the JS/TS SDK?" \
  "Is there a length limit on that ID?"
```

Open **Sessions** in Langfuse to replay the conversation turn by turn, with the cost and duration of the whole thing.

### Changing the system prompt

The system prompt lives in Langfuse as `docs-agent-system`. Edit it under **Prompts**, save a new version and give that version the `production` label. The next run picks it up within 60 seconds with no deploy. To try a version before promoting it, give it another label and run with that label:

```bash
PROMPT_LABEL=staging npm run ask -- "What is a session in Langfuse?"
```

Each prompt's **Linked Generations** tab lists the generations that used it, and its **Metrics** tab compares median latency, tokens, cost and scores across versions.

### Rating an answer

`ask` and `chat` print the trace ID under each answer. Rate it the way a thumbs up or down button in a frontend would:

```bash
npm run feedback -- $TRACE_ID down "Missed the 200 character limit on session IDs"
```

The score id is derived from the trace ID, so rating the same answer again replaces the earlier rating. Filter the tracing table on `user-feedback` to find the answers users rated down.

### Running an experiment

`src/dataset.ts` holds eight questions with reference answers from the Langfuse docs: six the docs answer, one they don't cover and one built on a false premise. Load them into a Langfuse dataset, then run the agent over it:

```bash
npm run dataset:create
npm run eval
PROMPT_VERSION=1 npm run eval   # pin a prompt version to compare runs
```

Each item runs as its own trace. An LLM-as-a-judge in `src/judge.ts` grades each answer against the reference and records a `correctness` score of 0, 0.5 or 1 with its reasoning, and the run gets an `avg_correctness` score. To compare runs, open **Experiments**, select them and open the comparison view.

### Scoring live traffic

`evaluators/cites-docs.ts` is a code evaluator that Langfuse runs itself. It records a `cites_docs` score for whether an answer cites at least one langfuse.com page. Paste it into **Evaluators > New evaluator > Code > TypeScript**, test it on an observation named `docs-agent`, and save it with a rule on observations named `docs-agent`. From then on, every `ask`, `chat` and `eval` run is scored in Langfuse with no change to the app.

## What a Trace Looks Like

```text
docs-agent                 agent      root, WARNING if a tool failed along the way
├── llm-call-1             generation model, prompt version, input messages, usage, cost
├── searchLangfuseDocs     retriever  query in, ranked docs out
├── llm-call-2             generation
├── getLangfuseDocsPage    tool       ERROR with the server message if the page is missing
└── llm-call-3             generation final answer
```

Every row carries the run's `userId`, `sessionId`, tags and trace name, so you can filter generations by user or session without opening the trace.

## Project Structure

```text
src/
├── instrumentation.ts   OpenTelemetry Node SDK with the Langfuse span processor
├── model.ts             pi-ai model registry and file-backed credential store
├── docs-mcp.ts          Langfuse Docs MCP client and tool definitions
├── prompts.ts           Langfuse client and the managed system prompt
├── agent.ts             agent loop and all Langfuse instrumentation
├── ask.ts               single question entry point
├── chat.ts              multi-turn session entry point
├── dataset.ts           evaluation questions with reference answers
├── judge.ts             LLM-as-a-judge correctness evaluator
├── eval.ts              experiment over the Langfuse dataset
├── feedback.ts          records a user-feedback score on a trace
├── create-prompt.ts     creates version 1 of the system prompt
└── create-dataset.ts    creates the dataset and upserts its items
evaluators/
└── cites-docs.ts        code evaluator that Langfuse runs on live traffic
```

## Contributing

Found something off? [Open an issue](https://github.com/hummusonrails/llm-observability-experiments/issues) or send a pull request.

## License

[MIT](LICENSE)
