# Chambitas

Aplicación móvil y web para encontrar **trabajadores de oficio cerca de ti en Oaxaca**:
plomeros, electricistas, albañiles, cocineras, costureras, mecánicos y más.

El cliente describe su problema con sus propias palabras ("se me gotea la llave del
baño") y la app le recomienda a las personas más cercanas y mejor calificadas. El
contacto se cierra por **WhatsApp**, que es donde la gente ya está.

| | |
|---|---|
| 📱 **APK para Android** | En la sección [**Releases**](../../releases) de este repositorio |
| 🌐 **Versión web** | https://chambitasmx.expo.app |
| 🧰 **Tecnología** | Expo SDK 57 · React Native 0.86 · TypeScript · Supabase (Postgres) · Python (FastAPI) + Ollama (Qwen) |

---

## Equipo 2

| Integrante | Parte del proyecto |
|---|---|
| **Adrián** | Base de datos en Supabase (tablas, funciones SQL) y servidor de IA |
| **Andrés** | App: pantallas, navegación, diseño, perfiles, reseñas, chat con IA, web y APK |
| **Daniel** | Inicio de sesión con Google y registro de usuarios |
| **Uriel** | Mapa con los trabajadores cercanos |

---

## Qué hace la app

**Para quien busca un servicio**
- Buscar en lenguaje natural ("necesito mole para un bautizo") o por el **nombre** del trabajador.
- Ver resultados ordenados por **cercanía, calificación y rapidez**, en lista o en **mapa**.
- **Asistente con IA**: platicas tu problema y te recomienda a un trabajador con
  opciones parecidas y un mensaje listo para WhatsApp. Las conversaciones quedan en
  un **historial**.
- Abrir el **WhatsApp** del trabajador con un toque (el contacto queda registrado).
- Dejar **reseñas** de 1 a 5 estrellas con comentario.
- **Mi perfil**: los servicios que contrataste y las reseñas que dejaste.

**Para quien ofrece su trabajo**
- Publicar un perfil con **varios oficios**, WhatsApp, precio ("desde $350") y zona de trabajo.
- La ubicación se elige por **GPS**, por **código postal** (muestra las colonias) o buscando la colonia.
- **Mi trabajo**: editar el perfil, ver quién te contactó y tus reseñas.
- Un solo perfil por persona (se entra con Google) y un WhatsApp no se puede repetir.

---

## Cómo ejecutarlo

### Requisitos

- **Node.js 20 o más nuevo** (probado con Node 22) — https://nodejs.org
- Para verlo en el celular: la app **Expo Go** (Play Store / App Store) en la misma red Wi-Fi.

### Pasos

```bash
git clone https://github.com/adrian189gt/Equipo2_AppChambitas.git
cd Equipo2_AppChambitas
npm ci
npx expo start
```

Luego:
- presiona **`w`** para abrirla en el navegador, o
- escanea el código QR con **Expo Go** para abrirla en el celular.

> Se usa `npm ci` (y no `npm install`) para instalar **exactamente** las versiones de
> `package-lock.json`. Así no hay errores de dependencias ni de versiones.

### Modo demostración (sin configurar nada)

Sin archivo `.env` la app **funciona igual** con datos de demostración: trabajadores de
ejemplo en Oaxaca, búsqueda, perfiles y ranking. Para el inicio de sesión basta con
**"Entrar sin cuenta"**.

### Conectarla a los servicios reales (opcional)

Para usar la base de datos, el login con Google, el mapa y la IA, copia `.env.example`
a `.env` y llena los valores (cada variable está explicada en ese archivo):

```bash
cp .env.example .env
```

| Variable | Para qué |
|---|---|
| `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Base de datos (trabajadores reales, reseñas, perfiles) |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | Iniciar sesión con Google |
| `EXPO_PUBLIC_GOOGLE_MAPS_WEB_KEY`, `GOOGLE_MAPS_ANDROID_KEY` | Mapa en web y en Android |
| `EXPO_PUBLIC_IA_URL` | Dirección del servidor de IA |

Las llaves **no están en el repositorio** a propósito: el archivo `.env` está en `.gitignore`.

---

## Arquitectura

```
 ┌──────────────────────────┐
 │  App (Expo / React Native)│  Android (APK) y web, mismo código
 └────────────┬─────────────┘
              │
   ┌──────────┼──────────────────────┬─────────────────────┐
   ▼          ▼                      ▼                     ▼
 Supabase   Servidor de IA         Google               WhatsApp
 (Postgres) (FastAPI + Ollama/Qwen) (login y mapa)       (contacto)
```

### Base de datos (`supabase/`)

Postgres en Supabase. La app habla con funciones SQL (`security definer`) para que las
reglas importantes vivan en la base y no se puedan saltar desde el celular:

| Archivo | Qué agrega |
|---|---|
| `chambitas_supabase.sql` | Tablas base: usuarios, oficios, trabajadores, reseñas, contactos, suscripciones |
| `registro_login.sql` | Registro de quien entra con Google |
| `arreglo_chambitas.sql` | Ubicación (lat/lng), catálogo completo de oficios, historial de búsquedas |
| `resenas.sql` | Dejar y leer reseñas; recalcula la calificación |
| `perfiles.sql` | Publicar/editar perfil (uno por persona), contactos, "Mi perfil" |
| `precio.sql` | Precio "desde" del trabajador |

Se ejecutan en ese orden en **Supabase → SQL Editor**.

### Servidor de IA (`servidor_ia/`)

Servidor en **Python con FastAPI** que usa un modelo **Qwen** corriendo localmente con
**Ollama** (no depende de servicios de pago). Trabaja en 3 pasos para que un modelo chico
no se invente trabajadores:

1. La IA **entiende** el problema: qué oficio necesita y si es urgente.
2. El servidor **filtra** a los trabajadores reales que mandó la app, ya ordenados por el ranking.
3. La IA **redacta** el consejo y el mensaje de WhatsApp. Los datos (km, estrellas, precio) los pone el servidor, nunca el modelo.

Para prenderlo (en Windows basta con `INICIAR_IA.bat`):

```bash
cd servidor_ia
pip install -r requirements.txt
ollama pull qwen3.5:2b
uvicorn main:app --host 0.0.0.0 --port 8000
```

Documentación automática de la API: http://localhost:8000/docs

### Ranking (`lib/ranking.ts`)

Cada trabajador recibe un puntaje por **distancia**, **calificación** (ajustada por número
de reseñas), **rapidez de respuesta** y **disponibilidad hoy**. El plan de pago **no**
sube el puntaje: solo permite la etiqueta *Patrocinado*, visible y máximo uno.

---

## Estructura del código

```
app/                        Pantallas (expo-router: cada archivo es una ruta)
  index.tsx                 Inicio: buscador, oficios y mapa
  resultados.tsx            Resultados en lista o mapa
  asistente.tsx             Chat con la IA + historial de conversaciones
  trabajador/[id].tsx       Perfil del trabajador, reseñas y WhatsApp
  alta.tsx                  Publicar / editar perfil de trabajador
  mi-trabajo.tsx            Panel del trabajador
  mi-cuenta.tsx             Perfil del cliente
  login.tsx, rol.tsx        Entrar con Google y elegir "busco" u "ofrezco"
  planes.tsx                Planes para trabajadores
components/                 Piezas reutilizables (tarjetas, mapa, menú)
lib/
  trabajadores.ts           Lectura/escritura en Supabase (con datos demo de respaldo)
  ranking.ts                Distancia y puntaje
  ia.ts                     Búsqueda por texto y por nombre (funciona sin internet)
  asistente.ts              Cliente del servidor de IA
  colonias.ts               Colonias de Oaxaca y búsqueda por código postal
  auth.tsx, google/         Sesión e inicio con Google (Android y web)
  mock.ts                   Datos de demostración
servidor_ia/                Servidor de IA (Python)
supabase/                   Scripts de la base de datos
```

---

## Compilar el APK

El APK se arma en los servidores de Expo (EAS) con el perfil `preview` de `eas.json`:

```bash
npx eas-cli build -p android --profile preview
```

Para la versión web:

```bash
npx expo export --platform web
```

---

## Decisiones de diseño

- **El cierre es por WhatsApp.** Cada vez que alguien abre el WhatsApp de un trabajador se
  registra en `contactos`; así el trabajador ve quién lo buscó.
- **Ubicación aproximada, nunca el domicilio.** Se guarda el centro de la colonia: la lista
  es pública y son casas de personas reales.
- **Funciona sin GPS.** Si no dan permiso de ubicación, se mide desde el centro de Oaxaca.
- **Funciona sin la IA.** Si el servidor de IA está apagado, la búsqueda por palabras clave
  y por nombre sigue funcionando.
