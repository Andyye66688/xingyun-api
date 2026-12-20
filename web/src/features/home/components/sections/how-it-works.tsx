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
  FlashIcon,
  Key01Icon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import { useTranslation } from 'react-i18next'

import { AnimateInView } from '@/components/animate-in-view'

interface Step {
  num: string
  tag: string
  title: string
  desc: string
  icon: IconSvgElement
}

export function HowItWorks() {
  const { t } = useTranslation()

  const steps: Step[] = [
    {
      num: '01',
      tag: 'STEP 01',
      title: t('Configure Channels'),
      desc: t('Add your API keys from various AI providers'),
      icon: Key01Icon,
    },
    {
      num: '02',
      tag: 'STEP 02',
      title: t('Unified Endpoint'),
      desc: t('Use one standard API format to access all models'),
      icon: CpuChargeIcon,
    },
    {
      num: '03',
      tag: 'STEP 03',
      title: t('Studio & Scale'),
      desc: t('Track usage, create in Image/Video Studio, and scale confidently'),
      icon: FlashIcon,
    },
  ]

  return (
    <section className='relative z-10 px-4 py-12 md:px-8'>
      <div className='mx-auto max-w-[1440px]'>
        <AnimateInView className='mb-8'>
          <div className='hh-sec-eyebrow'>HOW IT WORKS</div>
          <h2 className='mt-2 text-2xl font-extrabold tracking-tight md:text-3xl'>
            {t('Three steps to get started')}
          </h2>
        </AnimateInView>

        <div className='grid grid-cols-1 gap-4 md:grid-cols-3'>
          {steps.map((step, idx) => (
            <div
              key={step.num}
              className='border-border/75 bg-card/80 hover:border-primary/40 relative flex flex-col justify-between rounded-2xl border p-6 shadow-xs transition duration-200 hover:-translate-y-0.5'
            >
              <div>
                <div className='mb-5 flex items-center justify-between'>
                  <div className='bg-primary/10 text-primary flex size-11 items-center justify-center rounded-xl border border-indigo-500/20'>
                    <HugeiconsIcon
                      icon={step.icon}
                      strokeWidth={1.8}
                      className='size-5'
                    />
                  </div>
                  <span className='text-muted-foreground font-mono text-xs font-bold tracking-[0.18em]'>
                    {step.num}
                  </span>
                </div>
                <h3 className='text-lg font-bold tracking-tight'>
                  {step.title}
                </h3>
                <p className='text-muted-foreground mt-2 text-sm leading-relaxed'>
                  {step.desc}
                </p>
              </div>
              {idx < steps.length - 1 && (
                <div
                  aria-hidden
                  className='bg-border/60 pointer-events-none absolute top-11 -right-4 hidden h-px w-4 md:block'
                />
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
