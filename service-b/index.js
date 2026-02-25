"use strict";

const express = require("express");
const { trace, context, SpanStatusCode } = require("@opentelemetry/api");

const app = express();
const PORT = 3002;

const tracer = trace.getTracer("service-b", "1.0.0");

// ============================================================
// ENDPOINT NORMAL: responde inmediatamente
// ============================================================
app.get("/api/datos", (req, res) => {
  // Crear un span hijo personalizado dentro del span HTTP automático
  const span = tracer.startSpan("procesar-datos", {
    attributes: {
      "servicio": "service-b",
      "operacion": "consulta-normal",
    },
  });

  const traceId = span.spanContext().traceId;
  console.log(`\n[Service B] Petición NORMAL recibida | TraceID: ${traceId}`);

  const respuesta = {
    servicio: "Service B",
    mensaje: "Respuesta normal sin delay",
    timestamp: new Date().toISOString(),
    traceId: traceId,
  };

  span.setStatus({ code: SpanStatusCode.OK });
  span.end();

  res.json(respuesta);
});

// ============================================================
// ENDPOINT CON DELAY: simula latencia de 500ms
// ============================================================
app.get("/api/datos-delay", (req, res) => {
  const span = tracer.startSpan("procesar-datos-con-delay", {
    attributes: {
      "servicio": "service-b",
      "operacion": "consulta-con-delay",
      "delay_ms": 500,
    },
  });

  const traceId = span.spanContext().traceId;
  console.log(`\n[Service B] Petición CON DELAY recibida | TraceID: ${traceId}`);

  // ⏱️ Delay artificial de 500ms para análisis de latencia
  setTimeout(() => {
    const respuesta = {
      servicio: "Service B",
      mensaje: "Respuesta con delay artificial de 500ms",
      delay_aplicado_ms: 500,
      timestamp: new Date().toISOString(),
      traceId: traceId,
    };

    span.addEvent("delay-completado", { "delay_ms": 500 });
    span.setStatus({ code: SpanStatusCode.OK });
    span.end();

    res.json(respuesta);
  }, 500);
});

// ============================================================
// Health check
// ============================================================
app.get("/health", (req, res) => {
  res.json({ status: "ok", servicio: "Service B" });
});

app.listen(PORT, () => {
  console.log(`\n========================================`);
  console.log(`  Service B corriendo en puerto ${PORT}`);
  console.log(`  Endpoints:`);
  console.log(`    GET /api/datos        -> Respuesta normal`);
  console.log(`    GET /api/datos-delay  -> Respuesta con 500ms delay`);
  console.log(`========================================\n`);
});
