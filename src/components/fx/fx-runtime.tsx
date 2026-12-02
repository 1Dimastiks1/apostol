import { useEffect } from 'react'
import { bindAnchorLinks, canUseRichPointer, startSmoothScroll } from '@/lib/smooth-scroll'

// Елементи, що «оживають», коли з'являються на екрані (клас .is-in додається один раз)
const REVEAL = '.split, .img-curtain, .fx-rise, .reveal'

/**
 * Спільний «двигун» ефектів сайту:
 * — поява заголовків, фото й блоків під час прокручування (працює і в Safari на iPhone);
 * — плавна прокрутка коліщатком;
 * — 3D-нахил карток і фото за курсором ([data-tilt]).
 */
export function FxRuntime() {
  // Поява під час прокручування
  useEffect(() => {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        e.target.classList.add('is-in')
        io.unobserve(e.target)
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 })

    const seen = new WeakSet<Element>()
    const scan = () => document.querySelectorAll(REVEAL).forEach((el) => {
      if (seen.has(el)) return
      seen.add(el)
      io.observe(el)
    })
    scan()
    // Події з адмінки та календар з'являються пізніше — підхоплюємо нові елементи
    let pending = 0
    const mo = new MutationObserver(() => { if (!pending) pending = requestAnimationFrame(() => { pending = 0; scan() }) })
    mo.observe(document.getElementById('root') ?? document.body, { childList: true, subtree: true })
    document.documentElement.classList.add('fx-ready')
    return () => { io.disconnect(); mo.disconnect(); cancelAnimationFrame(pending) }
  }, [])

  // Плавна прокрутка коліщатком і плавні переходи за посиланнями-якорями
  useEffect(() => startSmoothScroll(), [])
  useEffect(() => bindAnchorLinks(), [])

  // 3D-нахил за курсором
  useEffect(() => {
    if (!canUseRichPointer()) return
    let active: HTMLElement | null = null
    let frame = 0
    let last = { x: 0, y: 0 }
    const reset = (el: HTMLElement) => {
      el.classList.remove('is-tilting')
      el.style.removeProperty('--rx'); el.style.removeProperty('--ry')
    }
    const paint = () => {
      frame = 0
      if (!active) return
      const r = active.getBoundingClientRect()
      const px = (last.x - r.left) / r.width
      const py = (last.y - r.top) / r.height
      const max = Number(active.dataset.tilt) || 7
      active.style.setProperty('--rx', `${((0.5 - py) * max).toFixed(2)}deg`)
      active.style.setProperty('--ry', `${((px - 0.5) * max).toFixed(2)}deg`)
      active.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`)
      active.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`)
    }
    const move = (e: PointerEvent) => {
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-tilt]') ?? null
      if (el !== active) { if (active) reset(active); active = el; active?.classList.add('is-tilting') }
      if (!active) return
      last = { x: e.clientX, y: e.clientY }
      if (!frame) frame = requestAnimationFrame(paint)
    }
    const leave = () => { if (active) reset(active); active = null }
    window.addEventListener('pointermove', move, { passive: true })
    document.addEventListener('pointerleave', leave)
    window.addEventListener('blur', leave)
    return () => {
      window.removeEventListener('pointermove', move)
      document.removeEventListener('pointerleave', leave)
      window.removeEventListener('blur', leave)
      cancelAnimationFrame(frame)
    }
  }, [])

  return null
}
