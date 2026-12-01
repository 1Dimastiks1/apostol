import { Children, Fragment, isValidElement, type CSSProperties, type ReactElement, type ReactNode } from 'react'

type Counter = { i: number }

const word = (content: ReactNode, counter: Counter, key: string | number) => (
  <span className="st-w" key={key}>
    <span className="st-i" style={{ '--i': counter.i++ } as CSSProperties}>{content}</span>
  </span>
)

/**
 * Розбиває текст заголовка на слова, кожне з яких «виринає» з-під невидимої маски.
 * Вкладені елементи (<em>, золотий <span>) лишаються цілими — анімується весь елемент як одне слово,
 * щоб не зламати золоту заливку тексту.
 */
function splitNode(node: ReactNode, counter: Counter): ReactNode {
  return Children.map(node, (child, idx) => {
    if (typeof child === 'string' || typeof child === 'number') {
      return String(child).split(/(\s+)/).map((part, k) =>
        part === '' || /^\s+$/.test(part) ? part : word(part, counter, `${idx}-${k}`))
    }
    if (isValidElement(child)) {
      const el = child as ReactElement<{ children?: ReactNode }>
      if (el.type === 'br') return el
      if (el.type === Fragment) return splitNode(el.props.children, counter)
      return word(el, counter, `${idx}-el`)
    }
    return child
  })
}

/** Додає класи `split` до заголовка й розбиває його вміст на слова (див. .split у index.css) */
export function SplitText({ children, delay = 0, step = 0.06 }: { children: ReactNode; delay?: number; step?: number }) {
  return (
    <span className="split" style={{ '--st-delay': `${delay}s`, '--st-step': `${step}s` } as CSSProperties}>
      {splitNode(children, { i: 0 })}
    </span>
  )
}
