# Matriz de Trazabilidad y Observabilidad

## Datos del Despliegue
- **Lenguaje:** Node.js (Express)
- **Service A:** Puerto 3001
- **Service B:** Puerto 3002
- **Instrumentación:** OpenTelemetry SDK con ConsoleExporter
- **Propagación de Contexto:** W3C TraceContext (header `traceparent`)

---

## Resultados de Pruebas

| Prueba | Trace ID generado | Duración Total | ¿Correlación Exitosa? |
|--------|-------------------|----------------|----------------------|
| Petición Normal | `616a0887f7011450d5010e86382c0034` | 106 ms | **Sí** - Mismo TraceID en Service A y Service B |
| Petición con Delay (500ms) | `a54d59bf4b482395dff5ba63f1b06cca` | 516 ms | **Sí** - Mismo TraceID en Service A y Service B |

---

## Evidencia de Correlación

### Petición Normal (sin delay)
```
[Service A] Petición NORMAL iniciada    | TraceID: 616a0887f7011450d5010e86382c0034
[Service B] Petición NORMAL recibida    | TraceID: 616a0887f7011450d5010e86382c0034
[Service A] Respuesta recibida en 106ms | TraceID: 616a0887f7011450d5010e86382c0034
```

### Petición con Delay (500ms en Service B)
```
[Service A] Petición CON DELAY iniciada        | TraceID: a54d59bf4b482395dff5ba63f1b06cca
[Service B] Petición CON DELAY recibida        | TraceID: a54d59bf4b482395dff5ba63f1b06cca
[Service A] Respuesta con delay recibida 516ms | TraceID: a54d59bf4b482395dff5ba63f1b06cca
```

---

## Análisis de Causa Raíz

### ¿Cómo te ayuda el trace a identificar que el problema está en el Servicio B y no en la red?

La trazabilidad distribuida con OpenTelemetry permite identificar con precisión dónde se origina la latencia gracias a los siguientes mecanismos:

1. **Spans jerárquicos con timestamps precisos:** Cada servicio genera sus propios spans con marcas de tiempo de inicio y fin. Al comparar:
   - El span de Service A muestra que inició la petición HTTP y esperó **516ms** en total por la respuesta.
   - El span de Service B muestra que recibió la petición y la procesó internamente durante **~500ms** (el delay artificial).
   - La diferencia entre 516ms (total) y 500ms (procesamiento en B) = **~16ms de latencia de red**, lo cual es normal.

2. **Propagación de contexto (traceparent):** El header `traceparent` asegura que todos los spans generados durante la petición comparten el mismo **TraceID**. Esto permite:
   - Reconstruir el flujo completo de la petición a través de ambos servicios.
   - Visualizar la cascada de spans en Jaeger o la consola.

3. **Atributos del span:** El span en Service B incluye el atributo `delay_ms: 500` y el evento `delay-completado`, lo que documenta explícitamente que el retraso fue intencional y ocurrió dentro del código del servicio.

4. **Descarte de problemas de red:** Si el problema fuera de red:
   - Se vería una gran diferencia entre el fin del span de Service A (envío) y el inicio del span de Service B (recepción).
   - En nuestro caso, esa diferencia es mínima (~16ms), confirmando que la red funciona correctamente.
   - El 97% del tiempo total (500ms/516ms) se consume dentro de Service B.

### Conclusión
> El trace demuestra inequívocamente que la latencia de **500ms** se origina en el **Servicio B** (específicamente en el `setTimeout` de 500ms en el endpoint `/api/datos-delay`), y NO en la comunicación de red entre los servicios. Sin trazabilidad distribuida, solo se sabría que "la petición tardó 516ms", sin poder distinguir si el cuello de botella está en la red, en Service A, o en Service B.

---

## Diagrama de Spans

```
TraceID: a54d59bf4b482395dff5ba63f1b06cca

Service A  ├── llamar-service-b-con-delay ─────────────────────────────────┤ 516ms
           │                                                               │
           │   ├── HTTP GET /api/datos-delay ──────────────────────────────┤
           │                                                               │
Service B  │       ├── GET /api/datos-delay ───────────────────────────────┤
           │       │                                                       │
           │       │   ├── procesar-datos-con-delay ─ [sleep 500ms] ──────┤ ~500ms
           │       │                                                       │
           ├───────┴───────────────────────────────────────────────────────┤
         0ms                        250ms                               516ms
```

---

## Estructura del Proyecto

```
microservicios-otel/
├── docker-compose.yml          # Jaeger (opcional)
├── README.md                   # Instrucciones
├── MATRIZ_TRAZABILIDAD.md      # Este documento
├── service-a/
│   ├── package.json
│   ├── tracing.js              # Configuración OpenTelemetry
│   └── index.js                # Lógica del servicio
└── service-b/
    ├── package.json
    ├── tracing.js              # Configuración OpenTelemetry
    └── index.js                # Lógica del servicio
```
