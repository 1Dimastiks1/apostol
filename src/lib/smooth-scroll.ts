import Lenis from 'lenis'
import 'lenis/dist/lenis.css'

/** Миша/тачпад (не сенсорний екран) і людина не просила менше руху */
export const canUseRichPointer = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

let lenis: Lenis | null = null

// Відступ під фіксовану шапку — той самий, що й scroll-padding-top у CSS
const headerOffset = () => -(parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0)

/**
 * Плавна «інерційна» прокрутка коліщатком миші (як на дорогих сайтах).
 * На телефонах лишається рідна прокрутка системи — вона й так плавна.
 */
export function startSmoothScroll() {
  if (lenis || !canUseRichPointer()) return () => {}
  lenis = new Lenis({
    autoRaf: true,
    lerp: 0.085,
    wheelMultiplier: 0.95,
    allowNestedScroll: true,
    // Вікна поверх сторінки (фото, свята, встановлення) гортаються своєю прокруткою
    prevent: (node) => node.matches?.('[role="dialog"], [aria-modal="true"], [data-lenis-prevent]') ?? false,
  })
  // Коли відкрите вікно блокує сторінку (body overflow: hidden), зупиняємо й плавну прокрутку
  const sync = () => (document.body.style.overflow === 'hidden' ? lenis?.stop() : lenis?.start())
  const watcher = new MutationObserver(sync)
  watcher.observe(document.body, { attributes: true, attributeFilter: ['style'] })
  return () => { watcher.disconnect(); lenis?.destroy(); lenis = null }
}

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
let running = 0

/**
 * Плавно прокрутити до елемента (з урахуванням висоти шапки) або до позиції.
 * Однаково на комп'ютері й телефоні: тривалість залежить від відстані (0,8–2 с), а точка призначення
 * перераховується щокадру — якщо по дорозі довантажились фото й сторінка «поїхала», ми все одно
 * зупинимось точно на початку розділу. Дотик чи коліщатко під час руху — зупиняє прокрутку.
 */
export function scrollToTarget(target: HTMLElement | number) {
  const dest = () => {
    if (typeof target === 'number') return target
    const max = document.documentElement.scrollHeight - window.innerHeight
    return Math.min(max, Math.max(0, target.getBoundingClientRect().top + window.scrollY + headerOffset()))
  }
  const setY = (y: number) => {
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true })
    else window.scrollTo({ top: y, behavior: 'instant' })
  }
  cancelAnimationFrame(running)
  if (prefersReducedMotion()) { setY(dest()); return }

  const start = window.scrollY
  const distance = Math.abs(dest() - start)
  if (distance < 2) return
  const duration = Math.min(2000, Math.max(800, 550 + distance / 14))
  const t0 = performance.now()
  let stopped = false
  const stop = () => { stopped = true; cancelAnimationFrame(running); detach() }
  const detach = () => { window.removeEventListener('wheel', stop); window.removeEventListener('touchstart', stop) }
  window.addEventListener('wheel', stop, { passive: true, once: true })
  window.addEventListener('touchstart', stop, { passive: true, once: true })
  const tick = (now: number) => {
    if (stopped) return
    const t = Math.min(1, (now - t0) / duration)
    setY(start + (dest() - start) * easeInOutCubic(t))
    if (t < 1) running = requestAnimationFrame(tick)
    else detach()
  }
  running = requestAnimationFrame(tick)
}

/** Усі посилання-якорі на сторінці (#schedule, #contacts…) гортають плавно, а не стрибають */
export function bindAnchorLinks() {
  const onClick = (e: MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const link = (e.target as Element | null)?.closest?.('a[href^="#"]') as HTMLAnchorElement | null
    if (!link || link.target === '_blank') return
    const id = decodeURIComponent(link.getAttribute('href')!.slice(1))
    const el = id ? document.getElementById(id) : null
    if (!el) return
    e.preventDefault()
    scrollToTarget(el)
    if (location.hash !== `#${id}`) history.pushState(null, '', `#${id}`)
  }
  document.addEventListener('click', onClick, true)
  return () => document.removeEventListener('click', onClick, true)
}
