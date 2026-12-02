import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { prefersReducedMotion } from '@/lib/smooth-scroll'
import { OcuEmblemAnimated } from './ocu-emblem'

const KEY = 'parish-intro-seen'
const TITLE = 'Петропавлівський храм'
const EASE = [0.76, 0, 0.24, 1] as const

function shouldPlay() {
  if (typeof window === 'undefined' || prefersReducedMotion() || location.hash) return false
  try { return !sessionStorage.getItem(KEY) } catch { return false }
}

/**
 * Вступна заставка при першому відкритті сайту за сеанс: золота емблема ПЦУ «малюється»,
 * з'являється назва, і темна завіса з аркою знизу підіймається, відкриваючи сторінку.
 * Клік чи клавіша — пропустити. Повторно в тому ж сеансі не показується.
 */
export function Intro() {
  const [show, setShow] = useState(shouldPlay)
  // Відлік часу заставки починається, коли емблема завантажилась і почала малюватись (або не пізніше ніж за 1,2 с)
  const [started, setStarted] = useState(false)
  const onEmblemReady = useCallback(() => setStarted(true), [])

  useEffect(() => {
    const html = document.documentElement
    // Коли завіса починає підійматися, сторінка під нею вже починає анімацію появи
    if (!show) { html.classList.remove('intro-playing'); return }
    html.classList.add('intro-playing')
    try { sessionStorage.setItem(KEY, '1') } catch { /* приватний режим */ }
    const done = () => setShow(false)
    const fallback = window.setTimeout(() => setStarted(true), 1200)
    window.addEventListener('keydown', done, { once: true })
    return () => { window.clearTimeout(fallback); window.removeEventListener('keydown', done) }
  }, [show])

  useEffect(() => {
    if (!show || !started) return
    const timer = window.setTimeout(() => setShow(false), 2900)
    return () => window.clearTimeout(timer)
  }, [show, started])

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="intro"
          aria-hidden="true"
          onClick={() => setShow(false)}
          className="fixed inset-0 z-[200] flex cursor-pointer flex-col items-center justify-center overflow-hidden text-ivory"
          initial={{ y: 0 }}
          exit={{ y: '-108%', transition: { duration: 1.05, ease: EASE, delay: 0.1 } }}
        >
          {/* Завіса з аркоподібним нижнім краєм і золотою облямівкою */}
          <motion.div
            className="intro-veil absolute inset-0"
            initial={{ borderBottomLeftRadius: '0% 0vh', borderBottomRightRadius: '0% 0vh' }}
            exit={{ borderBottomLeftRadius: '50% 22vh', borderBottomRightRadius: '50% 22vh', transition: { duration: 1.05, ease: EASE, delay: 0.1 } }}
          />
          <motion.div className="relative flex flex-col items-center" exit={{ opacity: 0, y: -40, transition: { duration: 0.45, ease: 'easeIn' } }}>
            {/* Емблема ПЦУ «вималювується» лініями від центру, заливається золотом і м'яко наближається */}
            <motion.div initial={{ scale: 0.88 }} animate={{ scale: 1 }} transition={{ duration: 2.6, ease: [0.2, 0.7, 0.2, 1] }}
              className="drop-shadow-[0_0_26px_rgba(232,207,141,.35)]">
              <OcuEmblemAnimated className="size-[clamp(140px,30vw,190px)]" onReady={onEmblemReady} />
            </motion.div>
            <p className="mt-8 flex overflow-hidden font-display text-[clamp(1.7rem,5vw,3rem)] tracking-wide">
              {[...TITLE].map((ch, i) => (
                <motion.span key={i} className="inline-block whitespace-pre"
                  initial={{ y: '110%', opacity: 0 }} animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.8, delay: 1.05 + i * 0.028, ease: [0.2, 0.7, 0.2, 1] }}>
                  {ch}
                </motion.span>
              ))}
            </p>
            <motion.span className="mt-5 block h-px w-40 origin-center bg-gradient-to-r from-transparent via-gold to-transparent"
              initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 1.1, delay: 1.5, ease: EASE }} />
            <motion.p className="mt-5 px-6 text-center text-[0.58rem] font-bold text-gold-light/80 sm:text-[0.62rem]"
              initial={{ opacity: 0, letterSpacing: '0.55em' }} animate={{ opacity: 1, letterSpacing: '0.3em' }}
              transition={{ duration: 1.2, delay: 1.6, ease: [0.2, 0.7, 0.2, 1] }}>
              КАМ’ЯНЕЦЬ-ПОДІЛЬСЬКИЙ · ПЦУ
            </motion.p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
