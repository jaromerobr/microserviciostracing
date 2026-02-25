# Microservicios con OpenTelemetry - Trazabilidad Distribuida
#	Nombre	URL
Método	URL
GET	http://localhost:3001/api/normal
GET	http://localhost:3001/api/con-delay
GET	http://localhost:3002/api/datos
GET	http://localhost:3002/api/datos-delay
## Arquitectura

```
┌─────────────┐     HTTP + traceparent     ┌─────────────┐
│  Service A  │ ──────────────────────────► │  Service B  │
│  (Puerto    │                             │  (Puerto    │
│   3001)     │ ◄────────────────────────── │   3002)     │
└─────────────┘       Respuesta JSON        └─────────────┘
       │                                           │
       │          ConsoleExporter / OTLP           │
       └──────────────────┬────────────────────────┘
                          ▼
                  ┌──────────────┐
                  │    Jaeger    │
                  │  (Puerto     │
                  │   16686)     │
                  └──────────────┘
```

## Requisitos
- Node.js >= 16
- Docker (opcional, para Jaeger)

## Instalación

```bash
# Instalar dependencias de ambos servicios
cd service-a && npm install && cd ..
cd service-b && npm install && cd ..
```

## Ejecución

### 1. (Opcional) Levantar Jaeger con Docker
```bash
docker-compose up -d
```
Jaeger UI estará disponible en: http://localhost:16686

### 2. Iniciar Service B (primero)
```bash
cd service-b
npm start
```

### 3. Iniciar Service A (en otra terminal)
```bash
cd service-a
npm start
```

## Endpoints

### Service A (Puerto 3001)
| Endpoint | Descripción |
|----------|-------------|
| `GET /api/normal` | Llama a Service B (respuesta inmediata) |
| `GET /api/con-delay` | Llama a Service B (con delay de 500ms) |

### Service B (Puerto 3002)
| Endpoint | Descripción |
|----------|-------------|
| `GET /api/datos` | Responde inmediatamente |
| `GET /api/datos-delay` | Responde con delay de 500ms |

## Probar

```bash
# Petición normal
curl http://localhost:3001/api/normal

# Petición con delay
curl http://localhost:3001/api/con-delay
```

## ¿Cómo funciona la propagación de contexto?

1. Service A recibe una petición HTTP
2. OpenTelemetry crea un **Span** padre con un **TraceID** único
3. Al hacer la petición HTTP a Service B, la instrumentación automática de `HttpInstrumentation` inyecta el header `traceparent` con el TraceID
4. Service B recibe la petición, extrae el `traceparent` y crea spans hijos bajo el mismo TraceID
5. Ambos spans (de A y B) comparten el mismo TraceID = **correlación exitosa**
