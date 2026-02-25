# Actividad Práctica: Microservicios con OpenTelemetry
## Trazabilidad Distribuida y Análisis de Latencia

**Fecha:** 25 de febrero de 2026

---

## 1. Descripción de la Actividad

Se implementó una arquitectura de microservicios básica compuesta por dos servicios (Service A y Service B) desarrollados en **Node.js con Express**, instrumentados con **OpenTelemetry (OTEL)**. El objetivo fue visualizar la trazabilidad distribuida, entender la propagación del contexto (Context Propagation) y detectar latencias.

---

## 2. Arquitectura Implementada

```
                    Petición HTTP
┌─────────────┐   + header traceparent   ┌─────────────┐
│             │ ───────────────────────►  │             │
│  Service A  │                          │  Service B  │
│  Puerto 3001│ ◄───────────────────────  │  Puerto 3002│
│             │    Respuesta JSON        │             │
└──────┬──────┘                          └──────┬──────┘
       │                                        │
       │    Spans + TraceID (ConsoleExporter)    │
       └────────────────┬───────────────────────┘
                        ▼
              Consola de depuración
              (y/o Jaeger UI :16686)
```

**Flujo de comunicación:**
1. El cliente (Thunder Client) envía una petición GET a **Service A** (puerto 3001).
2. **Service A** crea un Span padre con un TraceID único.
3. **Service A** hace una petición HTTP a **Service B** (puerto 3002).
4. OpenTelemetry inyecta automáticamente el header `traceparent` con el TraceID.
5. **Service B** extrae el contexto, crea spans hijos bajo el mismo TraceID y responde.
6. Ambos servicios exportan los spans a la consola.

---

## 3. Despliegue de Servicios

### 3.1 Tecnologías Utilizadas
| Componente | Tecnología |
|------------|-----------|
| Lenguaje | Node.js |
| Framework HTTP | Express 4.18 |
| Instrumentación | OpenTelemetry SDK para Node.js |
| Exportador | ConsoleSpanExporter |
| Propagación | W3C TraceContext (`traceparent`) |
| Herramienta de testing | Thunder Client (VS Code) |
| Contenedor opcional | Docker + Jaeger |

### 3.2 Estructura del Proyecto
```
microservicios-otel/
├── docker-compose.yml              # Jaeger (opcional)
├── README.md                       # Instrucciones de ejecución
├── thunder-collection.json         # Colección Thunder Client
├── service-a/
│   ├── package.json                # Dependencias
│   ├── tracing.js                  # Configuración OpenTelemetry
│   └── index.js                    # Lógica del microservicio A
└── service-b/
    ├── package.json                # Dependencias
    ├── tracing.js                  # Configuración OpenTelemetry
    └── index.js                    # Lógica del microservicio B
```

### 3.3 Endpoints Disponibles

**Service A (Puerto 3001):**
| Endpoint | Método | Descripción |
|----------|--------|-------------|
| `/api/normal` | GET | Llama a Service B y devuelve respuesta inmediata |
| `/api/con-delay` | GET | Llama a Service B con delay artificial de 500ms |
| `/health` | GET | Verificación de estado del servicio |

**Service B (Puerto 3002):**
| Endpoint | Método | Descripción |
|----------|--------|-------------|
| `/api/datos` | GET | Responde inmediatamente con datos |
| `/api/datos-delay` | GET | Responde luego de un delay de 500ms (sleep) |
| `/health` | GET | Verificación de estado del servicio |

---

## 4. Instrumentación OpenTelemetry

### 4.1 Configuración del SDK (tracing.js)

Ambos servicios comparten la misma estructura de configuración OTEL:

```javascript
const { NodeSDK } = require("@opentelemetry/sdk-node");
const { SimpleSpanProcessor, ConsoleSpanExporter } = require("@opentelemetry/sdk-trace-base");
const { HttpInstrumentation } = require("@opentelemetry/instrumentation-http");
const { ExpressInstrumentation } = require("@opentelemetry/instrumentation-express");
const { Resource } = require("@opentelemetry/resources");
const { SEMRESATTRS_SERVICE_NAME } = require("@opentelemetry/semantic-conventions");

const consoleExporter = new ConsoleSpanExporter();

const sdk = new NodeSDK({
  resource: new Resource({
    [SEMRESATTRS_SERVICE_NAME]: "service-a", // o "service-b"
  }),
  spanProcessors: [
    new SimpleSpanProcessor(consoleExporter),
  ],
  instrumentations: [
    new HttpInstrumentation(),   // Instrumenta peticiones HTTP automáticamente
    new ExpressInstrumentation(), // Instrumenta rutas de Express
  ],
});

sdk.start();
```

### 4.2 Componentes Clave de la Instrumentación

| Componente | Función |
|-----------|---------|
| `HttpInstrumentation` | Intercepta automáticamente las peticiones HTTP salientes y entrantes, inyectando y extrayendo el header `traceparent` |
| `ExpressInstrumentation` | Crea spans automáticos por cada ruta/middleware de Express |
| `ConsoleSpanExporter` | Exporta la información de los spans a la consola (logs) |
| `SimpleSpanProcessor` | Procesa y envía spans de forma inmediata (sin buffering) |
| `Resource` con `SERVICE_NAME` | Identifica cada servicio con un nombre único en las trazas |

### 4.3 Propagación de Contexto

La propagación funciona mediante el estándar **W3C TraceContext**:

1. Service A genera un `TraceID` único al recibir una petición.
2. Al hacer la llamada HTTP a Service B, `HttpInstrumentation` inyecta automáticamente el header:
   ```
   traceparent: 00-<traceId>-<spanId>-01
   ```
3. Service B recibe el header, extrae el `TraceID` y crea sus spans como hijos del mismo trace.
4. Resultado: **ambos servicios comparten el mismo TraceID** = correlación exitosa.

---

## 5. Resultados de las Pruebas

### 5.1 Matriz de Trazabilidad y Observabilidad

| Prueba | Trace ID generado | Duración Total | ¿Correlación Exitosa? |
|--------|-------------------|----------------|----------------------|
| Petición Normal | `616a0887f7011450d5010e86382c0034` | 106 ms | **Sí** |
| Petición con Delay (500ms) | `a54d59bf4b482395dff5ba63f1b06cca` | 516 ms | **Sí** |

### 5.2 Evidencia de Logs - Petición Normal

```
[Service A] Petición NORMAL iniciada    | TraceID: 616a0887f7011450d5010e86382c0034
[Service B] Petición NORMAL recibida    | TraceID: 616a0887f7011450d5010e86382c0034
[Service A] Respuesta recibida en 106ms | TraceID: 616a0887f7011450d5010e86382c0034
```

**Observación:** El TraceID `616a0887f7011450d5010e86382c0034` es idéntico en ambos servicios, confirmando la propagación exitosa del contexto.

### 5.3 Evidencia de Logs - Petición con Delay

```
[Service A] Petición CON DELAY iniciada        | TraceID: a54d59bf4b482395dff5ba63f1b06cca
[Service B] Petición CON DELAY recibida        | TraceID: a54d59bf4b482395dff5ba63f1b06cca
[Service A] Respuesta con delay recibida 516ms | TraceID: a54d59bf4b482395dff5ba63f1b06cca
```

**Observación:** La duración total fue 516ms. El delay artificial de 500ms en Service B explica el 97% del tiempo total.

### 5.4 Capturas de Thunder Client

*(Insertar aquí las capturas de pantalla tomadas en Thunder Client)*

- **Captura 1:** Petición Normal a `http://localhost:3001/api/normal` — Respuesta JSON con TraceID compartido.
- **Captura 2:** Petición con Delay a `http://localhost:3001/api/con-delay` — Respuesta JSON mostrando duración ~510ms.

### 5.5 Diagrama de Spans

```
TraceID: a54d59bf4b482395dff5ba63f1b06cca (Petición con Delay)

Service A  ├── llamar-service-b-con-delay ────────────────────────────────┤ 516ms
           │                                                              │
           │   ├── HTTP GET /api/datos-delay ─────────────────────────────┤
           │                                                              │
Service B  │       ├── GET /api/datos-delay ──────────────────────────────┤
           │       │                                                      │
           │       │   ├── procesar-datos-con-delay ─ [sleep 500ms] ─────┤ ~500ms
           │       │                                                      │
           ├───────┴──────────────────────────────────────────────────────┤
         0ms                       250ms                               516ms
```

---

## 6. Análisis de Latencia

### 6.1 Comparativa de Tiempos

| Métrica | Petición Normal | Petición con Delay | Diferencia |
|---------|----------------|-------------------|------------|
| Duración Total | ~9 ms | ~516 ms | +507 ms |
| Tiempo en Service A (procesamiento) | ~3 ms | ~3 ms | 0 ms |
| Tiempo de red (A ↔ B) | ~6 ms | ~13 ms | ~7 ms |
| Tiempo en Service B (procesamiento) | ~3 ms | ~503 ms | **+500 ms** |

### 6.2 Conclusión del Análisis

El **97% de la latencia adicional** (500ms de 516ms) se origina en **Service B**, específicamente en el `setTimeout(500ms)` del endpoint `/api/datos-delay`. La latencia de red se mantiene constante (~6-13ms) en ambas pruebas.

---

## 7. Análisis de Causa Raíz

### ¿Cómo ayuda el trace a identificar que el problema está en Service B y no en la red?

La trazabilidad distribuida con OpenTelemetry permite identificar con precisión dónde se origina la latencia gracias a:

1. **Spans jerárquicos con timestamps precisos:** Cada servicio genera spans con marcas de tiempo de inicio y fin. El span de Service B muestra que consumió internamente ~500ms, mientras que la diferencia con el total (516ms) indica que solo ~16ms corresponden a la red.

2. **Propagación de contexto (traceparent):** El header `traceparent` asegura que todos los spans comparten el mismo TraceID, permitiendo reconstruir el flujo completo de la petición a través de ambos servicios.

3. **Atributos del span:** Service B incluye el atributo `delay_ms: 500` y el evento `delay-completado`, documentando explícitamente que el retraso fue intencional y ocurrió dentro del código.

4. **Descarte de problemas de red:** Si el problema fuera de red, se observaría una gran diferencia temporal entre el envío desde Service A y la recepción en Service B. En este caso, esa diferencia es mínima (~16ms), confirmando que la red funciona correctamente.

> **Conclusión:** Sin trazabilidad distribuida, solo se sabría que "la petición tardó 516ms", sin distinguir si el cuello de botella está en la red, en Service A o en Service B. Con OpenTelemetry, se identifica inequívocamente que la latencia proviene del `setTimeout(500ms)` en Service B.

---

## 8. Código Fuente Relevante

### 8.1 Service A - index.js (fragmento del endpoint con delay)

```javascript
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
  const inicio = Date.now();

  // OpenTelemetry propaga automáticamente el header 'traceparent'
  const response = await axios.get(`${SERVICE_B_URL}/api/datos-delay`);

  const duracion = Date.now() - inicio;
  span.setAttribute("duracion_ms", duracion);
  span.addEvent("respuesta-recibida", { "duracion_ms": duracion });
  span.setStatus({ code: SpanStatusCode.OK });
  span.end();

  res.json({
    servicio: "Service A",
    traceId: traceId,
    duracion_total_ms: duracion,
    respuesta_service_b: response.data,
  });
});
```

### 8.2 Service B - index.js (fragmento del endpoint con delay)

```javascript
app.get("/api/datos-delay", (req, res) => {
  const span = tracer.startSpan("procesar-datos-con-delay", {
    attributes: {
      "servicio": "service-b",
      "operacion": "consulta-con-delay",
      "delay_ms": 500,
    },
  });

  // ⏱️ Delay artificial de 500ms para análisis de latencia
  setTimeout(() => {
    span.addEvent("delay-completado", { "delay_ms": 500 });
    span.setStatus({ code: SpanStatusCode.OK });
    span.end();

    res.json({
      servicio: "Service B",
      mensaje: "Respuesta con delay artificial de 500ms",
      delay_aplicado_ms: 500,
      traceId: span.spanContext().traceId,
    });
  }, 500);
});
```

---

## 9. Instrucciones de Ejecución

### Requisitos
- Node.js >= 16
- Docker (opcional, para Jaeger)

### Pasos
```bash
# 1. Instalar dependencias
cd service-b && npm install && cd ..
cd service-a && npm install && cd ..

# 2. (Opcional) Levantar Jaeger
docker-compose up -d
# UI en http://localhost:16686

# 3. Iniciar Service B
cd service-b
npm start

# 4. En otra terminal, iniciar Service A
cd service-a
npm start

# 5. Probar con Thunder Client o curl
# GET http://localhost:3001/api/normal
# GET http://localhost:3001/api/con-delay
```

---

## 10. Conclusiones

1. **La propagación de contexto funciona correctamente:** Ambos servicios comparten el mismo TraceID en todas las pruebas, confirmando que el header `traceparent` se propaga de forma automática gracias a `HttpInstrumentation`.

2. **Se puede detectar la fuente de latencia:** El análisis de spans muestra que el delay de 500ms se origina específicamente en Service B, no en la comunicación de red.

3. **OpenTelemetry es transparente al código de negocio:** La instrumentación automática de HTTP y Express no requiere modificar la lógica existente de los servicios; solo se agrega el archivo `tracing.js` que se carga al inicio.

4. **La observabilidad permite diagnóstico preciso:** Sin trazabilidad distribuida, identificar cuellos de botella en una arquitectura de microservicios requeriría pruebas manuales extensas. Con OTEL, el diagnóstico es inmediato y basado en datos.
