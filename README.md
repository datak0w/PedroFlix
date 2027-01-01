<div align="center">

<img src="docs/assets/pedroflix-intro.gif" alt="Intro de PedroFlix" width="720">

# PedroFlix

**Tu streaming, sin límites.**

Busca torrents, descárgalos, reprodúcelos mientras se descargan y envíalos a tu TV.
Interfaz web para escritorio y móvil + **app Android independiente**.

[![Node](https://img.shields.io/badge/Node.js-22-339933?style=flat-square&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![Android](https://img.shields.io/badge/Android-8%2B-3DDC84?style=flat-square&logo=android&logoColor=white)](https://developer.android.com/)
[![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)

</div>

---

## 📥 Descargar APK Android

<div align="center">

<a href="https://github.com/datak0w/PedroFlix/releases/latest/download/PedroFlix-Android.apk">
  <img src="https://img.shields.io/badge/DESCARGAR%20APK%20ANDROID-2EA043?style=for-the-badge&logo=android&logoColor=white" alt="Descargar APK Android" height="58">
</a>

**→ [Descargar PedroFlix-Android.apk](https://github.com/datak0w/PedroFlix/releases/latest/download/PedroFlix-Android.apk) ←**

Android 8.0+ · ~61 MB · arm64-v8a / armeabi-v7a / x86_64

</div>

### Instalar en el móvil

1. Descarga el APK en el móvil (o pásalo por USB/Telegram/Drive).
2. Al abrirlo, Android pedirá permiso para instalar apps desconocidas:
   - **Samsung (One UI):** `Ajustes` → `Seguridad y privacidad` → `Instalar apps desconocidas` → elige **Chrome** o **Mis archivos** → **Permitir desde esta fuente**.
   - **Android stock / Pixel:** `Ajustes` → `Apps` → `Acceso especial` → `Instalar apps desconocidas` → elige el navegador/archivos → activar.
3. Pulsa **Instalar**. Si Play Protect avisa, elige **Más detalles → Instalar de todas formas** (está firmada con clave de desarrollo, no con Play Store).
4. En la primera apertura acepta **notificaciones** (Android 13+) para el servicio de descargas.

### Instalar por ADB (opcional)

```bash
adb install -r PedroFlix-Android.apk

# Si falla por firma distinta:
adb uninstall com.pedroflix.app && adb install PedroFlix-Android.apk
```

Para actualizar, instala el nuevo APK encima o usa `adb install -r` (conserva ajustes, progreso y descargas).

### Permisos

| Permiso | Uso |
| --- | --- |
| Internet / red | Buscar, descargar, streaming y DLNA |
| Notificaciones (Android 13+) | Aviso del servicio de descargas en segundo plano |
| WiFi / multicast | Descubrir la TV por SSDP en la red local |
| Almacenamiento | **No requiere permiso**: usa almacenamiento privado de la app (o su carpeta en la SD si hay) |
| Tráfico HTTP local | Servidor local efímero para enviar el vídeo a la TV |

- **Ver ahora** reproduce sin guardar y borra el archivo al salir; **Descargar** lo conserva en la biblioteca.
- Para enviar a la TV, móvil y TV deben estar en la misma WiFi.

---

## 📸 Capturas

| Web · Inicio | Web · Ajustes |
| :---: | :---: |
| ![Inicio web](docs/screenshots/web-home.png) | ![Ajustes web](docs/screenshots/web-settings.png) |

| Android · Versiones (Ver ahora · Descargar · TV) | Android · Ajustes |
| :---: | :---: |
| ![Versiones Android](docs/screenshots/android-versions.png) | ![Ajustes Android](docs/screenshots/android-settings.png) |

---

## ✨ Qué incluye

- **Búsqueda multi-fuente** (TPB, Torrents CSV, Nyaa) agrupada por título con carátulas IMDb/TMDB/TVmaze/Kitsu/iTunes, **banderas de idiomas** por torrent y filtro por idioma.
- **Descubrimiento**: secciones de **Tendencias**, **Nuevas películas**, **Estrenos en castellano**, **Películas populares** y **Series populares** en Inicio.
- **Streaming secuencial** con WebTorrent, sin esperar a que termine la descarga.
- **Reproductor web** con audio/subtítulos externos e incrustados, HLS con ffmpeg, pantalla completa y control remoto.
- **Reanudar donde lo dejaste** persistente (web y Android).
- **Intro PedroFlix** antes de reproducir, desde Inicio y desde Descargas (saltable, con sonido).
- **Enviar a tu TV por DLNA** desde web o Android, con mando remoto y volumen, y **Chromecast** desde la app Android (botón Cast).
- **App Android autónoma** (libtorrent4j + ExoPlayer) con **sugerencias/Tendencias**, banderas de idioma, filtro de idioma para descargas, **envío a Chromecast y TV por DLNA**, almacenamiento en SD preferente, descargas, streaming temporal y Ajustes.
- **Ajustes** en web y Android: idioma de la aplicación (Español / English / Italiano), idiomas de audio/subtítulos, tamaño de subtítulos, reanudación automática, borrar historial y fuentes de búsqueda.

---

## 🚀 Web: instalación y uso

Requisitos: **Node.js 22+**, **ffmpeg/ffprobe** (recomendado) y **mpv** (opcional para reproducir en el PC).

```bash
git clone https://github.com/datak0w/PedroFlix.git
cd PedroFlix
npm install
npm run build
npm start
```

Abre **http://localhost:8090**. Desde otro dispositivo usa la IP local que muestra el arranque o el QR de **Conectar móvil**.

```bash
npm run dev      # servidor + Vite en modo desarrollo
npm test         # pruebas de humo
```

| Variable | Descripción | Por defecto |
| --- | --- | --- |
| `PORT` | Puerto HTTP | `8090` |
| `HOST` | Interfaz de escucha | `0.0.0.0` |
| `PEDROFLIX_DATA` | Carpeta de datos | `./data` |
| `PEDROFLIX_UPLOAD_LIMIT` | Límite de subida de WebTorrent (bytes/s) | `524288` (512 KB/s) |

Atajos del reproductor: `Espacio`/`K` play-pausa · `←`/`→` ±10 s · `F` pantalla completa · `M` silencio · `Esc` cerrar diálogos.

---

## 🧱 Arquitectura

```text
PedroFlix/
├── server/              # Express + Socket.IO + WebTorrent + DLNA/TV + ffmpeg/HLS
├── web/                 # React + Vite (Inicio, Descargas, Reproductor, TV, Ajustes)
├── android/             # App Kotlin: libtorrent4j + Media3 ExoPlayer + DLNA + CastServer
├── docs/                # Capturas y GIF de la intro
├── test/                # Pruebas smoke y mpv
└── data/                # Datos persistentes (ignorado por git)
```

| Capa | Tecnología |
| --- | --- |
| Backend | Node.js 22, Express 5, Socket.IO, WebTorrent 3 |
| Frontend | React 19, Vite 7, hls.js |
| Media | ffmpeg/ffprobe, mpv opcional, HLS |
| TV | DLNA/UPnP AVTransport + mando WebSocket |
| Android | Kotlin, AndroidX, Media3 ExoPlayer 1.4, libtorrent4j 2.1 |
| Persistencia | `data/db.json` + archivos locales y caché `.torrent` |

### Compilar Android

```bash
cd android
./gradlew assembleRelease
adb install -r app/build/outputs/apk/release/app-release.apk
```

### API principal

| Método | Ruta | Uso |
| --- | --- | --- |
| `GET` | `/api/info` | Info del servidor, URLs, QR y binarios |
| `GET` | `/api/search?q=&category=&providers=` | Buscar torrents |
| `GET`/`POST` | `/api/downloads` | Listar / añadir descargas |
| `POST` | `/api/downloads/:id/pause` \| `/resume` \| `/play` | Controlar y reproducir |
| `GET`/`POST` | `/api/settings` | Leer / guardar ajustes |
| `POST` | `/api/settings/reset-progress` | Borrar historial |
| `GET`/`POST` | `/api/tv/devices` \| `/discover` \| `/manual` \| `/preferred` \| `/key` | Gestionar la TV / DLNA |
| `GET` | `/api/media/:id/:index/tracks` | Pistas de audio/subtítulos |
| `GET` | `/stream/:id/:index/:name` | Streaming HTTP con `Range` y cabeceras DLNA |
| `GET` | `/hls/:id/:index/index.m3u8` | Transcodificación HLS |

Los eventos en tiempo real (`downloads`, `player`, `tvs`, `settings`, `notify`) viajan por **Socket.IO**. WebTorrent usa LSD/NAT-PMP/UPnP desactivados, conexiones limitadas y subida limitada para no saturar la red local ni bloquear el DNS del router.

---

## ☕ Buy Me a Coffee

<div align="center">

<a href="https://www.buymeacoffee.com/rastasteady">
  <img src="docs/assets/bmc-button.png" alt="Págate unas cañitas" width="280">
</a>

</div>

---

## ⚠️ Aviso legal

PedroFlix no aloja ni distribuye contenido: solo consulta fuentes públicas y descarga mediante BitTorrent. Úsalo de forma responsable y respeta la legislación de tu país.

MIT © [datak0w](https://github.com/datak0w)
