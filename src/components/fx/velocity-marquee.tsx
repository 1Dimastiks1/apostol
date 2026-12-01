import { useRef, type ReactNode } from 'react'
import { motion, useAnimationFrame, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform, useVelocity } from 'framer-motion'
import { cn } from '@/lib/utils'

const wrap = (min: number, max: number, v: number) => {
  const range = max - min
  return ((((v - min) % range) + range) % range) + min
}

/**
 * Біжучий рядок, що відгукується на прокрутку: гортаєте швидше — він пришвидшується й нахиляється,
 * гортаєте вгору — змінює напрямок. Вміст повторюється двічі, тож стрічка безшовна.
 */
export function VelocityMarquee({ children, speed = 2, className, reverse = false }: { children: ReactNode; speed?: number; className?: string; reverse?: boolean }) {
  const reduce = useReducedMotion()
  const base = useMotionValue(0)
  const { scrollY } = useScroll()
  const velocity = useSpring(useVelocity(scrollY), { damping: 50, stiffness: 380 })
  const factor = useTransform(velocity, [0, 1200], [0, 4], { clamp: false })
  const skew = useTransform(velocity, [-2400, 2400], [7, -7])
  const x = useTransform(base, (v) => `${wrap(-50, 0, v)}%`)
  const direction = useRef(reverse ? 1 : -1)

  useAnimationFrame((_, delta) => {
    if (reduce) return
    const f = factor.get()
    // Вниз — у «свій» бік, вгору — у протилежний
    if (f > 0) direction.current = reverse ? 1 : -1
    else if (f < 0) direction.current = reverse ? -1 : 1
    let move = direction.current * speed * (Math.min(delta, 64) / 1000)
    move += direction.current * move * Math.abs(f)
    base.set(base.get() + move)
  })

  return (
    <div className={cn('flex overflow-hidden', className)}>
      <motion.div style={{ x, skewX: reduce ? 0 : skew }} className="flex w-max shrink-0 whitespace-nowrap will-change-transform">
        <div className="flex shrink-0">{children}</div>
        <div className="flex shrink-0">{children}</div>
      </motion.div>
    </div>
  )
}
