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
import { ChevronLeft, ChevronRight, Settings2, Sparkles } from 'lucide-react'
import { useReducedMotion } from 'motion/react'
import { memo, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'

import { Card } from '@/components/ui/card'
import { getLobeIcon } from '@/lib/lobe-icon'
import { ROLE } from '@/lib/roles'
import { cn } from '@/lib/utils'
import { useSystemConfigStore } from '@/stores/system-config-store'
import { useAuthStore } from '@/stores/auth-store'

import { useBillingTime } from '../hooks/use-billing-time'
import {
  getDynamicDisplayGroupRatio,
  getDynamicPricingSummary,
} from '../lib/dynamic-price'
import { isTokenBasedModel } from '../lib/model-helpers'
import { withBasePricing } from '../lib/plugin-pricing'
import { formatRequestPrice } from '../lib/price'
import {
  CARD_THEME,
  resolveCardBillingPrefix,
  resolveVideoModelSpecs,
  resolveVideoTierChips,
} from '../lib/video-model-specs'
import type { ModelOrder, PricingModel, TokenUnit } from '../types'

interface RecommendedModelsSectionProps {
  models: PricingModel[]
  modelOrder?: ModelOrder
  priceRate: number
  usdExchangeRate: number
  tokenUnit: TokenUnit
  showRechargePrice: boolean
  selectedGroup?: string
  onModelClick: (modelName: string) => void
}

const MAX_FEATURED = 8

function RecommendedCard(props: {
  model: PricingModel
  priceRate: number
  usdExchangeRate: number
  tokenUnit: TokenUnit
  showRechargePrice: boolean
  selectedGroup?: string
  onClick: (name: string) => void
}) {
  const { t } = useTranslation()
  const shouldReduceMotion = useReducedMotion()
  const baseModel = useMemo(() => withBasePricing(props.model), [props.model])
  const isTokenBased = isTokenBasedModel(baseModel)
  const billingPrefix = resolveCardBillingPrefix(baseModel, isTokenBased)
  const theme = CARD_THEME[billingPrefix.label]
  const billingTime = useBillingTime(baseModel.billing_expr)
  const currency = useSystemConfigStore((s) => s.config.currency)

  const dynamicOptions = useMemo(
    () => ({
      now: billingTime === undefined ? undefined : new Date(billingTime),
      tokenUnit: props.tokenUnit,
      showRechargePrice: props.showRechargePrice,
      priceRate: props.priceRate,
      usdExchangeRate: props.usdExchangeRate,
      groupRatioMultiplier: getDynamicDisplayGroupRatio(
        baseModel,
        props.selectedGroup
      ),
    }),
    [
      baseModel,
      props.selectedGroup,
      billingTime,
      props.tokenUnit,
      props.showRechargePrice,
      props.priceRate,
      props.usdExchangeRate,
    ]
  )

  const tierChips = useMemo(
    () => resolveVideoTierChips(baseModel, dynamicOptions),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [baseModel, dynamicOptions, currency]
  )
  const dynamicSummary = useMemo(
    () => getDynamicPricingSummary(baseModel, dynamicOptions),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [baseModel, dynamicOptions, currency]
  )
  const specs = useMemo(() => resolveVideoModelSpecs(baseModel), [baseModel])

  const iconKey =
    props.model.icon || props.model.vendor_icon || props.model.model_name[0]
  const icon = getLobeIcon(iconKey, 20)

  const singlePriceText = useMemo(() => {
    const primary = dynamicSummary?.primaryEntries?.[0]
    if (primary) {
      const val = primary.formattedRange ?? primary.formatted
      let unitSuffix = ''
      if (billingPrefix.label === '按秒') {
        unitSuffix = '/秒'
      } else if (billingPrefix.label === '按次') {
        unitSuffix = '/次'
      }
      return `${val}${unitSuffix}`
    }
    return `${formatRequestPrice(
      baseModel,
      props.showRechargePrice,
      props.priceRate,
      props.usdExchangeRate,
      props.selectedGroup
    )}/次`
  }, [
    dynamicSummary,
    billingPrefix.label,
    baseModel,
    props.showRechargePrice,
    props.priceRate,
    props.usdExchangeRate,
    props.selectedGroup,
  ])

  return (
    <div
      className='relative isolate min-w-[300px] shrink-0 snap-start rounded-2xl sm:min-w-[328px] sm:basis-[328px]'
      style={{
        ['--pc-flow-color' as string]: theme.flow,
        ['--pc-flow-duration' as string]: theme.flowDuration,
      }}
    >
      {!shouldReduceMotion && <span aria-hidden className='pc-flow-ring' />}
      <Card
        role='button'
        tabIndex={0}
        onClick={() => props.onClick(props.model.model_name)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            props.onClick(props.model.model_name)
          }
        }}
        className={cn(
          'relative flex h-full cursor-pointer flex-col justify-between gap-2.5 overflow-hidden rounded-2xl border bg-card px-4 pt-0 pb-4 transition-all',
          theme.rim,
          theme.wash
        )}
      >
        <div
          aria-hidden
          className='relative h-[4px] w-full shrink-0'
        />
        <div
          aria-hidden
          className={cn(
            'absolute inset-x-0 top-0 h-[4px] bg-gradient-to-r',
            theme.ribbon
          )}
        />
        <div
          aria-hidden
          className={cn(
            'absolute inset-x-2 top-0 h-2 bg-gradient-to-r opacity-70 blur-md',
            theme.ribbon
          )}
        />
        <div className='flex items-start justify-between gap-2 pt-1'>
          <div className='flex min-w-0 items-center gap-2.5'>
            <div className='border-border/60 bg-background flex size-9 shrink-0 items-center justify-center rounded-xl border shadow-xs'>
              {icon || (
                <span className='text-muted-foreground text-xs font-bold'>
                  {props.model.model_name.charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <div className='min-w-0'>
              <div className='flex items-center gap-1.5'>
                <span
                  className={cn(
                    'inline-flex shrink-0 items-center rounded border px-1.5 py-0.5 text-[10px] leading-none font-semibold',
                    billingPrefix.toneClass
                  )}
                >
                  {billingPrefix.label}
                </span>
                <h3
                  className='truncate font-sans text-sm font-semibold'
                  title={props.model.model_name}
                >
                  {specs?.displayName || props.model.model_name}
                </h3>
              </div>
              <p className='text-muted-foreground truncate text-[11px]'>
                {props.model.vendor_name || '官方渠道'} ·{' '}
                {props.model.model_name}
              </p>
            </div>
          </div>
          <span className='inline-flex shrink-0 items-center rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm shadow-rose-500/30 dark:bg-rose-500/90'>
            {specs?.highlightBadge || '推荐'}
          </span>
        </div>

        <div
          className={cn(
            'rounded-xl border px-3.5 py-2.5',
            theme.pricingBox
          )}
        >
          {tierChips.length > 1 ? (
            <div className='grid grid-cols-3 gap-2'>
              {tierChips.slice(0, 3).map((chip) => (
                <div key={chip.key} className='min-w-0'>
                  <div className='text-muted-foreground text-[10px] font-medium'>
                    {chip.tierLabel}
                  </div>
                  <div
                    className={cn(
                      'truncate text-base leading-tight font-bold tabular-nums',
                      theme.priceNum
                    )}
                  >
                    {chip.priceText}
                    <span className='text-muted-foreground text-[10px] font-normal'>
                      {chip.unitLabel}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className='flex items-baseline justify-between gap-2'>
              <span className='text-muted-foreground text-[11px] font-medium'>
                参考单价
              </span>
              <span
                className={cn(
                  'text-lg font-bold tabular-nums',
                  theme.priceNum
                )}
              >
                {singlePriceText}
              </span>
            </div>
          )}
        </div>

        <p className='text-muted-foreground line-clamp-2 text-xs leading-4'>
          {props.model.description || t('No description available.')}
        </p>

        <div className='border-border/45 flex items-center justify-between gap-2 border-t pt-2 text-[11px]'>
          <span className='text-muted-foreground truncate'>
            {specs
              ? `${specs.resolutions} · ${specs.duration}`
              : (props.model.supported_endpoint_types?.[0] ?? 'openai')}
          </span>
          <span
            className={cn(
              'inline-flex shrink-0 items-center gap-0.5 font-medium',
              theme.priceNum
            )}
          >
            详情 <ChevronRight className='size-3.5' />
          </span>
        </div>
      </Card>
    </div>
  )
}

export const RecommendedModelsSection = memo(function RecommendedModelsSection(
  props: RecommendedModelsSectionProps
) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const isRoot = useAuthStore((s) => s.auth.user?.role === ROLE.SUPER_ADMIN)

  const featuredModels = useMemo(() => {
    if (!props.models.length) return []
    const byName = new Map(props.models.map((m) => [m.model_name, m]))
    const recommendedNames = props.modelOrder?.recommended ?? []
    const picked: PricingModel[] = []
    for (const name of recommendedNames) {
      const m = byName.get(name)
      if (m) picked.push(m)
      if (picked.length >= MAX_FEATURED) break
    }
    if (picked.length === 0) {
      return props.models.slice(0, 4)
    }
    return picked
  }, [props.models, props.modelOrder])

  if (featuredModels.length === 0) return null

  const scrollByCards = (direction: -1 | 1) => {
    scrollRef.current?.scrollBy({
      left: direction * 360,
      behavior: 'smooth',
    })
  }

  return (
    <section
      aria-label='推荐模型'
      className='mb-6 space-y-3'
    >
      <div className='flex items-center justify-between gap-3'>
        <div className='flex items-center gap-2'>
          <span className='bg-primary/10 text-primary flex size-7 items-center justify-center rounded-lg'>
            <Sparkles className='size-4' />
          </span>
          <h2 className='text-base font-semibold tracking-tight'>推荐模型</h2>
          <span className='text-muted-foreground bg-muted rounded-full px-2 py-0.5 text-[11px] font-medium'>
            {featuredModels.length}
          </span>
        </div>

        <div className='flex items-center gap-2'>
          {isRoot && (
            <Link
              to='/models'
              className='border-border/70 bg-background hover:bg-muted inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-xs font-medium transition'
            >
              <Settings2 className='size-3.5' />
              <span>管理推荐</span>
            </Link>
          )}
          <div className='flex items-center gap-1'>
            <button
              type='button'
              aria-label='向左滚动推荐模型'
              onClick={() => scrollByCards(-1)}
              className='border-border/70 bg-background hover:bg-muted flex size-7 items-center justify-center rounded-full border transition'
            >
              <ChevronLeft className='size-4' />
            </button>
            <button
              type='button'
              aria-label='向右滚动推荐模型'
              onClick={() => scrollByCards(1)}
              className='border-border/70 bg-background hover:bg-muted flex size-7 items-center justify-center rounded-full border transition'
            >
              <ChevronRight className='size-4' />
            </button>
          </div>
        </div>
      </div>

      <div
        ref={scrollRef}
        className='no-scrollbar flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-1 pt-1.5 pb-2'
      >
        {featuredModels.map((model) => (
          <RecommendedCard
            key={model.model_name}
            model={model}
            priceRate={props.priceRate}
            usdExchangeRate={props.usdExchangeRate}
            tokenUnit={props.tokenUnit}
            showRechargePrice={props.showRechargePrice}
            selectedGroup={props.selectedGroup}
            onClick={props.onModelClick}
          />
        ))}
      </div>
    </section>
  )
})
