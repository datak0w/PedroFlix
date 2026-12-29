function playIntroSound (volumePercent = 100) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return () => {}
    const ctx = new Ctx()
    const master = ctx.createGain()
    const level = Math.max(0, Math.min(1, Number(volumePercent) / 100)) * 0.22
    master.gain.value = level
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(1100, ctx.currentTime)
    filter.frequency.exponentialRampToValueAtTime(320, ctx.currentTime + 2.2)
    filter.Q.value = 0.8
    filter.connect(master)
    master.connect(ctx.destination)

    const now = ctx.currentTime + 0.08
    const voices = []
    const addNote = (freq, start, dur, type, gain, detune = 0) => {
      const osc = ctx.createOscillator()
      const g = ctx.createGain()
      osc.type = type
      osc.frequency.setValueAtTime(freq, start)
      osc.detune.setValueAtTime(detune, start)
      g.gain.setValueAtTime(0.0001, start)
      g.gain.exponentialRampToValueAtTime(gain, start + 0.04)
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur)
      osc.connect(g)
      g.connect(filter)
      osc.start(start)
      osc.stop(start + dur + 0.05)
      voices.push(osc)
    }

    // "ta" grave y corto
    addNote(73.42, now, 0.42, 'sine', 0.9)
    addNote(146.83, now, 0.42, 'triangle', 0.45)
    addNote(110.0, now, 0.42, 'sawtooth', 0.18, 6)
    // "dum" más largo, con quinta y octava
    addNote(73.42, now + 0.46, 1.9, 'sine', 0.95)
    addNote(146.83, now + 0.46, 1.9, 'triangle', 0.55)
    addNote(220.0, now + 0.46, 1.9, 'sawtooth', 0.2, -5)
    addNote(293.66, now + 0.46, 1.5, 'sine', 0.25)

    try { ctx.resume() } catch {}

    return () => {
      try {
        for (const v of voices) {
          try { v.stop() } catch {}
        }
      } catch {}
      try { ctx.close() } catch {}
    }
  } catch {
    return () => {}
  }
}

export { playIntroSound }
