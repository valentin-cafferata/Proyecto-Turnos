# AGENTS.md

API REST de gestión de turnos (clases y reservas) con Express 5. Identificadores, archivos, rutas, claves JSON y schema en inglés; mensajes de respuesta y comentarios en español. ESM (`"type": "module"`), sin TypeScript ni linter.

## Comandos

- `npm run dev` — levanta el servidor con nodemon en `http://localhost:3000` (o el `PORT` del `.env`).
- `npm start` — levanta el servidor sin recarga automática (`node src/server.js`).
- `npm test` — corre los tests de integración con `node --env-file=.env.test --test --test-concurrency=1 "test/**/*.test.js"`. Requiere Docker/MySQL arriba y la base `Proyecto_Turnos_test` creada con `database/schema.sql`.
- `npm run test:watch` — igual que `npm test` pero re-ejecuta al guardar.
- No hay lint/format/typecheck. Verificar un cambio = levantar el server y probar los endpoints (`GET /` responde un healthcheck).

## Estado actual (no asumir lo contrario)

- Los dos controllers usan MySQL a través de `pool` (`src/config/db.js`: `createPool` de `mysql2/promise`, lee `DB_*` del `.env`, `dateStrings: true`). No quedan datos en memoria.
- `docker-compose.yml` levanta MySQL 8.4 leyendo `DB_PORT`, `DB_PASSWORD` y `DB_NAME` del `.env`. Requiere Docker Desktop corriendo y **no** monta `database/schema.sql`: hay que aplicarlo a mano.
- El server local puede estar corriendo con `node src/server.js` (sin recarga automática): reiniciarlo para que tome cambios.
- `src/app.js` exporta `app` (sin `listen`) para poder importarlo desde los tests con `supertest`; `src/server.js` es el que hace `listen`. No volver a poner `listen` en `app.js`.
- Tests: `test/app.test.js`, `test/auth.test.js`, `test/classes.test.js`, `test/reservations.test.js` (integración con `node:test` + `supertest`). `test/helpers/db.js` expone `resetDb` (TRUNCATE de `reservations`, `classes` y `users`) y `closeDb`; `test/helpers/fixtures.js` expone `createUser`, `tokenFor` (firma un JWT sin pasar por login), `authHeader` (header `Bearer` listo para `.set()`), `createClass` y `createReservation`. `resetDb` aborta si `DB_NAME` no termina en `_test`.
- `.env.test` (ignorado por Git) sobreescribe `DB_NAME=Proyecto_Turnos_test` y `JWT_SECRET`; el resto de `DB_*` sale del `.env`. `.env.test.example` está versionado.
- `database/schema.sql` define `users` (`username`, `password_hash`), `classes` y `reservations` (`user_id` `NOT NULL`, FK a `users`). Auth y reservas por usuario están implementados y testeados: las rutas de reservas pasan por `authenticate` y el controller filtra siempre por `req.user.id`.
- Auth: `src/controllers/auth.controller.js` (register/login/me con `bcryptjs` + `jsonwebtoken`), `src/routes/auth.routes.js` y `src/middlewares/auth.middleware.js` (`authenticate`, setea `req.user`), montado en `src/app.js`. `test/auth.test.js` cubre los flujos y errores (incluido token expirado y usuario borrado).

## Arquitectura

- `src/server.js` es el entrypoint (hace `listen`); `src/app.js` arma la app Express (middlewares, `/auth`, `/classes`, `/reservations`, 404 y error) y exporta `app`.
- `src/routes/*.routes.js` solo mapean CRUD REST a los controllers. Los updates usan `PATCH` (actualización parcial).
- `reservations.controller.js` valida la clase con un `SELECT` a `classes` (existe y está activa) y cuenta cupos con `COUNT(*)`; no importa nada de `classes.controller.js`. `reservations.routes.js` aplica `router.use(authenticate)` y todas las consultas filtran por `req.user.id`; el `user_id` de una reserva nueva sale del token, no del body.
- Los controllers no usan `try/catch`: los errores esperados se responden explícitamente (400/404) y los inesperados los captura el middleware central de `app.js` (Express 5 reenvía los rechazos async), que loguea y devuelve un 500 genérico. También hay middleware 404 JSON después de las rutas.
- Los ids los genera MySQL (`AUTO_INCREMENT`); usar `result.insertId`.

## Reglas de negocio

- Estados de reserva válidos: `confirmed` | `cancelled`; `date` debe ser `YYYY-MM-DD`. Ambos se validan antes del SQL y devuelven 400.
- El cupo se valida solo en `createReservation`, contando reservas `confirmed`; `updateReservation` no revalida cupo.
- Cada usuario solo ve y modifica sus reservas. Las de otro usuario responden 404 (no 403, para no revelar que existen). El `userId` enviado en el body se ignora.
- Defaults al crear clase: `maxCapacity = 10`, `active = true`.

## Convenciones

- Identificadores, archivos, rutas, claves JSON y schema SQL en inglés (`maxCapacity`, `classId`, `clientName`, `max_capacity`, `class_id`, `client_name`). Los mensajes de respuesta y los comentarios van en español. Mapear explícitamente snake_case de SQL a camelCase de la API.
- Ramas existentes: `main`, `desarrollo`, `valen`, `gabi`. El trabajo actual está en `valen`.

## Flujo de trabajo

- El dueño del repo pide que le preguntes **antes** de modificar archivos. `AGENTS.md` es la excepción: se puede actualizar sin preguntar.
