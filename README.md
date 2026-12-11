# StudentScope MJ - Backend

API REST de StudentScope MJ, plataforma de gestión educativa.

Hecho por María José Montepeque Zet.

Repositorios del proyecto:

* Frontend: `studentscope-mj-frontend`.
* Backend: `studentscope-mj-backend` (este repositorio).

---

## Estado actual

La API gestiona **cuentas de usuario** y la **API de estudiantes y cursos** sobre PostgreSQL: listado con búsqueda, filtros y paginación en el servidor, alta, edición y baja solo para administradores, catálogo de cursos con inscritos reales, resumen para el dashboard y reportes.

Las cuentas: registro, inicio y cierre de sesión, perfil propio y administración de cuentas (editar, eliminar, promover y degradar administradores). Los datos viven en PostgreSQL y la sesión se guarda en una cookie segura. 
---

## Requisitos

* Node.js 22 o superior.
* PostgreSQL 16 o superior.
* Docker (opcional, para construir la imagen).

---

## Uso

### Opción A: base de datos de desarrollo del proyecto (recomendada)

No necesitas conocer ninguna contraseña. El proyecto crea su propio PostgreSQL de desarrollo en la carpeta `.postgres-dev` (ignorada por Git), que escucha solo en `127.0.0.1:5433` y no usa contraseña.

```bash
npm install
npm run db:iniciar
npm run env:preparar
npm run start:local
```

1. `npm run db:iniciar` crea la base la primera vez, la enciende y crea `studentscope_mj`. Hay que encenderla cada vez que reinicies el equipo.
2. `npm run env:preparar` crea o completa el archivo `.env`: genera `JWT_SECRET` y `ADMIN_PASSWORD` al azar y rellena los datos de la base. No cambia ningún valor que ya hayas puesto y no muestra secretos.
3. Abre `.env`, escribe tu correo en `ADMIN_EMAIL` y consulta ahí la contraseña generada del administrador (puedes cambiarla por otra de al menos 8 caracteres, con letras y números).
4. `npm run start:local` inicia la API.

Esta base es solo para desarrollo: no tiene contraseña, así que no la uses para nada que importe. Para apagarla: `npm run db:detener`.

### Opción B: tu propio PostgreSQL

1. Crea una base de datos vacía, por ejemplo: `psql -U postgres -c "CREATE DATABASE studentscope_mj;"` (pedirá la contraseña de tu usuario de PostgreSQL).
2. Copia `.env.example` a `.env` y completa los valores (ver más abajo). El archivo `.env` no existe en el repositorio a propósito: está en `.gitignore` y nunca se sube.
3. Genera el secreto de sesión con `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` y pégalo en `JWT_SECRET`.
4. Inicia con `npm run start:local`.

En ambos casos, al arrancar la API aplica las migraciones pendientes y crea el administrador inicial si corresponde.

Node no lee el `.env` por sí solo: los scripts `start:local` y `dev` lo cargan con `--env-file=.env`. En el servidor y en Docker las variables llegan desde Docker Compose, por eso `npm start` no carga ningún archivo.

| Comando | Descripción |
| :--- | :--- |
| `npm start` | Inicia el servidor con las variables que ya existan en el entorno (producción y Docker). |
| `npm run start:local` | Inicia el servidor cargando el archivo `.env`. |
| `npm run dev` | Igual que el anterior, y lo reinicia al guardar cambios. |
| `npm run db:iniciar` | Crea (si no existe) y enciende la base de datos de desarrollo del proyecto. |
| `npm run db:detener` | Apaga la base de datos de desarrollo. |
| `npm run db:estado` | Indica si la base de desarrollo está encendida. |
| `npm run db:sembrar` | Aplica las migraciones y carga los estudiantes de ejemplo si la tabla está vacía. |
| `npm run env:preparar` | Crea o completa `.env` con valores generados, sin pisar los que ya existan. |
| `npm test` | Ejecuta las pruebas (sin base de datos se omiten las de PostgreSQL). |
| `npm run test:pg` | Ejecuta todas las pruebas, incluidas las de PostgreSQL, contra la base `studentscope_test` de desarrollo. |

---

## Variables de entorno

| Variable | Obligatoria | Descripción |
| :--- | :--- | :--- |
| `DATABASE_URL` | Sí* | Cadena de conexión a PostgreSQL. |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Sí* | Alternativa a `DATABASE_URL`, que tiene prioridad. |
| `JWT_SECRET` | Sí | Secreto para firmar la sesión. Mínimo 32 caracteres. La API no arranca sin él. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | No | Si no existe ningún administrador, se crea uno con estos datos al iniciar. Si ya existe una cuenta con ese correo, se promueve. |
| `DEMO_HABILITADA` | No | Con `true` se activa la demo pública: cuenta `demo`, entrada sin credenciales y restauración periódica de los estudiantes. Por defecto `false`. |
| `DEMO_REINICIO_MINUTOS` | No | Cada cuántos minutos se restauran los estudiantes de ejemplo. Por defecto 60, mínimo 5. |
| `DEMO_MAX_ESTUDIANTES` | No | Tope de estudiantes que puede crear la cuenta de demo. Por defecto 100. |
| `RIESGO_URL` | No | Dirección del servicio de riesgo de abandono (por ejemplo `http://riesgo:8000`). Sin ella, `GET /api/estudiantes/:id/riesgo` responde `503`. |
| `SEMBRAR_EJEMPLO` | No | Con `true`, al iniciar carga 35 estudiantes de ejemplo si la tabla de estudiantes está vacía. Por defecto `false`. |
| `REGISTRO_ABIERTO` | No | Con `false`, nadie crea su propia cuenta: las crea un administrador. Por defecto `true`. |
| `CABECERA_IP_CLIENTE` | No | Cabecera con la IP real del visitante detrás de un proxy (en Cloudflare, `cf-connecting-ip`). Úsala solo si el proxy la fija siempre y el puerto de la API no es accesible directamente. Sin ella no se aplica el límite por IP (detrás de un proxy sería el mismo para todos) y quedan los límites por correo. |
| `LOGIN_MAX_POR_IP` | No | Inicios de sesión fallidos permitidos por IP cada 15 minutos. Por defecto `30`. |
| `LOGIN_MAX_POR_CUENTA` | No | Fallos permitidos por correo desde cualquier IP cada 15 minutos. Por defecto `50`. |
| `PORT` | No | Puerto de la API. Por defecto `3100`. |
| `NODE_ENV` | No | Con `production` la cookie de sesión lleva el atributo `Secure`. |
| `SESION_HORAS` | No | Duración de la sesión. Por defecto `8`. |
| `BCRYPT_COSTE` | No | Coste del hash de contraseñas. Por defecto `12`. |

\* Basta con una de las dos formas de configurar la base de datos. El archivo `.env` real nunca se sube al repositorio.

---

## Problemas frecuentes al iniciar

Si la API no arranca, el mensaje indica la causa y qué revisar. Los más comunes:

| Mensaje | Causa | Solución |
| :--- | :--- | :--- |
| `la autentificación password falló para el usuario "..."` | `DB_USER` o `DB_PASSWORD` no coinciden con tu PostgreSQL. Con los valores de ejemplo de `.env.example` aparece este error. | Pon en `.env` el usuario y la contraseña reales. Si la contraseña tiene caracteres especiales, usa `DB_PASSWORD` en lugar de `DATABASE_URL`. |
| `ECONNREFUSED` | PostgreSQL no está en ejecución, o el host o el puerto son incorrectos. | Inicia PostgreSQL y revisa `DB_HOST` y `DB_PORT`. |
| `la base de datos "..." no existe` | Falta crear la base. | `CREATE DATABASE studentscope_mj;` |
| `JWT_SECRET debe tener al menos 32 caracteres` | Falta el secreto de sesión. | Genera uno como se explica arriba. |

---

## Modelo de datos

Las migraciones están en `src/db/migraciones/` y se aplican solas al iniciar, cada una una sola vez y dentro de una transacción.

| Tabla | Contenido y reglas |
| :--- | :--- |
| `usuarios` | Cuentas. Correo único sin distinguir mayúsculas y rol `usuario` o `administrador`. |
| `planes` | Los planes de la academia y su precio. Se instalan tres de ejemplo (Básico 29.99, Estándar 59.99 y Premium 99.99) y el administrador los cambia desde la API. El precio se lee de aquí; no se guarda en cada estudiante, así que nunca puede contradecir al plan. |
| `cursos` | Catálogo de la academia: categoría libre, nivel, semanas, plan, instructor y descripción. Nombre único. Se instalan 30 cursos de ejemplo que el administrador puede editar o reemplazar. |
| `estudiantes` | Nombre, apellido, correo único sin distinguir mayúsculas, ciudad, curso, plan, progreso, fecha de inscripción y estado. |

La propia base impone las reglas, además de la API:

* El progreso va de 0 a 100 y la fecha de inscripción no puede ser anterior al 2023-01-01. Que no sea futura lo valida la API, porque una restricción de la base no puede depender de la fecha actual.
* Nombre, apellido y ciudad no pueden estar vacíos.
* El plan y el curso de un estudiante deben existir.
* Un curso con estudiantes no se puede eliminar, ni un plan con cursos o estudiantes (`ON DELETE RESTRICT`).
* Renombrar un plan actualiza solo sus cursos y estudiantes (`ON UPDATE CASCADE`).

### Datos de ejemplo

Los planes y los cursos forman parte de la migración. Los **35 estudiantes de ejemplo** (`src/db/datos/estudiantes-ejemplo.json`) se cargan con `SEMBRAR_EJEMPLO=true` al iniciar o con `npm run db:sembrar`. La carga es idempotente: si ya hay estudiantes no hace nada, se ejecuta dentro de una transacción (si falla no queda nada a medias) y usa un bloqueo para que dos instancias a la vez no dupliquen los datos.

---

## Cuentas y roles

Hay dos roles que se pueden asignar, `usuario` y `administrador`, y un tercero interno, `demo`, que solo existe si la demo está activada (ver más abajo).

* Cualquiera puede registrarse; la cuenta nueva siempre es `usuario`. El rol no se puede elegir al registrarse ni desde el perfil.
* Solo un administrador puede ver, editar, eliminar y cambiar el rol de las cuentas.
* Siempre debe quedar al menos un administrador: no se puede degradar ni eliminar al último.
* Un administrador no puede eliminar su propia cuenta.
* Los permisos se leen de la base de datos en cada petición: al promover o degradar a alguien el cambio es inmediato, y al eliminar una cuenta su sesión deja de valer.

### Seguridad

* Las contraseñas se guardan con bcrypt; nunca en texto plano. Deben tener entre 8 y 72 caracteres, con letras y números.
* La sesión es un JWT firmado (HS256) en una cookie `HttpOnly` y `SameSite=Strict`, con `Secure` en producción. El navegador no puede leerla desde JavaScript.
* Las peticiones que cambian datos se rechazan si el encabezado `Origin` no coincide con el sitio.
* El inicio de sesión responde igual con un correo inexistente que con una contraseña incorrecta, y limita los intentos fallidos durante 15 minutos: 10 por combinación de correo e IP, 30 por IP y 50 por correo desde cualquier IP. Estos límites se guardan en memoria del proceso.
* Las respuestas de la API no se guardan en caché y los errores inesperados no revelan detalles internos.

## Demo pública

Pensada para incrustar la aplicación en un portafolio sin pedir registro. Se activa con `DEMO_HABILITADA=true`; apagada, `POST /api/auth/demo` responde `404`.

* **Cuenta `demo`:** se crea al arrancar con la contraseña reemplazada por un valor aleatorio que nadie conoce, así que solo se entra por `POST /api/auth/demo`. Si alguien había registrado antes ese correo, pierde su contraseña. La sesión dura 2 horas.
* **Qué puede hacer:** ver el panel y los reportes, y crear, editar y eliminar estudiantes. Al crear tiene un tope (`DEMO_MAX_ESTUDIANTES`) para que no se llene la base.
* **Qué no puede hacer:** ver, editar o eliminar cuentas, ni cambiar su nombre, avatar o contraseña. Un administrador tampoco puede asignar el rol `demo`.
* **Reinicio:** cada `DEMO_REINICIO_MINUTOS` minutos la tabla de estudiantes se vacía y se vuelve a cargar con los 35 de ejemplo (los identificadores vuelven a empezar en 1), en una transacción y con bloqueo. Las cuentas no se tocan.
* **Aviso:** con la demo activa se pierde cualquier estudiante que se agregue de verdad. Úsala solo en un despliegue cuyos datos sean de demostración.

---

## Endpoints

| Método | Ruta | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| GET | `/api/health` | Público | Estado de la API y de la base de datos (`200` o `503`). |
| GET | `/api/config` | Público | Si el registro está abierto y si hay demo. |
| POST | `/api/auth/registro` | Público | Crea una cuenta con rol `usuario` e inicia sesión. |
| POST | `/api/auth/login` | Público | Inicia sesión. |
| POST | `/api/auth/logout` | Público | Cierra la sesión. |
| POST | `/api/auth/demo` | Pública | Abre una sesión de demo de 2 horas, sin credenciales. Responde `404` si la demo está apagada. |
| GET | `/api/auth/yo` | Sesión | Datos de la cuenta actual. |
| PATCH | `/api/auth/yo` | Sesión | Cambia el nombre, el avatar o la contraseña (exige la actual). |
| GET | `/api/estudiantes` | Administrador | Lista con búsqueda, filtros y paginación (ver abajo). |
| GET | `/api/estudiantes/:id` | Administrador | Detalle de un estudiante. |
| POST | `/api/estudiantes` | Administrador | Crea un estudiante (`201`). |
| PATCH | `/api/estudiantes/:id` | Administrador | Edita solo los campos enviados. |
| DELETE | `/api/estudiantes/:id` | Administrador | Elimina un estudiante (`204`). |
| GET | `/api/estudiantes/:id/riesgo` | Administrador | Estimación del riesgo de abandono de un estudiante, calculada por el [servicio de riesgo](servicios/riesgo-abandono/README.md). Responde `503` si no está configurado y `502` si no responde. |
| GET | `/api/cursos` | Sesión | Catálogo de cursos con el número real de inscritos. |
| POST, PATCH, DELETE | `/api/cursos`, `/api/cursos/:id` | Administrador | Crea, edita o borra cursos del catálogo. |
| GET | `/api/planes` | Sesión | Planes con su precio y cuántos cursos y estudiantes usan cada uno. |
| POST, PATCH, DELETE | `/api/planes`, `/api/planes/:nombre` | Administrador | Crea, renombra, cambia el precio o borra planes. |
| GET | `/api/resumen` | Sesión | Totales, activos, progreso promedio y estudiantes por ciudad. Solo números agregados, sin datos personales. |
| GET | `/api/reportes` | Administrador | Ingresos, completados, retención, estudiantes por plan, rangos de progreso y Top 10. |
| GET | `/api/usuarios` | Administrador | Lista las cuentas. |
| POST | `/api/usuarios` | Administrador | Crea una cuenta, como usuario o administrador. |
| PATCH | `/api/usuarios/:id` | Administrador | Edita nombre, correo, rol o restablece la contraseña. |
| DELETE | `/api/usuarios/:id` | Administrador | Elimina una cuenta. |

Los errores responden `{ "error": "mensaje", "codigo": "CODIGO" }` y, cuando se puede, `campos` con el detalle por campo.

La referencia de cada endpoint (campos, reglas, respuestas y todos los códigos de error) está en [`docs/api.md`](docs/api.md).

### Colección de Postman

En `docs/postman/` hay una colección con casos felices y de error de cada endpoint, y un entorno `Local`.

1. En Postman, **Import** y elige los dos archivos de `docs/postman/`.
2. Elige el entorno **StudentScope MJ - Local** y, si vas a probar la carpeta **Administrador**, completa `adminEmail` y `adminPassword` con una cuenta administradora de tu base local.
3. Con la API en marcha (`npm run start:local`), pulsa **Run** sobre la colección. Las carpetas se ejecutan en orden y cada petición trae sus propias comprobaciones.

Postman guarda la cookie de sesión sola, y un script de la colección agrega el encabezado `Origin` que la API exige en las peticiones que cambian datos. Sin Postman de escritorio, la misma colección corre en consola con `npx newman run docs/postman/StudentScope-MJ.postman_collection.json -e docs/postman/Local.postman_environment.json --env-var adminEmail=... --env-var adminPassword=...`.

---

## Estudiantes y cursos

Todo lo que contiene datos personales de estudiantes es **solo para administradores**: el servidor responde `403` a un usuario normal y `401` sin sesión, sin llegar a consultar la base de datos. Un usuario normal solo puede ver el catálogo de cursos y el resumen agregado.

### Listado: `GET /api/estudiantes`

| Parámetro | Descripción |
| :--- | :--- |
| `buscar` | Texto en nombre, apellido, nombre completo o correo, sin distinguir mayúsculas. Los comodines `%` y `_` se buscan como texto. |
| `ciudad`, `plan` | Coincidencia exacta. Un plan que no existe devuelve la lista vacía. |
| `curso` | Identificador del curso (el de `/api/cursos`). |
| `estado` | `activo` o `inactivo`. |
| `pagina`, `limite` | Página (desde 1) y tamaño (por defecto 12, máximo 100). |

La respuesta incluye `estudiantes`, `total`, `pagina`, `limite` y `paginas`. Los estudiantes se ordenan por `id`.

### Alta y edición

Campos: `nombre`, `apellido`, `email`, `ciudad`, `cursoId`, `plan`, `progreso`, `fechaInscripcion` y `activo` (verdadero por defecto). Reglas:

* Nombre y apellido de hasta 100 caracteres, ciudad de hasta 60, correo válido y único sin distinguir mayúsculas.
* `progreso` entero de 0 a 100, enviado como número.
* `fechaInscripcion` real, desde 2023-01-01 hasta hoy. Se tolera un día más para no rechazar a quien registre desde un huso horario por delante del servidor.
* `plan` y `cursoId` deben existir.
* **El monto no se envía:** lo calcula el servidor a partir del plan. Cualquier `montoUSD` o `id` que llegue se ignora.
* Los errores responden `400` con `campos` (un mensaje por campo) o `409` con `EMAIL_DUPLICADO`.

Estas reglas son las mismas que usa el frontend para validar el formulario, de modo que el servidor es la segunda línea de defensa si alguien llama a la API directamente.

---

## Pruebas

```bash
npm test
```

Las pruebas de rutas y de reglas usan un repositorio en memoria y no necesitan base de datos. Las del repositorio y del esquema se ejecutan contra PostgreSQL real con `npm run test:pg` (usa la base `studentscope_test` que crea `npm run db:iniciar`) o indicando otra base **vacía y desechable**, porque las pruebas **borran todo su contenido**:

```bash
TEST_DATABASE_URL=postgres://usuario@localhost:5432/studentscope_test npm test
```

Sin esa variable, las pruebas de PostgreSQL se omiten.

---

## Docker

```bash
docker build -t studentscope-mj-backend .
docker run --rm -p 3100:3100 --env-file .env studentscope-mj-backend
```

La imagen usa `node:24-alpine`, instala solo las dependencias de producción y ejecuta la API con un usuario sin privilegios.

---

## Estructura del proyecto

| Ruta | Descripción |
| :--- | :--- |
| `server.js` | Punto de entrada: migraciones, administrador inicial, servidor y cierre ordenado. |
| `src/app.js` | Creación de la aplicación Express y montaje de rutas. |
| `src/config.js` | Lectura y validación de variables de entorno. |
| `src/rutas/` | Rutas de autenticación y de administración de cuentas. |
| `src/servicios/` | Reglas de negocio de las cuentas y de los estudiantes. |
| `src/repositorios/` | Acceso a datos: PostgreSQL y una versión en memoria para pruebas. |
| `src/db/` | Conexión, ejecutor de migraciones, archivos SQL en `migraciones/`, carga de datos de ejemplo y su archivo en `datos/`. |
| `scripts/` | Herramientas de desarrollo: base local, preparación del `.env`, carga de ejemplos y pruebas con PostgreSQL. |
| `src/middleware/` | Sesión, permisos, comprobación de origen, límite de intentos y errores. |
| `src/validacionEstudiantes.js` | Reglas de validación de estudiantes y de los filtros del listado. |
| `src/seguridad/` | Hash de contraseñas y firma de sesiones. |
| `test/` | Pruebas automáticas. |
| `Dockerfile` | Imagen de la API. |

---

## Flujo de trabajo

Cada tarea se hace en una rama propia, con pull request hacia `dev`. Solo `dev` se fusiona a `main`, y el merge a `main` es lo que despliega.

---

## Despliegue

Cada push a `main` despliega la API en el servidor mediante GitHub Actions (`.github/workflows/desplegar.yml`) y un runner propio con la etiqueta `studentscope-mj-backend`.

El workflow copia el código a la carpeta del servidor y ejecuta `desplegar.sh api`, que reconstruye la imagen, inicia la base de datos y espera a que `/api/health` responda sano. La configuración del servidor (Docker Compose, Caddy y el archivo `.env` con los secretos) vive fuera de los repositorios.

---

## Registro de cambios

### Esqueleto inicial
* Servidor HTTP con `GET /api/health` y respuesta 404 en JSON para el resto de rutas.
* Cuatro pruebas automáticas del servidor.
* `Dockerfile`, `.dockerignore`, `.gitignore`, `.editorconfig` y `.env.example`.
* Se agrega el workflow `desplegar.yml`, que despliega en el servidor con cada push a `main`.

### Cuentas de usuario
* Se migra el servidor a Express y se conecta a PostgreSQL con migraciones automáticas.
* Registro, inicio y cierre de sesión con cookie segura, y perfil propio.
* Administración de cuentas: listar, editar, eliminar, promover y degradar, con la regla de que siempre quede un administrador.
* Creación del administrador inicial desde `ADMIN_EMAIL` y `ADMIN_PASSWORD`.
* 86 pruebas, incluidas las del repositorio contra PostgreSQL real y una prueba de concurrencia.
* Mensajes de error claros al iniciar (contraseña incorrecta, PostgreSQL apagado o base inexistente) en lugar de un volcado técnico.
* Scripts `start:local` y `dev` que cargan el archivo `.env`.
* Base de datos de desarrollo del proyecto (`npm run db:iniciar`) y script `env:preparar`, para trabajar en local sin conocer contraseñas de PostgreSQL.

### Estudiantes y cursos: datos
* Migración `002` con las tablas `planes`, `cursos` y `estudiantes` y sus restricciones.
* Carga idempotente de 30 cursos y 35 estudiantes de ejemplo, con `SEMBRAR_EJEMPLO` y `npm run db:sembrar`.
* Las pruebas con PostgreSQL se ejecutan una a una (`--test-concurrency=1`) para no pisarse, y `npm run test:pg` las ejecuta contra una base de pruebas con una protección: se niega a borrar una base cuyo nombre no contenga "test".
* 123 pruebas.

### Estudiantes y cursos: API
* Rutas de estudiantes (listado con búsqueda, filtros y paginación, alta, edición y baja) solo para administradores.
* Catálogo de cursos con inscritos reales, resumen agregado para cualquier sesión y reportes para administradores.
* Validación en el servidor con las reglas del frontend; el monto se calcula desde el plan.
* 182 pruebas, incluidas las de la API contra PostgreSQL real y las de permisos con un repositorio falso que comprueba que un usuario normal nunca llega a la base de datos.

### Avatar del usuario
* Nueva columna `usuarios.avatar_semilla` (migración 003): texto de 1 a 40 letras, números, guiones o guiones bajos, o nulo. La base lo exige con una restricción además de la validación de la API.
* Todas las respuestas de cuenta incluyen `avatarSemilla`. Si es `null`, el frontend usa el correo como semilla.
* `PATCH /api/auth/yo` acepta `avatarSemilla` (texto válido o `null` para volver al avatar por defecto). Cada persona solo cambia el suyo; el administrador no edita avatares ajenos.
* 192 pruebas con PostgreSQL (134 sin él): formato, largo máximo, `null`, sesión obligatoria, ambos repositorios y la restricción de la base.

### Demo pública
* Nuevo rol interno `demo` (migración 004), entrada `POST /api/auth/demo` con sesión de 2 horas y cuenta sin contraseña conocida.
* La demo gestiona estudiantes y ve reportes, pero no toca cuentas ni su propio perfil, y tiene un tope de estudiantes.
* Restauración periódica de los 35 estudiantes de ejemplo.
* 211 pruebas con PostgreSQL, incluidos permisos, tope, cuenta reservada, el interruptor y la restauración; se comprobó que fallan al romper cada una de esas piezas.

### Sesiones y cambio de contraseña
* Nueva columna `usuarios.credenciales_en` (migración 005): la fecha del último cambio de contraseña, o nula si nunca cambió.
* Una sesión emitida antes de ese cambio deja de servir. Cuando alguien cambia su contraseña, o un administrador cambia la de otra cuenta, las demás sesiones abiertas de esa cuenta se cierran; la persona que cambió la suya conserva la sesión con una cookie nueva.
* Cambiar solo el nombre, el avatar o el rol no cierra sesiones: el rol ya se lee de la base en cada petición.
* 217 pruebas con PostgreSQL; se comprobó que las de cierre de sesión fallan si se quita la comparación.

### Colección de Postman
* Nueva colección en `docs/postman/` con 45 peticiones y sus comprobaciones: registro, inicio y cierre de sesión, perfil, permisos de usuario normal, estudiantes (alta, edición, baja y errores), reportes, cuentas y rutas sin sesión.
* Nueva referencia de la API en `docs/api.md`, con todos los códigos de error.
* La colección se ejecutó entera contra la API local: 89 comprobaciones sin fallos.

### Automatización y análisis de datos
* Plantillas de n8n en `docs/automatizacion/n8n/`: reporte semanal por correo y aviso diario de estudiantes inactivos sin terminar. Llegan desactivadas y sin credenciales; la guía paso a paso está en `docs/automatizacion/README.md`.
* Nueva migración `006_vistas_bi.sql` con tres vistas para análisis (`vw_bi_estudiantes`, `vw_bi_cursos`, `vw_bi_resumen_mensual`) que no incluyen nombre, apellido ni correo, y un guion para crear un usuario que solo lee esas vistas.
* Pruebas: 10 sobre las plantillas (la lógica de los nodos se ejecuta con datos reales) y 8 sobre las vistas y el usuario de lectura; se comprobó que fallan si una vista expone el correo.
* Las plantillas no se importaron en una instancia real de n8n ni se armó el tablero de Power BI: la guía lo indica.

### Riesgo de abandono con un modelo
* Nuevo servicio en Python (FastAPI y scikit-learn) en `servicios/riesgo-abandono/`: estima la probabilidad de abandono con una regresión logística explicable y devuelve los factores que más pesaron.
* La evaluación es honesta: validación cruzada repetida, comparación con un modelo trivial y prueba de permutaciones contra el azar. Con los 3 abandonos de los datos de ejemplo no es concluyente, y cada respuesta lo declara.
* Nuevo `GET /api/estudiantes/:id/riesgo` y variable opcional `RIESGO_URL`. 33 pruebas del servicio con `pytest` y 10 nuevas en la API.

### Integración continua
* Nuevo flujo `CI` (`.github/workflows/ci.yml`): en cada PR hacia `dev` o `main` ejecuta las pruebas contra un PostgreSQL 16 de servicio (`TEST_DATABASE_URL`, así corren también las pruebas de base de datos) y comprueba que la imagen de Docker se construye.
* El flujo de despliegue usa `actions/checkout@v5`.
* Para que un PR no se pueda fusionar si el CI falla, se exige el check `Pruebas con PostgreSQL` en la regla de protección de ramas de GitHub.

### Clave local de Power BI en .gitignore
* `docs/automatizacion/power-bi/clave-local.txt` pasa a `.gitignore`. Antes solo la protegía una exclusión local de toda la carpeta `docs/`, que además ocultaba cualquier documento nuevo en `git status`.
* Una prueba vigila que la clave siga en `.gitignore`.

### Registro cerrado y alta de cuentas por el administrador
* Nueva variable `REGISTRO_ABIERTO` (por defecto `true`). Con `false`, `POST /api/auth/registro` responde `403 REGISTRO_CERRADO` y las cuentas las crea un administrador. Recomendado en las instalaciones de clientes.
* Nuevo `POST /api/usuarios` para que un administrador cree cuentas, como usuario o administrador, con las mismas reglas que el registro.
* Nuevo `GET /api/config`, público, para que la interfaz sepa si mostrar el registro y la demo.

### Límite de intentos de login por IP
* El bloqueo ya no es solo por correo. Hay tres límites en ventanas de 15 minutos: 10 fallos por combinación de correo e IP, `LOGIN_MAX_POR_IP` (30) por IP y `LOGIN_MAX_POR_CUENTA` (50) por correo desde cualquier IP.
* Así un tercero que falla a propósito solo se bloquea a sí mismo y no a la dueña de la cuenta, y la fuerza bruta repartida entre muchas IPs sigue topada por el límite de la cuenta.
* Nueva variable `CABECERA_IP_CLIENTE`: detrás de Cloudflare y Caddy la IP del socket es la del proxy, así que el operador indica la cabecera de confianza. Sin configurarla, el límite por IP no se aplica, para que los fallos de una persona no bloqueen a todos detrás del proxy, y una cabecera inventada por el visitante no cuenta.
* Las pruebas se comprobaron una por una quitando cada límite: cada una falla cuando falta el suyo.

### Catálogo propio de cada academia
* Nueva migración `007_catalogo_editable.sql`: la categoría de un curso es libre, los planes no tienen nombres fijos y renombrar un plan pasa a sus cursos y estudiantes.
* Nuevos `POST`, `PATCH` y `DELETE` en `/api/cursos` y `/api/planes`, solo para administradores, y `GET /api/planes` con cuántos cursos y estudiantes usa cada plan.
* El plan de un estudiante ya no se compara con una lista fija: lo decide la base. Un precio nuevo cambia al instante el monto de los estudiantes y los ingresos de los reportes.
* 16 pruebas nuevas de la API del catálogo; 289 pruebas con PostgreSQL en total.
