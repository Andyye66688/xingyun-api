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
  ComputerTerminal01Icon,
  FlashIcon,
  Globe02Icon,
  Shield01Icon,
  Wallet01Icon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { AnimateInView } from '@/components/animate-in-view'
import { STUDIO_CHAPTERS } from '@/features/media-studio/curated'

interface FeaturesProps {
  className?: string
}

export function Features(_props: FeaturesProps) {
  const { t } = useTranslation()

  const apiHighlights = [
    {
      title: t('Lightning Fast'),
      desc: t('Optimized network architecture ensures millisecond response times'),
      icon: FlashIcon,
      color: 'text-indigo-500 bg-indigo-500/10',
    },
    {
      title: t('Secure & Reliable'),
      desc: t(
        'Enterprise-grade security with comprehensive permission management'
      ),
      icon: Shield01Icon,
      color: 'text-emerald-500 bg-emerald-500/10',
    },
    {
      title: t('Global Compatibility'),
      desc: t(
        'Supports OpenAI, Claude, Gemini, Midjourney, and more via standard APIs'
      ),
      icon: Globe02Icon,
      color: 'text-sky-500 bg-sky-500/10',
    },
    {
      title: t('Cost-effective'),
      desc: t(
        'Flexible pay-as-you-go billing with real-time cost tracking and quotas'
      ),
      icon: Wallet01Icon,
      color: 'text-amber-500 bg-amber-500/10',
    },
  ]

  return (
    <div className='relative z-10'>
      {/* 1. Four Studio Chapters (ai-hub-studio inspired) */}
      <section className='px-4 py-12 md:px-8'>
        <div className='mx-auto max-w-[1440px]'>
          <AnimateInView className='mb-8 flex flex-wrap items-end justify-between gap-4'>
            <div>
              <div className='hh-sec-eyebrow'>THE STUDIO</div>
              <h2 className='mt-2 text-2xl font-extrabold tracking-tight md:text-4xl'>
                四座工作台，贯通从灵感到成片
              </h2>
            </div>
            <p className='text-muted-foreground max-w-md text-sm leading-relaxed'>
              所有主流对话、生图、视频与模型调度在同一工作台流转，统一密钥与计费体系，不再反复切换平台。
            </p>
          </AnimateInView>

          <div className='hh-chapters'>
            {STUDIO_CHAPTERS.map((chap) => (
              <Link
                key={chap.no}
                to={chap.to}
                className={`hh-chap ${chap.wide ? 'wide' : ''}`}
              >
                <img src={chap.img} alt={chap.title} loading='lazy' />
                <span className='hh-chap-no'>{chap.no}</span>
                <span className='hh-chap-go'>
                  <ArrowRight className='size-4.5' />
                </span>
                <div className='relative z-10 max-w-xl'>
                  <div className='font-mono text-xs font-bold tracking-[0.2em] text-white/70 uppercase'>
                    {chap.eyebrow}
                  </div>
                  <h3
                    className={`mt-2.5 font-extrabold tracking-tight text-white ${
                      chap.wide ? 'text-2xl md:text-4xl' : 'text-2xl'
                    }`}
                  >
                    {chap.title}
                  </h3>
                  <p className='mt-2.5 mb-4 text-sm leading-relaxed text-zinc-300/80'>
                    {chap.desc}
                  </p>
                  <div className='flex flex-wrap gap-1.5'>
                    {chap.tags.map((tag) => (
                      <span
                        key={tag}
                        className='inline-flex h-6 items-center rounded-full border border-white/15 bg-white/8 px-3 text-xs font-medium text-white/90 backdrop-blur-sm'
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 2. API Relay Split Showcase */}
      <section className='px-4 py-12 md:px-8'>
        <div className='mx-auto max-w-[1440px]'>
          <div className='mb-8 flex flex-wrap items-end justify-between gap-4'>
            <div>
              <div className='hh-sec-eyebrow'>API RELAY</div>
              <h2 className='mt-2 text-2xl font-extrabold tracking-tight md:text-4xl'>
                {t('Powerful Features for')}{' '}
                <span className='bg-gradient-to-r from-indigo-600 via-sky-500 to-orange-500 bg-clip-text text-transparent dark:from-indigo-400 dark:via-sky-400 dark:to-amber-400'>
                  {t('Modern AI')}
                </span>
              </h2>
            </div>
            <p className='text-muted-foreground max-w-md text-sm leading-relaxed'>
              {t('Everything you need to connect and manage your AI services.')}
            </p>
          </div>

          <div className='grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12'>
            {/* Highlights Grid */}
            <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7'>
              {apiHighlights.map((item) => (
                <div
                  key={item.title}
                  className='border-border/75 bg-card/75 hover:border-primary/35 flex flex-col justify-between rounded-2xl border p-6 shadow-xs transition duration-200 hover:-translate-y-0.5'
                >
                  <div>
                    <div
                      className={`mb-4 flex size-10 items-center justify-center rounded-xl ${item.color}`}
                    >
                      <HugeiconsIcon
                        icon={item.icon}
                        strokeWidth={1.8}
                        className='size-5'
                      />
                    </div>
                    <h3 className='text-base font-bold tracking-tight'>
                      {item.title}
                    </h3>
                    <p className='text-muted-foreground mt-1.5 text-sm leading-relaxed'>
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Clean Dark Terminal Example Card */}
            <div className='border-border/80 flex flex-col justify-between overflow-hidden rounded-2xl border bg-[#0c0e14] text-zinc-100 shadow-lg lg:col-span-5'>
              <div className='flex items-center justify-between border-b border-white/10 bg-white/[0.03] px-4 py-3'>
                <div className='flex items-center gap-2'>
                  <span className='size-2.5 rounded-full bg-rose-500/80' />
                  <span className='size-2.5 rounded-full bg-amber-400/80' />
                  <span className='size-2.5 rounded-full bg-emerald-400/80' />
                </div>
                <span className='font-mono text-[11px] text-zinc-400'>
                  POST /v1/chat/completions
                </span>
                <HugeiconsIcon
                  icon={ComputerTerminal01Icon}
                  strokeWidth={1.8}
                  className='size-4 text-sky-400'
                />
              </div>

              <pre className='overflow-x-auto p-5 font-mono text-xs leading-6 text-sky-100/90'>
                <code>{`curl /v1/chat/completions \\
  -H "Authorization: Bearer sk-your-key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "gpt-4o",
    "stream": true,
    "messages": [
      { "role": "user", "content": "Hello!" }
    ]
  }'`}</code>
              </pre>

              <div className='flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-white/[0.02] px-5 py-3.5'>
                <span className='text-xs text-zinc-400'>
                  {t('Standard OpenAI API')} · Claude · Gemini
                </span>
                <div className='flex items-center gap-2'>
                  <Link
                    to='/pricing'
                    className='rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/10'
                  >
                    {t('View Pricing')}
                  </Link>
                  <Link
                    to='/keys'
                    className='rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200'
                  >
                    {t('API Key')}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
