package com.pedroflix.app

import android.app.Dialog
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.ColorDrawable
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.view.animation.DecelerateInterpolator
import android.net.Uri
import android.text.InputType
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.RadioButton
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.content.res.ResourcesCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.media3.common.C
import androidx.media3.common.Format
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.TrackSelectionOverride
import androidx.media3.common.Tracks
import androidx.media3.datasource.DataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.exoplayer.trackselection.DefaultTrackSelector
import androidx.media3.ui.PlayerView
import androidx.mediarouter.app.MediaRouteButton
import com.google.android.gms.cast.CastMediaControlIntent
import com.google.android.gms.cast.MediaInfo
import com.google.android.gms.cast.MediaLoadRequestData
import com.google.android.gms.cast.MediaMetadata
import com.google.android.gms.cast.framework.CastButtonFactory
import com.google.android.gms.cast.framework.CastContext
import com.google.android.gms.cast.framework.CastSession
import com.google.android.gms.cast.framework.SessionManagerListener
import java.util.Locale

class PlayerActivity : AppCompatActivity() {
    private var player: ExoPlayer? = null
    private var trackSelector: DefaultTrackSelector? = null
    private lateinit var playerView: PlayerView
    private lateinit var titleView: TextView
    private lateinit var castButton: TextView
    private lateinit var chromecastButton: MediaRouteButton
    private lateinit var loadingStatus: TextView
    private lateinit var introOverlay: android.widget.FrameLayout
    private lateinit var introMonogram: TextView
    private lateinit var introWord: LinearLayout
    private lateinit var introLine: View
    private lateinit var introSkip: TextView
    private val introLetters = ArrayList<TextView>()
    private val introHandler = Handler(Looper.getMainLooper())
    private var introActive = false
    private var introSound: AudioTrack? = null

    private var infoHash: String = ""
    private var fileIndex: Int = -1
    private var mediaTitle: String = ""
    private var subtitlesDisabled = true
    private var tracks: Tracks? = null
    private var errorShown = false
    private var prefsApplied = false
    private var autoCast = false
    private var casting = false
    private var castServer: CastServer? = null
    private var castTv: TvDevice? = null
    private var castContext: CastContext? = null
    private var chromecastServer: CastServer? = null
    private var chromecastSession: CastSession? = null
    private var chromecastActive = false
    private val castSessionListener = object : SessionManagerListener<CastSession> {
        override fun onSessionStarted(session: CastSession, sessionId: String) {
            runOnUiThread { if (!isFinishing) startChromecastCast(session) }
        }
        override fun onSessionResumed(session: CastSession, wasSuspended: Boolean) {
            runOnUiThread { if (!isFinishing && !chromecastActive) startChromecastCast(session) }
        }
        override fun onSessionEnded(session: CastSession, error: Int) {
            runOnUiThread { stopChromecastInternal(false) }
        }
        override fun onSessionStarting(session: CastSession) {}
        override fun onSessionStartFailed(session: CastSession, error: Int) {
            runOnUiThread { Toast.makeText(this@PlayerActivity, "No se pudo conectar con Chromecast", Toast.LENGTH_SHORT).show() }
        }
        override fun onSessionEnding(session: CastSession) {}
        override fun onSessionResuming(session: CastSession, sessionId: String) {}
        override fun onSessionResumeFailed(session: CastSession, error: Int) {}
        override fun onSessionSuspended(session: CastSession, reason: Int) {}
    }
    private val progressHandler = Handler(Looper.getMainLooper())
    private val progressRunnable = object : Runnable {
        override fun run() {
            saveCurrentProgress()
            progressHandler.postDelayed(this, 1500)
        }
    }

    private data class TrackEntry(val group: Tracks.Group, val trackIndex: Int)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        TorrentEngine.init(applicationContext)
        Prefs.init(applicationContext)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.hide(WindowInsetsCompat.Type.systemBars())
        controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        setContentView(R.layout.activity_player)

        playerView = findViewById(R.id.playerView)
        titleView = findViewById(R.id.playerTitle)
        castButton = findViewById(R.id.castButton)
        chromecastButton = findViewById(R.id.chromecastButton)
        loadingStatus = findViewById(R.id.loadingStatus)
        introOverlay = findViewById(R.id.introOverlay)
        introMonogram = findViewById(R.id.introMonogram)
        introWord = findViewById(R.id.introWord)
        introLine = findViewById(R.id.introLine)
        introSkip = findViewById(R.id.introSkip)
        setupIntro()

        infoHash = intent.getStringExtra(EXTRA_HASH) ?: ""
        fileIndex = intent.getIntExtra(EXTRA_FILE_INDEX, -1)
        mediaTitle = intent.getStringExtra(EXTRA_TITLE) ?: "PedroFlix"
        autoCast = intent.getBooleanExtra(EXTRA_CAST, false)
        if (infoHash.isBlank() || fileIndex < 0) {
            finish()
            return
        }
        titleView.text = mediaTitle
        findViewById<View>(R.id.backButton).setOnClickListener { finish() }
        findViewById<View>(R.id.optionsButton).setOnClickListener { showTrackDialog() }
        castButton.setOnClickListener { showCastDialog() }
        setupChromecast()

        playerView.keepScreenOn = true
        startPlayback()
        if (autoCast) {
            mainHandler.postDelayed({ if (!isFinishing) showCastDialog() }, 350)
        }
    }

    private val mainHandler = Handler(Looper.getMainLooper())

    private fun setupIntro() {
        val font = try { ResourcesCompat.getFont(this, R.font.bebas_neue) } catch (_: Throwable) { null }
        for (ch in "PEDROFLIX") {
            val tv = TextView(this).apply {
                text = ch.toString()
                textSize = 58f
                setTextColor(Color.WHITE)
                if (font != null) typeface = font
                includeFontPadding = false
                setPadding(dp(2), 0, dp(2), 0)
            }
            introLetters.add(tv)
            introWord.addView(tv)
        }
        introOverlay.setOnClickListener { finishIntro() }
        introSkip.setOnClickListener { finishIntro() }
    }

    private fun animateIntro() {
        introMonogram.animate().cancel()
        introWord.animate().cancel()
        introLine.animate().cancel()
        introMonogram.alpha = 0f
        introMonogram.scaleX = 0.8f
        introMonogram.scaleY = 0.8f
        introMonogram.animate()
            .alpha(0.9f).scaleX(1.35f).scaleY(1.35f)
            .setDuration(1950).setInterpolator(DecelerateInterpolator()).start()
        introWord.alpha = 0f
        introWord.scaleX = 0.92f
        introWord.scaleY = 0.92f
        introWord.animate()
            .alpha(1f).scaleX(1f).scaleY(1f)
            .setDuration(2700).setInterpolator(DecelerateInterpolator()).start()
        introLetters.forEachIndexed { i, tv ->
            tv.animate().cancel()
            tv.alpha = 0f
            tv.translationY = dp(20).toFloat()
            tv.animate().alpha(1f).translationY(0f)
                .setStartDelay(100L + i * 68L)
                .setDuration(620L)
                .setInterpolator(DecelerateInterpolator())
                .start()
        }
        introLine.pivotX = 0f
        introLine.alpha = 0f
        introLine.scaleX = 0f
        introLine.animate().alpha(1f).scaleX(1f)
            .setStartDelay(1120L).setDuration(760L)
            .setInterpolator(DecelerateInterpolator()).start()
        introHandler.postDelayed({
            if (introActive) introMonogram.animate().alpha(0f).setDuration(500).start()
        }, 1800L)
    }

    private fun playIntroSound() {
        try {
            val sampleRate = 44100
            val total = (sampleRate * 2.5).toInt()
            val pcm = ShortArray(total)
            data class Note(val freq: Double, val start: Double, val dur: Double, val gain: Double)
            val notes = listOf(
                Note(73.42, 0.08, 0.42, 0.9),
                Note(146.83, 0.08, 0.42, 0.45),
                Note(110.0, 0.08, 0.42, 0.18),
                Note(73.42, 0.54, 1.9, 0.95),
                Note(146.83, 0.54, 1.9, 0.55),
                Note(220.0, 0.54, 1.9, 0.2),
                Note(293.66, 0.54, 1.5, 0.25)
            )
            for (n in notes) {
                val start = (n.start * sampleRate).toInt()
                val len = (n.dur * sampleRate).toInt()
                for (i in 0 until len) {
                    val idx = start + i
                    if (idx >= total) break
                    val t = i.toDouble() / sampleRate
                    val attack = if (t < 0.03) t / 0.03 else 1.0
                    val decay = Math.exp(-t * 2.1)
                    val env = attack * decay
                    val sample = Math.sin(2.0 * Math.PI * n.freq * t) * env * n.gain * 0.22
                    val v = (pcm[idx] + sample * 32767.0).toInt().coerceIn(-32768, 32767).toShort()
                    pcm[idx] = v
                }
            }
            val track = AudioTrack.Builder()
                .setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                        .build()
                )
                .setAudioFormat(
                    AudioFormat.Builder()
                        .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                        .setSampleRate(sampleRate)
                        .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                        .build()
                )
                .setBufferSizeInBytes(pcm.size * 2)
                .setTransferMode(AudioTrack.MODE_STATIC)
                .build()
            track.write(pcm, 0, pcm.size)
            track.play()
            introSound = track
        } catch (_: Throwable) {}
    }

    private fun stopIntroSound() {
        try { introSound?.stop() } catch (_: Throwable) {}
        try { introSound?.release() } catch (_: Throwable) {}
        introSound = null
    }

    private fun finishIntro() {
        if (!introActive) return
        introActive = false
        introHandler.removeCallbacksAndMessages(null)
        stopIntroSound()
        introOverlay.animate().alpha(0f).setDuration(360).withEndAction {
            introOverlay.visibility = View.GONE
            introOverlay.alpha = 1f
        }.start()
        try {
            val exo = player ?: return
            loadingStatus.visibility = if (exo.playbackState == Player.STATE_BUFFERING) View.VISIBLE else View.GONE
            exo.playWhenReady = true
        } catch (_: Throwable) {}
        progressHandler.removeCallbacks(progressRunnable)
        progressHandler.postDelayed(progressRunnable, 1500)
    }

    private fun showIntro() {
        introActive = true
        introOverlay.alpha = 1f
        introOverlay.visibility = View.VISIBLE
        animateIntro()
        playIntroSound()
        introHandler.postDelayed({ finishIntro() }, 2700L)
    }

    private fun startPlayback() {
        val rec = TorrentEngine.getRecord(infoHash)
        if (rec == null) {
            showErrorAndFinish("La descarga ya no existe")
            return
        }
        if (rec.paused) TorrentEngine.resume(infoHash)
        TorrentEngine.prioritizeFile(infoHash, fileIndex)
        val file = rec.files.firstOrNull { it.index == fileIndex }
        if (file == null) {
            showErrorAndFinish("Obteniendo metadatos del torrent… inténtalo de nuevo en unos segundos")
            return
        }

        val selector = DefaultTrackSelector(this)
        selector.parameters = selector.buildUponParameters()
            .setTrackTypeDisabled(C.TRACK_TYPE_TEXT, true)
            .build()
        trackSelector = selector

        val dataSourceFactory = DataSource.Factory { TorrentDataSource() }

        val exo = ExoPlayer.Builder(this)
            .setTrackSelector(selector)
            .build()
        player = exo
        playerView.player = exo

        exo.addListener(object : Player.Listener {
            override fun onTracksChanged(tracks: Tracks) {
                this@PlayerActivity.tracks = tracks
                applyPreferredTracks(tracks)
            }

            override fun onPlaybackStateChanged(playbackState: Int) {
                if (playbackState == Player.STATE_ENDED) {
                    Prefs.clearProgress(infoHash, fileIndex)
                }
                if (!casting && !introActive) {
                    when (playbackState) {
                        Player.STATE_BUFFERING -> {
                            loadingStatus.text = "Cargando datos del torrent…"
                            loadingStatus.visibility = View.VISIBLE
                        }
                        Player.STATE_READY -> loadingStatus.visibility = View.GONE
                        Player.STATE_ENDED -> loadingStatus.visibility = View.GONE
                    }
                }
            }

            override fun onPlayerError(error: PlaybackException) {
                if (errorShown) return
                val cause = error.cause
                val msg = when {
                    cause?.message != null -> cause.message!!
                    error.errorCode == PlaybackException.ERROR_CODE_IO_FILE_NOT_FOUND -> "No se encontró el archivo"
                    error.errorCode == PlaybackException.ERROR_CODE_DECODING_FORMAT_UNSUPPORTED ||
                        error.errorCode == PlaybackException.ERROR_CODE_DECODING_FORMAT_EXCEEDS_CAPABILITIES ->
                        "El dispositivo no puede reproducir este formato de vídeo o audio"
                    else -> "No se pudo reproducir el archivo (${error.errorCodeName})"
                }
                showErrorAndFinish(msg)
            }
        })

        val subConfigs = ArrayList<MediaItem.SubtitleConfiguration>()
        for (sf in rec.files.filter { it.subtitle && it.index != fileIndex }) {
            val mime = MediaUtils.subtitleMimeFor(sf.name) ?: continue
            val (lang, forced) = MediaUtils.guessSubtitleLanguage(sf.name)
            val label = buildString {
                append(if (lang != null) MediaUtils.languageLabel(lang) else "Subtítulos")
                if (forced) append(" (forzados)")
                append(" · ")
                append(sf.name)
            }
            val cfg = MediaItem.SubtitleConfiguration.Builder(Uri.parse("pedroflix://$infoHash/${sf.index}"))
                .setMimeType(mime)
                .setLanguage(lang)
                .setLabel(label)
                .setSelectionFlags(if (forced) C.SELECTION_FLAG_FORCED else 0)
                .setId("sub-${sf.index}")
                .build()
            subConfigs.add(cfg)
        }

        val mediaItem = MediaItem.Builder()
            .setUri(Uri.parse("pedroflix://$infoHash/$fileIndex"))
            .setMediaId("$infoHash:$fileIndex")
            .setMimeType(MediaUtils.mimeFor(file.name))
            .setSubtitleConfigurations(subConfigs)
            .build()

        val source = DefaultMediaSourceFactory(dataSourceFactory).createMediaSource(mediaItem)
        exo.setMediaSource(source)
        val savedPos = if (Prefs.autoResume) Prefs.getProgress(infoHash, fileIndex) else 0L
        val resuming = savedPos > 5000L
        if (resuming) {
            try {
                exo.seekTo(savedPos)
                Toast.makeText(this, "Reanudando desde ${formatTime(savedPos)}", Toast.LENGTH_SHORT).show()
            } catch (_: Throwable) {}
        }
        val withIntro = !autoCast
        if (withIntro) {
            loadingStatus.visibility = View.GONE
            showIntro()
            exo.prepare()
            exo.playWhenReady = false
        } else {
            loadingStatus.visibility = View.VISIBLE
            exo.prepare()
            exo.playWhenReady = true
            progressHandler.removeCallbacks(progressRunnable)
            progressHandler.postDelayed(progressRunnable, 1500)
        }
    }

    private fun formatTime(ms: Long): String {
        val total = (ms / 1000L).coerceAtLeast(0L)
        val h = total / 3600
        val m = (total % 3600) / 60
        val s = total % 60
        return if (h > 0) String.format(Locale.US, "%d:%02d:%02d", h, m, s) else String.format(Locale.US, "%d:%02d", m, s)
    }

    private fun saveCurrentProgress() {
        val p = player ?: return
        if (errorShown || casting) return
        val dur = try { p.duration } catch (_: Throwable) { 0L }
        val pos = try { p.currentPosition } catch (_: Throwable) { 0L }
        if (dur > 0 && pos > 1000L && pos < dur - 1500L) {
            Prefs.saveProgress(infoHash, fileIndex, pos)
        }
    }

    private fun applyPreferredTracks(tracks: Tracks) {
        if (prefsApplied) return
        val hasAudio = tracks.groups.any { it.type == C.TRACK_TYPE_AUDIO && it.length > 0 }
        val hasText = tracks.groups.any { it.type == C.TRACK_TYPE_TEXT && it.length > 0 }
        if (!hasAudio && !hasText) return
        val audioPref = Prefs.audioLang
        if (audioPref != "auto") {
            val entries = ArrayList<TrackEntry>()
            for (group in tracks.groups) {
                if (group.type != C.TRACK_TYPE_AUDIO) continue
                for (i in 0 until group.length) if (group.isTrackSupported(i)) entries.add(TrackEntry(group, i))
            }
            val match = entries.firstOrNull {
                MediaUtils.normalizeLang(it.group.getTrackFormat(it.trackIndex).language) == audioPref
            }
            if (match != null) applyAudio(match)
        }
        val subPref = Prefs.subtitleLang
        if (subPref != "off") {
            val entries = ArrayList<TrackEntry>()
            for (group in tracks.groups) {
                if (group.type != C.TRACK_TYPE_TEXT) continue
                for (i in 0 until group.length) if (group.isTrackSupported(i)) entries.add(TrackEntry(group, i))
            }
            val prefLabel = Prefs.languageLabel(subPref)
            val match = entries.firstOrNull {
                val f = it.group.getTrackFormat(it.trackIndex)
                MediaUtils.normalizeLang(f.language) == subPref || (prefLabel.isNotEmpty() && (f.label ?: "").contains(prefLabel, true))
            }
            if (match != null) applyText(match)
        }
        prefsApplied = true
    }

    private fun showErrorAndFinish(message: String) {
        if (isFinishing || errorShown) return
        errorShown = true
        try { loadingStatus.visibility = View.GONE } catch (_: Throwable) {}
        try {
            introActive = false
            introHandler.removeCallbacksAndMessages(null)
            stopIntroSound()
            introOverlay.visibility = View.GONE
        } catch (_: Throwable) {}
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundResource(R.drawable.bg_dialog)
            setPadding(dp(20), dp(18), dp(20), dp(16))
        }
        root.addView(TextView(this).apply {
            text = "No se pudo reproducir"
            textSize = 19f
            setTextColor(Color.WHITE)
            setTypeface(null, Typeface.BOLD)
        })
        root.addView(TextView(this).apply {
            text = message
            textSize = 14f
            setTextColor(ContextCompat.getColor(this@PlayerActivity, R.color.pf_muted))
            setPadding(0, dp(8), 0, dp(14))
        })
        val actions = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.END }
        val close = makeButton("Cerrar", true, 13f).apply {
            setOnClickListener {
                try { player?.stop() } catch (_: Throwable) {}
                finish()
            }
        }
        actions.addView(close)
        root.addView(actions)
        val dialog = Dialog(this)
        dialog.setContentView(root)
        dialog.window?.setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
        dialog.setCancelable(false)
        dialog.show()
    }

    private fun audioEntries(): List<TrackEntry> {
        val list = ArrayList<TrackEntry>()
        val t = tracks ?: player?.currentTracks ?: return list
        for (group in t.groups) {
            if (group.type != C.TRACK_TYPE_AUDIO) continue
            for (i in 0 until group.length) {
                if (group.isTrackSupported(i)) list.add(TrackEntry(group, i))
            }
        }
        return list
    }

    private fun textEntries(): List<TrackEntry> {
        val list = ArrayList<TrackEntry>()
        val t = tracks ?: player?.currentTracks ?: return list
        for (group in t.groups) {
            if (group.type != C.TRACK_TYPE_TEXT) continue
            for (i in 0 until group.length) {
                if (group.isTrackSupported(i)) list.add(TrackEntry(group, i))
            }
        }
        return list
    }

    private fun audioLabel(format: Format, index: Int): String {
        val lang = MediaUtils.normalizeLang(format.language)
        val langText = if (lang.isNotEmpty()) MediaUtils.languageLabel(lang) else "Pista ${index + 1}"
        val parts = ArrayList<String>()
        parts.add(langText)
        val label = format.label?.trim().orEmpty()
        if (label.isNotEmpty() && !label.equals(langText, true)) parts.add(label)
        val codec = when (format.sampleMimeType?.lowercase(Locale.US)) {
            "audio/mp4a-latm" -> "AAC"
            "audio/ac3" -> "AC-3"
            "audio/eac3" -> "E-AC-3"
            "audio/opus" -> "Opus"
            "audio/vorbis" -> "Vorbis"
            "audio/flac" -> "FLAC"
            "audio/mpeg" -> "MP3"
            "audio/dts" -> "DTS"
            else -> format.codecs?.take(12) ?: format.sampleMimeType?.substringAfter('/')?.uppercase(Locale.US) ?: ""
        }
        if (codec.isNotEmpty()) parts.add(codec)
        if (format.channelCount > 0) parts.add(if (format.channelCount == 2) "estéreo" else "${format.channelCount} canales")
        if ((format.selectionFlags and C.SELECTION_FLAG_DEFAULT) != 0) parts.add("predeterminada")
        return parts.joinToString(" · ")
    }

    private fun textLabel(format: Format, index: Int): String {
        val lang = MediaUtils.normalizeLang(format.language)
        val langText = if (lang.isNotEmpty()) MediaUtils.languageLabel(lang) else null
        val label = format.label?.trim().orEmpty()
        val parts = ArrayList<String>()
        if (label.isNotEmpty()) parts.add(label)
        if (langText != null && !label.contains(langText, true)) parts.add(0, langText)
        if (parts.isEmpty()) parts.add("Subtítulos ${index + 1}")
        if ((format.selectionFlags and C.SELECTION_FLAG_FORCED) != 0 && parts.none { it.contains("forzad", true) }) parts.add("forzados")
        return parts.joinToString(" · ")
    }

    private fun applyAudio(entry: TrackEntry) {
        val p = player ?: return
        try {
            val builder = p.trackSelectionParameters.buildUpon()
                .clearOverridesOfType(C.TRACK_TYPE_AUDIO)
                .setOverrideForType(TrackSelectionOverride(entry.group.mediaTrackGroup, entry.trackIndex))
            p.trackSelectionParameters = builder.build()
        } catch (e: Throwable) {
            Toast.makeText(this, "No se pudo cambiar el audio", Toast.LENGTH_SHORT).show()
        }
    }

    private fun applyText(entry: TrackEntry) {
        val p = player ?: return
        subtitlesDisabled = false
        try {
            val builder = p.trackSelectionParameters.buildUpon()
                .setTrackTypeDisabled(C.TRACK_TYPE_TEXT, false)
                .clearOverridesOfType(C.TRACK_TYPE_TEXT)
                .setOverrideForType(TrackSelectionOverride(entry.group.mediaTrackGroup, entry.trackIndex))
            p.trackSelectionParameters = builder.build()
        } catch (e: Throwable) {
            Toast.makeText(this, "No se pudo cambiar el subtítulo", Toast.LENGTH_SHORT).show()
        }
    }

    private fun disableSubtitles() {
        val p = player ?: return
        subtitlesDisabled = true
        try {
            val builder = p.trackSelectionParameters.buildUpon()
                .setTrackTypeDisabled(C.TRACK_TYPE_TEXT, true)
                .clearOverridesOfType(C.TRACK_TYPE_TEXT)
            p.trackSelectionParameters = builder.build()
        } catch (_: Throwable) {}
    }

    private fun showTrackDialog() {
        val audio = audioEntries()
        val texts = textEntries()
        if (audio.isEmpty() && texts.isEmpty()) {
            Toast.makeText(this, "Analizando pistas… inténtalo en un momento", Toast.LENGTH_SHORT).show()
            return
        }
        val selectedAudio = audio.indexOfFirst { it.group.isTrackSelected(it.trackIndex) }
        val selectedText = if (subtitlesDisabled) -1 else texts.indexOfFirst { it.group.isTrackSelected(it.trackIndex) }

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundResource(R.drawable.bg_dialog)
            setPadding(dp(18), dp(16), dp(18), dp(14))
        }
        val content = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        val scroll = ScrollView(this)
        scroll.layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            (resources.displayMetrics.heightPixels * 0.68f).toInt()
        )
        scroll.addView(content)
        root.addView(scroll)

        content.addView(TextView(this).apply {
            text = "Audio y subtítulos"
            textSize = 20f
            setTextColor(Color.WHITE)
            setTypeface(null, Typeface.BOLD)
        })
        content.addView(TextView(this).apply {
            text = mediaTitle
            textSize = 12f
            setTextColor(ContextCompat.getColor(this@PlayerActivity, R.color.pf_muted))
            setPadding(0, dp(3), 0, dp(8))
        })

        fun sectionLabel(label: String): TextView = TextView(this).apply {
            text = label
            textSize = 11f
            letterSpacing = 0.12f
            setTextColor(ContextCompat.getColor(this@PlayerActivity, R.color.pf_muted))
            setTypeface(null, Typeface.BOLD)
            setPadding(0, dp(14), 0, dp(4))
        }

        val audioButtons = ArrayList<RadioButton>()
        val textButtons = ArrayList<RadioButton>()

        content.addView(sectionLabel("AUDIO"))
        if (audio.isEmpty()) {
            content.addView(TextView(this).apply {
                text = "No se detectaron pistas de audio"
                textSize = 13f
                setTextColor(ContextCompat.getColor(this@PlayerActivity, R.color.pf_muted))
            })
        }
        audio.forEachIndexed { idx, entry ->
            val rb = RadioButton(this).apply {
                text = audioLabel(entry.group.getTrackFormat(entry.trackIndex), idx)
                textSize = 14f
                setTextColor(Color.WHITE)
                isChecked = idx == selectedAudio
                buttonTintList = ColorStateList.valueOf(ContextCompat.getColor(this@PlayerActivity, R.color.pf_red))
                setOnClickListener {
                    audioButtons.forEachIndexed { i, b -> b.isChecked = i == idx }
                    applyAudio(entry)
                }
            }
            audioButtons.add(rb)
            content.addView(rb)
        }

        content.addView(sectionLabel("SUBTÍTULOS"))
        val offButton = RadioButton(this).apply {
            text = "Desactivados"
            textSize = 14f
            setTextColor(Color.WHITE)
            isChecked = subtitlesDisabled || selectedText < 0
            buttonTintList = ColorStateList.valueOf(ContextCompat.getColor(this@PlayerActivity, R.color.pf_red))
            setOnClickListener {
                textButtons.forEachIndexed { i, b -> b.isChecked = i == 0 }
                disableSubtitles()
            }
        }
        textButtons.add(offButton)
        content.addView(offButton)
        if (texts.isEmpty()) {
            content.addView(TextView(this).apply {
                text = "Este archivo no incluye subtítulos"
                textSize = 13f
                setTextColor(ContextCompat.getColor(this@PlayerActivity, R.color.pf_muted))
                setPadding(dp(6), dp(2), 0, dp(2))
            })
        }
        texts.forEachIndexed { idx, entry ->
            val rb = RadioButton(this).apply {
                text = textLabel(entry.group.getTrackFormat(entry.trackIndex), idx)
                textSize = 14f
                setTextColor(Color.WHITE)
                isChecked = !subtitlesDisabled && idx == selectedText
                buttonTintList = ColorStateList.valueOf(ContextCompat.getColor(this@PlayerActivity, R.color.pf_red))
                setOnClickListener {
                    textButtons.forEachIndexed { i, b -> b.isChecked = i == idx + 1 }
                    applyText(entry)
                }
            }
            textButtons.add(rb)
            content.addView(rb)
        }

        val dialog = Dialog(this)
        val close = makeButton("Cerrar", false, 13f).apply { setOnClickListener { dialog.dismiss() } }
        val closeLp = LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT)
        closeLp.topMargin = dp(14)
        closeLp.gravity = Gravity.END
        dialog.setContentView(root)
        dialog.window?.setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
        root.addView(close, closeLp)
        dialog.show()
        val metrics = resources.displayMetrics
        val lp = dialog.window?.attributes
        if (lp != null) {
            lp.width = (metrics.widthPixels * 0.78f).toInt().coerceAtMost(dp(560))
            lp.height = WindowManager.LayoutParams.WRAP_CONTENT
            dialog.window?.attributes = lp
        }
    }

    private fun showCastDialog() {
        if (casting) {
            showActiveCastDialog()
            return
        }
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundResource(R.drawable.bg_dialog)
            setPadding(dp(18), dp(16), dp(18), dp(14))
        }
        root.addView(TextView(this).apply {
            text = "Enviar a TV"
            textSize = 20f
            setTextColor(Color.WHITE)
            setTypeface(null, Typeface.BOLD)
        })
        val status = TextView(this).apply {
            text = "Buscando TVs en la misma red WiFi…"
            textSize = 12f
            setTextColor(ContextCompat.getColor(this@PlayerActivity, R.color.pf_muted))
            setPadding(0, dp(4), 0, dp(10))
        }
        root.addView(status)
        val list = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        val scroll = ScrollView(this)
        scroll.layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            (resources.displayMetrics.heightPixels * 0.42f).toInt()
        )
        scroll.addView(list)
        root.addView(scroll)

        val manualRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(10), 0, 0)
        }
        val ipInput = EditText(this).apply {
            hint = "IP de la TV (ej. 192.168.1.50)"
            textSize = 13f
            setTextColor(Color.WHITE)
            setHintTextColor(Color.parseColor("#8A8A8A"))
            inputType = InputType.TYPE_CLASS_TEXT
            setSingleLine(true)
            setBackgroundResource(R.drawable.bg_search)
            setPadding(dp(12), dp(9), dp(12), dp(9))
        }
        manualRow.addView(ipInput, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        val addBtn = makeButton("Añadir IP", false, 12f)
        val addLp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        addLp.marginStart = dp(8)
        manualRow.addView(addBtn, addLp)
        root.addView(manualRow)

        val hint = TextView(this).apply {
            text = "La TV y el móvil deben estar en la misma WiFi. Si no aparece, busca su IP en los ajustes de red de la TV o pulsa el botón de la TV para permitir la conexión."
            textSize = 11f
            setTextColor(ContextCompat.getColor(this@PlayerActivity, R.color.pf_muted))
            setPadding(0, dp(8), 0, dp(8))
        }
        root.addView(hint)
        val close = makeButton("Cerrar", false, 13f)
        val closeLp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        closeLp.gravity = Gravity.END
        root.addView(close, closeLp)

        val dialog = Dialog(this)
        dialog.setContentView(root)
        dialog.window?.setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
        close.setOnClickListener { dialog.dismiss() }
        dialog.show()
        val lp = dialog.window?.attributes
        if (lp != null) {
            lp.width = (resources.displayMetrics.widthPixels * 0.86f).toInt().coerceAtMost(dp(620))
            lp.height = WindowManager.LayoutParams.WRAP_CONTENT
            dialog.window?.attributes = lp
        }

        val shown = HashSet<String>()
        fun addDevice(dev: TvDevice, suffix: String = "") {
            if (!shown.add(dev.avTransport)) return
            val btn = makeButton("${dev.name}${if (dev.host.isNotBlank()) " · ${dev.host}" else ""}$suffix", false, 13f).apply {
                gravity = Gravity.CENTER_VERTICAL
                setPadding(dp(14), dp(10), dp(14), dp(10))
                setOnClickListener {
                    dialog.dismiss()
                    startCast(dev)
                }
            }
            val rowLp = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
            rowLp.bottomMargin = dp(7)
            list.addView(btn, rowLp)
        }

        val cached = Prefs.savedTv()
        if (cached != null) addDevice(cached, " · última")
        val ip = CastServer.localIp()
        if (ip == null) {
            status.text = "Sin conexión WiFi. Conéctate a la misma red que la TV."
        }
        addBtn.setOnClickListener {
            val raw = ipInput.text.toString().trim()
            if (raw.isEmpty()) {
                Toast.makeText(this, "Escribe la IP de la TV", Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }
            addBtn.isClickable = false
            status.text = "Buscando TV en $raw…"
            Thread {
                val found = try { Dlna.fromIp(raw) } catch (_: Throwable) { emptyList() }
                runOnUiThread {
                    if (isFinishing || !dialog.isShowing) return@runOnUiThread
                    addBtn.isClickable = true
                    if (found.isEmpty()) {
                        status.text = "No se encontró una TV DLNA en $raw. Comprueba la IP y que esté encendida."
                    } else {
                        status.text = "TV añadida. Pulsa para enviar el vídeo."
                        for (d in found) addDevice(d)
                    }
                }
            }.start()
        }
        Thread {
            val found = try { Dlna.discover(this, 3200) } catch (_: Throwable) { emptyList() }
            runOnUiThread {
                if (isFinishing || !dialog.isShowing) return@runOnUiThread
                if (found.isEmpty()) {
                    if (status.text.startsWith("Buscando TVs")) {
                        status.text = "No se encontró ninguna TV. Enciéndela, comprueba la WiFi o añade su IP manualmente."
                    }
                } else {
                    status.text = "${found.size} TV${if (found.size == 1) "" else "s"} encontrada${if (found.size == 1) "" else "s"}. Pulsa para enviar el vídeo."
                    for (d in found) addDevice(d)
                }
            }
        }.start()
    }

    private fun showActiveCastDialog() {
        val dev = castTv ?: return
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundResource(R.drawable.bg_dialog)
            setPadding(dp(20), dp(18), dp(20), dp(16))
        }
        root.addView(TextView(this).apply {
            text = "Reproduciendo en TV"
            textSize = 19f
            setTextColor(Color.WHITE)
            setTypeface(null, Typeface.BOLD)
        })
        root.addView(TextView(this).apply {
            text = "${dev.name} · ${dev.host}"
            textSize = 13f
            setTextColor(ContextCompat.getColor(this@PlayerActivity, R.color.pf_muted))
            setPadding(0, dp(6), 0, dp(14))
        })
        val actions = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.END }
        val dialog = Dialog(this)
        val close = makeButton("Cerrar", false, 13f).apply { setOnClickListener { dialog.dismiss() } }
        val stop = makeButton("Detener TV", true, 13f).apply {
            setOnClickListener {
                dialog.dismiss()
                stopCastInternal()
                try { player?.playWhenReady = true } catch (_: Throwable) {}
                Toast.makeText(this@PlayerActivity, "Reproducción detenida en la TV", Toast.LENGTH_SHORT).show()
            }
        }
        actions.addView(close)
        val lp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        lp.marginStart = dp(8)
        actions.addView(stop, lp)
        root.addView(actions)
        dialog.setContentView(root)
        dialog.window?.setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
        dialog.show()
    }

    private fun setupChromecast() {
        try {
            val ctx = CastContext.getSharedInstance(this)
            castContext = ctx
            CastButtonFactory.setUpMediaRouteButton(this, chromecastButton)
            try {
                chromecastButton.setRemoteIndicatorDrawable(ContextCompat.getDrawable(this, R.drawable.ic_cast))
            } catch (_: Throwable) {}
            chromecastButton.visibility = View.VISIBLE
            try {
                ctx.sessionManager.addSessionManagerListener(castSessionListener, CastSession::class.java)
            } catch (_: Throwable) {}
        } catch (e: Throwable) {
            chromecastButton.visibility = View.GONE
        }
    }

    private fun startChromecastCast(session: CastSession) {
        val rec = TorrentEngine.getRecord(infoHash)
        val file = rec?.files?.firstOrNull { it.index == fileIndex }
        if (rec == null || file == null) {
            Toast.makeText(this, "Este archivo aún no está listo para enviar a Chromecast", Toast.LENGTH_SHORT).show()
            return
        }
        val ip = CastServer.localIp()
        if (ip == null) {
            Toast.makeText(this, "Conéctate a la misma red WiFi que el Chromecast", Toast.LENGTH_LONG).show()
            return
        }
        val mime = MediaUtils.mimeFor(file.name)
        val server = CastServer(infoHash, fileIndex, file.name.substringAfterLast('/'), mime, mediaTitle)
        try { server.start() } catch (e: Throwable) {
            Toast.makeText(this, "No se pudo iniciar el servidor local: ${e.message}", Toast.LENGTH_LONG).show()
            return
        }
        val url = server.url(ip)
        val wasPlaying = try { player?.playWhenReady == true } catch (_: Throwable) { false }
        stopCastInternal()
        stopChromecastInternal(false)
        casting = true
        try { player?.playWhenReady = false } catch (_: Throwable) {}
        Toast.makeText(this, "Preparando datos para Chromecast…", Toast.LENGTH_SHORT).show()
        Thread {
            try {
                if (!TorrentEngine.prefetchForCast(infoHash, fileIndex)) {
                    server.stop()
                    runOnUiThread {
                        stopChromecastInternal(true)
                        if (!isFinishing) {
                            if (wasPlaying) try { player?.playWhenReady = true } catch (_: Throwable) {}
                            Toast.makeText(this, "El torrent no está dando datos suficientes. Prueba otra versión con más seeds.", Toast.LENGTH_LONG).show()
                        }
                    }
                    return@Thread
                }
                val client = session.remoteMediaClient ?: throw RuntimeException("Chromecast no conectado")
                val mediaInfo = MediaInfo.Builder(url)
                    .setStreamType(MediaInfo.STREAM_TYPE_BUFFERED)
                    .setContentType(mime)
                    .setContentUrl(url)
                    .setMetadata(MediaMetadata(MediaMetadata.MEDIA_TYPE_MOVIE).apply { putString(MediaMetadata.KEY_TITLE, mediaTitle) })
                    .build()
                val request = MediaLoadRequestData.Builder()
                    .setMediaInfo(mediaInfo)
                    .setAutoplay(true)
                    .build()
                client.load(request).setResultCallback { result ->
                    if (result.status.isSuccess) {
                        runOnUiThread {
                            if (isFinishing) {
                                server.stop()
                                return@runOnUiThread
                            }
                            chromecastServer = server
                            chromecastSession = session
                            chromecastActive = true
                            casting = true
                            loadingStatus.visibility = View.GONE
                            try { player?.playWhenReady = false } catch (_: Throwable) {}
                            Toast.makeText(this, "Reproduciendo en Chromecast (${ip})", Toast.LENGTH_LONG).show()
                        }
                    } else {
                        server.stop()
                        runOnUiThread {
                            casting = false
                            if (wasPlaying) try { player?.playWhenReady = true } catch (_: Throwable) {}
                            if (!isFinishing) Toast.makeText(this, "Chromecast rechazó el vídeo: ${result.status.statusMessage ?: "error"}", Toast.LENGTH_LONG).show()
                        }
                    }
                }
            } catch (e: Throwable) {
                server.stop()
                runOnUiThread {
                    casting = false
                    if (wasPlaying) try { player?.playWhenReady = true } catch (_: Throwable) {}
                    if (!isFinishing) Toast.makeText(this, "No se pudo enviar a Chromecast: ${e.message}", Toast.LENGTH_LONG).show()
                }
            }
        }.start()
    }

    private fun stopChromecastInternal(endSession: Boolean = true) {
        val server = chromecastServer
        chromecastServer = null
        chromecastSession = null
        val wasActive = chromecastActive
        chromecastActive = false
        try { server?.stop() } catch (_: Throwable) {}
        if (wasActive || castTv == null) casting = false
        if (endSession) {
            try { castContext?.sessionManager?.endCurrentSession(true) } catch (_: Throwable) {}
        }
    }

    private fun startCast(dev: TvDevice) {
        val rec = TorrentEngine.getRecord(infoHash)
        val file = rec?.files?.firstOrNull { it.index == fileIndex }
        if (rec == null || file == null) {
            Toast.makeText(this, "Este archivo aún no está listo para enviar a la TV", Toast.LENGTH_SHORT).show()
            return
        }
        val ip = CastServer.localIp()
        if (ip == null) {
            Toast.makeText(this, "Conéctate a la misma red WiFi que la TV", Toast.LENGTH_LONG).show()
            return
        }
        val mime = MediaUtils.mimeFor(file.name)
        val server = CastServer(infoHash, fileIndex, file.name.substringAfterLast('/'), mime, mediaTitle)
        val port = try { server.start() } catch (e: Throwable) {
            Toast.makeText(this, "No se pudo iniciar el servidor local: ${e.message}", Toast.LENGTH_LONG).show()
            return
        }
        val url = server.url(ip)
        val wasPlaying = try { player?.playWhenReady == true } catch (_: Throwable) { false }
        stopChromecastInternal(true)
        stopCastInternal()
        castButton.text = "TV…"
        try { player?.playWhenReady = false } catch (_: Throwable) {}
        Toast.makeText(this, "Preparando datos para ${dev.name}…", Toast.LENGTH_SHORT).show()
        Thread {
            try {
                if (!TorrentEngine.prefetchForCast(infoHash, fileIndex)) {
                    server.stop()
                    runOnUiThread {
                        if (!isFinishing) {
                            castButton.text = "TV"
                            if (wasPlaying) try { player?.playWhenReady = true } catch (_: Throwable) {}
                            Toast.makeText(this, "El torrent no está dando datos suficientes. Prueba otra versión con más seeds.", Toast.LENGTH_LONG).show()
                        }
                    }
                    return@Thread
                }
                Dlna.setUri(dev, url, mediaTitle, mime)
                Dlna.play(dev)
                runOnUiThread {
                    if (isFinishing) {
                        server.stop()
                        return@runOnUiThread
                    }
                    castServer = server
                    castTv = dev
                    casting = true
                    castButton.text = "TV ON"
                    loadingStatus.visibility = View.GONE
                    try { player?.playWhenReady = false } catch (_: Throwable) {}
                    Prefs.saveTv(dev.id, dev.name, dev.host, dev.location, dev.avTransport, dev.renderingControl, dev.samsung)
                    Toast.makeText(this, "Reproduciendo en ${dev.name} (${url.substringBefore("/cast/")})", Toast.LENGTH_LONG).show()
                }
            } catch (e: Throwable) {
                server.stop()
                runOnUiThread {
                    if (!isFinishing) {
                        castButton.text = "TV"
                        if (wasPlaying) try { player?.playWhenReady = true } catch (_: Throwable) {}
                        Toast.makeText(this, "No se pudo enviar a la TV: ${e.message}", Toast.LENGTH_LONG).show()
                    }
                }
            }
        }.start()
    }

    private fun stopCastInternal() {
        val server = castServer
        val tv = castTv
        castServer = null
        castTv = null
        casting = false
        castButton.text = "TV"
        try { server?.stop() } catch (_: Throwable) {}
        if (tv != null) {
            Thread { try { Dlna.stop(tv) } catch (_: Throwable) {} }.start()
        }
    }

    private fun makeButton(text: String, primary: Boolean, fontSize: Float): TextView {
        return TextView(this).apply {
            this.text = text
            textSize = fontSize
            setTextColor(Color.WHITE)
            setTypeface(null, Typeface.BOLD)
            gravity = Gravity.CENTER
            setBackgroundResource(if (primary) R.drawable.bg_button_primary else R.drawable.bg_button_ghost)
            setPadding(dp(14), dp(7), dp(14), dp(7))
            isClickable = true
            isFocusable = true
        }
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    override fun onStop() {
        super.onStop()
        saveCurrentProgress()
        if (!casting) {
            try { player?.playWhenReady = false } catch (_: Throwable) {}
        }
    }

    override fun onDestroy() {
        introActive = false
        introHandler.removeCallbacksAndMessages(null)
        stopIntroSound()
        progressHandler.removeCallbacks(progressRunnable)
        saveCurrentProgress()
        stopCastInternal()
        stopChromecastInternal(true)
        try {
            castContext?.sessionManager?.removeSessionManagerListener(castSessionListener, CastSession::class.java)
        } catch (_: Throwable) {}
        try { player?.release() } catch (_: Throwable) {}
        player = null
        playerView.player = null
        if (!isChangingConfigurations && infoHash.isNotBlank()) {
            val rec = TorrentEngine.getRecord(infoHash)
            if (rec != null && rec.streamOnly) {
                TorrentEngine.remove(infoHash, true)
            }
        }
        super.onDestroy()
    }

    companion object {
        const val EXTRA_HASH = "hash"
        const val EXTRA_FILE_INDEX = "file_index"
        const val EXTRA_TITLE = "title"
        const val EXTRA_CAST = "cast"
    }
}
