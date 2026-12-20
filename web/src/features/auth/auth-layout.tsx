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
import { Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'

import { Skeleton } from '@/components/ui/skeleton'
import { useSystemConfig } from '@/hooks/use-system-config'

type AuthLayoutMode = 'sign-in' | 'sign-up' | 'recovery'

type AuthLayoutProps = {
  children: React.ReactNode
  mode?: AuthLayoutMode
}

const BRAND_STATS: Array<{ value: string; label: string }> = [
  { value: '50+', label: '上游服务适配' },
  { value: '100+', label: '可用模型' },
  { value: '<20ms', label: '平均调度延迟' },
]

type TrustLogo = {
  name: string
  src: string
  invert?: boolean
}

const TRUST_LOGOS: TrustLogo[] = [
  { name: 'DeepSeek', src: '/studio-assets/logos/deepseek-color.svg' },
  { name: 'Qwen', src: '/studio-assets/logos/qwen-color.svg' },
  { name: 'GLM', src: '/studio-assets/logos/zhipu-color.svg' },
  { name: 'Kimi', src: '/studio-assets/logos/kimi-color.svg' },
  { name: 'MiniMax', src: '/studio-assets/logos/minimax-color.svg' },
  { name: 'Kling', src: '/studio-assets/logos/kling-color.svg' },
  { name: 'Midjourney', src: '/studio-assets/logos/midjourney.svg', invert: true },
  { name: 'OpenAI', src: '/studio-assets/logos/openai.svg', invert: true },
  { name: 'Claude', src: '/studio-assets/logos/claude-color.svg' },
]

function ModelMarquee() {
  const items = [...TRUST_LOGOS, ...TRUST_LOGOS]
  return (
    <div className='relative'>
      <div className='mb-3 text-[11px] font-semibold tracking-[0.2em] text-white/40 uppercase'>
        Native Engines
      </div>
      <div className='auth-marquee-mask overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] py-4 backdrop-blur-xl'>
        <div className='auth-marquee-track flex w-max items-center gap-9 px-4'>
          {items.map((logo, i) => (
            <div
              key={`${logo.name}-${i}`}
              className='flex shrink-0 items-center gap-2 opacity-80 transition hover:opacity-100'
            >
              <img
                src={logo.src}
                alt=''
                className={`size-5 object-contain ${logo.invert ? 'invert' : ''}`}
              />
              <span className='text-sm font-medium whitespace-nowrap text-white/80'>
                {logo.name}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/**
 * Shared auth shell for sign-in / sign-up / recovery.
 * Full-bleed animated "command deck" theme: ambient aurora/grid/beam layers,
 * a live-scrolling gateway log terminal, and a rotating glow border on the
 * auth card itself.
 */
export function AuthLayout({ children }: AuthLayoutProps) {
  const { t } = useTranslation()
  const { systemName, logo, loading } = useSystemConfig()
  const currentYear = new Date().getFullYear()
  const stageRef = useRef<HTMLDivElement | null>(null)

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = stageRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const x = (((e.clientX - rect.left) / rect.width) * 100).toFixed(2)
    const y = (((e.clientY - rect.top) / rect.height) * 100).toFixed(2)
    el.style.setProperty('--mx', `${x}%`)
    el.style.setProperty('--my', `${y}%`)
  }

  return (
    <div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      className='ha-stage relative flex min-h-dvh w-full flex-col text-white'
    >
      {/* Ambient full-bleed motion layers */}
      <div className='ha-grid-mask' aria-hidden='true' />
      <div className='ha-pointer-glow' aria-hidden='true' />
      <div className='ha-starfield' aria-hidden='true' />
      <div className='ha-aurora' aria-hidden='true'>
        <i />
        <i />
        <i />
      </div>
      <div className='auth-scanlines' aria-hidden='true' />
      <div className='ha-pulse-x' style={{ top: '18%' }} aria-hidden='true' />
      <div
        className='ha-pulse-x'
        style={{ top: '72%', animationDelay: '-3.2s' }}
        aria-hidden='true'
      />
      <div className='ha-pulse-y' style={{ left: '16%' }} aria-hidden='true' />
      <div
        className='ha-pulse-y'
        style={{ left: '84%', animationDelay: '-4.8s' }}
        aria-hidden='true'
      />

      {/* Top bar */}
      <header className='relative z-10 flex items-center justify-between px-5 pt-5 sm:px-8 sm:pt-6'>
        <Link
          to='/'
          className='inline-flex items-center gap-2.5 transition-opacity hover:opacity-85'
        >
          <div className='relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-xl'>
            {loading ? (
              <Skeleton className='size-full rounded-xl bg-white/15' />
            ) : (
              <img src={logo} alt='' className='size-full object-contain' />
            )}
          </div>
          {loading ? (
            <Skeleton className='h-5 w-20 bg-white/15' />
          ) : (
            <span className='text-base font-bold tracking-tight'>
              {systemName}
            </span>
          )}
        </Link>

        <Link
          to='/'
          className='inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-zinc-200 backdrop-blur-md transition hover:border-white/30 hover:bg-white/15 hover:text-white'
        >
          <ArrowLeft className='size-3.5' />
          <span>返回首页</span>
        </Link>
      </header>

      {/* Main split */}
      <main className='relative z-10 mx-auto flex w-full max-w-[1400px] flex-1 flex-col lg:flex-row lg:items-stretch'>
        {/* Left — brand copy + live gateway terminal (desktop) */}
        <div className='hidden flex-1 flex-col justify-between gap-7 px-10 py-16 lg:flex xl:px-16 xl:py-20'>
          <div className='max-w-lg'>
            <div className='text-xs font-semibold tracking-[0.25em] text-sky-300/80 uppercase'>
              API HUB · {t('Multi-Model Access Layer')}
            </div>
            <h1 className='mt-3 bg-gradient-to-br from-white via-sky-200 to-indigo-300 bg-clip-text text-4xl leading-tight font-extrabold tracking-tight text-transparent xl:text-[3.1rem]'>
              {t('One Endpoint, Every Model')}
            </h1>
            <p className='mt-4 max-w-md text-sm leading-7 text-zinc-300/85'>
              {t(
                'One account and one bill unlock 100+ leading models for chat, image and video — then create, manage, and export directly from the Image and Video Studio.'
              )}
            </p>
          </div>

          <div className='w-full max-w-lg'>
            <ModelMarquee />
          </div>

          <div className='flex max-w-lg gap-8 border-t border-white/10 pt-7'>
            {BRAND_STATS.map((stat) => (
              <div key={stat.label} className='group'>
                <div className='text-xl font-extrabold tabular-nums transition group-hover:text-sky-300'>
                  {stat.value}
                </div>
                <div className='mt-1 text-[11px] text-white/55'>
                  {stat.label}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Vertical glowing divider (desktop) */}
        <div
          className='my-16 hidden w-px shrink-0 self-stretch bg-gradient-to-b from-transparent via-white/15 to-transparent lg:block'
          aria-hidden='true'
        />

        {/* Right — auth card */}
        <div className='flex w-full flex-1 items-center justify-center px-4 py-6 sm:px-8 lg:py-6'>
          <div className='auth-glow-border w-full max-w-[420px]'>
            <div className='dark rounded-2xl bg-[#0d1017] p-6 shadow-2xl sm:p-7'>
              {children}
            </div>
          </div>
        </div>
      </main>

      <footer className='relative z-10 px-6 pb-3 text-center text-xs text-white/35 lg:text-right'>
        © {currentYear} {systemName}
      </footer>
    </div>
  )
}
