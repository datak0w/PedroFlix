package com.pedroflix.app

import android.net.Uri
import androidx.media3.datasource.DataSpec
import java.io.BufferedInputStream
import java.io.BufferedOutputStream
import java.io.IOException
import java.net.Inet4Address
import java.net.NetworkInterface
import java.net.ServerSocket
import java.net.Socket
import java.net.URLEncoder
import java.util.Collections
import java.util.concurrent.TimeUnit

class CastServer(
    private val hash: String,
    private val fileIndex: Int,
    private val fileName: String,
    private val mime: String,
    private val title: String
) {
    @Volatile private var serverSocket: ServerSocket? = null
    @Volatile private var running = false
    private val sockets = Collections.synchronizedSet(HashSet<Socket>())
    var port: Int = 0
        private set

    fun start(): Int {
        val ss = ServerSocket(0)
        serverSocket = ss
        port = ss.localPort
        running = true
        Thread({ acceptLoop(ss) }, "PedroFlix-CastServer").apply { isDaemon = true; start() }
        return port
    }

    fun stop() {
        running = false
        try { serverSocket?.close() } catch (_: Throwable) {}
        serverSocket = null
        synchronized(sockets) {
            for (s in sockets) try { s.close() } catch (_: Throwable) {}
            sockets.clear()
        }
    }

    fun url(ip: String): String {
        val encoded = URLEncoder.encode(fileName, "UTF-8").replace("+", "%20")
        return "http://$ip:$port/cast/$hash/$fileIndex/$encoded"
    }

    private fun acceptLoop(ss: ServerSocket) {
        while (running) {
            try {
                val client = ss.accept()
                sockets.add(client)
                Thread({ handleClient(client) }, "PedroFlix-CastClient").apply { isDaemon = true; start() }
            } catch (_: Throwable) {
                if (!running) break
            }
        }
    }

    private fun handleClient(socket: Socket) {
        try {
            socket.soTimeout = 15000
            val input = BufferedInputStream(socket.getInputStream())
            val output = BufferedOutputStream(socket.getOutputStream())
            val requestLine = readLine(input) ?: return
            val parts = requestLine.split(' ')
            val method = parts.getOrNull(0)?.uppercase() ?: return
            val target = parts.getOrNull(1) ?: return
            val headers = HashMap<String, String>()
            while (true) {
                val line = readLine(input) ?: break
                if (line.isEmpty()) break
                val idx = line.indexOf(':')
                if (idx > 0) headers[line.substring(0, idx).trim().lowercase()] = line.substring(idx + 1).trim()
            }
            if (method != "GET" && method != "HEAD") {
                writeSimple(output, 405, "Method Not Allowed")
                return
            }
            val path = target.substringBefore('?')
            if (!path.startsWith("/cast/")) {
                writeSimple(output, 404, "Not Found")
                return
            }
            val rec = TorrentEngine.getRecord(hash)
            val file = rec?.files?.firstOrNull { it.index == fileIndex }
            if (rec == null || file == null) {
                writeSimple(output, 503, "Not Ready")
                return
            }
            val total = file.length
            if (total <= 0L) {
                writeSimple(output, 503, "Not Ready")
                return
            }
            var start = 0L
            var end = total - 1
            var partial = false
            val range = headers["range"]
            if (!range.isNullOrBlank()) {
                val m = Regex("bytes=(\\d*)-(\\d*)").find(range)
                if (m != null) {
                    val s = m.groupValues[1]
                    val e = m.groupValues[2]
                    if (s.isEmpty() && e.isNotEmpty()) {
                        val suffix = e.toLongOrNull() ?: 0L
                        if (suffix > 0) start = (total - suffix).coerceAtLeast(0L)
                    } else {
                        start = s.toLongOrNull() ?: 0L
                        if (e.isNotEmpty()) end = e.toLongOrNull() ?: (total - 1)
                    }
                    end = end.coerceAtMost(total - 1)
                    if (start > end || start >= total) {
                        val h = buildString {
                            append("HTTP/1.1 416 Range Not Satisfiable\r\n")
                            append("Content-Range: bytes */$total\r\n")
                            append("Content-Length: 0\r\nConnection: close\r\n\r\n")
                        }
                        output.write(h.toByteArray(Charsets.US_ASCII)); output.flush()
                        return
                    }
                    partial = true
                }
            }
            val length = end - start + 1
            val head = buildString {
                append("HTTP/1.1 ").append(if (partial) "206 Partial Content" else "200 OK").append("\r\n")
                append("Content-Type: ").append(mime).append("\r\n")
                append("Content-Length: ").append(length).append("\r\n")
                append("Accept-Ranges: bytes\r\n")
                append("Access-Control-Allow-Origin: *\r\n")
                append("Cache-Control: no-cache\r\n")
                append("transferMode.dlna.org: Streaming\r\n")
                append("contentFeatures.dlna.org: DLNA.ORG_OP=01;DLNA.ORG_CI=0;DLNA.ORG_FLAGS=01700000000000000000000000000000\r\n")
                if (partial) append("Content-Range: bytes ").append(start).append("-").append(end).append("/").append(total).append("\r\n")
                append("Connection: close\r\n\r\n")
            }
            output.write(head.toByteArray(Charsets.US_ASCII)); output.flush()
            if (method == "HEAD") return

            val ds = TorrentDataSource()
            val uri = Uri.parse("pedroflix://$hash/$fileIndex")
            val spec = DataSpec.Builder().setUri(uri).setPosition(start).setLength(length).build()
            try {
                ds.open(spec)
                val buf = ByteArray(128 * 1024)
                var remaining = length
                while (running && remaining > 0) {
                    val want = minOf(buf.size.toLong(), remaining).toInt()
                    val n = ds.read(buf, 0, want)
                    if (n <= 0) break
                    output.write(buf, 0, n)
                    remaining -= n
                }
                output.flush()
            } catch (_: Throwable) {
            } finally {
                try { ds.close() } catch (_: Throwable) {}
            }
        } catch (_: Throwable) {
        } finally {
            sockets.remove(socket)
            try { socket.close() } catch (_: Throwable) {}
        }
    }

    private fun readLine(input: BufferedInputStream): String? {
        val sb = StringBuilder()
        while (true) {
            val b = input.read()
            if (b < 0) return if (sb.isEmpty()) null else sb.toString()
            if (b == '\n'.code) return sb.toString().trimEnd('\r')
            sb.append(b.toChar())
            if (sb.length > 8192) return null
        }
    }

    private fun writeSimple(output: BufferedOutputStream, code: Int, text: String) {
        val body = text.toByteArray(Charsets.UTF_8)
        val head = "HTTP/1.1 $code $text\r\nContent-Type: text/plain\r\nContent-Length: ${body.size}\r\nConnection: close\r\n\r\n"
        output.write(head.toByteArray(Charsets.US_ASCII))
        output.write(body)
        output.flush()
    }

    companion object {
        fun localIp(): String? {
            return try {
                val candidates = ArrayList<Pair<NetworkInterface, Inet4Address>>()
                val ifaces = NetworkInterface.getNetworkInterfaces().toList()
                for (nif in ifaces) {
                    if (!nif.isUp || nif.isLoopback) continue
                    for (addr in nif.inetAddresses.toList()) {
                        val v4 = addr as? Inet4Address ?: continue
                        if (v4.isLoopbackAddress) continue
                        if (v4.isSiteLocalAddress) candidates.add(nif to v4)
                    }
                }
                val preferred = candidates.firstOrNull { (nif, _) ->
                    val name = nif.name.lowercase()
                    name.startsWith("wlan") || name.startsWith("wifi") || name.startsWith("ap") || name.startsWith("swlan")
                } ?: candidates.firstOrNull()
                preferred?.second?.hostAddress
            } catch (_: Throwable) { null }
        }
    }
}
