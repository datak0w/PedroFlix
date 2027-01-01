package com.pedroflix.app

import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.ImageView
import android.widget.ProgressBar
import android.widget.TextView
import androidx.recyclerview.widget.RecyclerView

class DownloadsAdapter(
    private val onPlay: (DownloadRecord) -> Unit,
    private val onTogglePause: (DownloadRecord) -> Unit,
    private val onDelete: (DownloadRecord) -> Unit,
    private val onShowFiles: (DownloadRecord) -> Unit
) : RecyclerView.Adapter<DownloadsAdapter.VH>() {

    private var items: List<DownloadState> = emptyList()
    private val artworkCache = HashMap<String, Artwork?>()

    fun submit(list: List<DownloadState>) {
        items = list
        notifyDataSetChanged()
    }

    override fun getItemCount(): Int = items.size

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): VH {
        val view = LayoutInflater.from(parent.context).inflate(R.layout.item_download, parent, false)
        return VH(view)
    }

    override fun onBindViewHolder(holder: VH, position: Int) {
        val state = items[position]
        val rec = state.record
        val pct = (state.progress.coerceIn(0f, 1f) * 100).toInt()

        holder.title.text = rec.name
        val statusText = when (state.status) {
            "metadata" -> "Obteniendo metadatos…"
            "checking" -> "Comprobando archivos… ${pct}%"
            "searching" -> "Buscando pares… ${pct}%"
            "paused" -> "En pausa · ${pct}%"
            "completed" -> "Completado · ${MediaUtils.formatBytes(rec.size)}"
            "error" -> "Error" + (state.error?.let { " · $it" } ?: "")
            "downloading" -> "Descargando · ${pct}% · ${MediaUtils.formatSpeed(state.speed)} · ${state.peers} pares"
            else -> state.status
        }
        val flagText = MediaUtils.flagsForLanguages(MediaUtils.detectLanguages(rec.name + " " + rec.files.joinToString(" ") { it.name }))
        holder.status.text = (if (flagText.isNotBlank()) "$flagText · " else "") + statusText
        holder.progress.progress = if (rec.completed) 1000 else (state.progress.coerceIn(0f, 1f) * 1000).toInt()

        holder.btnPause.visibility = if (rec.completed) View.GONE else View.VISIBLE
        holder.btnPause.text = if (rec.paused) "Reanudar" else "Pausar"
        holder.btnPlay.text = if (rec.files.isEmpty()) "Preparando…" else "Ver"
        holder.btnPlay.alpha = if (rec.files.isEmpty()) 0.5f else 1f

        holder.btnPlay.setOnClickListener { onPlay(rec) }
        holder.btnPause.setOnClickListener { onTogglePause(rec) }
        holder.btnDelete.setOnClickListener { onDelete(rec) }
        holder.itemView.setOnClickListener { onShowFiles(rec) }

        if (artworkCache.containsKey(rec.infoHash)) {
            ImageLoader.load(artworkCache[rec.infoHash]?.poster, holder.poster)
        } else {
            ImageLoader.load(null, holder.poster)
            val parsed = MediaUtils.parseReleaseName(rec.name)
            val title = rec.cleanTitle ?: parsed.title.ifBlank { rec.name }
            ArtworkRepository.get(title, rec.year ?: parsed.year, rec.category) { art ->
                artworkCache[rec.infoHash] = art
                val idx = items.indexOfFirst { it.record.infoHash == rec.infoHash }
                if (idx >= 0) notifyItemChanged(idx)
            }
        }
    }

    class VH(view: View) : RecyclerView.ViewHolder(view) {
        val poster: ImageView = view.findViewById(R.id.poster)
        val title: TextView = view.findViewById(R.id.title)
        val status: TextView = view.findViewById(R.id.status)
        val progress: ProgressBar = view.findViewById(R.id.progress)
        val btnPlay: TextView = view.findViewById(R.id.btnPlay)
        val btnPause: TextView = view.findViewById(R.id.btnPause)
        val btnDelete: TextView = view.findViewById(R.id.btnDelete)
    }
}
