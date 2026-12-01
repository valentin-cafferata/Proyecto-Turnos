# AGENTS.md

API REST de gestión de turnos (clases y reservas) con Express 5. Código, mensajes de respuesta y comentarios en español. ESM (`"type": "module"`), sin TypeScript ni linter.

## Comandos

- `npm run dev` — levanta el servidor con nodemon en `http://localhost:3000` (o el `PORT` del `.env`).
- `npm start` — levanta el servidor sin recarga automática (`node src/server.js`).
- `npm test` — corre los tests de integración con `node --env-file=.env.test --test --test-concurrency=1 "test/**/*.test.js"`. Requiere Docker/MySQL arriba y la base `Proyecto_Turnos_test` creada con `database/schema.sql`.
- `npm run test:watch` — igual que `npm test` pero re-ejecuta al guardar.
- No hay lint/format/typecheck. Verificar un cambio = levantar el server y probar los endpoints (`GET /` responde un healthcheck).

## Estado actual (no asumir lo contrario)

- Los dos controllers ya usan MySQL a través de `pool` (`src/config/db.js`: `createPool` de `mysql2/promise`, lee `DB_*` del `.env`, `dateStrings: true`). No quedan datos en memoria.
- `docker-compose.yml` levanta MySQL 8.4 leyendo `DB_PORT`, `DB_PASSWORD` y `DB_NAME` del `.env`. Requiere Docker Desktop corriendo y **no** monta `database/schema.sql`: hay que aplicarlo a mano.
- El server local puede estar corriendo con `node src/server.js` (sin recarga automática): reiniciarlo para que tome cambios.
- `src/app.js` exporta `app` (sin `listen`) para poder importarlo desde los tests con `supertest`; `src/server.js` es el que hace `listen`. No volver a poner `listen` en `app.js`.
- Tests: `test/app.test.js`, `test/clases.test.js`, `test/reservas.test.js` (integración con `node:test` + `supertest`). `test/helpers/db.js` expone `resetDb` (TRUNCATE de `reservas`, `clases` y `usuarios`) y `closeDb`; `test/helpers/fixtures.js` expone `createClass` y `createReservation`. `resetDb` aborta si `DB_NAME` no termina en `_test`.
- `.env.test` (ignorado por Git) solo sobreescribe `DB_NAME=Proyecto_Turnos_test`; el resto de `DB_*` sale del `.env`. `.env.test.example` está versionado.
- `database/schema.sql` ya define `usuarios` (con `password_hash`) y `reservas.usuario_id` (`NOT NULL`, FK a `usuarios`). El login/JWT **todavía no está implementado**: hasta terminarlo, los tests de reservas fallan porque los fixtures no crean usuarios.
- Auth en progreso (escrito por el dueño, incompleto): `src/controllers/auth.controller.js` (no compila: `const registrar;`) y `src/routes/auth.routes.js` (solo importa `Router`). `middlewares/auth.middleware.js` en la raíz está vacío y debería ir en `src/middlewares/`. `src/app.js` todavía no monta `/auth`.

## Arquitectura

- `src/server.js` es el entrypoint (hace `listen`); `src/app.js` arma la app Express (middlewares, `/clases`, `/reservas`, 404 y error) y exporta `app`.
- `src/routes/*.routes.js` solo mapean CRUD REST a los controllers. Los updates usan `PATCH` (actualización parcial).
- `reservas.controller.js` valida la clase con un `SELECT` a `clases` (existe y está activa) y cuenta cupos con `COUNT(*)`; no importa nada de `clases.controller.js`.
- Los controllers no usan `try/catch`: los errores esperados se responden explícitamente (400/404) y los inesperados los captura el middleware central de `app.js` (Express 5 reenvía los rechazos async), que loguea y devuelve un 500 genérico. También hay middleware 404 JSON después de las rutas.
- Los ids los genera MySQL (`AUTO_INCREMENT`); usar `result.insertId`.

## Reglas de negocio

- Estados de reserva válidos: `confirmada` | `cancelada`; `fecha` debe ser `YYYY-MM-DD`. Ambos se validan antes del SQL y devuelven 400.
- El cupo se valida solo en `createReservation`, contando reservas `confirmada`; `updateReservation` no revalida cupo.
- Defaults al crear clase: `cupoMaximo = 10`, `activo = true`.

## Convenciones

- Identificadores internos (variables y funciones) en inglés; el contrato de la API queda en español: rutas (`/clases`, `/reservas`), claves JSON (`cupoMaximo`, `claseId`, `nombreCliente`), columnas SQL (`cupo_maximo`, `clase_id`, `nombre_cliente`) y mensajes de respuesta. El schema SQL usa snake_case: mapear explícitamente al conectar la DB.
- Ramas existentes: `main`, `desarrollo`, `valen`, `gabi`. El trabajo actual está en `valen`.

## Flujo de trabajo

- El dueño del repo pide que le preguntes **antes** de modificar archivos. `AGENTS.md` es la excepción: se puede actualizar sin preguntar.
