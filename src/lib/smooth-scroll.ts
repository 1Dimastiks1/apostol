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
    anchors: { offset: headerOffset(), duration: 1.4 },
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

/** Плавно прокрутити до елемента (з урахуванням шапки) або до позиції */
export function scrollToTarget(target: HTMLElement | number) {
  if (lenis) {
    lenis.scrollTo(target, { offset: typeof target === 'number' ? 0 : headerOffset(), duration: 1.4 })
    return
  }
  const behavior: ScrollBehavior = prefersReducedMotion() ? 'auto' : 'smooth'
  if (typeof target === 'number') window.scrollTo({ top: target, behavior })
  else target.scrollIntoView({ behavior, block: 'start' })
}
