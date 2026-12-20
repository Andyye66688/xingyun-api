/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.
*/
import { DollarSign, Gem, GitBranch, Lock, ShieldCheck, Zap } from 'lucide-react'

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { formatStudioModelPrice } from '@/features/media-studio/curated'
import type { PerfModelSummary } from '@/features/performance-metrics/types'
import type { PricingModel } from '@/features/pricing/types'

import {
  CHANNEL_STRATEGY_LIST,
  type ChannelStrategyMode,
  type VideoTierConfig,
  getChannelRemarks,
  getVideoModelCapabilities,
} from '../model-tiers'

const STRATEGY_ICONS: Record<ChannelStrategyMode, React.ReactNode> = {
  stable: <ShieldCheck className='size-3.5' />,
  price: <DollarSign className='size-3.5' />,
  speed: <Zap className='size-3.5' />,
  quality: <Gem className='size-3.5' />,
}

function formatLatencyText(latencyMs?: number): string {
  if (!latencyMs || !Number.isFinite(latencyMs) || latencyMs <= 0) return '—'
  if (latencyMs >= 1000) {
    return `${(latencyMs / 1000).toFixed(1)}s`
  }
  return `${Math.round(latencyMs)}ms`
}

function formatSuccessRateClass(rate?: number): string {
  if (rate == null || !Number.isFinite(rate)) {
    return 'text-muted-foreground'
  }
  if (rate >= 95) return 'text-emerald-600 dark:text-emerald-400'
  if (rate >= 70) return 'text-amber-600 dark:text-amber-400'
  return 'text-rose-600 dark:text-rose-400'
}

export interface ChannelStrategyDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  tier: VideoTierConfig
  strategy: ChannelStrategyMode
  activeModel: string
  lockedChannel: string | null
  durationSeconds: number
  resolution: string
  pricingMap: Record<string, PricingModel>
  perfMap: Record<string, PerfModelSummary>
  onSelectStrategy: (strategy: ChannelStrategyMode) => void
  onLockChannel: (channelId: string | null) => void
}

/**
 * Modal displaying automatic routing strategies and per-channel live price/success/latency lock options.
 */
export function ChannelStrategyDialog(props: ChannelStrategyDialogProps) {
  const channels =
    props.tier.channels.length > 0
      ? props.tier.channels
      : [props.tier.defaultModel]

  const activeStrategyMeta =
    CHANNEL_STRATEGY_LIST.find((s) => s.id === props.strategy) ??
    CHANNEL_STRATEGY_LIST[0]

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent
        className='isolate w-[min(94vw,760px)] gap-4 overflow-hidden border-[var(--v-line2)] bg-[var(--v-card)] p-5 text-[var(--v-text)] shadow-[0_24px_60px_-20px_rgba(14,165,233,0.25)] sm:max-w-3xl sm:p-6'
        style={
          {
            '--pc-flow-color': '#0ea5e9',
            '--pc-flow-duration': '6s',
          } as React.CSSProperties
        }
      >
        <span aria-hidden className='pc-flow-ring' />
        <DialogHeader className='space-y-1.5 text-left'>
          <DialogTitle className='flex items-center gap-2.5 text-base font-semibold'>
            <span className='flex size-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500/15 to-indigo-500/10 text-sky-600 ring-1 ring-sky-500/20 dark:text-sky-300'>
              <GitBranch className='size-4' />
            </span>
            <span>选择渠道</span>
          </DialogTitle>
          <DialogDescription className='text-xs text-[var(--v-muted)]'>
            <span className='font-medium text-[var(--v-text)]'>
              {props.tier.name}
            </span>{' '}
            可按策略自动匹配最优通道，或在下方锁定单条真实渠道。
          </DialogDescription>
        </DialogHeader>

        <div
          role='radiogroup'
          aria-label='渠道策略选项'
          className='grid grid-cols-2 gap-2 sm:grid-cols-4'
        >
          {CHANNEL_STRATEGY_LIST.map((item) => {
            const active = !props.lockedChannel && props.strategy === item.id
            return (
              <button
                key={item.id}
                type='button'
                role='radio'
                aria-checked={active}
                onClick={() => props.onSelectStrategy(item.id)}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold whitespace-nowrap transition ${
                  active
                    ? 'border-sky-500/70 bg-sky-50 text-sky-700 shadow-xs dark:border-sky-400/60 dark:bg-sky-500/15 dark:text-sky-300'
                    : 'border-[var(--v-line2)] bg-[var(--v-band)] text-[var(--v-text2)] hover:border-[var(--v-line3)] hover:bg-[var(--v-hover)]'
                }`}
              >
                {STRATEGY_ICONS[item.id]}
                <span>{item.label}</span>
              </button>
            )
          })}
        </div>

        <div className='flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200/60 bg-gradient-to-r from-sky-50/80 to-transparent px-3.5 py-2.5 text-xs text-[var(--v-muted)] dark:border-sky-400/15 dark:from-sky-500/10'>
          <span className='flex items-center gap-2'>
            <ShieldCheck className='size-3.5 shrink-0 text-sky-500' />
            {props.lockedChannel ? (
              <>
                当前已手动锁定真实渠道：{' '}
                <strong className='font-mono text-[var(--v-text)]'>
                  {props.lockedChannel}
                </strong>
              </>
            ) : (
              <>
                {activeStrategyMeta.hint}（当前匹配：
                <strong className='font-mono font-semibold text-sky-700 dark:text-sky-300'>
                  {props.activeModel}
                </strong>
                ）
              </>
            )}
          </span>
          {props.lockedChannel && (
            <button
              type='button'
              onClick={() => props.onLockChannel(null)}
              className='shrink-0 font-semibold text-sky-600 hover:underline dark:text-sky-400'
            >
              恢复自动策略
            </button>
          )}
        </div>

        {/* Channel Lock Table */}
        <div className='space-y-2'>
          <div className='text-center text-[11px] font-semibold tracking-wide text-[var(--v-dim)] uppercase'>
            锁定渠道（可选）
          </div>

          <div className='max-h-[340px] overflow-auto rounded-xl border border-[var(--v-line)] shadow-[0_2px_12px_-6px_rgba(0,0,0,0.12)]'>
            <table className='w-full border-collapse text-left text-xs'>
              <thead className='sticky top-0 z-10 border-b border-[var(--v-line)] bg-gradient-to-b from-[var(--v-band)] to-[var(--v-band)]/80 text-[11px] font-medium tracking-wide whitespace-nowrap text-[var(--v-muted)] uppercase backdrop-blur-sm'>
                <tr>
                  <th className='px-3 py-2.5 font-medium'>渠道</th>
                  <th className='px-2.5 py-2.5 font-medium'>备注</th>
                  <th className='px-2.5 py-2.5 text-right font-medium'>成功率</th>
                  <th className='px-2.5 py-2.5 text-right font-medium'>耗时</th>
                  <th className='px-2.5 py-2.5 text-right font-medium'>价格</th>
                  <th className='px-3 py-2.5 text-right font-medium'>操作</th>
                </tr>
              </thead>
              <tbody className='divide-y divide-[var(--v-line)]'>
                {channels.map((chId) => {
                  const caps = getVideoModelCapabilities(chId)
                  const clampedSecs = Math.max(
                    caps.minDuration,
                    Math.min(caps.maxDuration, props.durationSeconds)
                  )
                  let chRes = caps.resolutions[0]
                  if (caps.resolutions.includes(props.resolution)) {
                    chRes = props.resolution
                  } else if (caps.resolutions.includes('720p')) {
                    chRes = '720p'
                  }
                  const price = formatStudioModelPrice(
                    chId,
                    props.pricingMap,
                    1,
                    {
                      seconds: clampedSecs,
                      resolution: chRes,
                    }
                  )
                  const perf =
                    props.perfMap[chId] ?? props.perfMap[chId.toLowerCase()]
                  const { upstream, badges } = getChannelRemarks(
                    chId,
                    props.pricingMap
                  )
                  const isLocked = props.lockedChannel === chId
                  const isCurrentAuto =
                    !props.lockedChannel && props.activeModel === chId

                  return (
                    <tr
                      key={chId}
                      className={`transition ${
                        isLocked || isCurrentAuto
                          ? 'bg-sky-500/5 dark:bg-sky-400/10'
                          : 'hover:bg-[var(--v-hover)]'
                      }`}
                    >
                      <td className='px-3 py-2.5 align-middle whitespace-nowrap'>
                        <div className='font-mono text-xs font-semibold text-[var(--v-text)]'>
                          {chId}
                        </div>
                        <div className='text-[10.5px] text-[var(--v-dim)]'>
                          {upstream}
                        </div>
                      </td>

                      <td className='px-2.5 py-2.5 align-middle'>
                        <div className='flex flex-wrap gap-1'>
                          {badges.map((tag) => (
                            <span
                              key={tag}
                              className='rounded-md border border-sky-200/80 bg-sky-50 px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300'
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      </td>

                      <td
                        className={`px-2.5 py-2.5 text-right align-middle font-medium whitespace-nowrap tabular-nums ${formatSuccessRateClass(perf?.success_rate)}`}
                      >
                        {perf && Number.isFinite(perf.success_rate)
                          ? `${perf.success_rate.toFixed(1)}%`
                          : '—'}
                      </td>

                      <td className='px-2.5 py-2.5 text-right align-middle whitespace-nowrap text-[var(--v-muted)] tabular-nums'>
                        {formatLatencyText(perf?.avg_latency_ms)}
                      </td>

                      <td className='px-2.5 py-2.5 text-right align-middle whitespace-nowrap tabular-nums'>
                        <div className='font-semibold text-amber-600 dark:text-amber-400'>
                          {price.unitText || price.badge}
                        </div>
                        {price.estimate && price.isPerSecond && (
                          <div className='text-[10.5px] text-[var(--v-dim)]'>
                            ({clampedSecs}s 合计 {price.estimate})
                          </div>
                        )}
                      </td>

                      <td className='px-3 py-2.5 text-right align-middle whitespace-nowrap'>
                        <button
                          type='button'
                          onClick={() => {
                            if (isLocked) {
                              props.onLockChannel(null)
                            } else {
                              props.onLockChannel(chId)
                              props.onOpenChange(false)
                            }
                          }}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                            isLocked
                              ? 'border-sky-500 bg-gradient-to-b from-sky-400 to-sky-600 text-white shadow-[0_4px_12px_-2px_rgba(14,165,233,0.5)]'
                              : 'border-[var(--v-line2)] bg-[var(--v-field)] text-[var(--v-text)] hover:border-sky-400 hover:bg-sky-500/10 hover:text-sky-600'
                          }`}
                        >
                          {isLocked ? (
                            <>
                              <Lock className='size-3' />
                              <span>已锁</span>
                            </>
                          ) : (
                            <span>选</span>
                          )}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
