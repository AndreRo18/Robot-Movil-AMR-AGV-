# Centro de Control · Bodega de cadena de frío

Backend de inventario y tablero web para la bodega donde operan el **AMR** (procesos: lleva estibas entre zonas), los **AGV** (almacenamiento por zona: congelados, refrigerados, secos), el **brazo clasificador** y la **estación de inventario**.

| Capa | Tecnología | Dónde corre |
|---|---|---|
| Base de datos | PostgreSQL 16+ | Neon |
| API REST + páginas | Next.js 16 (App Router, TypeScript) | Vercel |
| Ingreso de personas | Auth0 (`@auth0/nextjs-auth0` v4) | Auth0 |
| Ingreso de equipos | API keys propias (hash SHA-256) | Esta app |

## Entornos

| Servicio | Recurso |
|---|---|
| Producción | https://centro-control-bodega.vercel.app · estado: [`/api/v1/salud`](https://centro-control-bodega.vercel.app/api/v1/salud) |
| Vercel | Proyecto `centro-control-bodega` (raíz `centro-control/`, región `iad1`); cada push a `main` despliega solo |
| Neon | Proyecto `Centro Control Bodega` (AWS us-east-1, PostgreSQL 17, base `neondb`) |
| Auth0 | Aplicación `Centro de Control Bodega` (Regular Web Application) en el tenant `dev-qk3egsfuac48s21x` |

Las credenciales viven solo en las variables de entorno de Vercel (marcadas como sensibles); nunca en el repositorio.

---

## 1. Estructura del proyecto

```
centro-control/
├── app/
│   ├── page.tsx                 Pantalla de ingreso
│   ├── (panel)/                 Páginas protegidas (requieren sesión)
│   │   ├── tablero/             Indicadores, zonas, alertas, actividad
│   │   ├── inventario/          Stock por producto y por lote/ubicación
│   │   ├── ubicaciones/         Mapa de racks (3 niveles) por zona
│   │   ├── alertas/             Mínimos, vencimientos, cadena de frío
│   │   ├── movimientos/         Registrar + historial con filtros
│   │   ├── productos/           Catálogo, mínimos y máximos
│   │   └── admin/               Usuarios y roles · Equipos y claves
│   └── api/v1/                  API REST (ver docs/api.md)
├── components/                  Interfaz (servidor y cliente)
├── lib/
│   ├── db.ts                    Cliente Neon + constructor de filtros seguros
│   ├── auth0.ts · sesion.ts     Sesión de Auth0, API keys, actor actual
│   ├── permisos.ts              Matriz rol → permisos (única fuente de verdad)
│   ├── validacion.ts            Esquemas Zod de entrada
│   ├── api.ts · errores.ts      Formato de respuesta y errores
│   └── repos/                   Consultas SQL por dominio
├── db/
│   ├── migrations/001_esquema.sql   Tablas, reglas de negocio, vistas
│   ├── seed/demo.sql                Datos de demostración (avícola)
│   └── pruebas/reglas_negocio.sql   Pruebas SQL (hacen ROLLBACK)
├── pruebas/api/                 Pruebas de la API de punta a punta
├── scripts/migrar.mjs           Aplica migraciones en Neon
├── proxy.ts                     Auth0 + protección de páginas (Next 16)
└── docs/api.md                  Referencia de la API
```

## 2. Modelo de datos

```
zonas ─┬─< ubicaciones ─┐
       │                ├─< existencias >── lotes >── productos >── categorias
       │                │        ▲
       │                └─< movimientos (historial inmutable)
usuarios ─< movimientos, auditoria
api_keys ─< movimientos
```

Decisiones clave:

- **Una sola puerta para cambiar el stock:** la función `registrar_movimiento()` valida, actualiza `existencias` y escribe el historial **en la misma transacción**. El stock y el historial no pueden desincronizarse.
- **Cadena de frío en la base de datos:** un producto congelado no puede entrar a refrigerados ni a secos (`ZONA_INCOMPATIBLE`). Recepción y despacho aceptan todo porque son zonas de paso.
- **Capacidad física:** cada posición de rack admite 1 estiba; los buffers de la estación, 2; cada muelle, 4.
- **FIFO → FEFO:** la vista `v_existencias` numera las estibas en orden de despacho (primero la que entró antes; a igual fecha, la que vence antes). El endpoint `/despacho/sugerencia` le dice al AGV qué recoger.
- **Alertas en vivo:** `v_alertas` se calcula desde el stock, así que una alerta desaparece sola cuando se corrige la causa. Vencimientos: un lote empieza a alertar **90 días (3 meses)** antes de vencer como *informativa*, pasa a *advertencia* a los 30 días y a *crítica* cuando vence. Ambos umbrales se ajustan en la tabla `configuracion` sin desplegar código.
- **Historial inmutable:** un trigger bloquea cualquier UPDATE o DELETE sobre `movimientos`. Los errores se corrigen con un AJUSTE con motivo.

## 3. Roles

| Permiso | Admin | Supervisor | Operador | Consulta | Equipo (API key) |
|---|:-:|:-:|:-:|:-:|:-:|
| Ver inventario, alertas, historial | ✓ | ✓ | ✓ | ✓ | ✓ |
| Registrar entradas, salidas, traslados | ✓ | ✓ | ✓ | | ✓ |
| Ajustes de inventario | ✓ | ✓ | | | |
| Catálogo y ubicaciones | ✓ | ✓ | | | |
| Usuarios, roles y claves de equipos | ✓ | | | | |

La identidad la da Auth0; **el rol vive en la base de datos** y se cambia desde *Administración › Usuarios y roles*. Quien entra por primera vez queda como **Consulta**, salvo los correos listados en `ADMIN_EMAILS`, que entran como **Admin**. No se puede quitar el último administrador ni degradarse a uno mismo.

## 4. Puesta en marcha

### 4.1 Neon (base de datos)

1. Crea un proyecto en [neon.tech](https://neon.tech) (región `us-east` es la más cercana a Vercel por defecto).
2. Copia la cadena **Pooled connection** → será `DATABASE_URL`.
3. *(Opcional pero recomendado)* crea una rama `desarrollo` para trabajar sin tocar producción.

### 4.2 Auth0 (ingreso)

1. *Applications › Create Application › Regular Web Application*.
2. En **Settings** configura (agrega también tu dominio de Vercel cuando lo tengas):
   - Allowed Callback URLs: `http://localhost:3000/auth/callback, https://TU-APP.vercel.app/auth/callback`
   - Allowed Logout URLs: `http://localhost:3000, https://TU-APP.vercel.app`
   - Allowed Web Origins: `http://localhost:3000, https://TU-APP.vercel.app`
3. Copia Domain, Client ID y Client Secret.
4. Recomendado: en *Authentication › Database* desactiva el registro libre (*Disable Sign Ups*) e invita a los usuarios, o conecta el Google Workspace / Microsoft de la empresa.

### 4.3 Local

```bash
cp .env.example .env.local      # completa las variables
npm install
npm run db:demo                 # crea el esquema y carga datos demo
npm run dev                     # http://localhost:3000
```

Para producción sin datos de ejemplo usa `npm run db:migrar`. Luego crea las zonas y ubicaciones reales (con SQL o con `POST /api/v1/ubicaciones`).

### 4.4 Vercel (publicación)

1. Sube el proyecto a GitHub e impórtalo en Vercel (detecta Next.js solo).
2. En *Settings › Environment Variables* agrega: `DATABASE_URL`, `AUTH0_DOMAIN`, `AUTH0_CLIENT_ID`, `AUTH0_CLIENT_SECRET`, `AUTH0_SECRET` (genera uno distinto para producción con `openssl rand -hex 32`), `APP_BASE_URL` (tu dominio de producción) y `ADMIN_EMAILS`.
3. Despliega. Verifica `https://TU-APP.vercel.app/api/v1/salud` → `{"estado":"ok"}`.
4. Opcional: instala la integración de Neon desde el Marketplace de Vercel para que cada *preview* use su propia rama de base de datos.

## 5. Conectar los equipos

1. Un admin crea una clave por equipo en *Administración › Equipos y claves* (ej. `AMR-01`, `AGV-CG-01`, `BRAZO-01`, `ESTACION-01`). La clave completa se muestra una sola vez.
2. El equipo la envía en cada petición:

```bash
curl -X POST https://TU-APP.vercel.app/api/v1/movimientos \
  -H "Authorization: Bearer ccb_xxxxxxxx" \
  -H "Content-Type: application/json" \
  -d '{"tipo":"TRASLADO","sku":"CG-MUS","lote":"L261127-A","origen":"REC-B01","destino":"CG-R04-N3-P05","cantidad":40,"estiba":"EST-90001"}'
```

Cada movimiento queda firmado con el equipo. Revocar una clave detiene al equipo de inmediato. Detalle de todos los endpoints en [`docs/api.md`](docs/api.md).

## 6. Pruebas

```bash
# Reglas de negocio en SQL (sobre una base con esquema + demo; no deja cambios)
npm run db:pruebas

# API de punta a punta (necesita psql y una base PostgreSQL desechable, recién cargada)
createdb cc_pruebas
psql cc_pruebas -f db/migrations/001_esquema.sql -f db/seed/demo.sql
PRUEBAS_DB_URL=postgresql:///cc_pruebas npm run prueba:api
```

La prueba de API recorre 32 casos: autenticación, roles, el AMR con su clave, cadena de frío, stock insuficiente, validaciones, alertas que se resuelven solas, sugerencia FIFO/FEFO, paginación, catálogo y revocación de claves.

## 7. Próximos pasos sugeridos

- Lecturas de temperatura por zona (tabla `lecturas_temperatura` + alerta si sale de rango).
- Tiempo real en el tablero (Server-Sent Events o polling cada 15 s).
- Órdenes de despacho que asignen tareas al AGV y al AMR.
- Exportar inventario e historial a Excel.
