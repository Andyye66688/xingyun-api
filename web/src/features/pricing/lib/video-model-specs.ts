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
import type { PricingModel } from '../types'
import { splitBillingExprAndRequestRules } from './billing-expr'
import {
  formatTaskUsageUnitPrice,
  type DynamicPriceOptions,
} from './dynamic-price'
import { getTaskPricingDisplayTiers } from './task-matrix-display'

export interface VideoLimitRow {
  label: string
  value: string
}

export interface VideoModelSpec {
  displayName?: string
  highlightBadge?: string
  modes: string
  resolutions: string
  duration: string
  aspectRatios: string
  refLimits: string
  totalRefLimit?: string
  promptLimit: string
  notes?: string
  limitsTable: VideoLimitRow[]
}

export interface VideoTierChip {
  key: string
  tierLabel: string
  priceText: string
  unitLabel: string
}

export interface CardBillingPrefix {
  label: '按秒' | '按次' | '按Token'
  toneClass: string
}

export const CARD_THEME = {
  按秒: {
    rim: 'border-border/40 hover:border-border/40 shadow-sm',
    ribbon: 'from-sky-400 via-indigo-400 to-cyan-400',
    wash: 'bg-gradient-to-b from-sky-50/80 via-card to-card dark:from-sky-500/12 dark:via-card dark:to-card',
    pricingBox:
      'border-sky-200/85 bg-gradient-to-br from-sky-50/95 via-indigo-50/55 to-blue-50/35 dark:border-sky-400/25 dark:from-sky-500/15 dark:via-indigo-500/10 dark:to-transparent',
    pricingDivider: 'border-sky-200/70 dark:border-sky-400/20',
    priceNum: 'text-sky-600 dark:text-sky-400',
    flow: '#38bdf8',
    flowDuration: '5.5s',
  },
  按次: {
    rim: 'border-border/40 hover:border-border/40 shadow-sm',
    ribbon: 'from-amber-400 via-orange-400 to-rose-400',
    wash: 'bg-gradient-to-b from-amber-50/80 via-card to-card dark:from-amber-500/12 dark:via-card dark:to-card',
    pricingBox:
      'border-amber-200/85 bg-gradient-to-br from-amber-50/95 via-orange-50/55 to-rose-50/30 dark:border-amber-400/25 dark:from-amber-500/15 dark:via-orange-500/10 dark:to-transparent',
    pricingDivider: 'border-amber-200/70 dark:border-amber-400/20',
    priceNum: 'text-amber-600 dark:text-amber-400',
    flow: '#fb923c',
    flowDuration: '6.5s',
  },
  按Token: {
    rim: 'border-border/40 hover:border-border/40 shadow-sm',
    ribbon: 'from-violet-400 via-indigo-400 to-sky-400',
    wash: 'bg-gradient-to-b from-violet-50/80 via-card to-card dark:from-violet-500/12 dark:via-card dark:to-card',
    pricingBox:
      'border-violet-200/85 bg-gradient-to-br from-violet-50/95 via-indigo-50/55 to-purple-50/30 dark:border-violet-400/25 dark:from-violet-500/15 dark:via-indigo-500/10 dark:to-transparent',
    pricingDivider: 'border-violet-200/70 dark:border-violet-400/20',
    priceNum: 'text-violet-600 dark:text-violet-400',
    flow: '#a78bfa',
    flowDuration: '7.5s',
  },
} as const

/**
 * Determine the primary billing unit badge (按秒 / 按次 / 按Token) for cards.
 */
export function resolveCardBillingPrefix(
  model: PricingModel,
  isTokenBased: boolean
): CardBillingPrefix {
  const expr = model.billing_expr || ''
  if (/\bu\(\s*["']seconds["']\s*\)/.test(expr)) {
    return {
      label: '按秒',
      toneClass:
        'border-sky-500/40 bg-sky-500 text-white shadow-sm shadow-sky-500/30 dark:bg-sky-500/90',
    }
  }
  if (
    /\bu\(\s*["'](?:requests|task_count)["']\s*\)/.test(expr) ||
    !isTokenBased
  ) {
    return {
      label: '按次',
      toneClass:
        'border-amber-500/40 bg-amber-500 text-white shadow-sm shadow-amber-500/30 dark:bg-amber-500/90',
    }
  }
  return {
    label: '按Token',
    toneClass:
      'border-violet-500/40 bg-violet-500 text-white shadow-sm shadow-violet-500/30 dark:bg-violet-500/90',
  }
}

type RawVideoSpec = {
  displayName?: string
  highlightBadge?: string
  modes: string
  resolutions: string
  duration: string
  aspectRatios: string
  refLimits: string
  totalRefLimit?: string
  promptLimit: string
  minDuration?: string
  maxDuration?: string
  maxRefImages?: string
  maxRefAudio?: string
  maxRefVideo?: string
  maxRefDuration?: string
  notes?: string
}

const STANDARD_SEEDANCE_RATIOS = '16:9 / 9:16 / 1:1 / 4:3 / 3:4 / 21:9'
const STANDARD_WIDE_RATIOS = '16:9 / 9:16 / 1:1'

const RAW_VIDEO_SPECS: Record<string, RawVideoSpec> = {
  'hseedance-2.5-pro-time': {
    displayName: '按秒旗舰 · Seedance 2.5 Pro',
    highlightBadge: '旗舰',
    modes: '文生视频 / 图生视频 / 首尾帧',
    resolutions: '480p / 720p / 1080p / 2K / 4K',
    duration: '4–30 秒',
    aspectRatios: STANDARD_SEEDANCE_RATIOS,
    refLimits: '首尾帧图片 2 · 音频/视频不另计',
    promptLimit: '15,000 字符',
    minDuration: '4 秒',
    maxDuration: '30 秒',
    maxRefImages: '2 张（首尾帧）',
    notes: '按输出分辨率与秒数分段计费；2K 与 4K 为超清档位。',
  },
  'seedance-2.5': {
    displayName: '按秒 · Seedance 2.5',
    highlightBadge: '热门',
    modes: '文生视频 / 图生视频 / 首尾帧 / 参考生视频',
    resolutions: '480p / 720p / 1080p / 4K',
    duration: '4–30 秒（默认 5 秒）',
    aspectRatios: STANDARD_SEEDANCE_RATIOS,
    refLimits: '图片 30 · 音频 10 · 视频 10',
    totalRefLimit: '50',
    promptLimit: '15,000 字符',
    minDuration: '4 秒',
    maxDuration: '30 秒',
    maxRefImages: '30 张',
    maxRefAudio: '10 段',
    maxRefVideo: '10 段',
    maxRefDuration: '30 秒',
    notes: '输出时长与参考视频时长按对应分辨率同价计费。',
  },
  'seedance-2.5-per-call': {
    displayName: '按次特惠 · Seedance 2.5',
    highlightBadge: '特惠',
    modes: '文生视频 / 图生视频 / 参考生视频',
    resolutions: '480p / 720p（默认 720p）',
    duration: '5–30 秒（同价 🍪 5.5）',
    aspectRatios: STANDARD_SEEDANCE_RATIOS,
    refLimits: '图片 30 · 音频 10 · 视频 10',
    totalRefLimit: '30',
    promptLimit: '15,000 字符',
    minDuration: '5 秒',
    maxDuration: '30 秒',
    maxRefImages: '30 张',
    maxRefAudio: '10 段',
    maxRefVideo: '10 段',
    notes: '单条固定 🍪 5.5 按次结算；适合长片段一次生成。',
  },
  'seedance-2.5-stable': {
    displayName: '稳定按条 · Seedance 2.5',
    highlightBadge: '稳定',
    modes: '文生视频 / 首尾帧 / 参考生视频',
    resolutions: '720p',
    duration: '4–30 秒（固定 🍪 8/条）',
    aspectRatios: STANDARD_SEEDANCE_RATIOS,
    refLimits: '图片 30 · 音频 10 · 视频 10（参考视频 🍪 0.27/s）',
    totalRefLimit: '50',
    promptLimit: '15,000 字符',
    minDuration: '4 秒',
    maxDuration: '30 秒',
    maxRefImages: '30 张',
    maxRefAudio: '10 段',
    maxRefVideo: '10 段',
    maxRefDuration: '30 秒',
    notes: '基础固定 🍪 8/条，附带参考视频时额外按秒计费。',
  },
  'seedance-2.5-flash-official': {
    displayName: '按秒极速 · Seedance 2.5 Flash',
    highlightBadge: '极速',
    modes: '文生视频 / 首尾帧 / 参考生视频',
    resolutions: '720p',
    duration: '4–30 秒（默认 5 秒）',
    aspectRatios: STANDARD_SEEDANCE_RATIOS,
    refLimits: '图片 10 · 视频 5 · 音频 5',
    totalRefLimit: '20',
    promptLimit: '20,000 字符',
    minDuration: '4 秒',
    maxDuration: '30 秒',
    maxRefImages: '10 张',
    maxRefAudio: '5 段',
    maxRefVideo: '5 段',
    notes: '支持更长提示词（20,000 字符），极速低成本按秒计费。',
  },
  'seedance-2.5-flash-per-second': {
    displayName: '极速按秒 · Seedance 2.5 Flash',
    highlightBadge: '特惠',
    modes: '文生视频 / 首尾帧 / 参考生视频',
    resolutions: '720p',
    duration: '4–30 秒',
    aspectRatios: STANDARD_SEEDANCE_RATIOS,
    refLimits: '图片 10 · 视频 5 · 音频 5',
    totalRefLimit: '20',
    promptLimit: '20,000 字符',
    minDuration: '4 秒',
    maxDuration: '30 秒',
    maxRefImages: '10 张',
    maxRefAudio: '5 段',
    maxRefVideo: '5 段',
  },
  'seedance-2.5-per-second': {
    displayName: '按秒特惠 · Seedance 2.5 480p',
    highlightBadge: '特惠',
    modes: '文生视频 / 图生视频 / 参考生视频',
    resolutions: '480p',
    duration: '4–30 秒',
    aspectRatios: STANDARD_SEEDANCE_RATIOS,
    refLimits: '图片 30 · 音频 10 · 视频 10',
    totalRefLimit: '50',
    promptLimit: '15,000 字符',
    minDuration: '4 秒',
    maxDuration: '30 秒',
    maxRefImages: '30 张',
    maxRefAudio: '10 段',
    maxRefVideo: '10 段',
    notes: '480p 高性价比草稿与快速验证通道。',
  },
  'seedance-2.5-pro-token': {
    displayName: '按Token满血 · Seedance 2.5 Pro',
    highlightBadge: '满血',
    modes: '文生视频 / 图生视频 / 首尾帧 / 参考生视频',
    resolutions: '720p / 1080p',
    duration: '4–30 秒',
    aspectRatios: STANDARD_SEEDANCE_RATIOS,
    refLimits: '图片 30 · 音频 10 · 视频 10',
    totalRefLimit: '50',
    promptLimit: '15,000 字符',
    minDuration: '4 秒',
    maxDuration: '30 秒',
    maxRefImages: '30 张',
    maxRefAudio: '10 段',
    maxRefVideo: '10 段',
    notes: '官方满血 Token 计费：720p 🍪 51.03–85.05/M tokens，1080p 🍪 56.50–93.56/M tokens。',
  },
  'seedance-2.5-token': {
    displayName: '按Token满血 · Seedance 2.5',
    highlightBadge: '满血',
    modes: '文生视频 / 图生视频 / 首尾帧 / 参考生视频',
    resolutions: '480p / 720p / 1080p',
    duration: '4–30 秒',
    aspectRatios: STANDARD_SEEDANCE_RATIOS,
    refLimits: '图片 30 · 音频 10 · 视频 10',
    totalRefLimit: '50',
    promptLimit: '15,000 字符',
    minDuration: '4 秒',
    maxDuration: '30 秒',
    maxRefImages: '30 张',
    maxRefAudio: '10 段',
    maxRefVideo: '10 段',
    notes: '官方满血 Token 计费：480p/720p 🍪 56.70–94.50/M，1080p 🍪 44.71–74.84/M。',
  },
  'seedance-2.0-pro-token': {
    displayName: '按Token满血 · Seedance 2.0 Pro',
    highlightBadge: '满血',
    modes: '文生视频 / 图生视频 / 首尾帧 / 参考生视频',
    resolutions: '480p / 720p / 1080p / 4K',
    duration: '4–15 秒',
    aspectRatios: STANDARD_SEEDANCE_RATIOS,
    refLimits: '图片 9 · 视频 3 · 音频 3',
    totalRefLimit: '15',
    promptLimit: '15,000 字符',
    minDuration: '4 秒',
    maxDuration: '15 秒',
  },
  'seedance-2.0-token': {
    displayName: '按Token满血 · Seedance 2.0',
    highlightBadge: '满血',
    modes: '文生视频 / 图生视频 / 首尾帧 / 参考生视频',
    resolutions: '480p / 720p / 1080p / 4K',
    duration: '4–15 秒',
    aspectRatios: STANDARD_SEEDANCE_RATIOS,
    refLimits: '图片 9 · 视频 3 · 音频 3',
    totalRefLimit: '15',
    promptLimit: '15,000 字符',
    minDuration: '4 秒',
    maxDuration: '15 秒',
  },
  'seedance-2.0-fast-token': {
    displayName: '按Token极速 · Seedance 2.0 Fast',
    highlightBadge: '满血',
    modes: '文生视频 / 图生视频 / 首尾帧 / 参考生视频',
    resolutions: '480p / 720p / 1080p',
    duration: '4–15 秒',
    aspectRatios: STANDARD_SEEDANCE_RATIOS,
    refLimits: '图片 9 · 视频 3 · 音频 3',
    totalRefLimit: '15',
    promptLimit: '15,000 字符',
    minDuration: '4 秒',
    maxDuration: '15 秒',
  },
  'seedance-2.0-mini-token': {
    displayName: '按Token轻量 · Seedance 2.0 Mini',
    highlightBadge: '特惠',
    modes: '文生视频 / 图生视频 / 首尾帧 / 参考生视频',
    resolutions: '480p / 720p / 1080p',
    duration: '4–15 秒',
    aspectRatios: STANDARD_SEEDANCE_RATIOS,
    refLimits: '图片 9 · 视频 3 · 音频 3',
    totalRefLimit: '15',
    promptLimit: '15,000 字符',
    minDuration: '4 秒',
    maxDuration: '15 秒',
  },
  'seedance-2.6': {
    displayName: '按秒 · Seedance 2.6',
    highlightBadge: '上新',
    modes: '文生视频 / 图生视频 / 首尾帧 / 参考生视频',
    resolutions: '720p / 1080p / 4K',
    duration: '4–45 秒',
    aspectRatios: STANDARD_SEEDANCE_RATIOS,
    refLimits: '图片 30 · 音频 10 · 视频 10',
    totalRefLimit: '50',
    promptLimit: '15,000 字符',
    minDuration: '4 秒',
    maxDuration: '45 秒',
    maxRefImages: '30 张',
    maxRefAudio: '10 段',
    maxRefVideo: '10 段',
    maxRefDuration: '45 秒',
    notes: '最长支持 45 秒长镜头连贯生成，支持 4K 超清。',
  },
  'seedance-2.6-flash': {
    displayName: '按秒 · Seedance 2.6 Flash',
    highlightBadge: '上新',
    modes: '文生视频 / 首尾帧 / 参考生视频',
    resolutions: '720p / 1080p',
    duration: '4–45 秒',
    aspectRatios: STANDARD_SEEDANCE_RATIOS,
    refLimits: '图片 10 · 视频 5 · 音频 5',
    totalRefLimit: '20',
    promptLimit: '20,000 字符',
    minDuration: '4 秒',
    maxDuration: '45 秒',
    maxRefImages: '10 张',
    maxRefAudio: '5 段',
    maxRefVideo: '5 段',
    notes: 'Seedance 2.6 高速按秒通道，兼顾 45 秒长时长与低单价。',
  },
  'seedance-2.6-flash-per-call': {
    displayName: '按条特惠 · Seedance 2.6 Flash',
    highlightBadge: '上新',
    modes: '文生视频 / 首尾帧 / 参考生视频',
    resolutions: '720p',
    duration: '4–45 秒',
    aspectRatios: STANDARD_SEEDANCE_RATIOS,
    refLimits: '图片 10 · 视频 5 · 音频 5',
    totalRefLimit: '20',
    promptLimit: '20,000 字符',
    minDuration: '4 秒',
    maxDuration: '45 秒',
    maxRefImages: '10 张',
    maxRefAudio: '5 段',
    maxRefVideo: '5 段',
    notes: '单条固定按次结算，支持 4–45 秒。',
  },
  'seedance-2.0-stable': {
    displayName: '稳定按次 · Seedance 2.0',
    highlightBadge: '经典',
    modes: '文生视频 / 首尾帧 / 参考生视频',
    resolutions: '720p',
    duration: '5–15 秒',
    aspectRatios: STANDARD_SEEDANCE_RATIOS,
    refLimits: '图片 9 · 视频 3 · 音频 3',
    totalRefLimit: '15',
    promptLimit: '15,000 字符',
    minDuration: '5 秒',
    maxDuration: '15 秒',
    maxRefImages: '9 张',
    maxRefAudio: '3 段',
    maxRefVideo: '3 段',
  },
  'seedance-2.0-fast-stable': {
    displayName: '极速按次 · Seedance 2.0 Fast',
    highlightBadge: '经典',
    modes: '文生视频 / 首尾帧 / 参考生视频',
    resolutions: '480p / 720p',
    duration: '4–15 秒',
    aspectRatios: STANDARD_SEEDANCE_RATIOS,
    refLimits: '图片 9 · 视频 3 · 音频 3',
    totalRefLimit: '15',
    promptLimit: '15,000 字符',
    minDuration: '4 秒',
    maxDuration: '15 秒',
    maxRefImages: '9 张',
    maxRefAudio: '3 段',
    maxRefVideo: '3 段',
  },
  'seedance-2.0-per-call': {
    displayName: '按次特惠 · Seedance 2.0',
    highlightBadge: '特惠',
    modes: '文生视频 / 首尾帧 / 参考生视频',
    resolutions: '720p',
    duration: '5–15 秒',
    aspectRatios: STANDARD_SEEDANCE_RATIOS,
    refLimits: '图片 9 · 视频 3 · 音频 3',
    totalRefLimit: '15',
    promptLimit: '15,000 字符',
    minDuration: '5 秒',
    maxDuration: '15 秒',
    maxRefImages: '9 张',
    maxRefAudio: '3 段',
    maxRefVideo: '3 段',
  },
  happywan: {
    displayName: '按秒特惠 · HappyWan',
    highlightBadge: '上新',
    modes: '文生视频 / 首尾帧 / 参考有声视频',
    resolutions: '480p / 720p / 1080p',
    duration: '4–45 秒',
    aspectRatios: STANDARD_WIDE_RATIOS,
    refLimits: '参考视频 1 · 音频同步',
    promptLimit: '8,000 字符',
    minDuration: '4 秒',
    maxDuration: '45 秒',
    maxRefVideo: '1 段',
  },
  'happywan-stable-2': {
    displayName: '按秒特惠2 · HappyWan',
    highlightBadge: '稳定',
    modes: '文生视频 / 首尾帧 / 参考有声视频',
    resolutions: '480p / 720p / 1080p',
    duration: '4–45 秒',
    aspectRatios: STANDARD_WIDE_RATIOS,
    refLimits: '参考视频 1 · 音频同步',
    promptLimit: '8,000 字符',
    minDuration: '4 秒',
    maxDuration: '45 秒',
    maxRefVideo: '1 段',
  },
  'happywan-per-video-2': {
    displayName: '按条特惠2 · HappyWan',
    highlightBadge: '特惠',
    modes: '文生视频 / 首尾帧 / 参考生视频',
    resolutions: '480p / 720p / 1080p',
    duration: '20–45 秒',
    aspectRatios: STANDARD_WIDE_RATIOS,
    refLimits: '参考视频 + 音频同价',
    promptLimit: '8,000 字符',
    minDuration: '20 秒',
    maxDuration: '45 秒',
    notes: '长片段按条包干计费，适合 20 秒以上成片。',
  },
  'happywan-prime-per-video': {
    displayName: '按条精选 · HappyWan Prime',
    highlightBadge: '上新',
    modes: '文生视频 / 首尾帧 / 参考有声视频',
    resolutions: '480p / 720p / 1080p',
    duration: '4–45 秒',
    aspectRatios: STANDARD_WIDE_RATIOS,
    refLimits: '首尾帧 + 参考素材同价',
    promptLimit: '8,000 字符',
    minDuration: '4 秒',
    maxDuration: '45 秒',
  },
  'wan3.0-video-N': {
    displayName: '按条 · Wan 3.0',
    highlightBadge: '稳定',
    modes: '文生视频 / 图生视频 / 首尾帧',
    resolutions: '480p / 720p / 1080p',
    duration: '2–30 秒',
    aspectRatios: STANDARD_WIDE_RATIOS,
    refLimits: '首尾帧图片 2 · 音频驱动',
    promptLimit: '8,000 字符',
    minDuration: '2 秒',
    maxDuration: '30 秒',
    maxRefImages: '2 张',
  },
  'wan3.0-video-deal': {
    displayName: '按条特惠 · Wan 3.0',
    highlightBadge: '特惠',
    modes: '文生视频 / 图生视频 / 首尾帧',
    resolutions: '480p / 720p / 1080p',
    duration: '2–30 秒',
    aspectRatios: STANDARD_WIDE_RATIOS,
    refLimits: '首尾帧图片 2',
    promptLimit: '8,000 字符',
    minDuration: '2 秒',
    maxDuration: '30 秒',
    maxRefImages: '2 张',
  },
  'wan3.0-video-official-key': {
    displayName: '按秒 · Wan 3.0 高速版',
    highlightBadge: '稳定',
    modes: '文生视频 / 图生视频 / 首尾帧',
    resolutions: '480p / 720p / 1080p',
    duration: '2–30 秒',
    aspectRatios: STANDARD_WIDE_RATIOS,
    refLimits: '首尾帧图片 2 · 原生语音',
    promptLimit: '8,000 字符',
    minDuration: '2 秒',
    maxDuration: '30 秒',
    maxRefImages: '2 张',
  },
  'kling-4.0': {
    displayName: '可灵 Kling 4.0',
    highlightBadge: '旗舰',
    modes: '文生视频 / 图生视频 / 多模态参考',
    resolutions: '720p / 1080p',
    duration: '4–30 秒',
    aspectRatios: STANDARD_WIDE_RATIOS,
    refLimits: '图片 10 · 视频 5 · 支持声音',
    totalRefLimit: '15',
    promptLimit: '2,500 字符',
    minDuration: '4 秒',
    maxDuration: '30 秒',
    maxRefImages: '10 张',
    maxRefVideo: '5 段',
  },
  'kling-4.0-flash': {
    displayName: '可灵 Kling 4.0 Flash',
    highlightBadge: '极速',
    modes: '文生视频 / 图生视频（有声）',
    resolutions: '720p / 1080p',
    duration: '5 / 10 / 11 秒',
    aspectRatios: STANDARD_WIDE_RATIOS,
    refLimits: '图片 2（首尾帧）',
    promptLimit: '2,500 字符',
    minDuration: '5 秒',
    maxDuration: '11 秒',
    maxRefImages: '2 张',
  },
  'kling-4.0-per-video': {
    displayName: '按次特惠 · Kling 4.0',
    highlightBadge: '特惠',
    modes: '文生视频 / 图生视频 / 首尾帧',
    resolutions: '720p / 1080p',
    duration: '5 / 6 秒（固定按次）',
    aspectRatios: STANDARD_WIDE_RATIOS,
    refLimits: '图片 2（首尾帧）',
    promptLimit: '2,500 字符',
    minDuration: '5 秒',
    maxDuration: '6 秒',
    maxRefImages: '2 张',
  },
  'kling-4.5': {
    displayName: '可灵 Kling 4.5',
    highlightBadge: '上新',
    modes: '文生视频 / 图生视频 / 首尾帧',
    resolutions: '480p / 1080p',
    duration: '4–45 秒',
    aspectRatios: STANDARD_WIDE_RATIOS,
    refLimits: '图片 2（首尾帧）· 含声音选项',
    promptLimit: '2,500 字符',
    minDuration: '4 秒',
    maxDuration: '45 秒',
    maxRefImages: '2 张',
  },
  'kling-3.0': {
    displayName: '可灵 Kling 3.0',
    highlightBadge: '经典',
    modes: '文生视频 / 图生视频',
    resolutions: '720p / 1080p',
    duration: '10 秒（静音标准）',
    aspectRatios: STANDARD_WIDE_RATIOS,
    refLimits: '图片 2（首尾帧）',
    promptLimit: '2,500 字符',
    minDuration: '10 秒',
    maxDuration: '10 秒',
    maxRefImages: '2 张',
  },
  'kling-2.6': {
    displayName: '可灵 Kling 2.6',
    highlightBadge: '特惠',
    modes: '文生视频 / 图生视频',
    resolutions: '720p / 1080p',
    duration: '5 / 10 秒（静音标准）',
    aspectRatios: STANDARD_WIDE_RATIOS,
    refLimits: '图片 2（首尾帧）',
    promptLimit: '2,500 字符',
    minDuration: '5 秒',
    maxDuration: '10 秒',
    maxRefImages: '2 张',
  },
  'MAGI-2-per-second': {
    displayName: '按秒 · MAGI-2',
    highlightBadge: '1080p',
    modes: '文生视频 / 图生视频 / 多模态参考',
    resolutions: '1080p',
    duration: '4–30 秒',
    aspectRatios: STANDARD_WIDE_RATIOS,
    refLimits: '参考媒体最多 20 个（含音频同步）',
    totalRefLimit: '20',
    promptLimit: '10,000 字符',
    minDuration: '4 秒',
    maxDuration: '30 秒',
  },
  'MAGI-2-per-second-deal': {
    displayName: '按秒特惠 · MAGI-2',
    highlightBadge: '特惠',
    modes: '文生视频 / 图生视频 / 多模态参考',
    resolutions: '1080p',
    duration: '4–18 秒',
    aspectRatios: STANDARD_WIDE_RATIOS,
    refLimits: '参考媒体最多 10 个',
    totalRefLimit: '10',
    promptLimit: '10,000 字符',
    minDuration: '4 秒',
    maxDuration: '18 秒',
  },
  'MiniMax H3': {
    displayName: '海螺 MiniMax H3',
    highlightBadge: '热门',
    modes: '文生视频 / 图生视频 / 主体参考',
    resolutions: '480p / 768p / 1080p',
    duration: '4–15 秒',
    aspectRatios: STANDARD_WIDE_RATIOS,
    refLimits: '首尾帧 2 或 1–3 张主体参考图',
    totalRefLimit: '3',
    promptLimit: '10,000 字符',
    minDuration: '4 秒',
    maxDuration: '15 秒',
    maxRefImages: '3 张',
  },
  'minimax-h3-per-video': {
    displayName: '按条 · MiniMax H3',
    highlightBadge: '1440p',
    modes: '文生视频 / 图生视频 / 主体参考',
    resolutions: '480p / 768p / 1440p',
    duration: '4–15 秒（按条包干）',
    aspectRatios: STANDARD_WIDE_RATIOS,
    refLimits: '首尾帧 2 或 1–3 张主体参考图',
    totalRefLimit: '3',
    promptLimit: '10,000 字符',
    minDuration: '4 秒',
    maxDuration: '15 秒',
    maxRefImages: '3 张',
  },
  'minimax-h3-pro': {
    displayName: '海螺 MiniMax H3 Pro',
    highlightBadge: '长镜头',
    modes: '文生视频 / 图生视频 / 主体参考',
    resolutions: '480p / 768p',
    duration: '4–30 秒',
    aspectRatios: STANDARD_WIDE_RATIOS,
    refLimits: '首尾帧 2 或 1–3 张主体参考图',
    totalRefLimit: '3',
    promptLimit: '10,000 字符',
    minDuration: '4 秒',
    maxDuration: '30 秒',
    maxRefImages: '3 张',
  },
  'pixverse-v7': {
    displayName: 'PixVerse V7',
    highlightBadge: '上新',
    modes: '文生视频 / 图生视频 / 特效运镜',
    resolutions: '480p / 720p / 1080p / 2K',
    duration: '4–15 秒',
    aspectRatios: STANDARD_WIDE_RATIOS,
    refLimits: '参考视频与输出同价',
    promptLimit: '8,000 字符',
    minDuration: '4 秒',
    maxDuration: '15 秒',
  },
  'muse-video': {
    displayName: 'Muse Video',
    highlightBadge: '60s',
    modes: '文生视频 / 图生视频 / 参考生成',
    resolutions: '720p / 1080p',
    duration: '1–60 秒',
    aspectRatios: STANDARD_WIDE_RATIOS,
    refLimits: '支持音视频多模态融合参考',
    promptLimit: '10,000 字符',
    minDuration: '1 秒',
    maxDuration: '60 秒',
  },
  'muse-video-v2': {
    displayName: 'Muse Video V2',
    highlightBadge: '上新',
    modes: '文生视频 / 图生视频 / 音画同步',
    resolutions: '720p / 1080p',
    duration: '5–30 秒',
    aspectRatios: STANDARD_WIDE_RATIOS,
    refLimits: '支持参考图与音视频同步驱动',
    promptLimit: '10,000 字符',
    minDuration: '5 秒',
    maxDuration: '30 秒',
  },
  'video-upscale-4k': {
    displayName: '4K 视频超分增强',
    highlightBadge: '工具',
    modes: '视频 4K 超分与画质增强',
    resolutions: '最高 4K 输出',
    duration: '最长 40 秒 / 单文件 150MB',
    aspectRatios: '保持源视频比例',
    refLimits: '支持 MP4 / MOV / WebM',
    promptLimit: '无需提示词',
    maxDuration: '40 秒',
  },
}

const VIDEO_SPECS_LOWER = new Map<string, RawVideoSpec>(
  Object.entries(RAW_VIDEO_SPECS).map(([key, spec]) => [
    key.toLowerCase(),
    spec,
  ])
)

function buildLimitsTable(spec: RawVideoSpec): VideoLimitRow[] {
  const rows: VideoLimitRow[] = [
    { label: '生成模式', value: spec.modes },
    { label: '支持分辨率', value: spec.resolutions },
    { label: '视频时长范围', value: spec.duration },
  ]
  if (spec.minDuration) {
    rows.push({ label: '最短时长', value: spec.minDuration })
  }
  if (spec.maxDuration) {
    rows.push({ label: '最长时长', value: spec.maxDuration })
  }
  rows.push({ label: '画面比例', value: spec.aspectRatios })
  if (spec.maxRefImages) {
    rows.push({ label: '参考图片上限', value: spec.maxRefImages })
  }
  if (spec.maxRefAudio) {
    rows.push({ label: '参考音频上限', value: spec.maxRefAudio })
  }
  if (spec.maxRefVideo) {
    rows.push({ label: '参考视频上限', value: spec.maxRefVideo })
  }
  if (spec.totalRefLimit) {
    rows.push({ label: '参考素材总数上限', value: spec.totalRefLimit })
  }
  if (spec.maxRefDuration) {
    rows.push({ label: '参考视频时长上限', value: spec.maxRefDuration })
  }
  rows.push({ label: '提示词上限', value: spec.promptLimit })
  return rows
}

/**
 * Resolve structured video specification metadata for domestic video models.
 * Returns null for non-video models so generic chat/embedding cards stay unchanged.
 */
export function resolveVideoModelSpecs(
  model: PricingModel
): VideoModelSpec | null {
  const raw = VIDEO_SPECS_LOWER.get(model.model_name.trim().toLowerCase())
  if (!raw) return null
  return {
    displayName: raw.displayName,
    highlightBadge: raw.highlightBadge,
    modes: raw.modes,
    resolutions: raw.resolutions,
    duration: raw.duration,
    aspectRatios: raw.aspectRatios,
    refLimits: raw.refLimits,
    totalRefLimit: raw.totalRefLimit,
    promptLimit: raw.promptLimit,
    notes: raw.notes,
    limitsTable: buildLimitsTable(raw),
  }
}

function formatTierUnitSuffix(field: string): string {
  switch (field) {
    case 'seconds':
    case 'ref_seconds':
    case 'reference_seconds':
      return '/秒'
    case 'requests':
    case 'task_count':
      return '/条'
    case 'megapixels':
      return '/MP'
    default:
      return ''
  }
}

/**
 * Extract compact per-tier rate pills (e.g. 480p ¥0.82/秒, 720p ¥1.60/秒)
 * for multi-tier video models directly from the active pricing expression.
 */
export function resolveVideoTierChips(
  model: PricingModel,
  options: DynamicPriceOptions
): VideoTierChip[] {
  if (!model.billing_usage_schema || model.billing_mode !== 'tiered_expr') {
    return []
  }
  const { billingExpr } = splitBillingExprAndRequestRules(
    model.billing_expr || ''
  )
  const tiers = getTaskPricingDisplayTiers(billingExpr, model.billing_usage_schema)
  if (tiers.length <= 1) return []

  const seenLabels = new Set<string>()
  const chips: VideoTierChip[] = []

  for (const tier of tiers) {
    const primaryField =
      ['seconds', 'requests', 'task_count'].find(
        (field) => field in tier.unitPrices
      ) ?? Object.keys(tier.unitPrices)[0]
    if (!primaryField) continue

    const rawPrice = Number(tier.unitPrices[primaryField])
    if (!Number.isFinite(rawPrice) || rawPrice < 0) continue

    const conditionLabel =
      tier.conditions
        .map((c) => c.value)
        .filter(Boolean)
        .join(' · ') || tier.label
    if (!conditionLabel || seenLabels.has(conditionLabel)) continue
    seenLabels.add(conditionLabel)

    chips.push({
      key: `${conditionLabel}-${primaryField}`,
      tierLabel: conditionLabel,
      priceText: formatTaskUsageUnitPrice(rawPrice, options),
      unitLabel: formatTierUnitSuffix(primaryField),
    })
    if (chips.length >= 6) break
  }

  return chips.length > 1 ? chips : []
}
