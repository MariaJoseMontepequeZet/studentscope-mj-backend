# API de StudentScope MJ

Referencia de cada endpoint. La colección de Postman con casos felices y de error está en [`docs/postman/`](postman/).

## Convenciones

* Todo viaja en JSON y las rutas empiezan por `/api`.
* La sesión es la cookie `sesion` (`HttpOnly`, `SameSite=Strict`, `Secure` en producción). Los clientes que no son un navegador deben guardarla y reenviarla.
* Las peticiones que cambian datos (`POST`, `PATCH`, `DELETE`) se rechazan con `403 ORIGEN_NO_PERMITIDO` si traen un `Origin` distinto del sitio. Si no traen `Origin`, pasan.
* Las respuestas no se guardan en caché.
* Un error responde `{ "error": "mensaje", "codigo": "CODIGO", "campos": { "campo": "mensaje" } }`; `campos` solo aparece cuando hay datos inválidos.

### Códigos de error

| Estado | Código | Cuándo |
| :--- | :--- | :--- |
| 400 | `DATOS_INVALIDOS` | Falta algún dato o no cumple las reglas. `campos` indica cuáles. |
| 400 | `ID_INVALIDO` | El identificador de la ruta no es un entero positivo. |
| 401 | `NO_AUTENTICADO` | No hay sesión, venció, o la cuenta ya no existe o cambió de contraseña. |
| 401 | `CREDENCIALES_INVALIDAS` | Correo o contraseña incorrectos. |
| 403 | `SIN_PERMISO` | La cuenta no tiene permiso para esa acción. |
| 403 | `ORIGEN_NO_PERMITIDO` | El `Origin` no coincide con el sitio. |
| 403 | `REGISTRO_CERRADO` | El registro está cerrado (`REGISTRO_ABIERTO=false`): las cuentas las crea un administrador. |
| 404 | `NO_ENCONTRADO` | La ruta no existe. |
| 404 | `ESTUDIANTE_NO_ENCONTRADO` | El estudiante no existe. |
| 404 | `USUARIO_NO_ENCONTRADO` | La cuenta no existe. |
| 404 | `CURSO_NO_ENCONTRADO` | El curso no existe. |
| 404 | `PLAN_NO_ENCONTRADO` | El plan no existe. |
| 404 | `DEMO_NO_DISPONIBLE` | La demo está apagada en ese servidor. |
| 409 | `EMAIL_DUPLICADO` | Ya existe una cuenta o un estudiante con ese correo. |
| 409 | `CURSO_DUPLICADO`, `PLAN_DUPLICADO` | Ya existe un curso o un plan con ese nombre (sin distinguir mayúsculas en los planes). |
| 409 | `CURSO_EN_USO` | Se intentó borrar un curso que tiene estudiantes. |
| 409 | `PLAN_EN_USO` | Se intentó borrar un plan que tiene cursos o estudiantes. |
| 409 | `ULTIMO_ADMINISTRADOR` | Se intentó degradar o eliminar al único administrador. |
| 409 | `NO_AUTOELIMINAR` | Un administrador intentó eliminar su propia cuenta. |
| 409 | `DEMO_LIMITE` | La cuenta de demostración llegó al tope de estudiantes. |
| 409 | `CUENTA_DEMO` | Un administrador intentó editar o eliminar la cuenta de demostración. |
| 400 a 499 | `SOLICITUD_INVALIDA` | El cuerpo llegó con una codificación o un formato que no se puede leer. |
| 502 | `RIESGO_NO_RESPONDE`, `RIESGO_ERROR` | El servicio de riesgo de abandono no respondió o devolvió un error. |
| 503 | `RIESGO_NO_DISPONIBLE` | No hay `RIESGO_URL` configurada. |
| 429 | `DEMASIADOS_INTENTOS` | Demasiados inicios de sesión fallidos desde esa IP, para ese correo o para esa combinación. |

## Salud

### `GET /api/health`
Público. `200 { "estado": "ok" }` si la base responde; `503` si no.

### `GET /api/config`
Público. `200 { "registroAbierto": true, "demoHabilitada": false }`: lo que la interfaz necesita saber antes de iniciar sesión.

## Autenticación

### `POST /api/auth/registro`
Público. Crea una cuenta con rol `usuario` e inicia sesión. Con `REGISTRO_ABIERTO=false` responde `403 REGISTRO_CERRADO`.

| Campo | Regla |
| :--- | :--- |
| `nombre` | Obligatorio, hasta 100 caracteres. |
| `email` | Correo válido, hasta 254 caracteres, único sin distinguir mayúsculas. |
| `password` | De 8 a 72 caracteres (y hasta 72 bytes en UTF-8), con letras y números. |

`201 { "usuario": { id, nombre, email, rol, avatarSemilla, creadoEn } }`. Errores: `400 DATOS_INVALIDOS`, `409 EMAIL_DUPLICADO`.

### `POST /api/auth/login`
Público. Cuerpo `{ "email", "password" }`. `200 { "usuario": {...} }` y cookie de sesión. Errores: `401 CREDENCIALES_INVALIDAS` (igual para un correo inexistente), `429 DEMASIADOS_INTENTOS` tras 10 fallos en 15 minutos para ese correo desde la misma IP, 30 desde una misma IP o 50 para ese correo desde cualquier IP.

### `POST /api/auth/logout`
Público. `204`. Borra la cookie.

### `POST /api/auth/demo`
Público. Abre una sesión de demostración de 2 horas, sin credenciales. `200 { "usuario": {... "rol": "demo" } }`. Errores: `404 DEMO_NO_DISPONIBLE` si `DEMO_HABILITADA` no es `true`.

### `GET /api/auth/yo`
Sesión. `200 { "usuario": {...} }`. Error: `401 NO_AUTENTICADO`.

### `PATCH /api/auth/yo`
Sesión. Cambia solo lo que se envía. La cuenta de demostración recibe `403 SIN_PERMISO`.

| Campo | Regla |
| :--- | :--- |
| `nombre` | Obligatorio si se envía, hasta 100 caracteres. |
| `avatarSemilla` | De 1 a 40 letras, números, guiones o guiones bajos; `null` vuelve al avatar por defecto. |
| `passwordNueva` + `passwordActual` | Misma regla que `password`; la actual debe ser correcta. |

`200 { "usuario": {...} }`. Al cambiar la contraseña, las demás sesiones de la cuenta se cierran y esta recibe una cookie nueva. Errores: `400 DATOS_INVALIDOS` (incluye "No hay cambios que aplicar" en `campos.general`).

## Estudiantes

Acceso: administrador o demo. Una cuenta normal recibe `403 SIN_PERMISO`; sin sesión, `401`.

### `GET /api/estudiantes`

| Parámetro | Descripción |
| :--- | :--- |
| `buscar` | Texto en nombre, apellido, nombre completo o correo (hasta 100). |
| `ciudad` | Coincidencia exacta (hasta 60). |
| `curso` | Identificador del curso. |
| `plan` | Nombre de un plan. Uno que no existe devuelve la lista vacía. |
| `estado` | `activo` o `inactivo`. |
| `pagina` | Entero positivo. Por defecto 1. |
| `limite` | De 1 a 100. Por defecto 12. |

`200 { "estudiantes": [...], "total": n, "pagina": n, "limite": n, "paginas": n }`. Un parámetro inválido da `400 DATOS_INVALIDOS` con el detalle por campo.

### `GET /api/estudiantes/:id`
`200 { "estudiante": {...} }`. Errores: `400 ID_INVALIDO`, `404 ESTUDIANTE_NO_ENCONTRADO`.

### `POST /api/estudiantes`

| Campo | Regla |
| :--- | :--- |
| `nombre`, `apellido` | Obligatorios, hasta 100 caracteres. |
| `email` | Correo válido, único sin distinguir mayúsculas. |
| `ciudad` | Obligatoria, hasta 60 caracteres. |
| `cursoId` | Identificador de un curso existente. |
| `plan` | Nombre de un plan existente (ver `GET /api/planes`). |
| `progreso` | Entero de 0 a 100. |
| `fechaInscripcion` | `AAAA-MM-DD`, real, desde 2023-01-01 y no futura. |
| `activo` | Verdadero o falso. Por defecto verdadero. |

`201 { "estudiante": { id, nombre, apellido, email, ciudad, curso: { id, nombre }, plan, montoUSD, progreso, fechaInscripcion, activo } }`. El monto sale del plan. Errores: `400 DATOS_INVALIDOS`, `409 EMAIL_DUPLICADO`, `409 DEMO_LIMITE` (solo demo).

### `PATCH /api/estudiantes/:id`
Edita solo los campos enviados, con las mismas reglas. Un cuerpo vacío da `400`. `200 { "estudiante": {...} }`. Errores: `400`, `404`, `409 EMAIL_DUPLICADO`.

### `DELETE /api/estudiantes/:id`
`204`. Error: `404 ESTUDIANTE_NO_ENCONTRADO`.

### `GET /api/estudiantes/:id/riesgo`
Estima el riesgo de abandono con el [servicio de riesgo](../servicios/riesgo-abandono/README.md). `200 { "riesgo": { probabilidad, nivel, factores, concluyente, aviso, version_modelo } }`. Errores: `400 ID_INVALIDO`, `404 ESTUDIANTE_NO_ENCONTRADO`, `502 RIESGO_NO_RESPONDE` o `RIESGO_ERROR`, `503 RIESGO_NO_DISPONIBLE` si no hay `RIESGO_URL`.

## Panel

### `GET /api/cursos`
Cualquier sesión. `200 { "cursos": [ { id, nombre, categoria, nivel, semanas, plan, precioUSD, instructor, descripcion, inscritos } ] }` con el número real de inscritos.

### `GET /api/planes`
Cualquier sesión. `200 { "planes": [ { nombre, precioUSD, cursos, estudiantes } ] }`, del más barato al más caro.

### `GET /api/resumen`
Cualquier sesión. `200 { total, activos, inactivos, progresoPromedio, porCiudad: [ { ciudad, total } ] }`. Solo números agregados, sin datos personales.

### `GET /api/reportes`
Administrador o demo. `200 { total, activos, completaron, progresoPromedio, ingresosUSD, porPlan, rangosProgreso, top, retencionPorcentaje }`: ingresos, completados, retención, estudiantes por plan, rangos de progreso y el Top 10.

## Catálogo

Cada academia arma su propio catálogo. Crear, editar y borrar cursos y planes es solo para administradores: un usuario normal y la demo reciben `403 SIN_PERMISO`. La demo restaura sus estudiantes, no el catálogo.

### `POST /api/cursos`

| Campo | Regla |
| :--- | :--- |
| `nombre` | Obligatorio, hasta 120 caracteres, único. |
| `categoria` | Obligatoria, hasta 20 caracteres. Libre: las categorías de la pantalla salen de los cursos. |
| `nivel` | `Básico`, `Intermedio` o `Avanzado`. |
| `semanas` | Entero de 1 a 520. |
| `plan` | Nombre de un plan existente. |
| `instructor` | Obligatorio, hasta 100 caracteres. |
| `descripcion` | Obligatoria, hasta 500 caracteres. |

`201 { "curso": {...} }` con la misma forma que `GET /api/cursos`. Errores: `400 DATOS_INVALIDOS` (también si el plan no existe), `409 CURSO_DUPLICADO`.

### `PATCH /api/cursos/:id`
Edita solo los campos enviados, con las mismas reglas. `200 { "curso": {...} }`. Errores: `400`, `404 CURSO_NO_ENCONTRADO`, `409 CURSO_DUPLICADO`.

### `DELETE /api/cursos/:id`
`204`. Errores: `404 CURSO_NO_ENCONTRADO`, `409 CURSO_EN_USO` si tiene estudiantes.

### `POST /api/planes`

| Campo | Regla |
| :--- | :--- |
| `nombre` | Obligatorio, hasta 20 caracteres, único sin distinguir mayúsculas. |
| `precioUSD` | Número mayor que 0 y hasta 999999.99, con dos decimales como máximo. Es el precio que cobra la academia por estudiante. |

`201 { "plan": { nombre, precioUSD, cursos, estudiantes } }`. Errores: `400 DATOS_INVALIDOS`, `409 PLAN_DUPLICADO`.

### `PATCH /api/planes/:nombre`
Cambia el nombre, el precio o los dos. Un nombre nuevo pasa solo a sus cursos y estudiantes. El precio nuevo se refleja de inmediato en el monto de cada estudiante y en los ingresos de `GET /api/reportes`, porque el monto se calcula desde el plan. `200 { "plan": {...} }`. Errores: `400`, `404 PLAN_NO_ENCONTRADO`, `409 PLAN_DUPLICADO`.

### `DELETE /api/planes/:nombre`
`204`. Errores: `404 PLAN_NO_ENCONTRADO`, `409 PLAN_EN_USO` si tiene cursos o estudiantes.

## Cuentas

Solo administrador. La demo y las cuentas normales reciben `403 SIN_PERMISO`.

### `GET /api/usuarios`
`200 { "usuarios": [...] }` sin contraseñas.

### `POST /api/usuarios`
Crea una cuenta. Cuerpo con `nombre`, `email` y `password` (mismas reglas que el registro) y `rol` opcional (`usuario` o `administrador`, por defecto `usuario`). `201 { "usuario": {...} }`. Errores: `400 DATOS_INVALIDOS`, `409 EMAIL_DUPLICADO`.

### `PATCH /api/usuarios/:id`
Cuerpo con cualquiera de `nombre`, `email`, `rol` (`usuario` o `administrador`) y `password` (restablece la contraseña y cierra las sesiones de esa cuenta). `200 { "usuario": {...} }`. Errores: `400`, `404 USUARIO_NO_ENCONTRADO`, `409 EMAIL_DUPLICADO`, `409 ULTIMO_ADMINISTRADOR`.

### `DELETE /api/usuarios/:id`
`204`. Errores: `404`, `409 NO_AUTOELIMINAR`, `409 ULTIMO_ADMINISTRADOR`.
