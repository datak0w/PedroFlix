package com.pedroflix.app

import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.ImageView
import android.widget.TextView
import androidx.recyclerview.widget.RecyclerView

class SearchAdapter(private val onClick: (ResultGroup) -> Unit) :
    RecyclerView.Adapter<SearchAdapter.VH>() {

    private var items: List<ResultGroup> = emptyList()
    private val artworkCache = HashMap<String, Artwork?>()

    fun submit(list: List<ResultGroup>) {
        items = list
        notifyDataSetChanged()
    }

    override fun getItemCount(): Int = items.size

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): VH {
        val view = LayoutInflater.from(parent.context).inflate(R.layout.item_result, parent, false)
        return VH(view)
    }

    override fun onBindViewHolder(holder: VH, position: Int) {
        val group = items[position]
        holder.title.text = group.title
        val flagsText = MediaUtils.flagsForLanguages(group.languages.toList())
        if (flagsText.isBlank()) {
            holder.flags.visibility = View.GONE
        } else {
            holder.flags.text = flagsText
            holder.flags.visibility = View.VISIBLE
        }
        val versions = group.releases.size
        val year = group.year
        holder.meta.text = buildString {
            if (year != null && year > 0) append(year).append(" · ")
            append(group.seeds).append(" seeds · ")
            append(versions).append(if (versions == 1) " versión" else " versiones")
        }
        if (artworkCache.containsKey(group.key)) {
            ImageLoader.load(artworkCache[group.key]?.poster, holder.poster)
        } else {
            ImageLoader.load(null, holder.poster)
            ArtworkRepository.get(group.title, group.year, group.category) { art ->
                artworkCache[group.key] = art
                val idx = items.indexOfFirst { it.key == group.key }
                if (idx >= 0) notifyItemChanged(idx)
            }
        }
        holder.itemView.setOnClickListener { onClick(group) }
    }

    class VH(view: View) : RecyclerView.ViewHolder(view) {
        val poster: ImageView = view.findViewById(R.id.poster)
        val title: TextView = view.findViewById(R.id.title)
        val meta: TextView = view.findViewById(R.id.meta)
        val flags: TextView = view.findViewById(R.id.flags)
    }
}
