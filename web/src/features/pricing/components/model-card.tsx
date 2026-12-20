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
import { ChevronRight } from 'lucide-react'
import { memo, useMemo, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useReducedMotion } from 'motion/react'

import { CopyButton } from '@/components/copy-button'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card'
import { getLobeIcon } from '@/lib/lobe-icon'
import { cn } from '@/lib/utils'
import { useSystemConfigStore } from '@/stores/system-config-store'

import { DEFAULT_TOKEN_UNIT } from '../constants'
import { useBillingTime } from '../hooks/use-billing-time'
import {
  getCardExamplePrice,
  getDynamicDisplayGroupRatio,
  getDynamicPriceUnitLabelKey,
  getDynamicPricingSummary,
  isUnconfiguredTaskUsageModel,
} from '../lib/dynamic-price'
import { parseTags } from '../lib/filters'
import { isTokenBasedModel } from '../lib/model-helpers'
import { withBasePricing } from '../lib/plugin-pricing'
import { formatPrice, formatRequestPrice } from '../lib/price'
import { taskPriceLabel, taskUsageUnitLabel } from '../lib/task-price-display'
import {
  CARD_THEME,
  resolveCardBillingPrefix,
  resolveVideoModelSpecs,
  resolveVideoTierChips,
} from '../lib/video-model-specs'
import type { PricingModel, PriceType, TokenUnit } from '../types'
import { ModelBillingModeBadge } from './model-billing-mode-badge'
import { ModelPerfBadge, type ModelPerfBadgeData } from './model-perf-badge'

export interface ModelCardProps {
  model: PricingModel
  onClick: (modelName: string) => void
  priceRate?: number
  usdExchangeRate?: number
  tokenUnit?: TokenUnit
  showRechargePrice?: boolean
  selectedGroup?: string
  perf?: ModelPerfBadgeData
}

export const ModelCard = memo(function ModelCard(props: ModelCardProps) {
  const { t, i18n } = useTranslation()
  const tokenUnit = props.tokenUnit ?? DEFAULT_TOKEN_UNIT
  const shouldReduceMotion = useReducedMotion()
  const priceRate = props.priceRate ?? 1
  const usdExchangeRate = props.usdExchangeRate ?? 1
  const showRechargePrice = props.showRechargePrice ?? false
  // Prices summarise the model-level price when ordinary requests pay it.
  const model = useMemo(() => withBasePricing(props.model), [props.model])
  const isTokenBased = isTokenBasedModel(model)
  const tokenUnitLabel = tokenUnit === 'K' ? '1K' : '1M'
  const tags = parseTags(props.model.tags)
  const groups = props.model.enable_groups || []
  const endpoints = props.model.supported_endpoint_types || []
  const modelIconKey = props.model.icon || props.model.vendor_icon
  const modelIcon = modelIconKey ? getLobeIcon(modelIconKey, 28) : null
  const initial = props.model.model_name?.charAt(0).toUpperCase() || '?'
  const isUnconfiguredTaskUsage = isUnconfiguredTaskUsageModel(model)
  const billingPrefix = resolveCardBillingPrefix(model, isTokenBased)
  const {
    rim: cardRimClass,
    wash: cardWash,
    pricingBox,
    pricingDivider,
    priceNum,
    flow: flowColor,
    flowDuration,
  } = CARD_THEME[billingPrefix.label]
  const billingTime = useBillingTime(model.billing_expr)
  const currency = useSystemConfigStore((state) => state.config.currency)
  const dynamicPriceOptions = useMemo(
    () => ({
      now: billingTime === undefined ? undefined : new Date(billingTime),
      tokenUnit,
      showRechargePrice,
      priceRate,
      usdExchangeRate,
      groupRatioMultiplier: getDynamicDisplayGroupRatio(
        model,
        props.selectedGroup
      ),
    }),
    [
      model,
      props.selectedGroup,
      billingTime,
      tokenUnit,
      showRechargePrice,
      priceRate,
      usdExchangeRate,
    ]
  )
  const dynamicSummary = useMemo(
    () => getDynamicPricingSummary(model, dynamicPriceOptions),
    // Currency is read indirectly by the price formatter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [model, dynamicPriceOptions, currency]
  )
  const cardExamplePrice = useMemo(
    () => getCardExamplePrice(model, dynamicPriceOptions),
    // Currency is read indirectly by the price formatter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [model, dynamicPriceOptions, currency]
  )
  const videoSpecs = useMemo(() => resolveVideoModelSpecs(model), [model])
  const videoTierChips = useMemo(
    () => resolveVideoTierChips(model, dynamicPriceOptions),
    // Currency is read indirectly by the price formatter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [model, dynamicPriceOptions, currency]
  )
  let priceSummary: ReactNode
  if (dynamicSummary) {
    const cacheReadEntries = dynamicSummary.secondaryEntries.filter(
      (entry) => entry.field === 'cacheReadPrice' && entry.unit === 'token'
    )
    if (dynamicSummary.isSpecialExpression) {
      priceSummary = (
        <div className='col-span-full min-w-0'>
          <span className='text-warning'>
            {t('Special billing expression')}
          </span>
          <code className='text-muted-foreground mt-1 line-clamp-2 block font-mono text-xs break-all'>
            {dynamicSummary.rawExpression}
          </code>
        </div>
      )
    } else if (
      dynamicSummary.primaryEntries.length > 0 ||
      cacheReadEntries.length > 0
    ) {
      priceSummary = (
        <>
          {[
            dynamicSummary.primaryEntries.slice(
              0,
              dynamicSummary.providerCount ? 2 : undefined
            ),
            cacheReadEntries,
          ]
            .flat()
            .map((entry) => {
              const unitLabelKey = getDynamicPriceUnitLabelKey(entry)
              const unitLabel = taskUsageUnitLabel(
                entry,
                i18n.language,
                unitLabelKey ? t(unitLabelKey) : tokenUnitLabel
              )
              let label: ReactNode = null
              if (entry.labelKind !== 'schema') {
                label = t(entry.shortLabel)
              } else {
                label = taskPriceLabel(
                  entry.description,
                  entry.shortLabel,
                  i18n.language
                )
              }
              return (
                <div
                  key={entry.key}
                  className={cn(
                    'flex min-w-0 flex-col gap-1',
                    dynamicSummary.isTaskUsage && 'col-span-full'
                  )}
                >
                  {label && (
                    <span className='text-muted-foreground text-xs break-words whitespace-normal'>
                      {label}
                    </span>
                  )}
                  <span
                    className={cn(
                      'flex flex-wrap items-baseline gap-x-1 font-sans text-[17px] leading-tight font-bold tabular-nums',
                      priceNum
                    )}
                  >
                    <span>{entry.formattedRange ?? entry.formatted}</span>
                    <span className='text-muted-foreground text-xs font-normal whitespace-nowrap'>
                      {' '}
                      / {unitLabel}
                    </span>
                  </span>
                </div>
              )
            })}
          {dynamicSummary.isTimePricing && (
            <span className='text-muted-foreground col-span-full text-xs'>
              {t('Current period price')}
            </span>
          )}
          {dynamicSummary.isMixedBilling && (
            <span className='text-muted-foreground col-span-full text-xs'>
              {t('Token or per-call pricing')}
            </span>
          )}
          {cardExamplePrice && (
            <span className='text-muted-foreground col-span-full text-xs break-words'>
              {cardExamplePrice.label} ≈ {cardExamplePrice.formatted}
            </span>
          )}
          {dynamicSummary.isTaskUsage &&
            dynamicSummary.tierCount > 1 &&
            dynamicSummary.tier?.label &&
            !dynamicSummary.primaryEntries.some(
              (entry) => entry.formattedRange
            ) && (
              <span className='text-muted-foreground col-span-full text-xs break-words'>
                ({dynamicSummary.tier.label})
              </span>
            )}
        </>
      )
    } else {
      priceSummary = (
        <span className='text-muted-foreground col-span-full'>
          {dynamicSummary.hasUnconfiguredProviders
            ? t('Usage-based billing · price not configured')
            : t('Dynamic Pricing')}
        </span>
      )
    }
  } else if (isUnconfiguredTaskUsage) {
    priceSummary = (
      <span className='text-muted-foreground col-span-full'>
        {t('Usage-based billing · price not configured')}
      </span>
    )
  } else if (isTokenBased) {
    const prices: { type: PriceType; label: string }[] = [
      { type: 'input', label: t('Input') },
      { type: 'output', label: t('Output') },
      ...(model.cache_ratio != null
        ? [{ type: 'cache' as const, label: t('Cached') }]
        : []),
    ]
    priceSummary = prices.map((price) => (
      <div key={price.type} className='flex min-w-0 flex-col gap-1'>
        <span className='text-muted-foreground text-xs'>{price.label}</span>
        <span
          className={cn(
            'font-sans text-[17px] leading-tight font-bold tabular-nums',
            priceNum
          )}
        >
          {formatPrice(
            model,
            price.type,
            tokenUnit,
            showRechargePrice,
            priceRate,
            usdExchangeRate,
            props.selectedGroup
          )}
          <span className='text-muted-foreground text-xs font-normal'>
            {' '}
            / {tokenUnitLabel}
          </span>
        </span>
      </div>
    ))
  } else {
    priceSummary = (
      <div className='col-span-full flex min-w-0 flex-col gap-1'>
        <span
          className={cn(
            'font-sans text-[17px] leading-tight font-bold tabular-nums',
            priceNum
          )}
        >
          {formatRequestPrice(
            model,
            showRechargePrice,
            priceRate,
            usdExchangeRate,
            props.selectedGroup
          )}
          <span className='text-muted-foreground text-xs font-normal'>
            {' '}
            / {t('request')}
          </span>
        </span>
      </div>
    )
  }

  const hideRedundantTaskRanges = Boolean(
    videoSpecs && videoTierChips.length > 1
  )

  return (
    <div
      className='relative isolate h-full min-w-0 rounded-2xl'
      style={{
        ['--pc-flow-color' as string]: flowColor,
        ['--pc-flow-duration' as string]: flowDuration,
      }}
    >
      {!shouldReduceMotion && <span aria-hidden className='pc-flow-ring' />}
      <Card
        className={cn(
          'relative h-full min-w-0 gap-3.5 overflow-hidden rounded-2xl border pt-0 transition-all',
          cardRimClass,
          cardWash
        )}
      >
      <CardHeader className='flex flex-row items-start gap-3 pt-1 pb-0'>
        <div
          aria-hidden
          className='border-border/60 bg-background flex size-10 shrink-0 items-center justify-center rounded-xl border shadow-xs'
        >
          {modelIcon || (
            <span className='text-muted-foreground text-sm font-bold'>
              {initial}
            </span>
          )}
        </div>
        <div className='min-w-0 flex-1'>
          <div className='flex flex-wrap items-center gap-1.5'>
            <span
              className={cn(
                'inline-flex shrink-0 items-center rounded-md border px-1.5 py-0.5 text-[11px] leading-none font-semibold',
                billingPrefix.toneClass
              )}
            >
              {billingPrefix.label}
            </span>
            <h3
              className='line-clamp-2 min-w-0 font-sans text-[15px] leading-snug font-semibold tracking-tight [overflow-wrap:anywhere]'
              title={props.model.model_name}
            >
              {props.model.model_name}
            </h3>
          </div>
          <div className='mt-1.5 flex flex-wrap items-center gap-1.5'>
            {videoSpecs?.highlightBadge && (
              <span className='inline-flex items-center rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm shadow-rose-500/30 dark:bg-rose-500/90'>
                {videoSpecs.highlightBadge}
              </span>
            )}
            {props.model.vendor_name && (
              <span
                className='text-muted-foreground truncate text-xs font-medium'
                title={props.model.vendor_name}
              >
                {props.model.vendor_name}
              </span>
            )}
            {endpoints.includes('openai-video') && (
              <span className='inline-flex items-center rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm shadow-indigo-500/30 dark:bg-indigo-500'>
                视频生成
              </span>
            )}
            {videoSpecs?.displayName && (
              <span className='text-muted-foreground/80 truncate text-[11px]'>
                · {videoSpecs.displayName}
              </span>
            )}
          </div>
        </div>
        <CopyButton
          value={props.model.model_name}
          tooltip={t('Copy model name')}
          className='size-7 shrink-0'
          iconClassName='size-3.5'
        />
      </CardHeader>
      <CardContent className='flex flex-1 flex-col gap-3'>
        <div
          role='group'
          aria-label={t('Pricing')}
          className={cn(
            'flex min-w-0 flex-col gap-2.5 rounded-xl border px-3.5 py-3',
            pricingBox
          )}
        >
          {videoTierChips.length > 0 && (
            <div
              aria-label='分档费率'
              className='grid grid-cols-[repeat(auto-fit,minmax(94px,1fr))] gap-x-3 gap-y-2'
            >
              {videoTierChips.map((chip) => (
                <div key={chip.key} className='min-w-0'>
                  <div className='text-muted-foreground text-[11px] font-medium'>
                    {chip.tierLabel}
                  </div>
                  <div
                    className={cn(
                      'whitespace-nowrap text-[15px] leading-tight font-bold tabular-nums',
                      priceNum
                    )}
                  >
                    {chip.priceText}
                    {chip.unitLabel && (
                      <span className='text-muted-foreground ml-0.5 text-[11px] font-normal'>
                        {chip.unitLabel}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          {!hideRedundantTaskRanges && (
            <div className='grid grid-cols-[repeat(auto-fit,minmax(88px,1fr))] gap-x-3 gap-y-2'>
              {priceSummary}
            </div>
          )}
          <div
            className={cn(
              'flex flex-wrap items-center justify-between gap-2 border-t pt-1.5 text-[11px]',
              pricingDivider
            )}
          >
            <ModelBillingModeBadge model={props.model} appearance='caption' />
            {dynamicSummary?.providerCount ? (
              <span className='text-muted-foreground break-words'>
                {t('{{count}} providers', {
                  count: dynamicSummary.providerCount,
                })}
                {dynamicSummary.hasUnconfiguredProviders &&
                  ` · ${t('Not configured for some providers')}`}
              </span>
            ) : (
              groups[0] && (
                <span className='text-muted-foreground truncate'>
                  价格分组: {groups[0]}
                </span>
              )
            )}
          </div>
        </div>

        <div className='flex min-w-0 flex-col gap-1.5'>
          <p className='text-muted-foreground line-clamp-3 text-[13px] leading-5 break-words'>
            {props.model.description || t('No description available.')}
          </p>
          {tags.length > 0 && (
            <div
              role='group'
              aria-label={t('Tags')}
              className='text-muted-foreground flex min-w-0 items-baseline gap-1.5 text-xs'
            >
              <span className='shrink-0'>{t('Tags')}</span>
              <span className='truncate' title={tags.join(', ')}>
                {tags.slice(0, 2).join(', ')}
              </span>
              {tags.length > 2 && (
                <span className='shrink-0' title={tags.slice(2).join(', ')}>
                  +{tags.length - 2}
                </span>
              )}
            </div>
          )}
        </div>

        {videoSpecs && (
          <dl
            aria-label='核心参数'
            className='border-border/50 grid grid-cols-2 gap-x-4 gap-y-2.5 border-t pt-2.5 text-xs'
          >
            <div className='min-w-0 space-y-0.5'>
              <dt className='text-muted-foreground text-[11px]'>生成模式</dt>
              <dd className='text-foreground leading-snug font-medium break-words'>
                {videoSpecs.modes}
              </dd>
            </div>
            <div className='min-w-0 space-y-0.5'>
              <dt className='text-muted-foreground text-[11px]'>分辨率</dt>
              <dd className='text-foreground leading-snug font-medium break-words'>
                {videoSpecs.resolutions}
              </dd>
            </div>
            <div className='min-w-0 space-y-0.5'>
              <dt className='text-muted-foreground text-[11px]'>视频时长</dt>
              <dd className='text-foreground leading-snug font-medium break-words'>
                {videoSpecs.duration}
              </dd>
            </div>
            <div className='min-w-0 space-y-0.5'>
              <dt className='text-muted-foreground text-[11px]'>参考素材上限</dt>
              <dd className='text-foreground leading-snug font-medium break-words'>
                {videoSpecs.refLimits}
              </dd>
            </div>
            <div className='min-w-0 space-y-0.5'>
              <dt className='text-muted-foreground text-[11px]'>画面比例</dt>
              <dd className='text-foreground leading-snug font-medium break-words'>
                {videoSpecs.aspectRatios}
              </dd>
            </div>
            <div className='min-w-0 space-y-0.5'>
              <dt className='text-muted-foreground text-[11px]'>提示词上限</dt>
              <dd className='text-foreground leading-snug font-medium break-words'>
                {videoSpecs.promptLimit}
              </dd>
            </div>
          </dl>
        )}

        {(groups.length > 0 || endpoints.length > 0) && (
          <dl
            className={cn(
              'border-border/45 mt-auto grid min-w-0 grid-cols-2 gap-3 border-t pt-2.5 text-xs',
              (groups.length === 0 || endpoints.length === 0) && 'grid-cols-1'
            )}
          >
            {groups.length > 0 && (
              <div className='flex min-w-0 items-baseline gap-1.5'>
                <dt className='text-muted-foreground shrink-0'>
                  {t('Groups')}
                </dt>
                <dd className='flex min-w-0 items-baseline gap-1'>
                  <span className='truncate' title={groups.join(', ')}>
                    {groups[0]}
                  </span>
                  {groups.length > 1 && (
                    <span
                      className='text-muted-foreground shrink-0'
                      title={groups.slice(1).join(', ')}
                    >
                      +{groups.length - 1}
                    </span>
                  )}
                </dd>
              </div>
            )}
            {endpoints.length > 0 && (
              <div className='flex min-w-0 items-baseline gap-1.5'>
                <dt className='text-muted-foreground shrink-0'>
                  {t('Endpoints')}
                </dt>
                <dd className='flex min-w-0 items-baseline gap-1'>
                  <span className='truncate' title={endpoints.join(', ')}>
                    {endpoints.slice(0, 2).join(', ')}
                  </span>
                  {endpoints.length > 2 && (
                    <span
                      className='text-muted-foreground shrink-0'
                      title={endpoints.slice(2).join(', ')}
                    >
                      +{endpoints.length - 2}
                    </span>
                  )}
                </dd>
              </div>
            )}
          </dl>
        )}
      </CardContent>
      <CardFooter className='mt-auto border-0 bg-transparent pt-0'>
        <ModelPerfBadge
          perf={props.perf}
          className='border-border/60 border-t pt-2'
        >
          <Button
            variant='ghost'
            size='sm'
            className='text-sky-600 hover:bg-sky-50 hover:text-sky-700 dark:text-sky-400 dark:hover:bg-sky-500/10'
            onClick={() => props.onClick(props.model.model_name || '')}
          >
            {t('Details')}
            <ChevronRight aria-hidden className='size-3.5' />
          </Button>
        </ModelPerfBadge>
      </CardFooter>
      </Card>
    </div>
  )
})
