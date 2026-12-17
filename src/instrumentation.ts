import { LangfuseSpanProcessor } from "@langfuse/otel";
import { NodeSDK } from "@opentelemetry/sdk-node";

// The Langfuse SDK is built on OpenTelemetry: observations are OTel spans, and the
// LangfuseSpanProcessor batches them and exports them to the project named by
// LANGFUSE_PUBLIC_KEY, LANGFUSE_SECRET_KEY and LANGFUSE_BASE_URL.
//
// Resource detection is off because Langfuse stores resource attributes in every
// observation's metadata, and the default detectors add the host name, the machine's
// host ID and the full process command line.
export const otel = new NodeSDK({
  serviceName: "docs-agent",
  autoDetectResources: false,
  spanProcessors: [new LangfuseSpanProcessor()],
});
otel.start();
