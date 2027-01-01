const LANGS = [
  { value: 'es', label: 'Español (ES)' },
  { value: 'en', label: 'English (EN)' },
  { value: 'it', label: 'Italiano (IT)' }
]

const dict = {
  en: {
    'Inicio': 'Home',
    'Descargas': 'Downloads',
    'Reproductor': 'Player',
    'TV': 'TV',
    'Ajustes': 'Settings',
    'Settings': 'Settings',
    'Conectar móvil': 'Connect phone',
    'Conectar el móvil por QR': 'Connect phone by QR',
    'En línea': 'Online',
    'Sin conexión': 'Offline',
    'Navegación principal': 'Main navigation',
    'PedroFlix - Inicio': 'PedroFlix - Home',
    'Italiano': 'Italian',
    'Español': 'Spanish',
    'Inglés': 'English',
    'Alemán': 'German',
    'Francés': 'French',
    'Portugués': 'Portuguese',
    'Ruso': 'Russian',
    'Japonés': 'Japanese',
    'Coreano': 'Korean',
    'Chino': 'Chinese',
    'Árabe': 'Arabic',
    'Hindi': 'Hindi',
    'Turco': 'Turkish',
    'Polaco': 'Polish',
    'Neerlandés': 'Dutch',
    'Sueco': 'Swedish',
    'Catalán': 'Catalan',
    'Español latino': 'Latin Spanish',
    'Idiomas': 'Languages',
    'Idioma de la aplicación': 'Application language',
    'Elige el idioma de la interfaz de PedroFlix.': 'Choose the language of the PedroFlix interface.',
    'Idiomas, subtítulos, reanudación y fuentes de búsqueda. Se guardan en el servidor y se aplican a todos tus dispositivos.': 'Languages, subtitles, resume and search sources. Saved on the server and applied to all your devices.',
    'Idioma de audio preferido': 'Preferred audio language',
    'Preferencias automáticas al empezar cualquier reproducción.': 'Automatic preferences when starting any playback.',
    'Se selecciona automáticamente al reproducir si está disponible.': 'Automatically selected on playback if available.',
    'Idioma de subtítulos preferido': 'Preferred subtitle language',
    'Si la película incluye subtítulos en ese idioma, se activan solos.': 'If the movie includes subtitles in that language, they turn on automatically.',
    'Tamaño de subtítulos': 'Subtitle size',
    'Automático (pista original)': 'Automatic (original track)',
    'Desactivados': 'Off',
    'Pequeños': 'Small',
    'Medianos': 'Medium',
    'Grandes': 'Large',
    'Reproducción': 'Playback',
    'Controla cómo se recuerda y reanuda lo que estás viendo.': 'Control how what you are watching is remembered and resumed.',
    'Reanudar donde lo dejaste': 'Resume where you left off',
    'Continúa desde la última posición guardada al volver a abrir una película o serie.': 'Continue from the last saved position when reopening a movie or series.',
    'Continúa desde la última posición guardada al volver a abrir una película.': 'Continue from the last saved position when reopening a movie.',
    'Historial de progreso': 'Progress history',
    'Borra las posiciones guardadas de todas las películas. Al volver a reproducir empezarán desde el principio.': 'Clears saved positions for all movies. They will start from the beginning when played again.',
    'Borra las posiciones guardadas de todas las películas.': 'Clears saved positions for all movies.',
    'Borrar progreso': 'Clear progress',
    'Borrar': 'Clear',
    'Fuentes de búsqueda': 'Search sources',
    'Elige qué buscadores de torrents usar al buscar.': 'Choose which torrent search engines to use.',
    'Servidor': 'Server',
    'ffmpeg disponible': 'ffmpeg available',
    'ffmpeg no detectado': 'ffmpeg not detected',
    'mpv disponible': 'mpv available',
    'mpv no detectado': 'mpv not detected',
    'Idioma de la aplicación guardado': 'Application language saved',
    'Todas las fuentes activadas': 'All sources enabled',
    'Fuentes de búsqueda actualizadas': 'Search sources updated',
    'Debe haber al menos una fuente de búsqueda activa': 'There must be at least one active search source',
    'Progreso de reproducción borrado': 'Playback progress cleared',
    'Idioma de audio guardado': 'Audio language saved',
    'Idioma de subtítulos guardado': 'Subtitle language saved',
    'Tamaño de subtítulos guardado': 'Subtitle size saved',
    'Reanudación activada': 'Resume enabled',
    'Reanudación desactivada': 'Resume disabled',
    'Búsquedas populares': 'Popular searches',
    'Mi biblioteca': 'My library',
    'Ver todo': 'See all',
    'Destacado en PedroFlix': 'Featured on PedroFlix',
    'Continuar viendo': 'Continue watching',
    'Buscar versiones': 'Search versions',
    'Explorar': 'Explore',
    'Buscar': 'Search',
    'Buscar torrents': 'Search torrents',
    'Ir a descargas': 'Go to downloads',
    'Nada en reproducción': 'Nothing playing',
    'Busca películas, series, anime…': 'Search movies, series, anime…',
    'Buscar en PedroFlix': 'Search PedroFlix',
    'Buscar títulos': 'Search titles',
    'Borrar búsqueda': 'Clear search',
    'Cargando': 'Loading',
    'Cargando vídeo…': 'Loading video…',
    'Transcodificando en directo…': 'Transcoding live…',
    'Toca para reproducir': 'Tap to play',
    'Reintentar': 'Retry',
    'Probar con transcodificación': 'Try transcoding',
    'Reproducir sin HLS': 'Play without HLS',
    'Todo': 'All',
    'Películas': 'Movies',
    'Series': 'Series',
    'Anime': 'Anime',
    'Audio': 'Audio',
    'Otros': 'Other',
    'Contenido': 'Content',
    'Busca en varias fuentes': 'Search multiple sources',
    'TPB, Torrents CSV y Nyaa a la vez, agrupados por título.': 'TPB, Torrents CSV and Nyaa at once, grouped by title.',
    'Descarga y reproduce a la vez': 'Download and stream at the same time',
    'Streaming secuencial con WebTorrent, sin esperar al final.': 'Sequential streaming with WebTorrent, no need to wait for the end.',
    'Móvil, PC o tu TV': 'Phone, PC or your TV',
    'Elige pantalla en un toque y controla todo desde el móvil.': 'Choose a screen with one tap and control everything from your phone.',
    'Añadir un magnet o infoHash manualmente': 'Add a magnet or infoHash manually',
    'Añadir': 'Add',
    'Añadir a descargas': 'Add to downloads',
    'Abrir': 'Open',
    'Abrir en descargas': 'Open in downloads',
    'Abrir en Descargas': 'Open in Downloads',
    'Abrir reproductor': 'Open player',
    'Busca algo que te guste y pulsa «Ver aquí» para empezar a reproducirlo mientras se descarga.': 'Find something you like and press “Play here” to start watching while it downloads.',
    'Sin resultados para': 'No results for',
    'Prueba con menos palabras, revisa la ortografía o cambia de categoría.': 'Try fewer words, check the spelling or change category.',
    'Volver al inicio': 'Back to home',
    'Volver': 'Back',
    'Todo': 'All',
    'Versiones disponibles': 'Available versions',
    'versiones disponibles': 'available versions',
    'versión disponible': 'available version',
    'Elige una fuente para reproducir o descargar': 'Choose a source to play or download',
    'En tu biblioteca': 'In your library',
    'Archivos': 'Files',
    'Archivo': 'File',
    'Principal': 'Main',
    'Vídeo': 'Video',
    'Se reproduce por defecto': 'Plays by default',
    'Reproducir aquí': 'Play here',
    'Reproducir en este dispositivo': 'Play on this device',
    'Reproducir en este ordenador (mpv)': 'Play on this computer (mpv)',
    'Reproducir en el ordenador': 'Play on the computer',
    'Reproducir en el ordenador (mpv)': 'Play on the computer (mpv)',
    'Reproducir en la Samsung TV': 'Play on the TV',
    'Reproducir en la TV': 'Play on the TV',
    'Enviar a TV': 'Send to TV',
    'Enviar a la TV': 'Send to TV',
    'Enviar a la Samsung TV': 'Send to the TV',
    'En PC (mpv)': 'On PC (mpv)',
    'Este dispositivo': 'This device',
    'Este dispositivo:': 'This device:',
    'Ordenador · mpv': 'Computer · mpv',
    'Samsung TV': 'TV',
    'Gestionar en Descargas': 'Manage in Downloads',
    'Descargar': 'Download',
    'Descargando': 'Downloading',
    'Completado': 'Completed',
    'Obteniendo metadatos': 'Fetching metadata',
    'Obteniendo metadatos del torrent…': 'Fetching torrent metadata…',
    'Buscando pares': 'Searching for peers',
    'En pausa': 'Paused',
    'Detenido': 'Stopped',
    'Error': 'Error',
    'Sin reproducción': 'Not playing',
    'Reproduciendo': 'Playing',
    'Listo para ver': 'Ready to watch',
    'En reproducción': 'Now playing',
    'En tu lista': 'In your list',
    'Tamaño': 'Size',
    'Velocidad': 'Speed',
    'Pares / ratio': 'Peers / ratio',
    'Restante': 'Remaining',
    'Estado': 'Status',
    'Eliminar descarga': 'Delete download',
    'Eliminar': 'Delete',
    'Cancelar': 'Cancel',
    '¿Quitar esta descarga?': 'Remove this download?',
    'Eliminar también los archivos descargados': 'Also delete downloaded files',
    'Si no eliminas los archivos, los datos parciales se conservarán en la carpeta de descargas.': 'If you do not delete the files, partial data will be kept in the downloads folder.',
    'Pausar descarga': 'Pause download',
    'Reanudar descarga': 'Resume download',
    'Pausar': 'Pause',
    'Reanudar': 'Resume',
    'Reproducir': 'Play',
    'Detener': 'Stop',
    'Play': 'Play',
    'Stop': 'Stop',
    'Pausa': 'Pause',
    'Silenciar': 'Mute',
    'Silencio': 'Mute',
    'Volumen': 'Volume',
    'Subir volumen': 'Volume up',
    'Bajar volumen': 'Volume down',
    'Pantalla completa': 'Fullscreen',
    'Salir de pantalla completa': 'Exit fullscreen',
    'Avanzar 10 s': 'Forward 10 s',
    'Retroceder 10 s': 'Back 10 s',
    'Avanzar 10 segundos': 'Forward 10 seconds',
    'Retroceder 10 segundos': 'Back 10 seconds',
    'Reproducción actual': 'Now playing',
    'Control remoto': 'Remote control',
    'Control desde el móvil': 'Control from phone',
    'Opciones de audio y subtítulos': 'Audio and subtitle options',
    'Opciones del reproductor': 'Player options',
    'Audio y subtítulos': 'Audio & subtitles',
    'Subtítulos': 'Subtitles',
    'Sin subtítulos': 'No subtitles',
    'Forzados': 'Forced',
    'Incrustado': 'Embedded',
    'Predeterminada': 'Default',
    'Pista de audio': 'Audio track',
    'Analizando pistas de audio y subtítulos…': 'Analyzing audio and subtitle tracks…',
    'Leyendo pistas del archivo…': 'Reading file tracks…',
    'Los subtítulos no están disponibles al reproducir en la TV. Puedes activarlos en este dispositivo o en el PC (mpv).': 'Subtitles are not available when playing on the TV. You can enable them on this device or on the PC (mpv).',
    'En la TV (DLNA) los subtítulos no están disponibles y cambiar de audio reinicia la reproducción mediante transcodificación.': 'On the TV (DLNA) subtitles are not available and changing audio restarts playback via transcoding.',
    'Cambiar de audio en el navegador usa transcodificación y reinicia la reproducción desde el principio.': 'Changing audio in the browser uses transcoding and restarts playback from the beginning.',
    'Transcodificación HLS': 'HLS transcoding',
    'Transcodificar en directo con ffmpeg (para códecs no compatibles con el navegador o la TV)': 'Transcode live with ffmpeg (for codecs not supported by the browser or TV)',
    'Opciones': 'Options',
    'Volver al reproductor': 'Back to player',
    'Saltar intro': 'Skip intro',
    'Intro de PedroFlix': 'PedroFlix intro',
    'Conecta tu móvil a PedroFlix': 'Connect your phone to PedroFlix',
    'Escanea con la cámara': 'Scan with the camera',
    'Abre esta dirección en el móvil conectado a la misma WiFi. Desde ahí podrás buscar, descargar y controlar la reproducción en cualquier pantalla.': 'Open this address on the phone connected to the same WiFi. From there you can search, download and control playback on any screen.',
    'Abre esa dirección en el móvil o en otro ordenador de la misma WiFi: verás las descargas, el reproductor y este mismo mando.': 'Open that address on your phone or another computer on the same WiFi: you will see downloads, the player and this same remote.',
    'Copiar URL': 'Copy URL',
    'Cerrar': 'Close',
    'Cerrar aviso': 'Dismiss notice',
    'URL copiada al portapapeles': 'URL copied to clipboard',
    'No se pudo copiar': 'Could not copy',
    'No se pudo copiar automáticamente': 'Could not copy automatically',
    'Copiar enlace magnet': 'Copy magnet link',
    'Magnet copiado al portapapeles': 'Magnet copied to clipboard',
    'No se pudo copiar el magnet': 'Could not copy magnet',
    'Salón': 'Living room',
    'Televisores detectados': 'Detected TVs',
    'Buscar TVs': 'Search TVs',
    'No hay TVs detectadas': 'No TVs detected',
    'No se encontraron TVs. Comprueba que la TV está encendida y en la misma red WiFi.': 'No TVs found. Check that the TV is on and on the same WiFi network.',
    'Preferida': 'Preferred',
    'Solo mando': 'Remote only',
    'Enviar a la TV': 'Send to TV',
    'Añadir por IP': 'Add by IP',
    'Dirección IP de la TV': 'TV IP address',
    'IP de la TV (ej. 192.168.1.50)': 'TV IP (e.g. 192.168.1.50)',
    'Usar esta TV': 'Use this TV',
    'Encender / apagar TV': 'Turn TV on / off',
    'En la TV ahora': 'Now on TV',
    'Reproducción en la TV': 'TV playback',
    'Mando Samsung': 'TV remote',
    'PEDROFLIX': 'PEDROFLIX',
    'Aviso legal': 'Legal notice',
    'Archivo': 'File',
    'Torrent': 'Torrent',
    'Progreso': 'Progress',
    'Volver': 'Back',
    'Atajos:': 'Shortcuts:',
    'play/pausa': 'play/pause',
    'silencio': 'mute',
    'pantalla completa': 'fullscreen',
    'subtítulos': 'subtitles'
  },
  it: {
    'Inicio': 'Home',
    'Descargas': 'Download',
    'Reproductor': 'Player',
    'TV': 'TV',
    'Ajustes': 'Impostazioni',
    'Settings': 'Impostazioni',
    'Conectar móvil': 'Collega telefono',
    'Conectar el móvil por QR': 'Collega il telefono con QR',
    'En línea': 'Online',
    'Sin conexión': 'Offline',
    'Navegación principal': 'Navigazione principale',
    'PedroFlix - Inicio': 'PedroFlix - Home',
    'Italiano': 'Italiano',
    'Español': 'Spagnolo',
    'Inglés': 'Inglese',
    'Alemán': 'Tedesco',
    'Francés': 'Francese',
    'Portugués': 'Portoghese',
    'Ruso': 'Russo',
    'Japonés': 'Giapponese',
    'Coreano': 'Coreano',
    'Chino': 'Cinese',
    'Árabe': 'Arabo',
    'Hindi': 'Hindi',
    'Turco': 'Turco',
    'Polaco': 'Polacco',
    'Neerlandés': 'Olandese',
    'Sueco': 'Svedese',
    'Catalán': 'Catalano',
    'Español latino': 'Spagnolo latinoamericano',
    'Idiomas': 'Lingue',
    'Idioma de la aplicación': "Lingua dell'applicazione",
    "Elige el idioma de la interfaz de PedroFlix.": "Scegli la lingua dell'interfaccia di PedroFlix.",
    'Idiomas, subtítulos, reanudación y fuentes de búsqueda. Se guardan en el servidor y se aplican a todos tus dispositivos.': 'Lingue, sottotitoli, ripresa e fonti di ricerca. Salvati sul server e applicati a tutti i tuoi dispositivi.',
    'Idioma de audio preferido': 'Lingua audio preferita',
    'Preferencias automáticas al empezar cualquier reproducción.': 'Preferenze automatiche all’avvio di qualsiasi riproduzione.',
    'Se selecciona automáticamente al reproducir si está disponible.': 'Selezionata automaticamente in riproduzione se disponibile.',
    'Idioma de subtítulos preferido': 'Lingua sottotitoli preferita',
    'Si la película incluye subtítulos en ese idioma, se activan solos.': 'Se il film include sottotitoli in quella lingua, si attivano da soli.',
    'Tamaño de subtítulos': 'Dimensione sottotitoli',
    'Automático (pista original)': 'Automatico (traccia originale)',
    'Desactivados': 'Disattivati',
    'Pequeños': 'Piccoli',
    'Medianos': 'Medi',
    'Grandes': 'Grandi',
    'Reproducción': 'Riproduzione',
    'Controla cómo se recuerda y reanuda lo que estás viendo.': 'Controlla come viene ricordato e ripreso ciò che stai guardando.',
    'Reanudar donde lo dejaste': 'Riprendi da dove eri rimasto',
    'Continúa desde la última posición guardada al volver a abrir una película o serie.': "Continua dall'ultima posizione salvata riaprendo un film o una serie.",
    'Continúa desde la última posición guardada al volver a abrir una película.': "Continua dall'ultima posizione salvata riaprendo un film.",
    'Historial de progreso': 'Cronologia avanzamento',
    'Borra las posiciones guardadas de todas las películas. Al volver a reproducir empezarán desde el principio.': "Cancella le posizioni salvate di tutti i film. Riproducendoli di nuovo partiranno dall'inizio.",
    'Borra las posiciones guardadas de todas las películas.': 'Cancella le posizioni salvate di tutti i film.',
    'Borrar progreso': 'Cancella avanzamento',
    'Borrar': 'Cancella',
    'Fuentes de búsqueda': 'Fonti di ricerca',
    'Elige qué buscadores de torrents usar al buscar.': 'Scegli quali motori di ricerca torrent usare.',
    'Servidor': 'Server',
    'ffmpeg disponible': 'ffmpeg disponibile',
    'ffmpeg no detectado': 'ffmpeg non rilevato',
    'mpv disponible': 'mpv disponibile',
    'mpv no detectado': 'mpv non rilevato',
    'Idioma de la aplicación guardado': "Lingua dell'applicazione salvata",
    'Todas las fuentes activadas': 'Tutte le fonti attivate',
    'Fuentes de búsqueda actualizadas': 'Fonti di ricerca aggiornate',
    'Debe haber al menos una fuente de búsqueda activa': 'Deve esserci almeno una fonte di ricerca attiva',
    'Progreso de reproducción borrado': 'Cronologia di riproduzione cancellata',
    'Idioma de audio guardado': 'Lingua audio salvata',
    'Idioma de subtítulos guardado': 'Lingua sottotitoli salvata',
    'Tamaño de subtítulos guardado': 'Dimensione sottotitoli salvata',
    'Reanudación activada': 'Ripresa attivata',
    'Reanudación desactivada': 'Ripresa disattivata',
    'Búsquedas populares': 'Ricerche popolari',
    'Mi biblioteca': 'La mia libreria',
    'Ver todo': 'Vedi tutto',
    'Destacado en PedroFlix': 'In evidenza su PedroFlix',
    'Continuar viendo': 'Continua a guardare',
    'Buscar versiones': 'Cerca versioni',
    'Explorar': 'Esplora',
    'Buscar': 'Cerca',
    'Buscar torrents': 'Cerca torrent',
    'Ir a descargas': 'Vai ai download',
    'Nada en reproducción': 'Nessuna riproduzione',
    'Busca películas, series, anime…': 'Cerca film, serie, anime…',
    'Buscar en PedroFlix': 'Cerca su PedroFlix',
    'Buscar títulos': 'Cerca titoli',
    'Borrar búsqueda': 'Cancella ricerca',
    'Cargando': 'Caricamento',
    'Cargando vídeo…': 'Caricamento video…',
    'Transcodificando en directo…': 'Transcodifica in tempo reale…',
    'Toca para reproducir': 'Tocca per riprodurre',
    'Reintentar': 'Riprova',
    'Probar con transcodificación': 'Prova con transcodifica',
    'Reproducir sin HLS': 'Riproduci senza HLS',
    'Todo': 'Tutto',
    'Películas': 'Film',
    'Series': 'Serie',
    'Anime': 'Anime',
    'Audio': 'Audio',
    'Otros': 'Altro',
    'Contenido': 'Contenuto',
    'Busca en varias fuentes': 'Cerca in più fonti',
    'TPB, Torrents CSV y Nyaa a la vez, agrupados por título.': 'TPB, Torrents CSV e Nyaa insieme, raggruppati per titolo.',
    'Descarga y reproduce a la vez': 'Scarica e riproduci insieme',
    'Streaming secuencial con WebTorrent, sin esperar al final.': 'Streaming sequenziale con WebTorrent, senza aspettare la fine.',
    'Móvil, PC o tu TV': 'Telefono, PC o la tua TV',
    'Elige pantalla en un toque y controla todo desde el móvil.': 'Scegli lo schermo con un tocco e controlla tutto dal telefono.',
    'Añadir un magnet o infoHash manualmente': 'Aggiungi un magnet o infoHash manualmente',
    'Añadir': 'Aggiungi',
    'Añadir a descargas': 'Aggiungi ai download',
    'Abrir': 'Apri',
    'Abrir en descargas': 'Apri nei download',
    'Abrir en Descargas': 'Apri in Download',
    'Abrir reproductor': 'Apri player',
    'Busca algo que te guste y pulsa «Ver aquí» para empezar a reproducirlo mientras se descarga.': 'Trova qualcosa che ti piace e premi «Riproduci qui» per iniziare a guardarlo mentre scarica.',
    'Sin resultados para': 'Nessun risultato per',
    'Prueba con menos palabras, revisa la ortografía o cambia de categoría.': "Prova con meno parole, controlla l'ortografia o cambia categoria.",
    'Volver al inicio': 'Torna alla home',
    'Volver': 'Indietro',
    'Versiones disponibles': 'Versioni disponibili',
    'versiones disponibles': 'versioni disponibili',
    'versión disponible': 'versione disponibile',
    'Elige una fuente para reproducir o descargar': 'Scegli una fonte per riprodurre o scaricare',
    'En tu biblioteca': 'Nella tua libreria',
    'Archivos': 'File',
    'Archivo': 'File',
    'Principal': 'Principale',
    'Vídeo': 'Video',
    'Se reproduce por defecto': 'Riproduci per impostazione predefinita',
    'Reproducir aquí': 'Riproduci qui',
    'Reproducir en este dispositivo': 'Riproduci su questo dispositivo',
    'Reproducir en este ordenador (mpv)': 'Riproduci su questo computer (mpv)',
    'Reproducir en el ordenador': 'Riproduci sul computer',
    'Reproducir en el ordenador (mpv)': 'Riproduci sul computer (mpv)',
    'Reproducir en la Samsung TV': 'Riproduci sulla TV',
    'Reproducir en la TV': 'Riproduci sulla TV',
    'Enviar a TV': 'Invia alla TV',
    'Enviar a la TV': 'Invia alla TV',
    'Enviar a la Samsung TV': 'Invia alla TV',
    'En PC (mpv)': 'Su PC (mpv)',
    'Este dispositivo': 'Questo dispositivo',
    'Este dispositivo:': 'Questo dispositivo:',
    'Ordenador · mpv': 'Computer · mpv',
    'Samsung TV': 'TV',
    'Gestionar en Descargas': 'Gestisci in Download',
    'Descargar': 'Scarica',
    'Descargando': 'Download in corso',
    'Completado': 'Completato',
    'Obteniendo metadatos': 'Recupero metadati',
    'Obteniendo metadatos del torrent…': 'Recupero metadati del torrent…',
    'Buscando pares': 'Ricerca peer',
    'En pausa': 'In pausa',
    'Detenido': 'Fermato',
    'Error': 'Errore',
    'Sin reproducción': 'Nessuna riproduzione',
    'Reproduciendo': 'In riproduzione',
    'Listo para ver': 'Pronto da vedere',
    'En reproducción': 'In riproduzione',
    'En tu lista': 'Nella tua lista',
    'Tamaño': 'Dimensione',
    'Velocidad': 'Velocità',
    'Pares / ratio': 'Peer / ratio',
    'Restante': 'Rimanente',
    'Estado': 'Stato',
    'Eliminar descarga': 'Elimina download',
    'Eliminar': 'Elimina',
    'Cancelar': 'Annulla',
    '¿Quitar esta descarga?': 'Rimuovere questo download?',
    'Eliminar también los archivos descargados': 'Elimina anche i file scaricati',
    'Si no eliminas los archivos, los datos parciales se conservarán en la carpeta de descargas.': 'Se non elimini i file, i dati parziali verranno conservati nella cartella download.',
    'Pausar descarga': 'Metti in pausa il download',
    'Reanudar descarga': 'Riprendi download',
    'Pausar': 'Pausa',
    'Reanudar': 'Riprendi',
    'Reproducir': 'Riproduci',
    'Detener': 'Ferma',
    'Play': 'Play',
    'Stop': 'Stop',
    'Pausa': 'Pausa',
    'Silenciar': 'Silenzia',
    'Silencio': 'Silenzio',
    'Volumen': 'Volume',
    'Subir volumen': 'Alza volume',
    'Bajar volumen': 'Abbassa volume',
    'Pantalla completa': 'Schermo intero',
    'Salir de pantalla completa': 'Esci da schermo intero',
    'Avanzar 10 s': 'Avanti 10 s',
    'Retroceder 10 s': 'Indietro 10 s',
    'Avanzar 10 segundos': 'Avanti 10 secondi',
    'Retroceder 10 segundos': 'Indietro 10 secondi',
    'Reproducción actual': 'In riproduzione',
    'Control remoto': 'Telecomando',
    'Control desde el móvil': 'Controllo dal telefono',
    'Opciones de audio y subtítulos': 'Opzioni audio e sottotitoli',
    'Opciones del reproductor': 'Opzioni del player',
    'Audio y subtítulos': 'Audio e sottotitoli',
    'Subtítulos': 'Sottotitoli',
    'Sin subtítulos': 'Nessun sottotitolo',
    'Forzados': 'Forzati',
    'Incrustado': 'Incorporato',
    'Predeterminada': 'Predefinita',
    'Pista de audio': 'Traccia audio',
    'Analizando pistas de audio y subtítulos…': 'Analisi tracce audio e sottotitoli…',
    'Leyendo pistas del archivo…': 'Lettura tracce del file…',
    'Los subtítulos no están disponibles al reproducir en la TV. Puedes activarlos en este dispositivo o en el PC (mpv).': 'I sottotitoli non sono disponibili riproducendo sulla TV. Puoi attivarli su questo dispositivo o sul PC (mpv).',
    'En la TV (DLNA) los subtítulos no están disponibles y cambiar de audio reinicia la reproducción mediante transcodificación.': 'Sulla TV (DLNA) i sottotitoli non sono disponibili e cambiare audio riavvia la riproduzione tramite transcodifica.',
    'Cambiar de audio en el navegador usa transcodificación y reinicia la reproducción desde el principio.': 'Cambiare audio nel browser usa transcodifica e riavvia la riproduzione dall’inizio.',
    'Transcodificación HLS': 'Transcodifica HLS',
    'Transcodificar en directo con ffmpeg (para códecs no compatibles con el navegador o la TV)': 'Transcodifica in tempo reale con ffmpeg (per codec non supportati dal browser o dalla TV)',
    'Opciones': 'Opzioni',
    'Volver al reproductor': 'Torna al player',
    'Saltar intro': 'Salta intro',
    'Intro de PedroFlix': 'Intro di PedroFlix',
    'Conecta tu móvil a PedroFlix': 'Collega il telefono a PedroFlix',
    'Escanea con la cámara': 'Scansiona con la fotocamera',
    'Abre esta dirección en el móvil conectado a la misma WiFi. Desde ahí podrás buscar, descargar y controlar la reproducción en cualquier pantalla.': 'Apri questo indirizzo sul telefono connesso alla stessa WiFi. Da lì potrai cercare, scaricare e controllare la riproduzione su qualsiasi schermo.',
    'Abre esa dirección en el móvil o en otro ordenador de la misma WiFi: verás las descargas, el reproductor y este mismo mando.': 'Apri quell’indirizzo sul telefono o su un altro computer sulla stessa WiFi: vedrai download, player e questo stesso telecomando.',
    'Copiar URL': 'Copia URL',
    'Cerrar': 'Chiudi',
    'Cerrar aviso': 'Chiudi avviso',
    'URL copiada al portapapeles': 'URL copiato negli appunti',
    'No se pudo copiar': 'Impossibile copiare',
    'No se pudo copiar automáticamente': 'Impossibile copiare automaticamente',
    'Copiar enlace magnet': 'Copia link magnet',
    'Magnet copiado al portapapeles': 'Magnet copiato negli appunti',
    'No se pudo copiar el magnet': 'Impossibile copiare il magnet',
    'Salón': 'Salotto',
    'Televisores detectados': 'TV rilevate',
    'Buscar TVs': 'Cerca TV',
    'No hay TVs detectadas': 'Nessuna TV rilevata',
    'No se encontraron TVs. Comprueba que la TV está encendida y en la misma red WiFi.': 'Nessuna TV trovata. Controlla che la TV sia accesa e sulla stessa rete WiFi.',
    'Preferida': 'Preferita',
    'Solo mando': 'Solo telecomando',
    'Añadir por IP': 'Aggiungi per IP',
    'Dirección IP de la TV': 'Indirizzo IP della TV',
    'IP de la TV (ej. 192.168.1.50)': 'IP TV (es. 192.168.1.50)',
    'Usar esta TV': 'Usa questa TV',
    'Encender / apagar TV': 'Accendi / spegni TV',
    'En la TV ahora': 'Ora sulla TV',
    'Reproducción en la TV': 'Riproduzione sulla TV',
    'Mando Samsung': 'Telecomando TV',
    'Torrent': 'Torrent',
    'Progreso': 'Avanzamento',
    'Atajos:': 'Scorciatoie:',
    'play/pausa': 'play/pausa',
    'silencio': 'muto',
    'pantalla completa': 'schermo intero',
    'subtítulos': 'sottotitoli'
  }
}

Object.assign(dict.en, {
  'Buscar torrents en': 'Search torrents in',
  'Todos los idiomas': 'All languages',
  'Filtro de idioma guardado': 'Language filter saved',
  'Tendencias': 'Trending',
  'Torrents populares ahora mismo': 'Popular torrents right now',
  'Títulos populares para descubrir': 'Popular titles to discover',
  'Nuevas películas': 'New movies',
  'Estrenos en castellano': 'Spanish releases',
  'Últimos estrenos en español': 'Latest releases in Spanish',
  'Estrenos recientes': 'Recent releases',
  'Películas populares': 'Popular movies',
  'Imprescindibles': 'Must-see',
  'Series populares': 'Popular series',
  'Series que todo el mundo ve': 'Series everyone is watching',
  'Noruego': 'Norwegian', 'Danés': 'Danish', 'Finés': 'Finnish',
  'Griego': 'Greek', 'Hebreo': 'Hebrew', 'Ucraniano': 'Ukrainian',
  'Euskera': 'Basque', 'Gallego': 'Galician', 'Varios idiomas': 'Multiple languages'
})
Object.assign(dict.it, {
  'Buscar torrents en': 'Cerca torrent in',
  'Todos los idiomas': 'Tutte le lingue',
  'Filtro de idioma guardado': 'Filtro lingua salvato',
  'Tendencias': 'Di tendenza',
  'Torrents populares ahora mismo': 'Torrent popolari in questo momento',
  'Títulos populares para descubrir': 'Titoli popolari da scoprire',
  'Nuevas películas': 'Nuovi film',
  'Estrenos en castellano': 'Uscite in spagnolo',
  'Últimos estrenos en español': 'Ultime uscite in spagnolo',
  'Estrenos recientes': 'Uscite recenti',
  'Películas populares': 'Film popolari',
  'Imprescindibles': 'Da non perdere',
  'Series populares': 'Serie popolari',
  'Series que todo el mundo ve': 'Serie che tutti guardano',
  'Noruego': 'Norvegese', 'Danés': 'Danese', 'Finés': 'Finlandese',
  'Griego': 'Greco', 'Hebreo': 'Ebraico', 'Ucraniano': 'Ucraino',
  'Euskera': 'Basco', 'Gallego': 'Gallego', 'Varios idiomas': 'Più lingue'
})

const rules = {
  en: [
    [/^(\d+) versiones disponibles$/, '$1 versions available'],
    [/^(\d+) versión disponible$/, '$1 version available'],
    [/^(\d+) títulos?$/, '$1 titles'],
    [/^(\d+) títulos? · (\d+) versiones?$/, '$1 titles · $2 versions'],
    [/^(\d+) versión · (\d+) versiones$/, '$1 version · $2 versions'],
    [/^Descargando · (\d+)%$/, 'Downloading · $1%'],
    [/^En pausa · (\d+)%$/, 'Paused · $1%'],
    [/^En pausa · Continúa donde lo dejaste\.$/, 'Paused · Continue where you left off.'],
    [/^Reproduciendo ahora · Vuelve al reproductor para seguir viéndolo\.$/, 'Playing now · Go back to the player to keep watching.'],
    [/^(\d+) activo(s)?$/, '$1 active'],
    [/^(\d+) archivo(s)? reproducibles?$/, '$1 playable file(s)']
  ],
  it: [
    [/^(\d+) versiones disponibles$/, '$1 versioni disponibili'],
    [/^(\d+) versión disponible$/, '$1 versione disponibile'],
    [/^(\d+) títulos?$/, '$1 titoli'],
    [/^(\d+) títulos? · (\d+) versiones?$/, '$1 titoli · $2 versioni'],
    [/^(\d+) versión · (\d+) versiones$/, '$1 versione · $2 versioni'],
    [/^Descargando · (\d+)%$/, 'Download in corso · $1%'],
    [/^En pausa · (\d+)%$/, 'In pausa · $1%'],
    [/^En pausa · Continúa donde lo dejaste\.$/, 'In pausa · Riprendi da dove eri rimasto.'],
    [/^Reproduciendo ahora · Vuelve al reproductor para seguir viéndolo\.$/, 'In riproduzione · Torna al player per continuare.'],
    [/^(\d+) activo(s)?$/, '$1 attivo/i'],
    [/^(\d+) archivo(s)? reproducibles?$/, '$1 file riproducibile/i']
  ]
}

let current = 'es'
let observer = null
let applying = false
let scheduled = false
let pendingRoot = null
const textState = new WeakMap()
const attrState = new WeakMap()

function cleanKey(value) {
  return String(value || '').trim().replace(/\s+/g, ' ')
}

function translateKey(source) {
  if (!source || current === 'es') return source
  const key = cleanKey(source)
  if (!key) return source
  const table = dict[current] || {}
  if (table[key] != null) return table[key]
  for (const [pattern, replacement] of rules[current] || []) {
    if (pattern.test(key)) return key.replace(pattern, replacement)
  }
  return source
}

function translateText(node) {
  const value = node.nodeValue || ''
  const match = value.match(/^(\s*)([\s\S]*?)(\s*)$/)
  if (!match) return
  const prefix = match[1]
  const core = match[2]
  const suffix = match[3]
  if (!core.trim() || !/[A-Za-zÁÉÍÓÚáéíóúñÑ¿¡]/.test(core)) return
  const prev = textState.get(node)
  const source = prev && value === prev.output ? prev.source : core
  const out = translateKey(source)
  if (out !== source) {
    const next = prefix + out + suffix
    textState.set(node, { source: cleanKey(source), output: next })
    if (next !== value) {
      applying = true
      node.nodeValue = next
      applying = false
    }
  } else if (current === 'es' && prev && prev.source) {
    const next = prefix + prev.source + suffix
    if (next !== value) {
      applying = true
      node.nodeValue = next
      applying = false
    }
    textState.delete(node)
  } else if (out !== source) {
    textState.set(node, { source: cleanKey(source), output: value })
  }
}

function translateAttrs(el) {
  if (!(el instanceof Element)) return
  const attrs = ['placeholder', 'title', 'aria-label', 'alt']
  let map = attrState.get(el)
  for (const attr of attrs) {
    if (!el.hasAttribute(attr)) continue
    const value = el.getAttribute(attr) || ''
    const old = map && map[attr]
    const source = old && value === old.output ? old.source : value
    const out = translateKey(source)
    if (out !== source) {
      if (!map) { map = {}; attrState.set(el, map) }
      map[attr] = { source: cleanKey(source), output: out }
      if (out !== value) {
        applying = true
        el.setAttribute(attr, out)
        applying = false
      }
    } else if (current === 'es' && old) {
      if (old.source !== value) {
        applying = true
        el.setAttribute(attr, old.source)
        applying = false
      }
      delete map[attr]
    }
  }
}

function skipNode(node) {
  const el = node.nodeType === Node.TEXT_NODE ? node.parentElement : node
  if (!el || !(el instanceof Element)) return true
  const tag = el.tagName
  if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA' || tag === 'CODE' || tag === 'PRE') return true
  return !!el.closest('[data-i18n-skip]')
}

function translateTree(root) {
  if (!root) return
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      return skipNode(node) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
    }
  })
  let node
  while ((node = walker.nextNode())) translateText(node)
  if (root instanceof Element) translateAttrs(root)
  if (root.querySelectorAll) {
    root.querySelectorAll('[placeholder],[title],[aria-label],[alt]').forEach(translateAttrs)
  }
}

export function refreshTranslations() {
  if (typeof document === 'undefined' || !document.body) return
  translateTree(document.body)
}

function scheduleTranslate(root) {
  pendingRoot = pendingRoot || root
  if (scheduled) return
  scheduled = true
  const run = () => {
    scheduled = false
    const target = pendingRoot
    pendingRoot = null
    if (applying) return
    translateTree(target && target.isConnected ? target : document.body)
  }
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run)
  else setTimeout(run, 0)
}

export function initI18n() {
  if (typeof window === 'undefined' || observer) return
  translateTree(document.body)
  observer = new MutationObserver((mutations) => {
    if (applying) return
    for (const m of mutations) {
      if (m.type === 'characterData') {
        if (m.target && m.target.parentElement) {
          if (!skipNode(m.target)) translateText(m.target)
        }
      } else if (m.type === 'attributes') {
        if (m.target instanceof Element && !skipNode(m.target)) translateAttrs(m.target)
      } else if (m.type === 'childList') {
        for (const added of m.addedNodes) {
          if (added.nodeType === Node.TEXT_NODE) {
            if (!skipNode(added)) translateText(added)
          } else if (added.nodeType === Node.ELEMENT_NODE) {
            scheduleTranslate(added)
          }
        }
      }
    }
  })
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['placeholder', 'title', 'aria-label', 'alt']
  })
}

export function setUiLang(lang) {
  const next = ['es', 'en', 'it'].includes(lang) ? lang : 'es'
  if (next === current) return
  current = next
  try { document.documentElement.lang = next } catch {}
  refreshTranslations()
}

export function getUiLang () { return current }
export { LANGS as UI_LANGS }
