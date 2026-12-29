package com.pedroflix.app

import android.content.res.ColorStateList
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.os.Handler
import android.os.Looper
import android.util.LruCache
import android.widget.ImageView
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

object ImageLoader {
    private val cache = object : LruCache<String, Bitmap>(48 * 1024 * 1024) {
        override fun sizeOf(key: String, value: Bitmap): Int = value.byteCount
    }
    private val io = Executors.newFixedThreadPool(4)
    private val main = Handler(Looper.getMainLooper())

    fun load(url: String?, imageView: ImageView) {
        val target = url ?: ""
        imageView.tag = target
        if (target.isBlank()) {
            placeholder(imageView)
            return
        }
        val cached = cache.get(target)
        if (cached != null) {
            imageView.imageTintList = null
            imageView.scaleType = ImageView.ScaleType.CENTER_CROP
            imageView.setImageBitmap(cached)
            return
        }
        placeholder(imageView)
        io.execute {
            val bmp = try { download(target) } catch (e: Exception) { null }
            if (bmp != null) cache.put(target, bmp)
            main.post {
                if (imageView.tag == target) {
                    if (bmp != null) {
                        imageView.imageTintList = null
                        imageView.scaleType = ImageView.ScaleType.CENTER_CROP
                        imageView.setImageBitmap(bmp)
                    } else {
                        placeholder(imageView)
                    }
                }
            }
        }
    }

    private fun placeholder(imageView: ImageView) {
        imageView.setImageResource(R.drawable.ic_film)
        imageView.imageTintList = ColorStateList.valueOf(0xFF555555.toInt())
        imageView.scaleType = ImageView.ScaleType.CENTER_INSIDE
    }

    private fun download(url: String): Bitmap? {
        var conn: HttpURLConnection? = null
        try {
            conn = (URL(url).openConnection() as HttpURLConnection).apply {
                connectTimeout = 8000
                readTimeout = 10000
                setRequestProperty("User-Agent", "PedroFlix/1.0")
                setRequestProperty("Referer", "")
                instanceFollowRedirects = true
            }
            if (conn.responseCode !in 200..299) return null
            val opts = BitmapFactory.Options().apply { inSampleSize = 1 }
            conn.inputStream.use { return BitmapFactory.decodeStream(it, null, opts) }
        } catch (e: Exception) {
            return null
        } finally {
            conn?.disconnect()
        }
    }
}
