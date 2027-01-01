package com.pedroflix.app

import android.Manifest
import android.app.Dialog
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.ColorDrawable
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.Editable
import android.text.InputType
import android.text.TextWatcher
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.CheckBox
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.recyclerview.widget.GridLayoutManager
import androidx.recyclerview.widget.LinearLayoutManager

class MainActivity : AppCompatActivity() {
    private lateinit var searchScreen: View
    private lateinit var downloadsScreen: View
    private lateinit var settingsScreen: View
    private lateinit var settingsContainer: LinearLayout
    private lateinit var searchInput: EditText
    private lateinit var searchButton: TextView
    private lateinit var searchClear: TextView
    private lateinit var searchProgress: View
    private lateinit var searchStatus: TextView
    private lateinit var searchResults: androidx.recyclerview.widget.RecyclerView
    private lateinit var discoverScroll: ScrollView
    private lateinit var discoverContainer: LinearLayout
    private lateinit var downloadsList: androidx.recyclerview.widget.RecyclerView
    private lateinit var downloadsEmpty: View
    private lateinit var downloadsSummary: TextView
    private lateinit var navSearch: View
    private lateinit var navDownloads: View
    private lateinit var navSettings: View
    private lateinit var navSearchIcon: ImageView
    private lateinit var navDownloadsIcon: ImageView
    private lateinit var navSettingsIcon: ImageView
    private lateinit var navDownloadsCount: TextView

    private lateinit var searchAdapter: SearchAdapter
    private lateinit var downloadsAdapter: DownloadsAdapter
    private var groups: List<ResultGroup> = emptyList()
    private var currentTab = "search"
    private var lastStates: List<DownloadState> = emptyList()
    private val main = Handler(Looper.getMainLooper())
    private val pendingMetadata = HashMap<String, Boolean>()

    private val engineListener: (List<DownloadState>) -> Unit = { states ->
        lastStates = states
        val visible = states.filter { !it.record.streamOnly }
        downloadsAdapter.submit(visible)
        updateDownloadsUi(visible)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Prefs.init(applicationContext)
        setContentView(R.layout.activity_main)
        bindViews()
        setupRecyclers()
        setupSearch()
        setupSuggestions()
        setupNav()
        loadDiscover()
        switchTab("search")
        requestNotificationPermission()
    }

    override fun onStart() {
        super.onStart()
        TorrentEngine.addListener(engineListener)
    }

    override fun onStop() {
        super.onStop()
        TorrentEngine.removeListener(engineListener)
    }

    private fun bindViews() {
        searchScreen = findViewById(R.id.searchScreen)
        downloadsScreen = findViewById(R.id.downloadsScreen)
        settingsScreen = findViewById(R.id.settingsScreen)
        settingsContainer = findViewById(R.id.settingsContainer)
        searchInput = findViewById(R.id.searchInput)
        searchButton = findViewById(R.id.searchButton)
        searchClear = findViewById(R.id.searchClear)
        searchProgress = findViewById(R.id.searchProgress)
        searchStatus = findViewById(R.id.searchStatus)
        searchResults = findViewById(R.id.searchResults)
        discoverScroll = findViewById(R.id.discoverScroll)
        discoverContainer = findViewById(R.id.discoverContainer)
        downloadsList = findViewById(R.id.downloadsList)
        downloadsEmpty = findViewById(R.id.downloadsEmpty)
        downloadsSummary = findViewById(R.id.downloadsSummary)
        navSearch = findViewById(R.id.navSearch)
        navDownloads = findViewById(R.id.navDownloads)
        navSettings = findViewById(R.id.navSettings)
        navSearchIcon = findViewById(R.id.navSearchIcon)
        navDownloadsIcon = findViewById(R.id.navDownloadsIcon)
        navSettingsIcon = findViewById(R.id.navSettingsIcon)
        navDownloadsCount = findViewById(R.id.navDownloadsCount)
    }

    private fun setupRecyclers() {
        searchResults.layoutManager = GridLayoutManager(this, 3)
        searchAdapter = SearchAdapter { group -> showVersionsDialog(group) }
        searchResults.adapter = searchAdapter
        searchResults.setHasFixedSize(false)

        downloadsList.layoutManager = LinearLayoutManager(this)
        downloadsAdapter = DownloadsAdapter(
            onPlay = { rec -> playRecord(rec, showChooser = true) },
            onTogglePause = { rec -> if (rec.paused) TorrentEngine.resume(rec.infoHash) else TorrentEngine.pause(rec.infoHash) },
            onDelete = { rec -> confirmDelete(rec) },
            onShowFiles = { rec -> showFilesDialog(rec) }
        )
        downloadsList.adapter = downloadsAdapter
        downloadsList.setHasFixedSize(false)
    }

    private fun setupSearch() {
        searchButton.setOnClickListener { doSearch() }
        searchInput.setOnEditorActionListener { _, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_SEARCH) {
                doSearch()
                true
            } else false
        }
        searchClear.setOnClickListener {
            searchInput.setText("")
            showDiscover()
        }
        searchInput.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {}
            override fun afterTextChanged(s: Editable?) {
                val hasText = !s.isNullOrEmpty()
                searchClear.visibility = if (hasText) View.VISIBLE else View.GONE
                if (!hasText && searchResults.visibility == View.VISIBLE) {
                    showDiscover()
                }
            }
        })
        findViewById<View>(R.id.goSearchButton).setOnClickListener { switchTab("search") }
    }

    private fun setupSuggestions() {
        val row = findViewById<LinearLayout>(R.id.suggestionsRow)
        val suggestions = listOf("Sintel", "Big Buck Bunny", "Tears of Steel", "Ubuntu", "Arch Linux")
        for (s in suggestions) {
            val chip = TextView(this).apply {
                text = s
                textSize = 13f
                setTextColor(Color.parseColor("#E5E5E5"))
                setBackgroundResource(R.drawable.bg_chip)
                setPadding(dp(13), dp(7), dp(13), dp(7))
                isClickable = true
                isFocusable = true
                setOnClickListener {
                    searchInput.setText(s)
                    doSearch()
                }
            }
            val lp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            lp.marginEnd = dp(8)
            row.addView(chip, lp)
        }
    }

    private fun setupNav() {
        navSearch.setOnClickListener {
            if (currentTab == "search" && searchResults.visibility == View.VISIBLE) {
                searchInput.setText("")
                hideKeyboard()
                showDiscover()
            } else {
                switchTab("search")
            }
        }
        navDownloads.setOnClickListener { switchTab("downloads") }
        navSettings.setOnClickListener { switchTab("settings") }
    }

    private fun showDiscover() {
        searchProgress.visibility = View.GONE
        searchStatus.visibility = View.GONE
        searchButton.alpha = 1f
        searchButton.isClickable = true
        groups = emptyList()
        searchAdapter.submit(emptyList())
        searchResults.visibility = View.GONE
        discoverScroll.visibility = View.VISIBLE
    }

    private fun loadDiscover() {
        DiscoverRepository.load { sections ->
            if (!isFinishing) renderDiscover(sections)
        }
    }

    private fun renderDiscover(sections: List<DiscoverSection>) {
        discoverContainer.removeAllViews()
        for (section in sections) {
            val head = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(dp(4), dp(14), dp(4), dp(6))
            }
            head.addView(TextView(this).apply {
                text = section.title
                textSize = 18f
                setTextColor(Color.WHITE)
                setTypeface(null, Typeface.BOLD)
            })
            if (section.subtitle.isNotBlank()) {
                head.addView(TextView(this).apply {
                    text = section.subtitle
                    textSize = 11f
                    setTextColor(ContextCompat.getColor(this@MainActivity, R.color.pf_muted))
                    setPadding(0, dp(2), 0, 0)
                })
            }
            discoverContainer.addView(head)

            val hscroll = HorizontalScrollView(this).apply {
                isHorizontalScrollBarEnabled = false
                clipToPadding = false
            }
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                setPadding(dp(2), dp(4), dp(2), dp(8))
            }
            hscroll.addView(row)
            for (item in section.items) {
                val card = LinearLayout(this).apply {
                    orientation = LinearLayout.VERTICAL
                    isClickable = true
                    isFocusable = true
                    setOnClickListener {
                        searchInput.setText(item.title)
                        hideKeyboard()
                        doSearch(item.lang)
                    }
                }
                val iv = ImageView(this).apply {
                    layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(166))
                    scaleType = ImageView.ScaleType.CENTER_CROP
                    setBackgroundResource(R.drawable.bg_poster)
                    contentDescription = item.title
                }
                ImageLoader.load(null, iv)
                ArtworkRepository.get(item.title, item.year, item.category) { art ->
                    ImageLoader.load(art?.poster, iv)
                }
                card.addView(iv)
                card.addView(TextView(this).apply {
                    text = item.title
                    textSize = 12f
                    setTextColor(Color.WHITE)
                    setTypeface(null, Typeface.BOLD)
                    maxLines = 2
                    ellipsize = android.text.TextUtils.TruncateAt.END
                    setPadding(0, dp(5), 0, 0)
                })
                val meta = buildString {
                    val seed = item.seeders ?: 0
                    if (seed > 0) append("$seed seeds")
                    else {
                        if (item.year != null) append(item.year).append(" · ")
                        append(MediaUtils.categoryLabel(item.category))
                    }
                    val flags = MediaUtils.flagsForLanguages(item.languages, false)
                    if (flags.isNotBlank()) append(" ").append(flags)
                }
                card.addView(TextView(this).apply {
                    text = meta
                    textSize = 10f
                    setTextColor(ContextCompat.getColor(this@MainActivity, R.color.pf_muted))
                    maxLines = 1
                    ellipsize = android.text.TextUtils.TruncateAt.END
                    setPadding(0, dp(2), 0, 0)
                })
                val lp = LinearLayout.LayoutParams(dp(112), LinearLayout.LayoutParams.WRAP_CONTENT)
                lp.marginEnd = dp(10)
                row.addView(card, lp)
            }
            discoverContainer.addView(hscroll)
        }
    }

    private fun switchTab(tab: String) {
        currentTab = tab
        searchScreen.visibility = if (tab == "search") View.VISIBLE else View.GONE
        downloadsScreen.visibility = if (tab == "downloads") View.VISIBLE else View.GONE
        settingsScreen.visibility = if (tab == "settings") View.VISIBLE else View.GONE
        navSearch.setBackgroundResource(if (tab == "search") R.drawable.bg_nav_active else 0)
        navDownloads.setBackgroundResource(if (tab == "downloads") R.drawable.bg_nav_active else 0)
        navSettings.setBackgroundResource(if (tab == "settings") R.drawable.bg_nav_active else 0)
        if (tab != "search") navSearch.background = null
        if (tab != "downloads") navDownloads.background = null
        if (tab != "settings") navSettings.background = null
        val muted = ContextCompat.getColor(this, R.color.pf_muted)
        navSearchIcon.setColorFilter(if (tab == "search") Color.WHITE else muted)
        navDownloadsIcon.setColorFilter(if (tab == "downloads") Color.WHITE else muted)
        navSettingsIcon.setColorFilter(if (tab == "settings") Color.WHITE else muted)
        if (tab == "downloads") {
            val states = TorrentEngine.getStates().filter { !it.record.streamOnly }
            lastStates = states
            downloadsAdapter.submit(states)
            updateDownloadsUi(states)
        }
        if (tab == "settings") renderSettings()
    }

    private fun renderSettings() {
        settingsContainer.removeAllViews()
        fun section(title: String) {
            val t = TextView(this).apply {
                text = title
                textSize = 11f
                letterSpacing = 0.12f
                setTextColor(ContextCompat.getColor(this@MainActivity, R.color.pf_muted))
                setTypeface(null, Typeface.BOLD)
                setPadding(dp(2), dp(8), 0, dp(6))
            }
            settingsContainer.addView(t)
        }
        fun row(title: String, subtitle: String, value: String, click: (() -> Unit)? = null) {
            val box = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setBackgroundResource(R.drawable.bg_card)
                setPadding(dp(14), dp(12), dp(14), dp(12))
                if (click != null) {
                    isClickable = true
                    isFocusable = true
                    setOnClickListener { click() }
                }
            }
            box.addView(TextView(this).apply {
                text = title
                textSize = 15f
                setTextColor(Color.WHITE)
                setTypeface(null, Typeface.BOLD)
            })
            if (subtitle.isNotEmpty()) {
                box.addView(TextView(this).apply {
                    text = subtitle
                    textSize = 12f
                    setTextColor(ContextCompat.getColor(this@MainActivity, R.color.pf_muted))
                    setPadding(0, dp(3), 0, 0)
                })
            }
            if (value.isNotEmpty()) {
                box.addView(TextView(this).apply {
                    text = value
                    textSize = 13f
                    setTextColor(ContextCompat.getColor(this@MainActivity, R.color.pf_red))
                    setPadding(0, dp(6), 0, 0)
                })
            }
            val lp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            lp.bottomMargin = dp(8)
            settingsContainer.addView(box, lp)
        }

        section("IDIOMAS")
        val audioValue = if (Prefs.audioLang == "auto") "Automático (pista original)" else Prefs.languageLabel(Prefs.audioLang)
        row("Idioma de audio preferido", "Se selecciona automáticamente al reproducir si está disponible.", audioValue) {
            showLanguagePicker("Idioma de audio", Prefs.audioLang, includeAuto = true, includeOff = false) { code ->
                Prefs.audioLang = code
                renderSettings()
                Toast.makeText(this, "Idioma de audio guardado", Toast.LENGTH_SHORT).show()
            }
        }
        val subValue = if (Prefs.subtitleLang == "off") "Desactivados" else Prefs.languageLabel(Prefs.subtitleLang)
        row("Idioma de subtítulos preferido", "Si la película incluye subtítulos en ese idioma, se activan solos.", subValue) {
            showLanguagePicker("Idioma de subtítulos", Prefs.subtitleLang, includeAuto = false, includeOff = true) { code ->
                Prefs.subtitleLang = code
                renderSettings()
                Toast.makeText(this, "Idioma de subtítulos guardado", Toast.LENGTH_SHORT).show()
            }
        }
        val dlValue = if (Prefs.downloadLang == "all") "Todos los idiomas" else {
            val fl = MediaUtils.flagForLanguage(Prefs.downloadLang)
            (if (fl.isNotBlank()) "$fl " else "") + Prefs.languageLabel(Prefs.downloadLang)
        }
        row("Idioma preferido para descargas", "Filtra los torrents de búsqueda por idioma.", dlValue) {
            showLanguagePicker("Idioma preferido para descargas", Prefs.downloadLang, includeAuto = false, includeOff = false, includeAll = true) { code ->
                Prefs.downloadLang = code
                renderSettings()
                Toast.makeText(this, "Idioma de descargas guardado", Toast.LENGTH_SHORT).show()
            }
        }

        section("REPRODUCCIÓN")
        row(
            "Reanudar donde lo dejaste",
            "Continúa desde la última posición guardada al volver a abrir una película.",
            if (Prefs.autoResume) "Activado" else "Desactivado"
        ) {
            Prefs.autoResume = !Prefs.autoResume
            renderSettings()
            Toast.makeText(this, if (Prefs.autoResume) "Reanudación activada" else "Reanudación desactivada", Toast.LENGTH_SHORT).show()
        }
        row("Borrar historial de reproducción", "Elimina las posiciones guardadas de todas las películas.", "Borrar") {
            Prefs.clearAllProgress()
            Toast.makeText(this, "Historial de reproducción borrado", Toast.LENGTH_SHORT).show()
        }

        section("ALMACENAMIENTO")
        row("Ubicación de descargas", "Si hay tarjeta SD insertada, se usa primero.", TorrentEngine.storageSummary())
        row("Versión", "PedroFlix para Android", BuildConfig.VERSION_NAME)
    }

    private fun showLanguagePicker(title: String, current: String, includeAuto: Boolean, includeOff: Boolean, includeAll: Boolean = false, onPick: (String) -> Unit) {
        val options = ArrayList<Pair<String, String>>()
        if (includeAll) options.add("all" to "Todos los idiomas")
        if (includeAuto) options.add("auto" to "Automático (pista original)")
        if (includeOff) options.add("off" to "Desactivados")
        options.addAll(Prefs.LANGUAGES)
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundResource(R.drawable.bg_dialog)
            setPadding(dp(18), dp(16), dp(18), dp(14))
        }
        root.addView(TextView(this).apply {
            text = title
            textSize = 19f
            setTextColor(Color.WHITE)
            setTypeface(null, Typeface.BOLD)
            setPadding(0, 0, 0, dp(10))
        })
        val scroll = ScrollView(this)
        scroll.layoutParams = LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            (resources.displayMetrics.heightPixels * 0.6f).toInt()
        )
        val list = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        scroll.addView(list)
        root.addView(scroll)
        val dialog = makeDarkDialog(root, 0.9f, null)
        for ((code, label) in options) {
            val mark = if (code == current) "  ✓" else ""
            val btn = makeButton(label + mark, code == current, 13f).apply {
                gravity = Gravity.CENTER_VERTICAL
                setPadding(dp(14), dp(11), dp(14), dp(11))
                setOnClickListener {
                    dialog.dismiss()
                    onPick(code)
                }
            }
            val lp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            lp.bottomMargin = dp(7)
            list.addView(btn, lp)
        }
    }

    private fun updateDownloadsUi(states: List<DownloadState>) {
        downloadsEmpty.visibility = if (states.isEmpty()) View.VISIBLE else View.GONE
        downloadsList.visibility = if (states.isEmpty()) View.GONE else View.VISIBLE
        val active = states.count { s ->
            val r = s.record
            !r.paused && !r.completed && s.status in setOf("metadata", "downloading", "searching", "checking")
        }
        val totalSpeed = states.sumOf { if (it.status == "downloading") it.speed else 0L }
        val summary = buildString {
            append(states.size).append(if (states.size == 1) " título" else " títulos")
            if (active > 0) append(" · ").append(active).append(if (active == 1) " activo" else " activos")
            if (totalSpeed > 0) append(" · ").append(MediaUtils.formatSpeed(totalSpeed))
        }
        downloadsSummary.text = summary + " · " + TorrentEngine.storageSummary()
        if (active > 0) {
            navDownloadsCount.visibility = View.VISIBLE
            navDownloadsCount.text = active.toString()
        } else {
            navDownloadsCount.visibility = View.GONE
        }
    }

    private fun requestNotificationPermission() {
        if (Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            ActivityCompat.requestPermissions(this, arrayOf(Manifest.permission.POST_NOTIFICATIONS), 77)
        }
    }

    private fun hideKeyboard() {
        val imm = getSystemService(InputMethodManager::class.java)
        imm?.hideSoftInputFromWindow(searchInput.windowToken, 0)
        searchInput.clearFocus()
    }

    private fun doSearch(langOverride: String? = null) {
        val q = searchInput.text.toString().trim()
        if (q.isEmpty()) {
            Toast.makeText(this, "Escribe algo para buscar", Toast.LENGTH_SHORT).show()
            return
        }
        hideKeyboard()
        discoverScroll.visibility = View.GONE
        searchResults.visibility = View.VISIBLE
        searchProgress.visibility = View.VISIBLE
        searchStatus.visibility = View.GONE
        searchButton.alpha = 0.5f
        searchButton.isClickable = false
        searchAdapter.submit(emptyList())
        SearchRepository.search(q, langOverride) { grouped, errors ->
            searchProgress.visibility = View.GONE
            searchButton.alpha = 1f
            searchButton.isClickable = true
            groups = grouped
            searchAdapter.submit(grouped)
            val msg = when {
                grouped.isEmpty() -> "Sin resultados para «$q». Prueba con otras palabras."
                errors.isNotEmpty() -> "Algunas fuentes no respondieron: " + errors.joinToString(", ")
                else -> ""
            }
            if (msg.isNotEmpty()) {
                searchStatus.text = msg
                searchStatus.visibility = View.VISIBLE
            } else {
                searchStatus.visibility = View.GONE
            }
        }
    }

    // ---------- diálogos ----------

    private fun makeDarkDialog(content: View, widthRatio: Float = 0.92f, heightRatio: Float? = null): Dialog {
        val dialog = Dialog(this)
        dialog.setContentView(content)
        dialog.window?.setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
        dialog.show()
        val metrics = resources.displayMetrics
        val lp = dialog.window?.attributes
        if (lp != null) {
            lp.width = (metrics.widthPixels * widthRatio).toInt()
            lp.height = if (heightRatio != null) (metrics.heightPixels * heightRatio).toInt() else WindowManager.LayoutParams.WRAP_CONTENT
            dialog.window?.attributes = lp
        }
        return dialog
    }

    private fun makeButton(text: String, primary: Boolean, fontSize: Float = 12f): TextView {
        return TextView(this).apply {
            this.text = text
            textSize = fontSize
            setTextColor(Color.WHITE)
            setTypeface(null, Typeface.BOLD)
            gravity = Gravity.CENTER
            setBackgroundResource(if (primary) R.drawable.bg_button_primary else R.drawable.bg_button_ghost)
            setPadding(dp(12), dp(7), dp(12), dp(7))
            isClickable = true
            isFocusable = true
        }
    }

    private fun showVersionsDialog(group: ResultGroup) {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundResource(R.drawable.bg_dialog)
            setPadding(dp(18), dp(16), dp(18), dp(14))
        }
        val title = TextView(this).apply {
            text = group.title + (group.year?.let { " ($it)" } ?: "")
            textSize = 19f
            setTextColor(Color.WHITE)
            setTypeface(null, Typeface.BOLD)
        }
        root.addView(title)
        val sub = TextView(this).apply {
            text = group.releases.size.toString() + if (group.releases.size == 1) " versión disponible" else " versiones disponibles"
            textSize = 12f
            setTextColor(ContextCompat.getColor(this@MainActivity, R.color.pf_muted))
            setPadding(0, dp(2), 0, dp(10))
        }
        root.addView(sub)
        val hint = TextView(this).apply {
            text = "«Ver ahora» reproduce sin guardar la película (se borra al salir del reproductor). «Descargar» la guarda en tu biblioteca."
            textSize = 11f
            setTextColor(ContextCompat.getColor(this@MainActivity, R.color.pf_muted))
            setPadding(0, 0, 0, dp(8))
        }
        root.addView(hint)
        val scroll = ScrollView(this)
        scroll.layoutParams = LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            (resources.displayMetrics.heightPixels * 0.56f).toInt()
        )
        val list = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        scroll.addView(list)
        root.addView(scroll)

        val dialog = makeDarkDialog(root, 0.93f, null)
        for (r in group.releases) {
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setBackgroundResource(R.drawable.bg_card)
                setPadding(dp(12), dp(10), dp(12), dp(10))
            }
            val name = TextView(this).apply {
                text = r.name
                textSize = 13f
                setTextColor(Color.parseColor("#EAEAEA"))
                maxLines = 3
            }
            val flagText = MediaUtils.flagsForLanguages(MediaUtils.detectLanguages(r.name))
            val meta = TextView(this).apply {
                text = (if (flagText.isNotBlank()) "$flagText · " else "") + MediaUtils.formatBytes(r.size) + " · " + r.seeders + " seeds · " + r.leechers + " leechers · " + providerLabel(r.provider)
                textSize = 12f
                setTextColor(ContextCompat.getColor(this@MainActivity, R.color.pf_muted))
                setPadding(0, dp(4), 0, dp(8))
            }
            val actions = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
            val watch = makeButton("Ver ahora", true).apply {
                setOnClickListener {
                    dialog.dismiss()
                    addAndStream(r)
                }
            }
            val download = makeButton("Descargar", false).apply {
                setOnClickListener {
                    dialog.dismiss()
                    addOnly(r)
                }
            }
            val cast = makeButton("TV", false).apply {
                setOnClickListener {
                    dialog.dismiss()
                    addAndCast(r)
                }
            }
            actions.addView(watch)
            val lp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            lp.marginStart = dp(8)
            actions.addView(download, lp)
            val lpCast = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            lpCast.marginStart = dp(8)
            actions.addView(cast, lpCast)
            row.addView(name)
            row.addView(meta)
            row.addView(actions)
            val rowLp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            rowLp.bottomMargin = dp(8)
            list.addView(row, rowLp)
        }
    }

    private fun providerLabel(provider: String): String = when (provider) {
        "apibay" -> "TPB"
        "torrents-csv" -> "Torrents CSV"
        "nyaa" -> "Nyaa"
        else -> provider
    }

    private fun addOnly(result: TorrentResult) {
        val existed = TorrentEngine.getRecord(result.infoHash) != null
        TorrentEngine.addTorrent(result)
        Toast.makeText(this, if (existed) "Ya estaba en descargas" else "Añadido a descargas", Toast.LENGTH_SHORT).show()
    }

    private fun addAndStream(result: TorrentResult) {
        val rec = TorrentEngine.addTorrent(result, streamOnly = true)
        if (!rec.streamOnly) {
            // Ya estaba en la biblioteca: se reproduce desde la copia guardada.
            playRecord(rec, showChooser = false)
            return
        }
        if (rec.files.isNotEmpty()) {
            val idx = rec.primaryFile ?: playableFiles(rec).firstOrNull()?.index
            if (idx != null) launchPlayer(rec, idx) else {
                TorrentEngine.remove(rec.infoHash, true)
                Toast.makeText(this, "Este torrent no tiene archivos reproducibles", Toast.LENGTH_SHORT).show()
            }
            return
        }
        Toast.makeText(this, "Obteniendo metadatos del torrent…", Toast.LENGTH_SHORT).show()
        waitForMetadata(rec.infoHash) { ready ->
            if (ready != null && ready.files.isNotEmpty()) {
                val idx = ready.primaryFile ?: playableFiles(ready).firstOrNull()?.index
                if (idx != null) {
                    launchPlayer(ready, idx)
                } else {
                    TorrentEngine.remove(rec.infoHash, true)
                    Toast.makeText(this, "Este torrent no tiene archivos reproducibles", Toast.LENGTH_SHORT).show()
                }
            } else {
                TorrentEngine.remove(rec.infoHash, true)
                Toast.makeText(this, "No se pudieron obtener los metadatos. Revisa la descarga en unos segundos.", Toast.LENGTH_LONG).show()
            }
        }
    }

    private fun addAndCast(result: TorrentResult) {
        val rec = TorrentEngine.addTorrent(result, streamOnly = true)
        if (rec.files.isNotEmpty()) {
            val idx = rec.primaryFile ?: playableFiles(rec).firstOrNull()?.index
            if (idx != null) launchPlayer(rec, idx, autoCast = true) else {
                TorrentEngine.remove(rec.infoHash, true)
                Toast.makeText(this, "Este torrent no tiene archivos reproducibles", Toast.LENGTH_SHORT).show()
            }
            return
        }
        Toast.makeText(this, "Obteniendo metadatos del torrent…", Toast.LENGTH_SHORT).show()
        waitForMetadata(rec.infoHash) { ready ->
            if (ready != null && ready.files.isNotEmpty()) {
                val idx = ready.primaryFile ?: playableFiles(ready).firstOrNull()?.index
                if (idx != null) launchPlayer(ready, idx, autoCast = true) else {
                    TorrentEngine.remove(ready.infoHash, true)
                    Toast.makeText(this, "Este torrent no tiene archivos reproducibles", Toast.LENGTH_SHORT).show()
                }
            } else {
                TorrentEngine.remove(rec.infoHash, true)
                Toast.makeText(this, "No se pudieron obtener los metadatos. Revisa la descarga en unos segundos.", Toast.LENGTH_LONG).show()
            }
        }
    }

    private fun addAndPlay(result: TorrentResult) {
        val rec = TorrentEngine.addTorrent(result)
        if (rec.files.isNotEmpty()) {
            playRecord(rec, showChooser = false)
            return
        }
        val existed = TorrentEngine.getRecord(rec.infoHash)
        if (existed != null && existed.files.isNotEmpty()) {
            playRecord(existed, showChooser = false)
            return
        }
        Toast.makeText(this, "Obteniendo metadatos del torrent…", Toast.LENGTH_SHORT).show()
        waitForMetadata(rec.infoHash) { ready ->
            if (ready != null) {
                playRecord(ready, showChooser = false)
            } else {
                Toast.makeText(this, "No se pudieron obtener los metadatos. Revisa la descarga en unos segundos.", Toast.LENGTH_LONG).show()
            }
        }
    }

    private fun waitForMetadata(infoHash: String, callback: (DownloadRecord?) -> Unit) {
        if (pendingMetadata.containsKey(infoHash)) return
        pendingMetadata[infoHash] = true
        val start = System.currentTimeMillis()
        val runnable = object : Runnable {
            override fun run() {
                val rec = TorrentEngine.getRecord(infoHash)
                if (rec == null) {
                    pendingMetadata.remove(infoHash)
                    callback(null)
                    return
                }
                if (rec.files.isNotEmpty()) {
                    pendingMetadata.remove(infoHash)
                    callback(rec)
                    return
                }
                if (System.currentTimeMillis() - start > 75000) {
                    pendingMetadata.remove(infoHash)
                    callback(null)
                    return
                }
                main.postDelayed(this, 500)
            }
        }
        main.postDelayed(runnable, 500)
    }

    private fun playableFiles(rec: DownloadRecord): List<TorrentFileInfo> {
        val list = rec.files.filter { it.playable }
        val primary = rec.primaryFile
        return list.sortedWith(
            compareBy<TorrentFileInfo> { if (it.index == primary) 0 else 1 }
                .thenBy { if (it.sample) 1 else 0 }
                .thenByDescending { if (it.video) it.length else 0L }
                .thenByDescending { it.length }
        )
    }

    private fun playRecord(rec: DownloadRecord, showChooser: Boolean = false, fileIndex: Int? = null) {
        if (rec.files.isEmpty()) {
            Toast.makeText(this, "Obteniendo metadatos del torrent… inténtalo en unos segundos", Toast.LENGTH_SHORT).show()
            addAndPlayIfNeeded(rec)
            return
        }
        if (rec.paused) TorrentEngine.resume(rec.infoHash)
        val playable = playableFiles(rec)
        if (playable.isEmpty()) {
            Toast.makeText(this, "Este torrent no tiene archivos de vídeo o audio", Toast.LENGTH_SHORT).show()
            return
        }
        if (fileIndex != null) {
            launchPlayer(rec, fileIndex)
            return
        }
        val idx = rec.primaryFile ?: playable.first().index
        if (showChooser && playable.size > 1) {
            showFilesDialog(rec)
        } else if (!showChooser && playable.size > 1 && rec.primaryFile == null) {
            showFilesDialog(rec)
        } else {
            launchPlayer(rec, idx)
        }
    }

    private fun addAndPlayIfNeeded(rec: DownloadRecord) {
        waitForMetadata(rec.infoHash) { ready ->
            if (ready != null && ready.files.isNotEmpty()) {
                playRecord(ready, showChooser = false)
            }
        }
    }

    private fun launchPlayer(rec: DownloadRecord, fileIndex: Int, autoCast: Boolean = false) {
        TorrentEngine.prioritizeFile(rec.infoHash, fileIndex)
        val intent = Intent(this, PlayerActivity::class.java).apply {
            putExtra(PlayerActivity.EXTRA_HASH, rec.infoHash)
            putExtra(PlayerActivity.EXTRA_FILE_INDEX, fileIndex)
            putExtra(PlayerActivity.EXTRA_TITLE, rec.name)
            putExtra(PlayerActivity.EXTRA_CAST, autoCast)
        }
        startActivity(intent)
    }

    private fun showFilesDialog(rec: DownloadRecord) {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundResource(R.drawable.bg_dialog)
            setPadding(dp(18), dp(16), dp(18), dp(14))
        }
        val title = TextView(this).apply {
            text = rec.name
            textSize = 16f
            setTextColor(Color.WHITE)
            setTypeface(null, Typeface.BOLD)
            maxLines = 2
        }
        root.addView(title)
        val playable = playableFiles(rec)
        val subs = rec.files.count { it.subtitle }
        val sub = TextView(this).apply {
            text = buildString {
                append(playable.size).append(if (playable.size == 1) " archivo reproducible" else " archivos reproducibles")
                if (subs > 0) append(" · ").append(subs).append(if (subs == 1) " subtítulo" else " subtítulos")
            }
            textSize = 12f
            setTextColor(ContextCompat.getColor(this@MainActivity, R.color.pf_muted))
            setPadding(0, dp(2), 0, dp(10))
        }
        root.addView(sub)
        val scroll = ScrollView(this)
        scroll.layoutParams = LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            (resources.displayMetrics.heightPixels * 0.55f).toInt()
        )
        val list = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        scroll.addView(list)
        root.addView(scroll)
        val dialog = makeDarkDialog(root, 0.93f, null)
        if (playable.isEmpty()) {
            list.addView(TextView(this).apply {
                text = "Sin archivos reproducibles"
                setTextColor(Color.WHITE)
                setPadding(0, dp(10), 0, dp(10))
            })
            return
        }
        for (f in playable) {
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setBackgroundResource(R.drawable.bg_card)
                setPadding(dp(12), dp(10), dp(12), dp(10))
            }
            val info = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            }
            info.addView(TextView(this).apply {
                text = f.name
                textSize = 13f
                setTextColor(Color.WHITE)
                maxLines = 2
            })
            info.addView(TextView(this).apply {
                text = MediaUtils.formatBytes(f.length) + if (f.index == rec.primaryFile) " · principal" else ""
                textSize = 11f
                setTextColor(ContextCompat.getColor(this@MainActivity, R.color.pf_muted))
                setPadding(0, dp(3), 0, 0)
            })
            row.addView(info)
            val play = makeButton("Reproducir", true, 12f).apply {
                setOnClickListener {
                    dialog.dismiss()
                    if (rec.paused) TorrentEngine.resume(rec.infoHash)
                    launchPlayer(rec, f.index)
                }
            }
            val lp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            lp.marginStart = dp(10)
            row.addView(play, lp)
            val rowLp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            rowLp.bottomMargin = dp(8)
            list.addView(row, rowLp)
        }
    }

    private fun confirmDelete(rec: DownloadRecord) {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundResource(R.drawable.bg_dialog)
            setPadding(dp(20), dp(18), dp(20), dp(16))
        }
        root.addView(TextView(this).apply {
            text = "¿Eliminar descarga?"
            textSize = 19f
            setTextColor(Color.WHITE)
            setTypeface(null, Typeface.BOLD)
        })
        root.addView(TextView(this).apply {
            text = rec.name
            textSize = 13f
            setTextColor(ContextCompat.getColor(this@MainActivity, R.color.pf_muted))
            setPadding(0, dp(8), 0, dp(12))
        })
        val check = CheckBox(this).apply {
            text = "Eliminar también los archivos descargados"
            textSize = 13f
            setTextColor(Color.WHITE)
            buttonTintList = android.content.res.ColorStateList.valueOf(ContextCompat.getColor(this@MainActivity, R.color.pf_red))
        }
        root.addView(check)
        val actions = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.END
            setPadding(0, dp(16), 0, 0)
        }
        val dialog = makeDarkDialog(root, 0.9f, null)
        val cancel = makeButton("Cancelar", false, 13f).apply { setOnClickListener { dialog.dismiss() } }
        val delete = makeButton("Eliminar", true, 13f).apply {
            setOnClickListener {
                dialog.dismiss()
                TorrentEngine.remove(rec.infoHash, check.isChecked)
            }
        }
        actions.addView(cancel)
        val lp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        lp.marginStart = dp(8)
        actions.addView(delete, lp)
        root.addView(actions)
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()
}
