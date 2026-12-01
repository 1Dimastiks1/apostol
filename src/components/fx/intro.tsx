import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { prefersReducedMotion } from '@/lib/smooth-scroll'

const KEY = 'parish-intro-seen'
const TITLE = 'Петропавлівський храм'
const EASE = [0.76, 0, 0.24, 1] as const

function shouldPlay() {
  if (typeof window === 'undefined' || prefersReducedMotion() || location.hash) return false
  try { return !sessionStorage.getItem(KEY) } catch { return false }
}

/**
 * Вступна заставка при першому відкритті сайту за сеанс: золотий хрест «малюється»,
 * з'являється назва, і темна завіса з аркою знизу підіймається, відкриваючи сторінку.
 * Клік чи клавіша — пропустити. Повторно в тому ж сеансі не показується.
 */
export function Intro() {
  const [show, setShow] = useState(shouldPlay)

  useEffect(() => {
    const html = document.documentElement
    // Коли завіса починає підійматися, сторінка під нею вже починає анімацію появи
    if (!show) { html.classList.remove('intro-playing'); return }
    html.classList.add('intro-playing')
    try { sessionStorage.setItem(KEY, '1') } catch { /* приватний режим */ }
    const done = () => setShow(false)
    const timer = window.setTimeout(done, 2300)
    window.addEventListener('keydown', done, { once: true })
    return () => { window.clearTimeout(timer); window.removeEventListener('keydown', done) }
  }, [show])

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
            <svg width="54" height="72" viewBox="0 0 18 24" fill="none" className="text-gold-light drop-shadow-[0_0_18px_rgba(232,207,141,.55)]">
              {['M9 0v24', 'M3 6h12', 'M5 17l8-3'].map((d, i) => (
                <motion.path key={d} d={d} stroke="currentColor" strokeWidth="1.1" strokeLinecap="round"
                  initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 0.9, delay: 0.15 + i * 0.25, ease: [0.65, 0, 0.35, 1] }} />
              ))}
            </svg>
            <p className="mt-9 flex overflow-hidden font-display text-[clamp(1.7rem,5vw,3rem)] tracking-wide">
              {[...TITLE].map((ch, i) => (
                <motion.span key={i} className="inline-block whitespace-pre"
                  initial={{ y: '110%', opacity: 0 }} animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.8, delay: 0.55 + i * 0.028, ease: [0.2, 0.7, 0.2, 1] }}>
                  {ch}
                </motion.span>
              ))}
            </p>
            <motion.span className="mt-5 block h-px w-40 origin-center bg-gradient-to-r from-transparent via-gold to-transparent"
              initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 1.1, delay: 1, ease: EASE }} />
            <motion.p className="mt-5 text-[0.62rem] font-bold tracking-[0.42em] text-gold-light/80"
              initial={{ opacity: 0, letterSpacing: '0.8em' }} animate={{ opacity: 1, letterSpacing: '0.42em' }}
              transition={{ duration: 1.2, delay: 1.1, ease: [0.2, 0.7, 0.2, 1] }}>
              КАМ’ЯНЕЦЬ-ПОДІЛЬСЬКИЙ · ПЦУ
            </motion.p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
