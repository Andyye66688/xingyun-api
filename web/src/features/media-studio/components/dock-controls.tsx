/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.
*/
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ChevronUp, Search, Settings2, Wallet } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Input } from '@/components/ui/input'
import type { PricingModel } from '@/features/pricing/types'
import { formatQuotaWithCurrency } from '@/lib/currency'
import { ROLE } from '@/lib/roles'
import { useAuthStore } from '@/stores/auth-store'

import { fetchStudioModels } from '../api'
import { formatStudioModelPrice, resolveModelLogo } from '../curated'

export interface ModelSpecCard {
  id: string
  name: string
  desc: string
  tag: string
}

export interface AspectOption {
  value: string
  label: string
  w: number
  h: number
}

export function StudioAccountStrip() {
  const user = useAuthStore((s) => s.auth.user)
  const isAdmin = (user?.role ?? 0) >= ROLE.ADMIN
  const balanceText =
    user?.quota != null ? formatQuotaWithCurrency(user.quota) : '—'

  return (
    <div className='flex flex-wrap items-center gap-2'>
      <div className='hf-glass-pill inline-flex h-8 items-center gap-2 rounded-full px-3 text-xs'>
        <Wallet className='size-3.5 text-indigo-500 dark:text-[#d1fe17]' />
        <span className='text-[var(--v-muted)]'>账户余额</span>
        <strong className='font-semibold text-[var(--v-text)] tabular-nums'>
          {balanceText}
        </strong>
        <Link
          to='/wallet'
          className='rounded-full bg-[var(--v-hover)] px-2 py-0.5 text-[11px] font-semibold text-indigo-600 transition hover:opacity-80 dark:text-[#d1fe17]'
        >
          充值
        </Link>
      </div>

      {isAdmin && (
        <Link
          to='/models'
          className='hf-glass-pill inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-[var(--v-text2)] hover:text-[var(--v-text)]'
        >
          <Settings2 className='size-3.5' />
          <span>配置模型定价</span>
        </Link>
      )}
    </div>
  )
}

interface DockModelPillProps {
  model: string
  onModelChange: (next: string) => void
  featuredModels: readonly ModelSpecCard[]
  matchKeywords: readonly string[]
  pricingMap?: Record<string, PricingModel>
  priceContext?: { seconds?: number; resolution?: string }
  activeFamilyId?: string
  activeLabelOverride?: string
  absorbExtraPrefixes?: readonly string[]
  excludeKeywords?: readonly string[]
  strictFilter?: boolean
  hideExtraModels?: boolean
  isOpen: boolean
  onToggle: () => void
  onClose: () => void
}

export function DockModelPill(props: DockModelPillProps) {
  const { t } = useTranslation()
  const [filterQ, setFilterQ] = useState('')
  const pricingMap = useMemo(() => props.pricingMap ?? {}, [props.pricingMap])

  const { data: userModels = [] } = useQuery({
    queryKey: ['studio-user-models'],
    queryFn: fetchStudioModels,
    staleTime: 60_000,
  })

  const extraModels = useMemo(() => {
    const featuredIds = new Set(props.featuredModels.map((f) => f.id))
    const prefixes = (props.absorbExtraPrefixes ?? []).map((p) =>
      p.toLowerCase()
    )
    const excluded = (props.excludeKeywords ?? []).map((k) => k.toLowerCase())
    const isAbsorbed = (id: string) =>
      prefixes.some((p) => id.toLowerCase().includes(p))
    const isExcluded = (id: string) => {
      const lower = id.toLowerCase()
      if (excluded.some((k) => lower.includes(k))) return true
      const endpoints =
        pricingMap[id]?.supported_endpoint_types ??
        pricingMap[lower]?.supported_endpoint_types
      if (
        props.strictFilter &&
        endpoints?.length &&
        endpoints.every((ep) => ep === 'openai-video') &&
        !props.matchKeywords.some((kw) => lower.includes(kw))
      ) {
        return true
      }
      return false
    }
    if (props.hideExtraModels) {
      return []
    }
    const visibleUserModels = userModels.filter(
      (m) => !featuredIds.has(m) && !isAbsorbed(m) && !isExcluded(m)
    )
    const matched = visibleUserModels.filter((m) =>
      props.matchKeywords.some((kw) => m.toLowerCase().includes(kw))
    )
    if (props.strictFilter) {
      return matched
    }
    const rest = visibleUserModels.filter((m) => !matched.includes(m))
    return [...matched, ...rest]
  }, [
    userModels,
    pricingMap,
    props.featuredModels,
    props.matchKeywords,
    props.absorbExtraPrefixes,
    props.excludeKeywords,
    props.strictFilter,
    props.hideExtraModels,
  ])

  const q = filterQ.trim().toLowerCase()
  const filteredFeatured = props.featuredModels.filter(
    (m) =>
      !q ||
      m.name.toLowerCase().includes(q) ||
      m.id.toLowerCase().includes(q) ||
      m.desc.toLowerCase().includes(q)
  )
  const searchPool = q
    ? extraModels.filter(
        (m) => !props.featuredModels.some((f) => f.id === m)
      )
    : extraModels
  const filteredExtra = searchPool
    .filter((id) => !q || id.toLowerCase().includes(q))
    .slice(0, 30)

  const activeLookupId = props.activeFamilyId || props.model
  const activeFeatured = props.featuredModels.find(
    (m) => m.id === activeLookupId
  )
  const logo = resolveModelLogo(props.model)
  const totalModelCount = props.hideExtraModels
    ? props.featuredModels.length
    : props.featuredModels.length + extraModels.length

  return (
    <div
      className='hf-pop-anchor'
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type='button'
        aria-label={t('Model')}
        className={`hf-ctrl-pill font-semibold ${props.isOpen ? 'open' : ''}`}
        onClick={props.onToggle}
      >
        <img
          src={logo.src}
          alt=''
          width={16}
          height={16}
          className={`size-4 object-contain ${logo.mono ? 'dark:invert' : ''}`}
        />
        <span className='max-w-[144px] truncate'>
          {props.activeLabelOverride ||
            (activeFeatured ? activeFeatured.name : props.model)}
        </span>
        <ChevronUp
          className={`size-3 opacity-50 transition-transform ${props.isOpen ? '' : 'rotate-180'}`}
        />
      </button>

      {props.isOpen && (
        <div className='hf-popover wide'>
          <div className='mb-2 flex items-center justify-between px-2 py-1 text-[11px] font-semibold tracking-wider text-[var(--v-dim)] uppercase'>
            <span>选择平台模型 · 按量扣费</span>
            <span>{totalModelCount}</span>
          </div>

          <div className='relative mb-2'>
            <Search className='pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-[var(--v-dim)]' />
            <Input
              value={filterQ}
              onChange={(e) => setFilterQ(e.target.value)}
              placeholder='搜索或输入自定义模型名...'
              className='h-8 border-[var(--v-line2)] bg-[var(--v-band)] pl-8 text-xs'
            />
          </div>

          <div className='max-h-72 space-y-1 overflow-y-auto'>
            {filteredFeatured.map((m) => {
              const mLogo = resolveModelLogo(m.id)
              const active =
                props.model === m.id || props.activeFamilyId === m.id
              const priceInfo = formatStudioModelPrice(
                m.id,
                pricingMap,
                1,
                props.priceContext
              )
              const hasRealPricing = Boolean(
                pricingMap[m.id] || pricingMap[m.id.toLowerCase()]
              )
              return (
                <button
                  key={m.id}
                  type='button'
                  onClick={() => {
                    props.onModelChange(m.id)
                    props.onClose()
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition ${
                    active ? 'bg-[var(--v-active)]' : 'hover:bg-[var(--v-hover)]'
                  }`}
                >
                  <div className='flex min-w-0 items-center gap-2.5'>
                    <span className='flex size-7 shrink-0 items-center justify-center rounded-lg border border-[var(--v-line)] bg-[var(--v-band)]'>
                      <img
                        src={mLogo.src}
                        alt=''
                        className={`size-4 object-contain ${mLogo.mono ? 'dark:invert' : ''}`}
                      />
                    </span>
                    <div className='min-w-0'>
                      <div className='truncate text-xs font-semibold text-[var(--v-text)]'>
                        {m.name}
                      </div>
                      <div className='truncate text-[11px] text-[var(--v-muted)]'>
                        {m.desc}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      active
                        ? 'bg-[var(--v-ink)] text-[var(--v-ink-fg)]'
                        : 'border border-[var(--v-line2)] text-[var(--v-muted)]'
                    }`}
                  >
                    {hasRealPricing ? priceInfo.badge : m.tag}
                  </span>
                </button>
              )
            })}

            {filteredExtra.length > 0 && (
              <div className='border-t border-[var(--v-line)] pt-1.5'>
                <div className='px-2 py-1 text-[10px] font-semibold tracking-wider text-[var(--v-dim)] uppercase'>
                  平台渠道已启用模型
                </div>
                {filteredExtra.map((id) => {
                  const active = props.model === id
                  const extraLogo = resolveModelLogo(id)
                  const priceInfo = formatStudioModelPrice(id, pricingMap)
                  const hasRealPricing = Boolean(
                    pricingMap[id] || pricingMap[id.toLowerCase()]
                  )
                  let rightLabel = ''
                  if (hasRealPricing) {
                    rightLabel = priceInfo.badge
                  } else if (active) {
                    rightLabel = '✓'
                  }
                  return (
                    <button
                      key={id}
                      type='button'
                      onClick={() => {
                        props.onModelChange(id)
                        props.onClose()
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left font-mono text-xs transition ${
                        active
                          ? 'bg-[var(--v-active)] font-semibold text-[var(--v-text)]'
                          : 'text-[var(--v-text2)] hover:bg-[var(--v-hover)]'
                      }`}
                    >
                      <span className='flex min-w-0 items-center gap-2'>
                        <img
                          src={extraLogo.src}
                          alt=''
                          className={`size-4 shrink-0 object-contain ${extraLogo.mono ? 'dark:invert' : ''}`}
                        />
                        <span className='truncate'>{id}</span>
                      </span>
                      <span className='shrink-0 font-sans text-[10px] text-[var(--v-dim)]'>
                        {rightLabel}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}

            {!props.hideExtraModels &&
              q &&
              !filteredFeatured.some((m) => m.id.toLowerCase() === q) &&
              !filteredExtra.some((id) => id.toLowerCase() === q) && (
                <button
                  type='button'
                  onClick={() => {
                    props.onModelChange(filterQ.trim())
                    props.onClose()
                  }}
                  className='flex w-full items-center justify-between rounded-xl bg-[var(--v-hover)] px-3 py-2 text-left text-xs font-medium text-[var(--v-text)]'
                >
                  <span>使用模型：{filterQ.trim()}</span>
                </button>
              )}
          </div>
        </div>
      )}
    </div>
  )
}

interface DockAspectPillProps {
  label: string
  value: string
  options: readonly AspectOption[]
  onChange: (next: string) => void
  isOpen: boolean
  onToggle: () => void
  onClose: () => void
}

export function DockAspectPill(props: DockAspectPillProps) {
  const current = props.options.find((o) => o.value === props.value)
  return (
    <div
      className='hf-pop-anchor'
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type='button'
        className={`hf-ctrl-pill ${props.isOpen ? 'open' : ''}`}
        onClick={props.onToggle}
      >
        <span className='hf-ctrl-label'>{props.label}</span>
        <span>{current?.value || props.value}</span>
        <ChevronUp
          className={`size-3 opacity-50 transition-transform ${props.isOpen ? '' : 'rotate-180'}`}
        />
      </button>

      {props.isOpen && (
        <div className='hf-popover w-md'>
          <div className='mb-2 px-2 py-1 text-[11px] font-semibold tracking-wider text-[var(--v-dim)] uppercase'>
            {props.label}
          </div>
          <div className='grid grid-cols-3 gap-1.5'>
            {props.options.map((opt) => {
              const active = props.value === opt.value
              return (
                <button
                  key={opt.value}
                  type='button'
                  onClick={() => {
                    props.onChange(opt.value)
                    props.onClose()
                  }}
                  className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs transition ${
                    active
                      ? 'border-[var(--v-text)] bg-[var(--v-active)] font-semibold text-[var(--v-text)]'
                      : 'border-[var(--v-line)] hover:border-[var(--v-line3)] hover:bg-[var(--v-hover)]'
                  }`}
                >
                  <span
                    className='rounded-[4px] border border-current opacity-80'
                    style={{ width: `${opt.w}px`, height: `${opt.h}px` }}
                  />
                  <span>{opt.value}</span>
                  <span className='text-[10px] text-[var(--v-muted)]'>
                    {opt.label}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

interface DockSelectPillProps {
  label: string
  value: string
  options: readonly {
    value: string
    label: string
    hint?: string
    badge?: string
  }[]
  wide?: boolean
  onChange: (next: string) => void
  isOpen: boolean
  onToggle: () => void
  onClose: () => void
}

export function DockSelectPill(props: DockSelectPillProps) {
  const current = props.options.find((o) => o.value === props.value)
  return (
    <div
      className='hf-pop-anchor'
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type='button'
        className={`hf-ctrl-pill ${props.isOpen ? 'open' : ''}`}
        onClick={props.onToggle}
      >
        <span className='hf-ctrl-label'>{props.label}</span>
        <span className='max-w-[200px] truncate'>
          {current?.label || props.value}
        </span>
        <ChevronUp
          className={`size-3 opacity-50 transition-transform ${props.isOpen ? '' : 'rotate-180'}`}
        />
      </button>

      {props.isOpen && (
        <div className={`hf-popover ${props.wide ? 'wide' : ''}`}>
          <div className='mb-1 px-2 py-1 text-[11px] font-semibold tracking-wider text-[var(--v-dim)] uppercase'>
            {props.label}
          </div>
          <div className='max-h-72 space-y-0.5 overflow-y-auto'>
            {props.options.map((opt) => {
              const active = props.value === opt.value
              return (
                <button
                  key={opt.value}
                  type='button'
                  onClick={() => {
                    props.onChange(opt.value)
                    props.onClose()
                  }}
                  className={`flex w-full items-center justify-between gap-4 rounded-xl px-2.5 py-2 text-left text-xs transition ${
                    active
                      ? 'bg-[var(--v-active)] font-semibold text-[var(--v-text)]'
                      : 'text-[var(--v-text2)] hover:bg-[var(--v-hover)]'
                  }`}
                >
                  <div>
                    <div>{opt.label}</div>
                    {opt.hint && (
                      <div className='text-[10.5px] text-[var(--v-dim)]'>
                        {opt.hint}
                      </div>
                    )}
                  </div>
                  <div className='flex shrink-0 items-center gap-1.5'>
                    {opt.badge && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                          active
                            ? 'bg-[var(--v-ink)] text-[var(--v-ink-fg)]'
                            : 'border border-[var(--v-line2)] text-[var(--v-muted)]'
                        }`}
                      >
                        {opt.badge}
                      </span>
                    )}
                    {active && <span>✓</span>}
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
