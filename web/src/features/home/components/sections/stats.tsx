/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import {
  CpuChargeIcon,
  Image02Icon,
  Layers01Icon,
  PlayIcon,
  Route02Icon,
  Settings02Icon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { useCallback, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'

import {
  HOME_SHOWCASE_TILES,
  STUDIO_ENGINES,
} from '@/features/media-studio/curated'

interface CounterProps {
  end: number
  suffix?: string
  prefix?: string
  duration?: number
  decimals?: number
}

function Counter(props: CounterProps) {
  const { end, suffix = '', prefix = '', duration = 1600, decimals = 0 } = props
  const ref = useRef<HTMLSpanElement>(null)
  const startedRef = useRef(false)

  const formatValue = useCallback(
    (v: number) =>
      decimals > 0 ? v.toFixed(decimals) : Math.round(v).toLocaleString(),
    [decimals]
  )

  const animate = useCallback(() => {
    const el = ref.current
    if (!el) return
    const start = performance.now()
    const step = (now: number) => {
      const progress = Math.min((now - start) / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      el.textContent = `${prefix}${formatValue(eased * end)}${suffix}`
      if (progress < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }, [end, duration, prefix, suffix, formatValue])

  useEffect(() => {
    const el = ref.current
    if (!el) return

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (mq.matches) {
      el.textContent = `${prefix}${formatValue(end)}${suffix}`
      return
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !startedRef.current) {
          startedRef.current = true
          animate()
          observer.unobserve(el)
        }
      },
      { threshold: 0.4 }
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [animate, end, prefix, suffix, formatValue])

  return (
    <span ref={ref} className='tabular-nums'>
      {prefix}
      {formatValue(end)}
      {suffix}
    </span>
  )
}

interface StatItem {
  end: number
  suffix: string
  label: string
  icon: IconSvgElement
  iconColor: string
}

export function Stats() {
  const { t } = useTranslation()
  const navigate = useNavigate()

  const stats: StatItem[] = [
    {
      end: 50,
      suffix: '+',
      label: t('upstream services integrated'),
      icon: Layers01Icon,
      iconColor: 'text-indigo-500 bg-indigo-500/10',
    },
    {
      end: 100,
      suffix: '+',
      label: t('model billing plans supported'),
      icon: CpuChargeIcon,
      iconColor: 'text-sky-500 bg-sky-500/10',
    },
    {
      end: 50,
      suffix: '+',
      label: t('API route formats supported'),
      icon: Route02Icon,
      iconColor: 'text-amber-500 bg-amber-500/10',
    },
    {
      end: 10,
      suffix: '+',
      label: t('scheduling control dimensions'),
      icon: Settings02Icon,
      iconColor: 'text-emerald-500 bg-emerald-500/10',
    },
  ]

  return (
    <div className='relative z-10'>
      {/* 1. Engine Marquee Ribbon */}
      <section className='hh-engines' aria-label='Integrated engines'>
        <div className='hh-engines-label'>NATIVE ENGINES</div>
        <div className='hh-marquee'>
          <div className='hh-marquee-track'>
            {STUDIO_ENGINES.map((eng) => (
              <span key={`a-${eng.name}`} className='hh-engine'>
                <img
                  src={eng.logo}
                  alt=''
                  width={18}
                  height={18}
                  className={`size-4.5 object-contain ${eng.invertInDark ? 'dark:invert' : ''}`}
                />
                <span>{eng.name}</span>
              </span>
            ))}
            {STUDIO_ENGINES.map((eng) => (
              <span key={`b-${eng.name}`} className='hh-engine' aria-hidden>
                <img
                  src={eng.logo}
                  alt=''
                  width={18}
                  height={18}
                  className={`size-4.5 object-contain ${eng.invertInDark ? 'dark:invert' : ''}`}
                />
                <span>{eng.name}</span>
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Platform Metric Strip */}
      <section className='px-4 pt-8 pb-6 md:px-8'>
        <div className='mx-auto max-w-[1440px]'>
          <div className='border-border/70 bg-card/60 grid grid-cols-1 divide-y overflow-hidden rounded-2xl border shadow-xs backdrop-blur-sm sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4'>
            {stats.map((stat) => (
              <div
                key={stat.label}
                className='group hover:bg-muted/35 flex items-center justify-between gap-4 px-6 py-5 transition-colors duration-200'
              >
                <div>
                  <div className='text-foreground text-2xl font-bold tracking-tight md:text-3xl'>
                    <Counter end={stat.end} suffix={stat.suffix} />
                  </div>
                  <div className='text-muted-foreground mt-1 text-xs font-medium'>
                    {stat.label}
                  </div>
                </div>
                <div
                  className={`flex size-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${stat.iconColor}`}
                >
                  <HugeiconsIcon
                    icon={stat.icon}
                    strokeWidth={1.8}
                    className='size-5'
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Today Showing Cinema Showcase Bento Wall */}
      <section className='px-4 py-12 md:px-8'>
        <div className='mx-auto max-w-[1440px]'>
          <div className='mb-6 flex flex-wrap items-end justify-between gap-4'>
            <div>
              <div className='hh-sec-eyebrow'>NOW SHOWING</div>
              <h2 className='mt-2 text-2xl font-extrabold tracking-tight md:text-3xl'>
                今日放映 · 全部出自同一座创作台
              </h2>
            </div>
            <div className='flex items-center gap-2'>
              <Link
                to='/image-studio'
                className='border-border hover:bg-muted inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold transition'
              >
                <span>{t('AI Image Studio')}</span>
                <ArrowRight className='size-3.5' />
              </Link>
              <Link
                to='/video-studio'
                className='bg-primary text-primary-foreground inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition hover:opacity-90'
              >
                <span>{t('AI Video Studio')}</span>
                <ArrowRight className='size-3.5' />
              </Link>
            </div>
          </div>

          <div className='hh-wall'>
            {HOME_SHOWCASE_TILES.map((tile) => (
              <article
                key={tile.title}
                className={`hh-tile ${tile.size || ''}`}
                onClick={() =>
                  navigate({
                    to: tile.target,
                    search: {
                      prompt: tile.prompt,
                      model: tile.model,
                      aspect: tile.aspect,
                      ...(tile.duration ? { duration: tile.duration } : {}),
                    } as Record<string, string>,
                  })
                }
              >
                <img src={tile.img} alt={tile.title} loading='lazy' />
                <span className='hh-tile-kind'>
                  <HugeiconsIcon
                    icon={tile.kind === 'video' ? PlayIcon : Image02Icon}
                    strokeWidth={1.8}
                    className='size-3'
                  />
                  <span>{tile.kind === 'video' ? '视频' : '生图'}</span>
                </span>
                <span className='hh-tile-cta'>
                  <span>做同款</span>
                  <ArrowRight className='size-3' />
                </span>
                <div className='hh-tile-info'>
                  <span className='hh-tile-cat'>{tile.cat}</span>
                  <h3 className='hh-tile-title'>{tile.title}</h3>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
