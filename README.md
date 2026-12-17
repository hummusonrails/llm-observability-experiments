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

## Quick Start

```bash
git clone https://github.com/hummusonrails/llm-observability-experiments.git
cd llm-observability-experiments
npm install
cp .env.example .env    # add your Langfuse keys
npm run login           # sign in with ChatGPT, writes auth.json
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

## What a Trace Looks Like

```text
docs-agent                 agent      root, WARNING if a tool failed along the way
├── llm-call-1             generation model, input messages, usage, cost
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
├── agent.ts             agent loop and all Langfuse instrumentation
├── ask.ts               single question entry point
└── chat.ts              multi-turn session entry point
```

## Contributing

Found something off? [Open an issue](https://github.com/hummusonrails/llm-observability-experiments/issues) or send a pull request.

## License

[MIT](LICENSE)
