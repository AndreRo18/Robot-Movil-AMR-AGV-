# Centro de Control · Bodegas de cadena de frío

Plataforma web para varias empresas clientes. Cada empresa tiene su bodega, su inventario por lote y ubicación, sus alertas, su historial, su equipo de personas y sus robots: el **AMR** de procesos, los **AGV** de almacenamiento, el **brazo clasificador** y la **estación de inventario**.

| Capa | Tecnología | Dónde corre |
|---|---|---|
| Base de datos | PostgreSQL 17 | Neon |
| API REST + páginas | Next.js 16 (App Router, TypeScript) | Vercel |
| Ingreso de personas | Auth0 (`@auth0/nextjs-auth0` v4) + invitaciones por correo | Auth0 |
| Ingreso de equipos | API keys por empresa (hash SHA-256) | Esta app |

## Entornos

| Servicio | Recurso |
|---|---|
| Producción | https://centro-control-bodega.vercel.app · estado: [`/api/v1/salud`](https://centro-control-bodega.vercel.app/api/v1/salud) |
| Vercel | Proyecto `centro-control-bodega` (raíz `centro-control/`, región `iad1`); cada push a `main` despliega solo |
| Neon | Proyecto `Centro Control Bodega` (AWS us-east-1, base `neondb`) |
| Auth0 | Aplicación `Centro de Control Bodega` (Regular Web Application) en el tenant `dev-qk3egsfuac48s21x` |

Las credenciales viven solo en las variables de entorno de Vercel, marcadas como sensibles; nunca en el repositorio.

---

## 1. Cómo se usa

**Asistente de bodega.** Un botón redondo abajo a la derecha, en todas las pantallas del panel, abre una mini ventana de chat para preguntar en español: dónde está un producto, qué vence pronto (con plazo y zona), qué despachar primero (FEFO), qué caducados hay, cuánto espacio libre queda y dónde guardar una estiba según su temperatura, cuánto hay de un producto, qué reponer, qué hizo un robot y qué hay en una ubicación o zona. Funciona **con IA** (Vercel AI Gateway + AI SDK, modelo `anthropic/claude-haiku-5.5`, cambiable con `ASISTENTE_MODELO`): entiende preguntas libres y de seguimiento, pero las cifras salen siempre de herramientas de solo lectura sobre la empresa activa (`lib/asistente/ia.ts`). Si la IA no está disponible (sin crédito, sin conexión) o se define `ASISTENTE_IA=off`, responde el asistente por reglas (`interpretar.ts` + `responder.ts`) y el chat lo indica. Requiere crédito de AI Gateway en el equipo de Vercel; en Vercel se autentica sola con OIDC.

**Bodegas y clientes.** Cada **bodega** es un espacio cerrado con su propio dueño (en el código se llama `empresa`): inventario, clientes, equipo y robots que ninguna otra bodega ve. Cada bodega **se registra sola**, igual que en PyxisBot: quien ingresa por primera vez y no pertenece a ninguna bodega la registra en la pantalla *Registra tu bodega* (con correo verificado); se crea con la bodega estándar y queda como administrador. Luego invita a su equipo; los invitados entran directo a la bodega que los invitó. Dentro de cada bodega, los **clientes** (*Catálogo › Clientes*) son las empresas dueñas de la mercancía, por ejemplo una bodega de lácteos que recibe productos de varias marcas. Cada producto tiene su cliente dueño, y el inventario se filtra por cliente. La base impide asignar a un producto un cliente de otra bodega. El administrador de la plataforma (correos en `ADMIN_EMAILS`) también puede crear bodegas en *Administración › Bodegas*. Opcionalmente le arma la bodega estándar (recepción, congelados, refrigerados, secos, puesto de caducados y 4 muelles) e invita a su primer administrador. Quien pertenece a varias empresas las cambia desde el selector de la barra lateral. Ninguna empresa ve los datos de otra.

**Invitaciones por correo.** En *Equipo e invitaciones* el administrador de la empresa escribe un correo y un rol. La app **envía el correo de invitación desde Gmail** con un botón para aceptar; también se puede reenviar o copiar el enlace. Si el envío no está configurado o falla, la pantalla lo indica y ofrece el enlace para compartirlo a mano. Cuando la persona ingresa con **ese mismo correo verificado**, queda agregada a la empresa sin más pasos. Sin invitación no se ve ningún dato, aunque alguien cree una cuenta en Auth0.

**Vencimientos** (días que faltan para vencer). Cada empresa fija sus días en *Ajustes de vencimiento* y **cada producto puede tener los suyos** en *Productos › Configurar*; si un producto no los tiene, usa los de la empresa:

| Días | Estado | Qué hace el sistema |
|---|---|---|
| ≤ 90 | Aviso | Alerta informativa (3 meses) |
| ≤ 30 | **FEFO** | Pasa al frente de la fila de despacho, ordenado por vencimiento |
| ≤ 7 | **Caducado** | Deja de contar como disponible, no se despacha y debe ir al **puesto de caducados**. La base bloquea cualquier traslado a racks o muelles |

Ejemplo: las alas congeladas pueden avisar a 120 días, pasar a FEFO a 60 y caducar a 15, mientras la salchicha refrigerada sigue con 90 · 30 · 7. La base exige que en cada producto se cumpla caducado < FEFO ≤ alerta.

Los caducados pendientes se ven en *Caducados* y en el tablero. El AGV los consulta en `GET /api/v1/caducados`. El botón **Trasladar al puesto de caducados** registra de una vez el traslado de todos a posiciones libres.

## 2. Estructura del proyecto

```
centro-control/
├── app/
│   ├── page.tsx                 Pantalla de ingreso
│   ├── invitacion/[token]/      Página pública de una invitación
│   ├── (panel)/                 Páginas con sesión y empresa activa
│   │   ├── tablero/             Indicadores, acciones rápidas, zonas, alertas, actividad
│   │   ├── inventario/          Por producto · por estiba en orden de despacho
│   │   ├── ubicaciones/         Mapa de racks con acciones por estiba
│   │   ├── movimientos/         Formulario guiado + historial
│   │   ├── alertas/  caducados/ productos/
│   │   └── admin/               equipo · equipos (robots) · ajustes · empresas
│   └── api/v1/                  API REST (ver docs/api.md)
├── components/                  Interfaz (Lateral, MapaRacks, FormMovimiento, …)
├── lib/
│   ├── sesion.ts                Auth0, invitaciones, empresa activa, API keys
│   ├── permisos.ts              Matriz rol → permisos
│   ├── validacion.ts            Esquemas Zod
│   └── repos/                   Consultas SQL por dominio (todas filtradas por empresa)
├── db/
│   ├── migrations/              001 esquema · 002 zona de caducados · 003 multiempresa y vencimientos · 004 vencimiento por producto · 005 clientes de la bodega
│   ├── seed/demo.sql            Dos empresas de demostración
│   └── pruebas/                 Reglas de negocio en SQL
├── pruebas/api/                 API de punta a punta
├── scripts/migrar.mjs           Aplica migraciones pendientes en Neon
└── proxy.ts                     Auth0 + protección de páginas (Next 16)
```

## 3. Modelo de datos

```
empresas ─┬─< membresias >── usuarios        (rol por empresa)
          ├─< invitaciones                    (correo + rol + token)
          ├─< zonas ─< ubicaciones ─┐
          ├─< categorias ─< productos ─< lotes ─< existencias >─┘
          ├─< movimientos (historial inmutable)
          ├─< api_keys                        (un equipo pertenece a una empresa)
          └─< configuracion                   (umbrales 90 / 30 / 7)
```

- **Una sola puerta para cambiar el stock:** `registrar_movimiento(empresa, …)` valida, actualiza `existencias` y escribe el historial en una transacción. Verifica que el lote y las ubicaciones sean de la misma empresa.
- **Reglas en la base:** cadena de frío, capacidad por posición, stock suficiente, caducados solo al puesto de caducados e historial inmutable.
- **Vistas:** `v_existencias` (estado del lote y orden de despacho), `v_stock_producto` (disponible, FEFO y caducado por producto), `v_ocupacion_zona` y `v_alertas`. Todas exponen `empresa_id`.

## 4. Roles

| Permiso | Admin | Supervisor | Operador | Consulta | Equipo (API key) |
|---|:-:|:-:|:-:|:-:|:-:|
| Ver inventario, alertas, historial | ✓ | ✓ | ✓ | ✓ | ✓ |
| Registrar entradas, salidas, traslados | ✓ | ✓ | ✓ | | ✓ |
| Ajustes de inventario | ✓ | ✓ | | | |
| Catálogo y ubicaciones | ✓ | ✓ | | | |
| Equipo, invitaciones, claves y umbrales | ✓ | | | | |

El **administrador de la plataforma** entra a todas las empresas como admin y es el único que crea o suspende empresas. Ese rol solo se otorga con un correo verificado que esté en `ADMIN_EMAILS`. Una empresa siempre conserva al menos un administrador.

## 5. Puesta en marcha local

```bash
cp .env.example .env.local      # completa las variables
npm install
npm run db:demo                 # migraciones 001–003 + datos demo
npm run dev                     # http://localhost:3000
```

En producción usa `npm run db:migrar`: aplica solo las migraciones pendientes y las registra en `_migraciones`.

**Correo de invitaciones (Gmail).** Activa la verificación en 2 pasos en la cuenta de Google que enviará los correos y crea una *contraseña de aplicación* (Cuenta de Google › Seguridad › Contraseñas de aplicaciones). Luego define `SMTP_USUARIO` (el Gmail) y `SMTP_CLAVE` (la contraseña de 16 letras) en Vercel y vuelve a desplegar. En *Equipo e invitaciones* aparece el estado y el botón **Enviarme un correo de prueba**. Gmail permite unos 500 envíos al día.

## 6. Pruebas

```bash
npm run db:pruebas              # 20 pruebas de reglas de negocio (no dejan cambios)

createdb cc_pruebas
for f in db/migrations/*.sql db/seed/demo.sql; do psql cc_pruebas -f "$f"; done
PRUEBAS_DB_URL=postgresql:///cc_pruebas npm run prueba:api   # 97 pruebas de API (incluye el asistente)
```

GitHub Actions corre ambas en cada cambio de `centro-control/`.

## 7. Conectar los robots

Un admin crea una clave por equipo en *Robots y claves*. La clave queda atada a la empresa activa. El equipo la envía en cada petición:

```bash
curl -X POST https://centro-control-bodega.vercel.app/api/v1/movimientos \
  -H "Authorization: Bearer ccb_xxxxxxxx" -H "Content-Type: application/json" \
  -d '{"tipo":"TRASLADO","sku":"CG-MUS","lote":"L261127-A","origen":"REC-B01","destino":"CG-R04-N3-P05","cantidad":40,"estiba":"EST-90001"}'
```

Referencia completa: [`docs/api.md`](docs/api.md).

## 8. Próximos pasos sugeridos

- Pasar el envío de correos a un dominio propio (por ejemplo con Resend) cuando la empresa lo tenga.
- Lecturas de temperatura por zona.
- Tablero en tiempo real.
- Órdenes de despacho con tareas para el AGV y el AMR.
- Exportación a Excel.
