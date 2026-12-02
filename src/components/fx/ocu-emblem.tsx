import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

/** Емблема ПЦУ (хрест з Орантою) — окремий файл, щоб не роздувати код сайту; браузер його кешує */
export const OCU_EMBLEM_SRC = `${import.meta.env.BASE_URL}images/ocu-emblem.svg`

/** Нерухома емблема (шапка, підвал) */
export function OcuEmblem({ className }: { className?: string }) {
  return <img src={OCU_EMBLEM_SRC} alt="" aria-hidden="true" decoding="async" className={className} />
}

let svgText: Promise<string> | null = null
const loadSvg = () => (svgText ??= fetch(OCU_EMBLEM_SRC).then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status))))))
const SVG_NS = 'http://www.w3.org/2000/svg'
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

type Size = 'large' | 'small'
const LOOK: Record<Size, { stroke: number; pen: number; glow: string }> = {
  // У заставці (≈180 px) тонка лінія; у шапці (≈48 px) лінія й перо товщі, інакше їх не видно
  large: { stroke: 2.4, pen: 7, glow: 'drop-shadow(0 0 6px #ffe9a8) drop-shadow(0 0 14px #e8cf8d)' },
  small: { stroke: 9, pen: 22, glow: 'drop-shadow(0 0 3px #ffe9a8)' },
}

/** Готує емблему до малювання пером і повертає функцію, що запускає (чи перезапускає) малювання */
function prepareDrawing(svg: SVGSVGElement, size: Size) {
  const look = LOOK[size]
  const gold = Array.from(svg.querySelectorAll<SVGGeometryElement>('.ocu-f'))
  const dark = Array.from(svg.querySelectorAll<SVGGeometryElement>('.ocu-b, .ocu-s'))

  // Заливка з'являється після того, як усе намалюється
  gold.forEach((g) => { g.style.fill = '#e8cf8d'; g.style.opacity = '0' })
  dark.forEach((d) => {
    if (d.classList.contains('ocu-s')) { d.style.fill = 'none'; d.style.stroke = '#1b0607'; d.style.strokeWidth = '1.66' }
    else d.style.fill = '#1b0607'
    d.style.opacity = '0'
  })

  // Шар «пера»: кожну окрему лінію емблеми (складні контури розбиті на частини) малюємо окремо
  const ink = document.createElementNS(SVG_NS, 'g')
  ink.setAttribute('fill', 'none')
  ink.setAttribute('stroke', '#f6e3a8')
  ink.setAttribute('stroke-width', String(look.stroke))
  ink.setAttribute('stroke-linejoin', 'round')
  ink.setAttribute('stroke-linecap', 'round')
  const strokes: SVGGeometryElement[] = []
  gold.forEach((g) => {
    const d = g.getAttribute('d')
    const parts = d ? d.split(/(?=M)/).map((x) => x.trim()).filter(Boolean) : [null]
    parts.forEach((part) => {
      let line: SVGGeometryElement
      if (part) { line = document.createElementNS(SVG_NS, 'path'); line.setAttribute('d', part) }
      else { line = g.cloneNode(false) as SVGGeometryElement; line.removeAttribute('class'); line.removeAttribute('style') }
      const transform = g.getAttribute('transform')
      if (transform) line.setAttribute('transform', transform)
      ink.append(line)
      strokes.push(line)
    })
  })
  svg.append(ink)

  const lengths = new Map(strokes.map((l) => [l, l.getTotalLength()]))
  // Найдовша лінія — зовнішній контур хреста: її веде перо; далі — від великих елементів до дрібних
  const order = [...strokes].sort((a, b) => (lengths.get(b) ?? 0) - (lengths.get(a) ?? 0))
  const lead = order[0]
  order.forEach((line) => {
    line.setAttribute('pathLength', '1')
    line.style.strokeDasharray = '1'
    line.style.strokeDashoffset = '1'
  })

  // Світна точка-перо, що веде головний контур
  const pen = document.createElementNS(SVG_NS, 'circle')
  pen.setAttribute('r', String(look.pen))
  pen.setAttribute('fill', '#fff6d6')
  pen.style.filter = look.glow
  pen.style.opacity = '0'
  svg.append(pen)

  const START = 150
  const LEAD_MS = 1500
  const rest = order.length - 1
  const all: Element[] = [...order, ...gold, ...dark, ink]
  let frame = 0

  const play = () => {
    cancelAnimationFrame(frame)
    all.forEach((n) => n.getAnimations().forEach((anim) => anim.cancel()))
    gold.forEach((g) => { g.style.opacity = '0' })
    dark.forEach((d) => { d.style.opacity = '0' })
    ink.style.opacity = '1'
    order.forEach((line, i) => {
      const isLead = line === lead
      const delay = isLead ? START : START + 200 + ((i - 1) / Math.max(rest, 1)) * 1150
      const duration = isLead ? LEAD_MS : 450 + Math.min(1, (lengths.get(line) ?? 0) / 700) * 600
      line.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration, delay, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' })
    })
    // Золото заливає намальоване, лінії пера тануть, наостанок проступає Оранта
    gold.forEach((g) => g.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 750, delay: 1850, easing: 'ease', fill: 'forwards' }))
    ink.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 650, delay: 2150, easing: 'ease', fill: 'forwards' })
    dark.forEach((d) => d.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 650, delay: 2250, easing: 'ease', fill: 'forwards' }))
    if (lead) {
      const total = lengths.get(lead) ?? lead.getTotalLength()
      const t0 = performance.now() + START
      const tick = (now: number) => {
        const t = Math.min(1, Math.max(0, (now - t0) / LEAD_MS))
        const p = lead.getPointAtLength(easeInOut(t) * total)
        pen.setAttribute('cx', String(p.x)); pen.setAttribute('cy', String(p.y))
        pen.style.opacity = t <= 0 || t >= 1 ? '0' : '1'
        if (t < 1) frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
    }
  }
  /** Показати емблему одразу готовою, без анімації */
  const showStill = () => {
    all.forEach((n) => n.getAnimations().forEach((anim) => anim.cancel()))
    gold.forEach((g) => { g.style.opacity = '1' })
    dark.forEach((d) => { d.style.opacity = '1' })
    ink.style.opacity = '0'
  }
  const stop = () => cancelAnimationFrame(frame)
  return { play, showStill, stop }
}

/**
 * Емблема ПЦУ, що малюється пером, як художник:
 * 1) світна точка-перо обводить зовнішній контур хреста;
 * 2) слідом лінія за лінією малюється орнамент — від великих елементів до дрібних;
 * 3) лінії заливаються золотом, і наостанок проступає Оранта в медальйоні.
 * `repeatEvery` — повторювати малювання кожні N мс (у шапці); у заставці малюється один раз.
 */
export function OcuEmblemAnimated({ className, onReady, size = 'large', repeatEvery, afterIntro = false }: {
  className?: string; onReady?: () => void; size?: Size; repeatEvery?: number; afterIntro?: boolean
}) {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let alive = true
    let drawing: ReturnType<typeof prepareDrawing> | null = null
    const timers: number[] = []
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    loadSvg().then((text) => {
      const el = host.current
      if (!alive || !el) return
      // Власний файл сайту, але все одно розбираємо як SVG-документ, а не вставляємо рядком
      const doc = new DOMParser().parseFromString(text, 'image/svg+xml')
      if (doc.documentElement.nodeName !== 'svg') return
      doc.querySelectorAll('style, script').forEach((n) => n.remove())
      const svg = document.importNode(doc.documentElement, true) as unknown as SVGSVGElement
      el.replaceChildren(svg)
      drawing = prepareDrawing(svg, size)
      onReady?.()

      if (reduce) { drawing.showStill(); return }
      if (!repeatEvery) { drawing.play(); return }

      // Повтор: емблема коротко згасає й малюється знову; на прихованій вкладці не малюємо
      const replay = () => {
        if (document.hidden || !drawing) return
        svg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 280, easing: 'ease-in' }).onfinish = () => drawing?.play()
      }
      const begin = () => { drawing?.play(); timers.push(window.setInterval(replay, repeatEvery)) }
      // У шапці перше малювання — коли завіса заставки вже піднялась
      if (afterIntro && document.documentElement.classList.contains('intro-playing')) {
        drawing.showStill()
        const wait = window.setInterval(() => {
          if (document.documentElement.classList.contains('intro-playing')) return
          window.clearInterval(wait)
          timers.push(window.setTimeout(begin, 900))
        }, 250)
        timers.push(wait)
      } else begin()
    }).catch(() => { onReady?.() /* без емблеми заставка лишається з назвою храму */ })

    return () => {
      alive = false
      drawing?.stop()
      timers.forEach((t) => { window.clearInterval(t); window.clearTimeout(t) })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <div ref={host} className={cn('ocu-anim', className)} aria-hidden="true" />
}
