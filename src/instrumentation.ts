import { LangfuseSpanProcessor } from "@langfuse/otel";
import { NodeSDK } from "@opentelemetry/sdk-node";

// The Langfuse SDK is built on OpenTelemetry: observations are OTel spans, and the
// LangfuseSpanProcessor batches them and exports them to the project named by
// LANGFUSE_PUBLIC_KEY, LANGFUSE_SECRET_KEY and LANGFUSE_BASE_URL.
export const otel = new NodeSDK({ spanProcessors: [new LangfuseSpanProcessor()] });
otel.start();
