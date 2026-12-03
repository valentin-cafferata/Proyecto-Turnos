# Proyecto Turnos

API REST para gestionar clases y reservas de un centro (peluquería, yoga, spinning, etc.). Proyecto de aprendizaje construido paso a paso con Express 5 y MySQL.

## Stack

- **Node.js** 24 (probado con esa versión; alcanza con 20+)
- **Express** 5
- **MySQL** 8.4 (vía Docker)
- **mysql2** para las consultas
- **bcryptjs** y **jsonwebtoken** para el login con JWT
- **node:test** + **supertest** para los tests
- **React** 19 + **Vite** 8 + **Tailwind CSS** 4 para el front (carpeta `frontend/`)

## Requisitos

- Node.js 20 o superior
- Docker Desktop

## Puesta en marcha

1. Clonar el repo e instalar dependencias:

   ```bash
   git clone https://github.com/valentin-cafferata/Proyecto-Turnos.git
   cd Proyecto-Turnos
   npm install
   ```

2. Crear el archivo de variables de entorno:

   ```bash
   cp .env.example .env
   ```

   Completá `DB_PASSWORD` con la contraseña que quieras para tu MySQL local y cambiá `JWT_SECRET` por un valor random.

3. Levantar MySQL:

   ```bash
   docker compose up -d
   ```

   La primera vez puede tardar unos segundos en aceptar conexiones.

4. Aplicar el schema (crea las tablas y los datos de ejemplo):

   ```bash
   docker exec -i turnos-mysql mysql -uroot -pTU_PASSWORD Proyecto_Turnos < database/schema.sql
   ```

   Reemplazá `TU_PASSWORD` por el valor de `DB_PASSWORD`. Si usás PowerShell (no soporta `<`), el equivalente es:

   ```powershell
   Get-Content database/schema.sql -Raw | docker exec -i turnos-mysql mysql -uroot -pTU_PASSWORD Proyecto_Turnos
   ```

5. Levantar la API:

   ```bash
   npm run dev
   ```

   Queda en `http://localhost:3000`.

## Variables de entorno

| Variable | Descripción | Ejemplo |
|---|---|---|
| `PORT` | Puerto del servidor | `3000` |
| `DB_HOST` | Host de MySQL | `localhost` |
| `DB_PORT` | Puerto de MySQL | `3306` |
| `DB_USER` | Usuario de MySQL | `root` |
| `DB_PASSWORD` | Contraseña de MySQL | `cambiame` |
| `DB_NAME` | Nombre de la base | `Proyecto_Turnos` |
| `JWT_SECRET` | Clave para firmar los tokens | `cambiame` |

El `.env` real no se versiona. El repo incluye `.env.example` con los valores de referencia.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Levanta el server con nodemon (recarga automática) |
| `npm start` | Levanta el server sin recarga |
| `npm test` | Corre los tests de integración |
| `npm run test:watch` | Igual que `npm test`, re-ejecutando al guardar |

## Frontend

El front vive en `frontend/` (React + Vite + Tailwind). En **otra** terminal, con el backend corriendo:

```bash
cd frontend
npm install
npm run dev
```

Queda en `http://localhost:5173`. El backend ya habilita CORS para ese origen (`src/app.js`), así que el navegador puede leer las respuestas de `http://localhost:3000`.

## Endpoints

### General

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/` | Healthcheck |

### Auth

| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/auth/register` | Registra un usuario (`username`, `password`) |
| `POST` | `/auth/login` | Devuelve `{ token, user }` |
| `GET` | `/auth/me` | Devuelve el usuario logueado |

Las rutas protegidas esperan el header `Authorization: Bearer <token>`. El token dura 1 hora.

### Clases

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/classes` | Lista todas las clases |
| `GET` | `/classes/:id` | Devuelve una clase |
| `POST` | `/classes` | Crea una clase |
| `PATCH` | `/classes/:id` | Actualiza parcialmente una clase |
| `DELETE` | `/classes/:id` | Elimina una clase (y sus reservas en cascada) |

Al crear, `name`, `instructor` y `schedule` son obligatorios. `maxCapacity` default `10` y `active` default `true`.

### Reservas

Todas las rutas de reservas requieren `Authorization: Bearer <token>`.

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/reservations` | Lista las reservas del usuario logueado |
| `GET` | `/reservations/:id` | Devuelve una reserva propia |
| `POST` | `/reservations` | Crea una reserva a nombre del usuario logueado |
| `PATCH` | `/reservations/:id` | Actualiza parcialmente una reserva propia |
| `DELETE` | `/reservations/:id` | Elimina una reserva propia |

Reglas de negocio:

- `date` debe tener formato `YYYY-MM-DD`.
- `status` solo puede ser `confirmed` o `cancelled` (default `confirmed`).
- Al crear, la clase debe existir y estar activa.
- El cupo se controla contando las reservas `confirmed` de esa clase (de todos los usuarios).
- `PATCH` no revalida el cupo (decisión actual del proyecto).
- El dueño de la reserva sale del token, nunca del body: un `userId` enviado se ignora.
- Las reservas de otro usuario responden `404` (no `403`) para no revelar que existen.

### Ejemplo

```bash
# 1. Registrarse y loguearse para obtener el token
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"valen","password":"123456"}'

# 2. Crear una clase
curl -X POST http://localhost:3000/classes \
  -H "Content-Type: application/json" \
  -d '{"name":"Yoga","instructor":"María","schedule":"Martes 19:00","maxCapacity":6}'

# 3. Reservar (con el token del login)
curl -X POST http://localhost:3000/reservations \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"classId":1,"clientName":"Valen","date":"2026-12-10"}'
```

## Estructura

```
src/
  app.js                 # arma la app Express y exporta `app`
  server.js              # entrypoint: hace app.listen()
  config/db.js           # pool de MySQL
  controllers/           # lógica de auth, clases y reservas
  middlewares/           # authenticate (JWT)
  routes/                # mapeo de rutas a controllers
database/
  schema.sql             # tablas y datos de ejemplo
test/
  app.test.js
  auth.test.js
  classes.test.js
  reservations.test.js
  helpers/
    db.js                # resetDb() y closeDb()
    fixtures.js          # createUser(), tokenFor(), createClass() y createReservation()
frontend/
  src/                   # React + Tailwind
  vite.config.js         # plugin de React y de Tailwind
```

## Tests

Los tests son de integración: usan la app real con `supertest` y una base MySQL separada.

1. Crear la base de test:

   ```bash
   docker exec -i turnos-mysql mysql -uroot -pTU_PASSWORD -e "CREATE DATABASE IF NOT EXISTS Proyecto_Turnos_test;"
   docker exec -i turnos-mysql mysql -uroot -pTU_PASSWORD Proyecto_Turnos_test < database/schema.sql
   ```

2. Crear `.env.test` a partir del ejemplo:

   ```bash
   cp .env.test.example .env.test
   ```

   Sobreescribe `DB_NAME` y `JWT_SECRET`; el resto de las variables sale del `.env`.

3. Correr:

   ```bash
   npm test
   ```

Cada test arranca con las tablas vacías (`resetDb()` hace `TRUNCATE`). Como seguridad, los helpers abortan si `DB_NAME` no termina en `_test`, así que los tests nunca tocan la base de desarrollo.

## Roadmap

- [x] CRUD de clases y reservas sobre MySQL
- [x] Validaciones y manejo central de errores
- [x] Tests de integración
- [x] Login con JWT
- [x] Reservas asociadas a cada usuario (Etapa 3)
- [ ] Frontend
- [ ] Deploy
