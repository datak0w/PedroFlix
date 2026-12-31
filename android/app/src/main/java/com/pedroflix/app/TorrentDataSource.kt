package com.pedroflix.app

import android.net.Uri
import androidx.media3.common.C
import androidx.media3.datasource.BaseDataSource
import androidx.media3.datasource.DataSpec
import org.libtorrent4j.Priority
import org.libtorrent4j.TorrentHandle
import java.io.IOException
import java.io.RandomAccessFile

class TorrentDataSource : BaseDataSource(false) {
    private var uri: Uri? = null
    private var raf: RandomAccessFile? = null
    private var opened = false
    private var hash = ""
    private var fileIndex = -1
    private var handle: TorrentHandle? = null
    private var currentPos = 0L
    private var bytesRemaining = 0L
    private var fileOffset = 0L
    private var pieceLength = 1
    private var fileSize = 0L
    private var fileDone = false
    private var streamOnly = false
    private var lookaheadPieces = 8
    private var prevWinFirst = -1
    private var prevWinLast = -1

    override fun open(dataSpec: DataSpec): Long {
        uri = dataSpec.uri
        hash = dataSpec.uri.authority ?: throw IOException("Torrent no válido")
        fileIndex = dataSpec.uri.pathSegments.firstOrNull()?.toIntOrNull()
            ?: throw IOException("Archivo no válido")
        val rec = TorrentEngine.getRecord(hash) ?: throw IOException("Descarga no encontrada")
        val file = rec.files.firstOrNull { it.index == fileIndex }
            ?: throw IOException("Obteniendo metadatos del torrent…")
        val h = TorrentEngine.getHandle(hash) ?: throw IOException("El torrent no está activo")
        val ti = try {
            if (h.isValid) h.torrentFile() else null
        } catch (e: Throwable) {
            null
        } ?: throw IOException("Obteniendo metadatos del torrent…")
        handle = h
        fileDone = rec.completed
        streamOnly = rec.streamOnly
        fileSize = file.length
        pieceLength = ti.pieceLength().coerceAtLeast(1)
        lookaheadPieces = ((24 * 1024 * 1024) / pieceLength).coerceIn(3, 16)
        fileOffset = ti.files().fileOffset(fileIndex)
        val pos = dataSpec.position.coerceAtLeast(0L)
        if (!streamOnly) {
            TorrentEngine.prioritizeFile(hash, fileIndex)
        } else {
            try { h.filePriority(fileIndex, Priority.TOP_PRIORITY) } catch (_: Throwable) {}
            val firstP = ((fileOffset + pos) / pieceLength).toInt()
            val lastP = ((fileOffset + pos + 1024L * 1024L - 1) / pieceLength).toInt()
            for (p in firstP..lastP) {
                try {
                    h.piecePriority(p, Priority.TOP_PRIORITY)
                    h.setPieceDeadline(p, 1500)
                } catch (_: Throwable) {}
            }
        }

        val f = TorrentEngine.fullPath(hash, fileIndex) ?: throw IOException("Archivo no disponible")
        val waitStart = System.currentTimeMillis()
        while (!f.exists()) {
            if (streamOnly) {
                val firstP = ((fileOffset + pos) / pieceLength).toInt()
                val lastP = ((fileOffset + pos + 1024L * 1024L - 1) / pieceLength).toInt()
                for (p in firstP..lastP) {
                    try {
                        h.piecePriority(p, Priority.TOP_PRIORITY)
                        h.setPieceDeadline(p, 1500)
                    } catch (_: Throwable) {}
                }
            }
            if (System.currentTimeMillis() - waitStart > 90000) {
                throw IOException("No se pudieron obtener los datos del torrent. Prueba con otra versión.")
            }
            try { Thread.sleep(150) } catch (e: InterruptedException) { throw IOException("Lectura interrumpida", e) }
        }
        raf = RandomAccessFile(f, "r")
        currentPos = pos
        bytesRemaining = if (dataSpec.length != C.LENGTH_UNSET.toLong()) {
            dataSpec.length.coerceAtLeast(0L)
        } else {
            (fileSize - pos).coerceAtLeast(0L)
        }
        opened = true
        transferInitializing(dataSpec)
        transferStarted(dataSpec)
        return bytesRemaining
    }

    override fun read(buffer: ByteArray, offset: Int, length: Int): Int {
        if (length == 0) return 0
        if (bytesRemaining == 0L) return C.RESULT_END_OF_INPUT
        val toRead = minOf(length.toLong(), bytesRemaining).toInt()
        val h = handle ?: return C.RESULT_END_OF_INPUT
        val firstPiece = ((fileOffset + currentPos) / pieceLength).toInt()
        val lastPiece = ((fileOffset + currentPos + toRead - 1) / pieceLength).toInt()
        waitForPieces(h, firstPiece, lastPiece)
        val f = raf ?: return C.RESULT_END_OF_INPUT
        try {
            f.seek(currentPos)
            val n = f.read(buffer, offset, toRead)
            if (n <= 0) return C.RESULT_END_OF_INPUT
            currentPos += n
            bytesRemaining -= n
            bytesTransferred(n)
            return n
        } catch (e: IOException) {
            throw e
        }
    }

    private fun updateWindow(h: TorrentHandle, firstPiece: Int, lastPiece: Int) {
        val totalPieces = try {
            h.torrentFile()?.numPieces() ?: 0
        } catch (e: Throwable) {
            0
        }
        if (totalPieces <= 0) return
        val start = (firstPiece - 1).coerceAtLeast(0)
        val end = (lastPiece + lookaheadPieces).coerceAtMost(totalPieces - 1)
        if (start == prevWinFirst && end == prevWinLast) return
        try {
            if (prevWinFirst >= 0) {
                for (p in prevWinFirst..prevWinLast) {
                    if (p < start || p > end) h.piecePriority(p, Priority.IGNORE)
                }
            }
            for (p in start..end) h.piecePriority(p, Priority.TOP_PRIORITY)
            prevWinFirst = start
            prevWinLast = end
        } catch (_: Throwable) {}
    }

    private fun clearWindow() {
        val h = handle ?: return
        if (prevWinFirst >= 0) {
            try {
                for (p in prevWinFirst..prevWinLast) h.piecePriority(p, Priority.IGNORE)
            } catch (_: Throwable) {}
        }
        prevWinFirst = -1
        prevWinLast = -1
    }

    private fun waitForPieces(h: TorrentHandle, first: Int, last: Int) {
        if (fileDone) return
        val started = System.currentTimeMillis()
        while (true) {
            val pieces = try {
                h.status(TorrentHandle.QUERY_PIECES).pieces()
            } catch (e: Throwable) {
                null
            }
            if (pieces != null) {
                var missing = false
                for (p in first..last) {
                    if (p < 0 || p >= pieces.size()) continue
                    if (!pieces.getBit(p)) {
                        missing = true
                        try {
                            h.piecePriority(p, Priority.TOP_PRIORITY)
                            h.setPieceDeadline(p, 1500)
                        } catch (_: Throwable) {}
                    }
                }
                if (!missing) return
            }
            if (System.currentTimeMillis() - started > 300000) {
                throw IOException("Esperando datos del torrent… inténtalo de nuevo en unos segundos")
            }
            try {
                Thread.sleep(120)
            } catch (e: InterruptedException) {
                throw IOException("Lectura interrumpida", e)
            }
        }
    }

    override fun close() {
        try { raf?.close() } catch (_: Throwable) {}
        raf = null
        handle = null
        if (opened) {
            opened = false
            transferEnded()
        }
    }

    override fun getUri(): Uri? = uri
}
