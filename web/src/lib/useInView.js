import { useEffect, useRef, useState } from 'react'

export function useInView (margin = '400px') {
  const ref = useRef(null)
  const [inView, setInView] = useState(false)

  useEffect(() => {
    if (inView) return
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true)
      return
    }
    const obs = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          setInView(true)
          obs.disconnect()
          break
        }
      }
    }, { rootMargin: margin })
    obs.observe(el)
    return () => obs.disconnect()
  }, [margin, inView])

  return [ref, inView]
}
