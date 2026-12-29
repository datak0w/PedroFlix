package com.pedroflix.app

import android.content.Context
import android.net.wifi.WifiManager
import android.util.Xml
import org.xmlpull.v1.XmlPullParser
import java.io.IOException
import java.io.StringReader
import java.net.HttpURLConnection
import java.net.Inet4Address
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.MulticastSocket
import java.net.NetworkInterface
import java.net.URI
import java.net.URL
import java.util.concurrent.ConcurrentHashMap

data class TvDevice(
    val id: String,
    val name: String,
    val host: String,
    val location: String,
    val avTransport: String,
    val renderingControl: String? = null,
    val samsung: Boolean = false
)

object Dlna {
    private const val SSDP_ADDR = "239.255.255.250"
    private const val SSDP_PORT = 1900
    private const val AV_SERVICE = "urn:schemas-upnp-org:service:AVTransport:1"
    private const val RC_SERVICE = "urn:schemas-upnp-org:service:RenderingControl:1"

    fun discover(ctx: Context, timeoutMs: Long = 2600): List<TvDevice> {
        val wifi = ctx.applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager
        val lock = try { wifi?.createMulticastLock("pedroflix-dlna")?.apply { setReferenceCounted(false); acquire() } } catch (_: Throwable) { null }
        val locations = LinkedHashSet<String>()
        var socket: MulticastSocket? = null
        try {
            val iface = findWifiInterface()
            val s = try {
                MulticastSocket(null).apply {
                    reuseAddress = true
                    bind(InetSocketAddress(0))
                    soTimeout = 400
                    try { timeToLive = 4 } catch (_: Throwable) {}
                    if (iface != null) {
                        try { networkInterface = iface } catch (_: Throwable) {}
                        try { joinGroup(InetSocketAddress(InetAddress.getByName(SSDP_ADDR), SSDP_PORT), iface) } catch (_: Throwable) {}
                    } else {
                        try { joinGroup(InetAddress.getByName(SSDP_ADDR)) } catch (_: Throwable) {}
                    }
                }
            } catch (_: Throwable) { null } ?: return emptyList()
            socket = s
            val targets = listOf("urn:schemas-upnp-org:device:MediaRenderer:1", "upnp:rootdevice")
            fun sendSearch() {
                for (st in targets) {
                    val msg = "M-SEARCH * HTTP/1.1\r\n" +
                        "HOST: $SSDP_ADDR:$SSDP_PORT\r\n" +
                        "MAN: \"ssdp:discover\"\r\n" +
                        "MX: 1\r\n" +
                        "ST: $st\r\n" +
                        "USER-AGENT: Linux/UPnP/1.0 PedroFlix/1.0\r\n\r\n"
                    val data = msg.toByteArray(Charsets.UTF_8)
                    try { s.send(java.net.DatagramPacket(data, data.size, InetAddress.getByName(SSDP_ADDR), SSDP_PORT)) } catch (_: Throwable) {}
                }
            }
            sendSearch()
            val deadline = System.currentTimeMillis() + timeoutMs
            var nextSend = System.currentTimeMillis() + 700
            val buf = ByteArray(4096)
            while (System.currentTimeMillis() < deadline) {
                if (System.currentTimeMillis() >= nextSend) {
                    sendSearch()
                    nextSend = System.currentTimeMillis() + 800
                }
                try {
                    val pkt = java.net.DatagramPacket(buf, buf.size)
                    s.receive(pkt)
                    val text = String(buf, 0, pkt.length, Charsets.UTF_8)
                    for (line in text.split('\n')) {
                        val idx = line.indexOf(':')
                        if (idx <= 0) continue
                        val key = line.substring(0, idx).trim()
                        if (key.equals("LOCATION", true)) {
                            val loc = line.substring(idx + 1).trim()
                            if (loc.startsWith("http://", true)) locations.add(loc)
                        }
                    }
                } catch (_: java.net.SocketTimeoutException) {
                } catch (_: Throwable) {
                    break
                }
            }
        } catch (_: Throwable) {
        } finally {
            try { socket?.close() } catch (_: Throwable) {}
            try { if (lock?.isHeld == true) lock.release() } catch (_: Throwable) {}
        }
        val out = ArrayList<TvDevice>()
        for (loc in locations) {
            val dev = try { describe(loc) } catch (_: Throwable) { null }
            if (dev != null && out.none { it.avTransport == dev.avTransport }) out.add(dev)
        }
        return out
    }

    private fun findWifiInterface(): NetworkInterface? {
        return try {
            val all = NetworkInterface.getNetworkInterfaces().toList().filter { it.isUp && !it.isLoopback }
            val withV4 = all.filter { n -> n.inetAddresses.toList().any { it is Inet4Address } }
            withV4.firstOrNull { it.name.startsWith("wlan") || it.name.startsWith("wifi") || it.name.startsWith("ap") }
                ?: withV4.firstOrNull { n -> n.inetAddresses.toList().any { (it as? Inet4Address)?.isSiteLocalAddress == true } }
                ?: withV4.firstOrNull()
        } catch (_: Throwable) { null }
    }

    fun fromIp(ip: String): List<TvDevice> {
        val clean = ip.trim().removePrefix("http://").removePrefix("https://").substringBefore('/').substringBefore(':')
        if (clean.isBlank()) return emptyList()
        val candidates = listOf("http://$clean:9197/dmr", "http://$clean:9197/description.xml", "http://$clean:9197/")
        val out = ArrayList<TvDevice>()
        for (url in candidates) {
            val dev = try { describe(url) } catch (_: Throwable) { null }
            if (dev != null) {
                if (out.none { it.avTransport == dev.avTransport }) out.add(dev)
                break
            }
        }
        return out
    }

    private fun httpGet(url: String, timeoutMs: Int = 2500): String {
        val conn = (URL(url).openConnection() as HttpURLConnection).apply {
            connectTimeout = timeoutMs
            readTimeout = timeoutMs
            requestMethod = "GET"
            setRequestProperty("User-Agent", "PedroFlix/1.0")
            setRequestProperty("Accept", "*/*")
        }
        try {
            val code = conn.responseCode
            if (code !in 200..299) throw IOException("HTTP $code")
            return conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
        } finally {
            conn.disconnect()
        }
    }

    private fun describe(location: String): TvDevice? {
        val xml = httpGet(location)
        var friendly = ""
        var manufacturer = ""
        var model = ""
        var udn = ""
        var lastServiceType = ""
        var avUrl = ""
        var rcUrl: String? = null
        try {
            val parser = Xml.newPullParser()
            parser.setFeature(XmlPullParser.FEATURE_PROCESS_NAMESPACES, false)
            parser.setInput(StringReader(xml))
            var event = parser.eventType
            while (event != XmlPullParser.END_DOCUMENT) {
                if (event == XmlPullParser.START_TAG) {
                    when (parser.name) {
                        "friendlyName" -> friendly = parser.nextText().trim()
                        "manufacturer" -> manufacturer = parser.nextText().trim()
                        "modelName" -> model = parser.nextText().trim()
                        "UDN" -> udn = parser.nextText().trim()
                        "serviceType" -> lastServiceType = parser.nextText().trim()
                        "controlURL" -> {
                            val cu = parser.nextText().trim()
                            if (lastServiceType.contains("AVTransport")) avUrl = resolveControl(location, cu)
                            else if (lastServiceType.contains("RenderingControl")) rcUrl = resolveControl(location, cu)
                        }
                    }
                }
                event = parser.next()
            }
        } catch (_: Throwable) {
            return null
        }
        if (avUrl.isBlank()) return null
        val baseHost = try { URI(location).host ?: "" } catch (_: Throwable) { "" }
        val name = friendly.ifBlank { "$manufacturer $model".trim().ifBlank { baseHost } }
        val samsung = Regex("samsung", RegexOption.IGNORE_CASE).containsMatchIn("$friendly $manufacturer $model $location")
        return TvDevice(
            id = udn.ifBlank { location },
            name = name,
            host = baseHost,
            location = location,
            avTransport = avUrl,
            renderingControl = rcUrl,
            samsung = samsung
        )
    }

    private fun resolveControl(location: String, control: String): String {
        return try {
            URI(location).resolve(control).toString()
        } catch (_: Throwable) {
            val base = location.substringBeforeLast('/')
            if (control.startsWith("/")) "http://${URI(location).authority}$control" else "$base/$control"
        }
    }

    fun setUri(tv: TvDevice, url: String, title: String, mime: String) {
        val didl = "<DIDL-Lite xmlns=\"urn:schemas-upnp-org:metadata-1-0/DIDL-Lite/\" " +
            "xmlns:dc=\"http://purl.org/dc/elements/1.1/\" " +
            "xmlns:upnp=\"urn:schemas-upnp-org:metadata-1-0/upnp/\" " +
            "xmlns:dlna=\"urn:schemas-dlna-org:metadata-1-0/\">" +
            "<item id=\"0\" parentID=\"-1\" restricted=\"1\">" +
            "<dc:title>${escape(title)}</dc:title><dc:creator>PedroFlix</dc:creator>" +
            "<upnp:class>object.item.videoItem</upnp:class>" +
            "<res protocolInfo=\"http-get:*:${escape(mime)}:DLNA.ORG_OP=01;DLNA.ORG_CI=0;DLNA.ORG_FLAGS=01700000000000000000000000000000\">${escape(url)}</res>" +
            "</item></DIDL-Lite>"
        val body = "<InstanceID>0</InstanceID><CurrentURI>${escape(url)}</CurrentURI><CurrentURIMetaData>${escape(didl)}</CurrentURIMetaData>"
        soap(tv, AV_SERVICE, "AVTransport", "SetAVTransportURI", body)
    }

    fun play(tv: TvDevice) {
        soap(tv, AV_SERVICE, "AVTransport", "Play", "<InstanceID>0</InstanceID><Speed>1</Speed>")
    }

    fun pause(tv: TvDevice) {
        soap(tv, AV_SERVICE, "AVTransport", "Pause", "<InstanceID>0</InstanceID>")
    }

    fun stop(tv: TvDevice) {
        try {
            soap(tv, AV_SERVICE, "AVTransport", "Stop", "<InstanceID>0</InstanceID>")
        } catch (_: Throwable) {}
    }

    fun seek(tv: TvDevice, seconds: Long) {
        val s = seconds.coerceAtLeast(0)
        val h = s / 3600
        val m = (s % 3600) / 60
        val sec = s % 60
        val target = String.format(java.util.Locale.US, "%02d:%02d:%02d", h, m, sec)
        soap(tv, AV_SERVICE, "AVTransport", "Seek", "<InstanceID>0</InstanceID><Unit>REL_TIME</Unit><Target>$target</Target>")
    }

    private fun soap(tv: TvDevice, serviceType: String, serviceShort: String, action: String, body: String) {
        val url = tv.avTransport
        val envelope = "<?xml version=\"1.0\" encoding=\"utf-8\"?>" +
            "<s:Envelope xmlns:s=\"http://schemas.xmlsoap.org/soap/envelope/\" s:encodingStyle=\"http://schemas.xmlsoap.org/soap/encoding/\">" +
            "<s:Body><u:$action xmlns:u=\"$serviceType\">$body</u:$action></s:Body></s:Envelope>"
        val conn = (URL(url).openConnection() as HttpURLConnection).apply {
            connectTimeout = 5000
            readTimeout = 8000
            requestMethod = "POST"
            doOutput = true
            setRequestProperty("Content-Type", "text/xml; charset=\"utf-8\"")
            setRequestProperty("SOAPACTION", "\"$serviceType#$action\"")
        }
        try {
            conn.outputStream.use { it.write(envelope.toByteArray(Charsets.UTF_8)) }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val text = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: ""
            if (code !in 200..299) throw IOException("La TV respondió $code${if (text.isNotBlank()) ": ${text.take(160)}" else ""}")
        } finally {
            conn.disconnect()
        }
    }

    private fun escape(text: String): String {
        return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
            .replace("\"", "&quot;").replace("'", "&apos;")
    }
}
