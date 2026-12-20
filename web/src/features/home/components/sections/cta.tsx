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
import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { AnimateInView } from '@/components/animate-in-view'

interface CTAProps {
  className?: string
  isAuthenticated?: boolean
}

export function CTA(props: CTAProps) {
  const { t } = useTranslation()

  return (
    <section className='relative z-10 px-4 pt-8 pb-20 md:px-8'>
      <div className='mx-auto max-w-[1440px]'>
        <AnimateInView animation='scale-in'>
          <div className='relative isolate flex flex-wrap items-center justify-between gap-8 overflow-hidden rounded-[28px] border border-white/15 bg-[#0a0a0d] px-8 py-14 shadow-2xl md:px-16 md:py-18'>
            <img
              src='/studio-assets/showcase/hf-dragon.jpg'
              alt=''
              loading='lazy'
              className='absolute inset-0 -z-20 size-full object-cover object-[70%_40%] brightness-75 saturate-105'
            />
            <div
              aria-hidden
              className='absolute inset-0 -z-10'
              style={{
                background:
                  'linear-gradient(90deg, rgba(8, 8, 10, 0.95) 0%, rgba(8, 8, 10, 0.74) 48%, rgba(8, 8, 10, 0.28) 100%)',
              }}
            />

            <div className='max-w-xl'>
              <div className='hh-sec-eyebrow text-white/70'>FINAL CUT</div>
              <h2 className='mt-3 text-3xl leading-[1.12] font-extrabold tracking-tight text-white md:text-5xl'>
                {t('Ready to simplify')}
                <br />
                <span className='text-[#d1fe17]'>{t('your AI integration?')}</span>
              </h2>
              <p className='mt-4 text-sm leading-7 text-zinc-300/80 md:text-base'>
                {t(
                  'Deploy your own gateway and start routing requests through your configured upstream services.'
                )}
              </p>
            </div>

            <div className='flex flex-wrap items-center gap-3'>
              {props.isAuthenticated ? (
                <>
                  <Link
                    to='/video-studio'
                    className='inline-flex h-12 items-center gap-2 rounded-2xl bg-white px-6 text-sm font-bold text-zinc-950 transition hover:-translate-y-0.5 hover:bg-zinc-100'
                  >
                    <span>{t('AI Video Studio')}</span>
                    <ArrowRight className='size-4' />
                  </Link>
                  <Link
                    to='/image-studio'
                    className='inline-flex h-12 items-center gap-2 rounded-2xl border border-white/25 bg-black/45 px-5 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white/15'
                  >
                    <span>{t('AI Image Studio')}</span>
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    to='/sign-up'
                    role='button'
                    className='inline-flex h-12 items-center gap-2 rounded-2xl bg-white px-6 text-sm font-bold text-zinc-950 transition hover:-translate-y-0.5 hover:bg-zinc-100'
                  >
                    <span>{t('Get Started')}</span>
                    <ArrowRight className='size-4' />
                  </Link>
                  <Link
                    to='/pricing'
                    role='button'
                    className='inline-flex h-12 items-center gap-2 rounded-2xl border border-white/25 bg-black/45 px-5 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white/15'
                  >
                    <span>{t('View Pricing')}</span>
                  </Link>
                </>
              )}
            </div>
          </div>
        </AnimateInView>
      </div>
    </section>
  )
}
