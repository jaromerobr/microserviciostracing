"use strict";

const { NodeSDK } = require("@opentelemetry/sdk-node");
const { SimpleSpanProcessor, ConsoleSpanExporter } = require("@opentelemetry/sdk-trace-base");
const { OTLPTraceExporter } = require("@opentelemetry/exporter-trace-otlp-http");
const { HttpInstrumentation } = require("@opentelemetry/instrumentation-http");
const { ExpressInstrumentation } = require("@opentelemetry/instrumentation-express");
const { Resource } = require("@opentelemetry/resources");
const { SEMRESATTRS_SERVICE_NAME } = require("@opentelemetry/semantic-conventions");

// Exportador a consola (siempre activo para ver trazas en logs)
const consoleExporter = new ConsoleSpanExporter();

// Configuración del SDK
const sdk = new NodeSDK({
  resource: new Resource({
    [SEMRESATTRS_SERVICE_NAME]: "service-b",
  }),
  // Usa SimpleSpanProcessor para ver trazas inmediatamente en consola
  spanProcessors: [
    new SimpleSpanProcessor(consoleExporter),
  ],
  instrumentations: [
    new HttpInstrumentation(),
    new ExpressInstrumentation(),
  ],
});

sdk.start();
console.log("[OTEL] Tracing inicializado para Service B");

// Graceful shutdown
process.on("SIGTERM", () => {
  sdk.shutdown().then(() => {
    console.log("[OTEL] Tracing finalizado");
    process.exit(0);
  });
});
