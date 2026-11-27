# API REST v1 · Referencia

Base: `https://TU-APP.vercel.app/api/v1`

## Autenticación

| Quién | Cómo |
|---|---|
| Personas (navegador) | Cookie de sesión de Auth0 (ingresando por `/auth/login`) |
| Equipos (AMR, AGV, brazo, estación) | Cabecera `Authorization: Bearer ccb_…` |

Si se envía la cabecera `Authorization`, la cookie se ignora.

## Formato de respuesta

```jsonc
// Éxito
{ "data": { … }, "meta": { "pagina": 1, "por_pagina": 50, "total": 120, "paginas": 3 } }

// Error
{ "error": { "codigo": "STOCK_INSUFICIENTE", "mensaje": "Hay 40 unidades del lote en la ubicación y se pidieron 999" } }
```

| HTTP | Códigos de error |
|---|---|
| 400 | `JSON_INVALIDO`, `ID_INVALIDO` |
| 401 | `NO_AUTENTICADO` |
| 403 | `SIN_PERMISO`, `SOLO_USUARIOS` |
| 404 | `NO_ENCONTRADO`, `LOTE_NO_EXISTE`, `UBICACION_NO_EXISTE` |
| 409 | `STOCK_INSUFICIENTE`, `UBICACION_LLENA`, `UBICACION_INACTIVA`, `DUPLICADO`, `ULTIMO_ADMIN`, `AUTO_DEGRADACION` |
| 422 | `VALIDACION` (con `detalles: [{campo, mensaje}]`), `ZONA_INCOMPATIBLE`, `DATOS_INVALIDOS`, `CANTIDAD_INVALIDA` |

Los códigos son estables: los equipos deben decidir por `codigo`, no por el texto.

## Endpoints

### Estado e identidad

| Método | Ruta | Permiso | Descripción |
|---|---|---|---|
| GET | `/salud` | público | Estado de la app y la base de datos |
| GET | `/yo` | cualquiera autenticado | Quién soy, rol y permisos |

### Inventario (lectura)

| Método | Ruta | Parámetros | Descripción |
|---|---|---|---|
| GET | `/resumen` | — | Indicadores del tablero + ocupación por zona |
| GET | `/stock` | `q`, `clase` (CONGELADO·REFRIGERADO·SECO), `estado` (OK·BAJO·AGOTADO·SOBRESTOCK) | Stock consolidado por producto |
| GET | `/existencias` | `sku`, `zona`, `ubicacion`, `lote` | Detalle por estiba en orden de despacho |
| GET | `/despacho/sugerencia` | `sku`, `cantidad` | Qué estibas recoger (FIFO → FEFO), sin lotes vencidos |
| GET | `/alertas` | `severidad` (CRITICA·ADVERTENCIA·INFO), `tipo` | Alertas en vivo |
| GET | `/zonas` | — | Zonas con ocupación |
| GET | `/zonas/{codigo}/mapa` | — | Celdas rack × nivel × posición |
| GET | `/ubicaciones` | `zona`, `tipo`, `libres=true` | Ubicaciones; `libres` = con espacio |
| GET | `/productos` | `inactivos=true` | Catálogo |
| GET | `/productos/{id}` | — | Un producto |
| GET | `/categorias` | — | Categorías |
| GET | `/lotes` | `sku` | Lotes con cantidad en bodega |
| GET | `/movimientos` | `pagina`, `por_pagina` (≤200), `tipo`, `sku`, `ubicacion`, `dispositivo`, `desde`, `hasta` (AAAA-MM-DD) | Historial paginado |
| GET | `/movimientos/{id}` | — | Un movimiento |

### Operación

| Método | Ruta | Permiso | Descripción |
|---|---|---|---|
| POST | `/movimientos` | `movimientos:registrar` (AJUSTE: `movimientos:ajustar`) | Registra un movimiento |
| POST | `/lotes` | `movimientos:registrar` | Registra un lote de producción |

**Cuerpo de `POST /movimientos`**

| Campo | Tipo | Obligatorio | Notas |
|---|---|---|---|
| `tipo` | `ENTRADA` · `SALIDA` · `TRASLADO` · `AJUSTE` | sí | |
| `sku` | texto | sí | |
| `lote` | texto | sí | Código del lote |
| `cantidad` | entero | sí | Positivo; en AJUSTE puede ser negativo |
| `origen` | código de ubicación | SALIDA, TRASLADO | |
| `destino` | código de ubicación | ENTRADA, TRASLADO, AJUSTE | En AJUSTE es la ubicación ajustada |
| `estiba` | texto | no | Código de la estiba/LPN |
| `motivo` | texto | AJUSTE | |
| `referencia` | texto | no | Orden de producción, despacho… |
| `dispositivo` | texto | no | Si no se envía, un equipo usa el de su clave |
| `fecha_produccion` | AAAA-MM-DD | no | Solo ENTRADA: crea el lote si no existe |
| `fecha_vencimiento` | AAAA-MM-DD | no | Si falta, producción + vida útil del producto |

Flujo típico de una estiba (como lo hace la operación real):

```text
Estación  ENTRADA   → REC-B01                (lote nuevo con fecha_produccion)
AMR       TRASLADO  REC-B01 → CG-R04-N3-P05
AGV       TRASLADO  CG-R04-N3-P05 → DSP-M2   (preparar despacho)
Sistema   SALIDA    DSP-M2                    (camión despachado)
```

### Administración

| Método | Ruta | Permiso | Descripción |
|---|---|---|---|
| POST | `/productos` | `catalogo:gestionar` | Crear producto |
| PATCH | `/productos/{id}` | `catalogo:gestionar` | Nombre, mínimos/máximos, vida útil, activo |
| POST | `/ubicaciones` | `ubicaciones:gestionar` | Crear ubicación |
| PATCH | `/ubicaciones/{id}` | `ubicaciones:gestionar` | Capacidad o fuera de servicio |
| GET | `/usuarios` | `usuarios:gestionar` | Lista de usuarios |
| PATCH | `/usuarios/{id}` | `usuarios:gestionar` | Rol y activo |
| GET | `/api-keys` | `apikeys:gestionar` | Claves de equipos |
| POST | `/api-keys` | `apikeys:gestionar` | Crea clave (`{nombre, dispositivo}`); la devuelve una vez |
| DELETE | `/api-keys/{id}` | `apikeys:gestionar` | Revoca |

Las acciones de administración solo las puede hacer una persona (no un equipo) y quedan en la tabla `auditoria`.
