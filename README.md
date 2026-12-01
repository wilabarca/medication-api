# Medication API – Backend del sistema de recordatorio de medicamentos

API REST (Node.js + TypeScript + Express 5) con MySQL para la app móvil **Medication**. Gestiona usuarios (cuidadores), pacientes, medicamentos y horarios, la vinculación del teléfono del paciente y el envío de push (FCM).

- **Autor:** Wilver Abarca (matrícula 231186) – GitHub: [@wilabarca](https://github.com/wilabarca)
- **App móvil:** https://github.com/wilabarca/Medication_Movil
- **Servidor desplegado:** `http://52.70.162.122/` (AWS EC2, proceso `pm2` llamado `medication-api`)
- **Comprobación de estado:** `GET http://52.70.162.122/health`

## Tecnologías

Node.js 20+ · TypeScript 5.9 · Express ^5.3 · mysql2 ^3.24 (MySQL en Aiven, SSL) · bcrypt ^6 (10 rondas) · jsonwebtoken ^9 · express-rate-limit ^8 · firebase-admin ^13 · dotenv · cors.

## Estructura

```
src/
├── app.ts · index.ts          Configuración de Express y arranque
├── core/                      MySQL, esquema (Schema.ts), AuthMiddleware, Errors, Push (FCM)
├── users/                     Application · Domain · Infraestructure  (auth y pacientes)
├── medication/                Application · Domain · Infraestructure  (medicamentos y dispositivo)
└── scripts/                   resetDb.ts, addPhotoColumn.ts
```

Arquitectura por capas (dominio, aplicación, infraestructura) por módulo.

## Requisitos

- Node.js 20 o superior y npm.
- Base de datos MySQL accesible (local o Aiven).
- (Opcional) llave de servicio de Firebase para push; sin ella los push se desactivan.

## Instalación y ejecución

```bash
git clone https://github.com/wilabarca/medication-api.git
cd medication-api
npm install
cp .env.example .env        # completa los valores (ver tabla)
npm run dev                 # desarrollo (tsx watch), http://localhost:3000
```

Producción:

```bash
npm run build               # compila a dist/
node dist/src/index.js      # o: pm2 start dist/src/index.js --name medication-api
```

Al arrancar, `initDB()` crea las tablas si no existen (`CREATE TABLE IF NOT EXISTS`) y agrega columnas faltantes.

## Variables de entorno

| Variable | Descripción |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Conexión a MySQL |
| `DB_SSL` / `DB_SSL_CA_PATH` | SSL a la base y ruta al certificado CA |
| `PORT` | Puerto HTTP (por defecto 3000) |
| `JWT_SECRET` | Secreto para firmar tokens (obligatorio, largo y aleatorio) |
| `JWT_EXPIRES_IN` | Vigencia del token (opcional, por defecto 7d) |
| `FIREBASE_SERVICE_ACCOUNT_PATH` | Ruta al JSON de servicio de Firebase (fuera del repo) |

> El `.env`, los certificados y las llaves de Firebase están en `.gitignore`. **Nunca los subas al repositorio.**

## Endpoints principales

| Método | Ruta | Descripción | Acceso |
|---|---|---|---|
| POST | `/api/auth/register` · `/api/auth/login` | Registro e inicio de sesión | Público |
| GET | `/api/auth/me` | Datos del cuidador | JWT |
| GET / POST | `/api/patients` | Listar / crear pacientes | JWT |
| GET / PUT / DELETE | `/api/patients/:id` | Consultar, editar, eliminar | JWT |
| POST | `/api/patients/:id/link-code` | Generar código de vinculación (6 caracteres, 10 min) | JWT |
| POST | `/api/patients/link` | Vincular el teléfono con el código (límite 10 intentos / 15 min) | Público |
| POST | `/api/medications` | Crear medicamento con horarios | JWT |
| GET / PUT / DELETE | `/api/medications/:id` | Consultar, editar, eliminar | JWT |
| GET | `/api/patients/:patientId/medications` | Medicamentos de un paciente | JWT |
| GET | `/api/device/medications` | Medicamentos del paciente (sincronización) | Token de dispositivo |
| PUT | `/api/device/fcm-token` | Registrar token FCM | Token de dispositivo |
| GET | `/health` · `/test` | Estado del servicio | Público |

## Base de datos

Tablas: `users`, `patients`, `medications`, `medication_schedules`, `patient_devices`, con claves foráneas `ON DELETE CASCADE` (al borrar un paciente se eliminan sus medicamentos, horarios y dispositivos).

## Seguridad

- Contraseñas con bcrypt (10 rondas); sesión con JWT.
- El token del dispositivo se guarda **solo como hash SHA-256** (`token_hash`).
- Código de vinculación de un solo uso con caducidad de 10 minutos y límite de intentos.
- Secretos únicamente en variables de entorno.
- Pendiente de mejora: HTTPS con dominio (hoy el servidor responde por HTTP).

## Despliegue (EC2 + pm2)

```bash
cd ~/medication-api
git pull origin main
npm install && npm run build
pm2 restart medication-api
pm2 logs medication-api --lines 50
```

## Control de versiones

- `main`: versión estable que se despliega.
- `Abarca`: rama de trabajo; los cambios se integran a `main` mediante Pull Request.
- Versión 1.0.0 publicada con etiqueta `v1.0.0`.

## Pruebas

Verificación manual de los endpoints (por ejemplo con `curl` o Postman) y pruebas de integración con la app móvil. Aún no hay pruebas automatizadas (`npm test` es un marcador).

## Licencia

Proyecto académico. Uso educativo.
