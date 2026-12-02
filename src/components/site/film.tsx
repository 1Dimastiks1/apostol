import { useEffect, useRef, useState } from 'react'
import { motion, useScroll, useTransform } from 'framer-motion'
import { Pause, Play } from 'lucide-react'
import { photo } from '@/lib/parish'
import { SplitText } from '@/components/fx/split-text'
import { scrollToId } from './section-heading'

// Відео храму: файл public/video/church.mp4 (H.264 — грає на всіх телефонах). Поки файлу немає — показується фото
const VIDEO = `${import.meta.env.BASE_URL}video/church`
const POSTER = photo('parish/iconostasis-gold.jpg')

/**
 * Кінематографічна секція з відео, як другий перший екран: під час прокрутки відео з «картки»
 * із заокругленими краями розгортається на весь екран, а поверх проступає великий заголовок.
 * Відео без звуку, грає лише коли секцію видно; є кнопка «пауза». Для «менше руху» — лише кадр.
 */
export function Film() {
  const track = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [hasVideo, setHasVideo] = useState(true)
  const [playing, setPlaying] = useState(false)
  const [userPaused, setUserPaused] = useState(false)
  const [reduce] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  const { scrollYProgress } = useScroll({ target: track, offset: ['start end', 'end end'] })
  const inset = useTransform(scrollYProgress, [0.15, 0.55], [7, 0])
  const radius = useTransform(scrollYProgress, [0.15, 0.55], [40, 0])
  const clipPath = useTransform([inset, radius], ([i, r]) => `inset(${i}% ${i}% ${i}% ${i}% round ${r}px)`)
  const mediaScale = useTransform(scrollYProgress, [0.15, 1], [1.18, 1])
  const textOpacity = useTransform(scrollYProgress, [0.42, 0.62], [0, 1])
  const textY = useTransform(scrollYProgress, [0.42, 0.7], [60, 0])

  // Грає лише на екрані: економить заряд і трафік на телефоні
  useEffect(() => {
    const v = video.current
    if (!v || reduce || !hasVideo) return
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !userPaused) v.play().catch(() => {})
      else v.pause()
    }, { threshold: 0.25 })
    io.observe(v)
    return () => io.disconnect()
  }, [reduce, hasVideo, userPaused])

  const toggle = () => {
    const v = video.current
    if (!v) return
    if (v.paused) { setUserPaused(false); v.play().catch(() => {}) } else { setUserPaused(true); v.pause() }
  }

  return (
    <section id="film" aria-label="Храм наживо" className="relative bg-night text-ivory">
      <div ref={track} className="relative h-[175svh]">
        <div className="sticky top-0 h-svh overflow-hidden">
          <motion.div style={{ clipPath: reduce ? undefined : clipPath }} className="absolute inset-0 overflow-hidden bg-wine-deep">
            <motion.div style={{ scale: reduce ? 1 : mediaScale }} className="absolute inset-0">
              {hasVideo && !reduce ? (
                <video
                  ref={video}
                  className="size-full object-cover"
                  poster={POSTER}
                  muted
                  loop
                  playsInline
                  preload="metadata"
                  onPlay={() => setPlaying(true)}
                  onPause={() => setPlaying(false)}
                  onError={() => setHasVideo(false)}
                >
                  <source src={`${VIDEO}.mp4`} type="video/mp4" onError={() => setHasVideo(false)} />
                </video>
              ) : (
                <img src={POSTER} alt="" className="hero-zoom size-full object-cover" loading="lazy" />
              )}
            </motion.div>
            {/* Затемнення й віньєтка, щоб текст читався на будь-якому кадрі */}
            <div className="absolute inset-0 bg-night/40" />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(15,7,6,.35),rgba(15,7,6,.85)_80%)]" />
            <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-night/90 to-transparent" />
            <div className="grain absolute inset-0" aria-hidden="true" />
          </motion.div>

          <motion.div style={reduce ? undefined : { opacity: textOpacity, y: textY }} className="shell relative flex h-full flex-col items-center justify-center text-center">
            <p className="eyebrow on-dark justify-center">Храм наживо</p>
            <h2 className="display mt-6 max-w-5xl text-[clamp(2.8rem,8vw,7.5rem)]">
              <SplitText step={0.08}>Тут молиться <span className="gold-text italic">наша громада</span></SplitText>
            </h2>
            <p className="mt-7 max-w-xl text-lg leading-relaxed text-ivory/75">
              Шестисотлітні стіни, золото іконостаса й тиха молитва щонеділі. Приходьте — або моліться разом із нами онлайн.
            </p>
            <div className="mt-10 flex flex-wrap justify-center gap-4">
              <button type="button" onClick={() => scrollToId('schedule')} className="magnetic min-h-12 rounded-full bg-gradient-to-b from-[#f3dfa0] to-[#a8853c] px-7 text-sm font-bold text-night shadow-[0_14px_40px_-12px_rgba(198,160,82,.8)] transition hover:brightness-110">
                Розклад богослужінь
              </button>
              <button type="button" onClick={() => scrollToId('online')} className="min-h-12 rounded-full border border-ivory/30 px-7 text-sm font-semibold text-ivory backdrop-blur transition hover:border-gold hover:text-gold-light">
                Дивитися трансляції
              </button>
            </div>
          </motion.div>

          {hasVideo && !reduce && (
            <button
              type="button"
              onClick={toggle}
              aria-label={playing ? 'Призупинити відео' : 'Відтворити відео'}
              className="absolute bottom-[calc(6rem+env(safe-area-inset-bottom))] right-5 z-10 grid size-12 place-items-center rounded-full border border-ivory/25 bg-night/50 text-ivory backdrop-blur transition hover:border-gold hover:text-gold-light xl:bottom-8"
            >
              {playing ? <Pause className="size-5" /> : <Play className="size-5 translate-x-px" />}
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
