"use strict";

const express = require("express");
const axios = require("axios");
const { trace, context, SpanStatusCode } = require("@opentelemetry/api");

const app = express();
const PORT = 3001;
const SERVICE_B_URL = "http://localhost:3002";

const tracer = trace.getTracer("service-a", "1.0.0");

// ============================================================
// ENDPOINT NORMAL: llama a Service B sin delay
// ============================================================
app.get("/api/normal", async (req, res) => {
  const span = tracer.startSpan("llamar-service-b-normal", {
    attributes: {
      "servicio": "service-a",
      "operacion": "peticion-normal",
      "destino": "service-b",
    },
  });

  const traceId = span.spanContext().traceId;
  console.log(`\n[Service A] Petición NORMAL iniciada | TraceID: ${traceId}`);

  try {
    const inicio = Date.now();

    // OpenTelemetry propaga automáticamente el header 'traceparent'
    // gracias a HttpInstrumentation
    const response = await axios.get(`${SERVICE_B_URL}/api/datos`);

    const duracion = Date.now() - inicio;

    const resultado = {
      servicio: "Service A",
      tipo: "Petición Normal",
      traceId: traceId,
      duracion_total_ms: duracion,
      respuesta_service_b: response.data,
    };

    console.log(`[Service A] Respuesta recibida en ${duracion}ms | TraceID: ${traceId}`);
    span.setAttribute("duracion_ms", duracion);
    span.setStatus({ code: SpanStatusCode.OK });
    span.end();

    res.json(resultado);
  } catch (error) {
    span.setStatus({ code: SpanStatusCode.ERROR, message: error.message });
    span.recordException(error);
    span.end();

    console.error(`[Service A] Error: ${error.message}`);
    res.status(500).json({ error: error.message, traceId });
  }
});

// ============================================================
// ENDPOINT CON DELAY: llama a Service B con delay de 500ms
// ============================================================
app.get("/api/con-delay", async (req, res) => {
  const span = tracer.startSpan("llamar-service-b-con-delay", {
    attributes: {
      "servicio": "service-a",
      "operacion": "peticion-con-delay",
      "destino": "service-b",
      "delay_esperado_ms": 500,
    },
  });

  const traceId = span.spanContext().traceId;
  console.log(`\n[Service A] Petición CON DELAY iniciada | TraceID: ${traceId}`);

  try {
    const inicio = Date.now();

    // Llama al endpoint de Service B que tiene el delay de 500ms
    const response = await axios.get(`${SERVICE_B_URL}/api/datos-delay`);

    const duracion = Date.now() - inicio;

    const resultado = {
      servicio: "Service A",
      tipo: "Petición con Delay (500ms en Service B)",
      traceId: traceId,
      duracion_total_ms: duracion,
      respuesta_service_b: response.data,
    };

    console.log(`[Service A] Respuesta con delay recibida en ${duracion}ms | TraceID: ${traceId}`);
    span.setAttribute("duracion_ms", duracion);
    span.addEvent("respuesta-recibida", { "duracion_ms": duracion });
    span.setStatus({ code: SpanStatusCode.OK });
    span.end();

    res.json(resultado);
  } catch (error) {
    span.setStatus({ code: SpanStatusCode.ERROR, message: error.message });
    span.recordException(error);
    span.end();

    console.error(`[Service A] Error: ${error.message}`);
    res.status(500).json({ error: error.message, traceId });
  }
});

// ============================================================
// Health check
// ============================================================
app.get("/health", (req, res) => {
  res.json({ status: "ok", servicio: "Service A" });
});

app.listen(PORT, () => {
  console.log(`\n========================================`);
  console.log(`  Service A corriendo en puerto ${PORT}`);
  console.log(`  Endpoints:`);
  console.log(`    GET /api/normal     -> Llama a Service B (normal)`);
  console.log(`    GET /api/con-delay  -> Llama a Service B (con 500ms delay)`);
  console.log(`========================================\n`);
});
