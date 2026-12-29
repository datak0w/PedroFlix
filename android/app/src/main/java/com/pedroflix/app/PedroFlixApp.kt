package com.pedroflix.app

import android.app.Application

class PedroFlixApp : Application() {
    override fun onCreate() {
        super.onCreate()
        TorrentEngine.init(this)
    }
}
