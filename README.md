<div align="center">

# 🎬 PedroFlix

**Tu streaming, sin límites.**

Busca torrents, descárgalos, reprodúcelos mientras se descargan y envíalos a tu Samsung TV.
Todo desde una interfaz web moderna (escritorio y móvil) y una **app Android independiente**.

[![Node](https://img.shields.io/badge/Node.js-22-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-7-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![Android](https://img.shields.io/badge/Android-8%2B-3DDC84?style=for-the-badge&logo=android&logoColor=white)](https://developer.android.com/)
[![License](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)](LICENSE)

[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-Págate%20unas%20cañitas-FFDD00?style=for-the-badge&logo=buymeacoffee&logoColor=black)](https://www.buymeacoffee.com/rastasteady)

</div>

---

## ✨ Características

### 🌐 Web (escritorio y móvil)

- **Búsqueda multi-fuente**: The Pirate Bay (apibay), Torrents CSV y Nyaa, agrupados por título y con carátulas de IMDb, TMDB, TVmaze, Kitsu e iTunes.
- **Streaming sin esperar**: reproducción secuencial con WebTorrent; empieza a ver mientras descarga.
- **Reproductor web completo**: pistas de audio y subtítulos (externos e incrustados), HLS con transcodificación ffmpeg, pantalla completa, control remoto y atajos de teclado.
- **Reanudar donde lo dejaste**: la posición se guarda en el servidor y se restaura al volver, incluso tras reiniciar el servidor o recargar la página.
- **Intro PedroFlix** antes de cada reproducción (también desde Descargas), con sonido sintetizado y opción de saltarla.
- **Enviar a Samsung TV / DLNA** con descubrimiento SSDP, mando remoto WebSocket, control de volumen y reproducción desde el móvil u otro navegador.
- **Ajustes** (engranaje en escritorio y pestaña en móvil): idiomas de audio y subtítulos preferidos, tamaño de subtítulos, reanudación automática, borrado de historial, fuentes de búsqueda activas e información del servidor.
- **Reproducción local con mpv** (si está instalado en el ordenador) y **conectar el móvil por QR**.

### 📱 Android

- **App autónoma**: no necesita ordenador; usa `libtorrent4j` nativo y Media3 ExoPlayer.
- **Ver ahora**: streaming temporal sin guardar la película; se borra al salir del reproductor.
- **Descargas persistentes**: biblioteca con progreso, pausa/reanudación y borrado de archivos.
- **Reanudar donde lo dejaste**: guarda la posición y la restaura al reabrir una película.
- **Intro PedroFlix** en popup a pantalla completa, tanto desde **Ver ahora** (inicio) como desde **Descargas**, con sonido y botón *Saltar intro*.
- **Enviar a TV por DLNA**: descubre tu Samsung TV en la WiFi (o añade su IP), sirve el torrent desde el móvil por HTTP local con soporte de `Range` y lo reproduce en la TV.
- **Ajustes**: idiomas de audio/subtítulos preferidos, reanudación automática, borrar historial y almacenamiento (tarjeta SD prioritaria si existe; si no, almacenamiento interno privado).
- **Navegación por iconos** en la barra inferior: Inicio, Descargas y Ajustes.
- **Subtítulos externos e incrustados**, selector de audio y soporte de audio/descompresión del dispositivo.

---

## 📸 Capturas

### Web de escritorio

| Inicio | Descargas |
| :---: | :---: |
| ![Inicio web](docs/screenshots/web-home.png) | ![Descargas web](docs/screenshots/web-downloads.png) |

| Ajustes | Samsung TV |
| :---: | :---: |
| ![Ajustes web](docs/screenshots/web-settings.png) | ![TV web](docs/screenshots/web-tv.png) |

| Intro PedroFlix (desde inicio) | Intro PedroFlix (desde Descargas) |
| :---: | :---: |
| ![Intro desde inicio](docs/screenshots/web-intro.png) | ![Intro desde descargas](docs/screenshots/web-intro-downloads.png) |

### Web móvil

| Inicio | Ajustes |
| :---: | :---: |
| ![Inicio móvil](docs/screenshots/mobile-web-home.png) | ![Ajustes móvil](docs/screenshots/mobile-web-settings.png) |

### Android

| Búsqueda | Versiones (Ver ahora · Descargar · TV) |
| :---: | :---: |
| ![Búsqueda Android](docs/screenshots/android-search.png) | ![Versiones Android](docs/screenshots/android-versions.png) |

| Descargas | Ajustes |
| :---: | :---: |
| ![Descargas Android](docs/screenshots/android-downloads.png) | ![Ajustes Android](docs/screenshots/android-settings.png) |

| Intro PedroFlix | Enviar a TV |
| :---: | :---: |
| ![Intro Android](docs/screenshots/android-intro.png) | ![Enviar a TV](docs/screenshots/android-cast.png) |

---

## 🧱 Arquitectura

```text
PedroFlix/
├── server/                 # Backend Node.js (Express + Socket.IO + WebTorrent)
│   ├── index.js            # API REST, sockets, estáticos y arranque
│   ├── torrents.js         # Descargas, streaming, metadatos .torrent y modo local
│   ├── stream.js           # Streaming HTTP con Range + HLS
│   ├── tracks.js           # Detección de audio/subtítulos con ffprobe/ffmpeg
│   ├── hls.js              # Transcodificación HLS bajo demanda
│   ├── artwork.js          # Carátulas y metadatos (IMDb/TMDB/TVmaze/Kitsu/iTunes)
│   ├── store.js            # Persistencia db.json y ajustes
│   └── players/            # Gestor de reproducción, mpv, DLNA y Samsung TV
├── web/                    # Frontend React + Vite
│   ├── src/components/     # Inicio, Descargas, Reproductor, TV, Ajustes, Intro…
│   └── src/lib/            # API, socket, iconos, formato, sonido de intro
├── android/                # App Android nativa (Kotlin + Gradle)
│   └── app/src/main/java/com/pedroflix/app/
├── docs/screenshots/       # Capturas para el README
├── test/                   # Pruebas (smoke + mpv)
└── data/                   # Datos persistentes (ignorado por git)
    ├── db.json
    ├── downloads/
    ├── torrents/           # Caché de metadatos .torrent
    ├── subs/
    └── hls/
```

### Stack

| Capa | Tecnología |
| --- | --- |
| Backend | Node.js 22, Express 5, Socket.IO, WebTorrent 3 |
| Frontend | React 19, Vite 7, hls.js, Inter Variable, Bebas Neue |
| Media | ffmpeg / ffprobe, mpv (opcional), HLS |
| TV | DLNA/UPnP AVTransport + Samsung Tizen WebSocket |
| Android | Kotlin, AndroidX, Media3 ExoPlayer 1.4, libtorrent4j 2.1 |
| Persistencia | `data/db.json` + archivos locales |

---

## 🚀 Instalación y uso (web)

### Requisitos

- **Node.js 22+** y npm
- **ffmpeg** y **ffprobe** (recomendado para pistas, subtítulos y HLS): `sudo apt install ffmpeg`
- **mpv** (opcional, para reproducir en el ordenador)
- Mismo WiFi para enviar a la TV

### Puesta en marcha

```bash
git clone https://github.com/datak0w/PedroFlix.git
cd PedroFlix
npm install
npm run build
npm start
```

Abre **http://localhost:8090**. Desde otro dispositivo de la red usa la IP local que muestra el arranque o el QR de **Conectar móvil**.

### Desarrollo

```bash
npm run dev      # servidor + Vite con recarga en caliente
npm test         # pruebas de humo (media utils, DLNA, mpv, player)
```

### Variables de entorno

| Variable | Descripción | Por defecto |
| --- | --- | --- |
| `PORT` | Puerto HTTP del servidor | `8090` |
| `HOST` | Interfaz de escucha | `0.0.0.0` |
| `PEDROFLIX_DATA` | Carpeta de datos persistentes | `./data` |

> Los datos (descargas, base de datos, caché de carátulas) pueden vivir en un disco externo: basta con enlazar `data` a esa ruta (`ln -s /ruta/disco/PedroFlix/data data`).

### Atajos del reproductor

`Espacio` / `K` play-pausa · `←` / `→` ±10 s · `F` pantalla completa · `M` silencio · `Esc` cerrar diálogos.

---

## 📥 Descargar e instalar en Android

### 1. Descargar el APK

- **Descarga directa:** [⬇️ PedroFlix-Android.apk](https://github.com/datak0w/PedroFlix/releases/latest/download/PedroFlix-Android.apk)
- O entra en **[Releases](https://github.com/datak0w/PedroFlix/releases)** → `v1.0.0` → **Assets** → `PedroFlix-Android.apk`.

| Dato | Valor |
| --- | --- |
| Versión mínima | Android 8.0 (API 28) o superior |
| Arquitecturas | `arm64-v8a`, `armeabi-v7a`, `x86_64` |
| Tamaño | ~61 MB |
| Paquete | `com.pedroflix.app` |

> Descárgalo directamente en el móvil o pásalo por USB, Telegram, Drive, etc. No requiere ordenador para funcionar.

### 2. Permitir instalar apps desconocidas

Android bloquea los APK que no vienen de Play Store. Al abrir el archivo descargado normalmente te pedirá permiso:

- **Samsung (One UI / Android 13-16):**
  `Ajustes` → `Seguridad y privacidad` → `Instalar apps desconocidas` → elige **Chrome** o **Mis archivos** → activa **Permitir desde esta fuente**.
- **Android stock / Pixel:**
  `Ajustes` → `Apps` → `Acceso especial` → `Instalar apps desconocidas` → elige el navegador o gestor de archivos → activa **Permitir desde esta fuente**.
- Vuelve a abrir el APK y pulsa **Instalar**.
- Si **Play Protect** avisa de que es una “app desconocida” o “no es segura”, pulsa **Más detalles** → **Instalar de todas formas**. El APK está firmado con clave de desarrollo, no con la clave de Play Store.

### 3. Primera apertura

- Acepta el permiso de **notificaciones** (Android 13+) para que el servicio de descargas en segundo plano muestre su aviso.
- Concede **Internet/WiFi** si el sistema lo solicita.
- Para **enviar a la TV**: conecta el móvil y la Samsung a la misma WiFi; pulsa **TV** en una versión o en el reproductor y elige la TV (o escribe su IP si no aparece por SSDP).
- Para **Ver ahora** no hace falta permiso de almacenamiento: usa la carpeta privada de la app (o la SD si hay una insertada) y borra el vídeo al salir del reproductor.

### 4. Permisos que usa la app

| Permiso | Para qué se usa |
| --- | --- |
| Internet / acceso a red | Buscar torrents, descargar, streaming y DLNA |
| Notificaciones (Android 13+) | Aviso del servicio de descargas en segundo plano |
| WiFi / multicast | Descubrir la Samsung TV por SSDP en la red local |
| Almacenamiento | **No requiere permiso especial**: usa almacenamiento privado de la app (o su carpeta propia en la SD) |
| Tráfico HTTP local | Servidor local efímero para enviar el vídeo a la TV (cleartext) |

### 5. Instalar por ADB (opcional)

```bash
adb install -r PedroFlix-Android.apk
```

Si ya tenías una versión con otra firma y da error, desinstala primero (se pierden ajustes/descargas):

```bash
adb uninstall com.pedroflix.app
adb install PedroFlix-Android.apk
```

Para actualizar a una versión nueva, descarga el APK y pulsa **Instalar** encima o usa `adb install -r` (conserva ajustes, progreso y descargas).

---

## 📱 Compilar e instalar Android

Requisitos: JDK 17 y Android SDK (compileSdk 35, minSdk 28).

```bash
cd android
./gradlew assembleRelease
adb install -r app/build/outputs/apk/release/app-release.apk
```

El APK de release se firma con la clave de depuración para instalación directa. También puedes descargar el APK desde la sección **Releases** de GitHub.

### Notas Android

- **Almacenamiento**: si hay tarjeta SD insertada se prioriza su carpeta de la app; si no, se usa almacenamiento interno privado (evita el bug de MediaProvider/FUSE de Android 16 con almacenamiento emulado).
- **Ver ahora**: usa `streamOnly`; solo pide las piezas necesarias y borra los archivos al salir del reproductor.
- **Enviar a TV**: el móvil levanta un servidor HTTP efímero (`0.0.0.0:puerto`) con soporte de `Range` y cabeceras DLNA; antes de enviar, precarga las piezas iniciales y finales (moov) para que la TV empiece sin errores. La TV y el móvil deben estar en la misma WiFi. Si no aparece por SSDP, añade su IP manualmente (Samsung suele usar el puerto `9197`).

---

## ⚙️ Ajustes

La página **Ajustes** se guarda en el servidor y se comparte entre todos los navegadores/dispositivos:

| Ajuste | Descripción |
| --- | --- |
| Idioma de audio preferido | Selecciona automáticamente la pista de audio con ese idioma si existe |
| Idioma de subtítulos preferido | Activa automáticamente subtítulos externos o incrustados en ese idioma |
| Tamaño de subtítulos | Pequeño / mediano / grande |
| Reanudar donde lo dejaste | Activa/desactiva la continuación automática |
| Borrar historial de progreso | Limpia todas las posiciones guardadas |
| Fuentes de búsqueda | Activa/desactiva TPB, Torrents CSV y Nyaa |

En Android las preferencias de idioma, reanudación e historial están en la pestaña **Ajustes** (icono de engranaje).

---

## 🔌 API principal

| Método | Ruta | Uso |
| --- | --- | --- |
| `GET` | `/api/info` | Info del servidor, URLs, QR, binarios disponibles |
| `GET` | `/api/search?q=&category=&providers=` | Buscar torrents agrupados |
| `GET` | `/api/downloads` | Listar descargas |
| `POST` | `/api/downloads` | Añadir magnet/infoHash |
| `POST` | `/api/downloads/:id/pause` \| `/resume` | Pausar / reanudar |
| `DELETE` | `/api/downloads/:id?deleteData=1` | Eliminar descarga |
| `POST` | `/api/downloads/:id/play` | Reproducir (`target`: `web`, `local`, `tv`) |
| `GET` / `POST` | `/api/player/command` | Play, pausa, seek, volumen, audio, subtítulos… |
| `GET` / `POST` | `/api/settings` | Leer / guardar ajustes |
| `POST` | `/api/settings/reset-progress` | Borrar historial de reproducción |
| `GET` | `/api/tv/devices` | TVs detectadas |
| `POST` | `/api/tv/discover` \| `/manual` \| `/preferred` \| `/key` | Gestionar Samsung TV / DLNA |
| `GET` | `/api/media/:id/:index/tracks` | Pistas de audio y subtítulos |
| `GET` | `/api/subtitles/:id/...` | Subtítulos convertidos a WebVTT |
| `GET` | `/stream/:id/:index/:name` | Streaming con `Range` y cabeceras DLNA |
| `GET` | `/hls/:id/:index/index.m3u8` | Transcodificación HLS bajo demanda |

Los eventos en tiempo real (`downloads`, `player`, `tvs`, `settings`, `notify`) viajan por **Socket.IO**.

---

## ☕ Invítame a unas cañitas

Si PedroFlix te resulta útil, puedes invitarme a unas cañitas en Buy Me a Coffee:

[![Págate unas cañitas](https://img.shields.io/badge/☕%20Págate%20unas%20cañitas-FFDD00?style=for-the-badge&logo=buymeacoffee&logoColor=black)](https://www.buymeacoffee.com/rastasteady)

Código del botón:

```html
<script type="text/javascript" src="https://cdnjs.buymeacoffee.com/1.0.0/button.prod.min.js" data-name="bmc-button" data-slug="rastasteady" data-color="#FFDD00" data-emoji="🍺" data-font="Bree" data-text="Págate unas cañitas" data-outline-color="#000000" data-font-color="#000000" data-coffee-color="#ffffff" ></script>
```

---

## ⚠️ Aviso legal

PedroFlix no aloja ni distribuye contenido: solo consulta fuentes públicas y descarga mediante BitTorrent. Úsalo de forma responsable y respeta la legislación de tu país.

## 📄 Licencia

MIT © [datak0w](https://github.com/datak0w)
