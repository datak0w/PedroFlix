import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { playIntroSound } from '../lib/introSound.js'

const LETTERS = ['P', 'E', 'D', 'R', 'O', 'F', 'L', 'I', 'X']
const LEAVING_MS = 2250
const DONE_MS = 2700

export function PrePlayIntro ({ playId, muted = false, volume = 100, onDone }) {
  const [leaving, setLeaving] = useState(false)
  const doneRef = useRef(false)
  const stopSoundRef = useRef(null)
  const onDoneRef = useRef(onDone)
  onDoneRef.current = onDone

  useEffect(() => {
    doneRef.current = false
    setLeaving(false)
    if (!muted && Number(volume) > 0) {
      stopSoundRef.current = playIntroSound(volume)
    }
    const finish = () => {
      if (doneRef.current) return
      doneRef.current = true
      try { stopSoundRef.current?.() } catch {}
      stopSoundRef.current = null
      onDoneRef.current?.()
    }
    const t1 = setTimeout(() => setLeaving(true), LEAVING_MS)
    const t2 = setTimeout(finish, DONE_MS)
    const onKey = (e) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        finish()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
      window.removeEventListener('keydown', onKey)
      try { stopSoundRef.current?.() } catch {}
      stopSoundRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playId])

  const skip = () => {
    if (doneRef.current) return
    doneRef.current = true
    try { stopSoundRef.current?.() } catch {}
    stopSoundRef.current = null
    onDoneRef.current?.()
  }

  return createPortal(
    <div
      className={`preplay ${leaving ? 'is-leaving' : ''}`}
      onClick={skip}
      role="dialog"
      aria-label="Intro de PedroFlix"
    >
      <div className="preplay-vignette" aria-hidden="true" />
      <div className="preplay-monogram" aria-hidden="true">P</div>
      <div className="preplay-word" aria-hidden="true">
        {LETTERS.map((ch, i) => (
          <span key={`${ch}-${i}`} className="preplay-letter" style={{ '--i': i }}>{ch}</span>
        ))}
        <span className="preplay-line" />
        <span className="preplay-shine" />
      </div>
      <span className="preplay-skip">Saltar intro</span>
    </div>,
    document.fullscreenElement || document.body
  )
}
