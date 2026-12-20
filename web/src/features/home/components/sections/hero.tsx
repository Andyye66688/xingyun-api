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
import { Search01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowLeft, ArrowRight, BookOpen } from 'lucide-react'
import { type FormEvent, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { HERO_REEL } from '@/features/media-studio/curated'
import { useStatus } from '@/hooks/use-status'

interface HeroProps {
  className?: string
  isAuthenticated?: boolean
}

const HERO_PLACEHOLDERS = [
  'deepseek-v4-pro',
  'gpt-image-1',
  'sora-2',
  'claude-sonnet-4',
  'kling-v2-master',
  'veo-3',
]

const LIVE_FEED = [
  'POST /v1/chat/completions · 200 · 12ms',
  'POST /v1/images/generations · 200 · 340ms',
  'POST /v1/video/generations · 200 · 1.2s',
  'POST /v1/chat/completions · 200 · 9ms',
]

export function Hero(props: HeroProps) {
  const { t } = useTranslation()
  const { status } = useStatus()
  const navigate = useNavigate()
  const [reelIdx, setReelIdx] = useState(0)
  const [reelPaused, setReelPaused] = useState(false)
  const [modelQuery, setModelQuery] = useState('')
  const [placeholderIdx, setPlaceholderIdx] = useState(0)
  const [feedIdx, setFeedIdx] = useState(0)

  const docsUrl =
    (status?.docs_link as string | undefined) || 'https://docs.newapi.pro'
  const brandName = status?.system_name || 'New API'

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (mq.matches || reelPaused) return
    const timer = window.setInterval(() => {
      setReelIdx((prev) => (prev + 1) % HERO_REEL.length)
    }, 7000)
    return () => window.clearInterval(timer)
  }, [reelPaused])

  useEffect(() => {
    const timer = window.setInterval(() => {
      setPlaceholderIdx((prev) => (prev + 1) % HERO_PLACEHOLDERS.length)
    }, 2600)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    const timer = window.setInterval(() => {
      setFeedIdx((prev) => (prev + 1) % LIVE_FEED.length)
    }, 2400)
    return () => window.clearInterval(timer)
  }, [])

  const stepReel = (delta: number) => {
    setReelIdx((prev) => (prev + delta + HERO_REEL.length) % HERO_REEL.length)
  }

  const handleModelSearch = (e: FormEvent) => {
    e.preventDefault()
    const q = modelQuery.trim()
    navigate({
      to: '/pricing',
      search: q ? ({ search: q } as Record<string, string>) : undefined,
    })
  }

  const currentScene = HERO_REEL[reelIdx] || HERO_REEL[0]

  return (
    <section className='relative z-10 pt-20 pb-4'>
      <div
        className='auth-glow-border mx-[12px] mt-[10px]'
        style={{ '--glow-radius': '28px' } as React.CSSProperties}
      >
        <div className={`hh-hero relative z-[1] !mx-0 !mt-0 ${reelPaused ? 'is-paused' : ''}`}>
        {/* 1. Cinema Backdrop Slides */}
        <div className='hh-reel' aria-hidden>
          {HERO_REEL.map((slide, idx) => {
            const isActive = idx === reelIdx
            return (
              <div key={slide.img} className={`hh-slide ${isActive ? 'is-on' : ''}`}>
                <img
                  className='hh-slide-amb'
                  src={slide.thumb}
                  loading={idx < 2 ? 'eager' : 'lazy'}
                  alt=''
                />
                <img
                  className='hh-slide-img'
                  src={slide.img}
                  loading={idx < 2 ? 'eager' : 'lazy'}
                  alt=''
                  style={
                    {
                      '--l': slide.left,
                      '--w': slide.width,
                      '--mp': slide.mobilePos,
                      objectPosition: slide.pos,
                    } as React.CSSProperties
                  }
                />
              </div>
            )
          })}
        </div>
        <div className='hh-hero-shade' aria-hidden />
        <div className='hh-grain' aria-hidden />
        <div className='hh-scan-sweep' aria-hidden />
        <div className='hh-hud-corner tl' aria-hidden />
        <div className='hh-hud-corner tr' aria-hidden />
        <div className='hh-hud-corner bl' aria-hidden />
        <div className='hh-hud-corner br' aria-hidden />

        {/* 2. Poster Editorial Overlay */}
        <div className='hh-hero-inner'>
          <div className='hh-hero-copy'>
            <div className='mb-5 flex flex-col items-start gap-2.5'>
              <div className='hh-kicker !mb-0'>
                <span className='hh-kicker-line' />
                <b>API HUB</b>
                <span className='text-white/30'>/</span>
                <span className='tracking-wider normal-case'>
                  {brandName} · {t('Multi-Model Access Layer')}
                </span>
              </div>

              <div className='hh-live-pill !mt-0'>
                <span className='hh-live-dot' />
                <span>{LIVE_FEED[feedIdx]}</span>
              </div>
            </div>

            <h1 className='text-[clamp(2.2rem,4.1vw,3.65rem)] leading-[1.08] font-extrabold tracking-tight text-white drop-shadow-[0_10px_40px_rgba(0,0,0,0.45)]'>
              <span className='block md:whitespace-nowrap'>
                {t('One Endpoint, Every Model')}
              </span>
              <span className='mt-2 block text-[0.52em] font-normal tracking-wide text-zinc-200/85'>
                {t('Chat, Image Generation, Video Generation — All in One')}
              </span>
            </h1>

            <p className='mt-5 max-w-xl text-sm leading-7 text-zinc-300/80 md:text-[15.5px]'>
              {t(
                'One account and one bill unlock 100+ leading models for chat, image and video — then create, manage, and export directly from the Image and Video Studio.'
              )}
            </p>

            {/* Glass Model Search */}
            <form
              className='hh-hub-search'
              onSubmit={handleModelSearch}
              onFocus={() => setReelPaused(true)}
              onBlur={() => setReelPaused(false)}
            >
              <span className='hh-hub-k'>model=</span>
              <input
                type='text'
                value={modelQuery}
                onChange={(e) => setModelQuery(e.target.value)}
                spellCheck={false}
                aria-label='Search model'
                placeholder={HERO_PLACEHOLDERS[placeholderIdx]}
              />
              <button
                type='submit'
                className='hh-hub-go'
                aria-label='Search model'
              >
                <HugeiconsIcon
                  icon={Search01Icon}
                  strokeWidth={1.9}
                  className='size-4.5'
                />
              </button>
            </form>

            {/* Primary Hero CTAs */}
            <div className='mt-5 flex flex-wrap items-center gap-2.5'>
              {props.isAuthenticated ? (
                <Link
                  to='/dashboard'
                  role='button'
                  className='inline-flex h-11 items-center gap-2 rounded-2xl bg-white px-6 text-sm font-semibold text-zinc-950 shadow-lg transition hover:-translate-y-0.5 hover:bg-zinc-100'
                >
                  <span>{t('Go to Dashboard')}</span>
                  <ArrowRight className='size-4' />
                </Link>
              ) : (
                <Link
                  to='/sign-up'
                  role='button'
                  className='inline-flex h-11 items-center gap-2 rounded-2xl bg-white px-6 text-sm font-semibold text-zinc-950 shadow-lg transition hover:-translate-y-0.5 hover:bg-zinc-100'
                >
                  <span>{t('Get Started')}</span>
                  <ArrowRight className='size-4' />
                </Link>
              )}

              <Link
                to='/pricing'
                role='button'
                className='inline-flex h-11 items-center gap-2 rounded-2xl border border-white/25 bg-white/12 px-5 text-sm font-semibold text-white backdrop-blur-md transition hover:-translate-y-0.5 hover:bg-white/22'
              >
                <span>{t('View Pricing')}</span>
              </Link>

              {docsUrl.startsWith('http') ? (
                <a
                  href={docsUrl}
                  target='_blank'
                  rel='noopener noreferrer'
                  className='inline-flex h-11 items-center gap-1.5 rounded-2xl border border-white/20 bg-white/8 px-4 text-sm font-medium text-white/90 backdrop-blur-md transition hover:bg-white/18'
                >
                  <BookOpen className='size-4' />
                  <span>{t('Docs')}</span>
                </a>
              ) : (
                <Link
                  to={docsUrl}
                  className='inline-flex h-11 items-center gap-1.5 rounded-2xl border border-white/20 bg-white/8 px-4 text-sm font-medium text-white/90 backdrop-blur-md transition hover:bg-white/18'
                >
                  <BookOpen className='size-4' />
                  <span>{t('Docs')}</span>
                </Link>
              )}
            </div>

            {/* Single clean stat badge */}
            <div className='mt-6 inline-flex items-center gap-3 rounded-2xl border border-white/20 bg-white/10 px-4 py-2.5 text-white backdrop-blur-xl'>
              <span className='text-xl font-extrabold tabular-nums'>50+</span>
              <span className='h-6 w-px bg-white/25' />
              <span className='text-xs text-white/70'>
                {t('upstream services integrated')}
              </span>
            </div>
          </div>

          {/* 3. Bottom-Right Cinema Reel Controls */}
          <div className='hh-stage-nav'>
            <div className='hh-stage-cap'>
              <div className='hh-stage-no'>
                <b>{String(reelIdx + 1).padStart(2, '0')}</b> /{' '}
                {String(HERO_REEL.length).padStart(2, '0')}
              </div>
              <div className='hh-stage-title'>{currentScene.title}</div>
              <div className='hh-stage-meta'>{currentScene.meta}</div>
            </div>
            <div className='hh-stage-ctrl'>
              <button
                type='button'
                className='hh-stage-arrow'
                onClick={() => stepReel(-1)}
                aria-label='Previous scene'
              >
                <ArrowLeft className='size-4' />
              </button>
              <div className='hh-thumbs'>
                {HERO_REEL.map((slide, idx) => (
                  <button
                    key={slide.img}
                    type='button'
                    className={`hh-thumb ${idx === reelIdx ? 'is-on' : ''}`}
                    onClick={() => setReelIdx(idx)}
                    aria-label={slide.title}
                  >
                    <img src={slide.thumb} alt='' loading='lazy' />
                    <i />
                  </button>
                ))}
              </div>
              <button
                type='button'
                className='hh-stage-arrow'
                onClick={() => stepReel(1)}
                aria-label='Next scene'
              >
                <ArrowRight className='size-4' />
              </button>
            </div>
          </div>
        </div>
      </div>
      </div>
    </section>
  )
}
