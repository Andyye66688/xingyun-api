/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.
*/
import { formatStudioModelPrice } from '@/features/media-studio/curated'
import type { PerfModelSummary } from '@/features/performance-metrics/types'
import type { PricingModel } from '@/features/pricing/types'

export type VideoGenMode = 'txt2vid' | 'img2vid' | 'first_last' | 'omni'

export const VIDEO_GEN_MODE_OPTIONS: {
  value: VideoGenMode
  label: string
  hint: string
}[] = [
  {
    value: 'txt2vid',
    label: '文生视频',
    hint: '纯文字描述画面主体、动作与镜头运镜',
  },
  {
    value: 'img2vid',
    label: '图生视频',
    hint: '上传单张参考首帧图生成连贯动态视频',
  },
  {
    value: 'first_last',
    label: '首尾帧',
    hint: '上传「首帧」+「尾帧」，精准控制起止过渡',
  },
  {
    value: 'omni',
    label: '全能参考',
    hint: '参考生视频 · 支持多张参考图（@图1 @图2）与主体一致性生成',
  },
]

export interface VideoModelCapabilities {
  minDuration: number
  maxDuration: number
  durationTicks: readonly string[]
  resolutions: readonly string[]
  modes: readonly VideoGenMode[]
}

/**
 * Return supported duration ticks, resolutions, and modes for a specific video channel ID.
 */
export function getVideoModelCapabilities(
  modelId: string
): VideoModelCapabilities {
  const m = modelId.toLowerCase().trim()
  if (m === 'seedance-2.6') {
    return {
      minDuration: 4,
      maxDuration: 45,
      durationTicks: ['4', '5', '10', '15', '30', '45'],
      resolutions: ['720p', '1080p', '4k'],
      modes: ['txt2vid', 'img2vid', 'first_last', 'omni'],
    }
  }
  if (m === 'seedance-2.6-flash') {
    return {
      minDuration: 4,
      maxDuration: 45,
      durationTicks: ['4', '5', '10', '15', '30', '45'],
      resolutions: ['720p', '1080p'],
      modes: ['txt2vid', 'img2vid', 'first_last', 'omni'],
    }
  }
  if (m === 'seedance-2.6-flash-per-call') {
    return {
      minDuration: 4,
      maxDuration: 45,
      durationTicks: ['4', '5', '10', '15', '30', '45'],
      resolutions: ['720p'],
      modes: ['txt2vid', 'img2vid', 'first_last', 'omni'],
    }
  }
  if (m === 'seedance-2.5-per-call') {
    return {
      minDuration: 5,
      maxDuration: 30,
      durationTicks: ['5', '10', '15', '20', '30'],
      resolutions: ['480p', '720p'],
      modes: ['txt2vid', 'img2vid', 'first_last', 'omni'],
    }
  }
  if (m === 'seedance-2.5-stable') {
    return {
      minDuration: 4,
      maxDuration: 30,
      durationTicks: ['4', '5', '10', '15', '20', '30'],
      resolutions: ['720p'],
      modes: ['txt2vid', 'img2vid', 'first_last', 'omni'],
    }
  }
  if (m === 'seedance-2.5-per-second') {
    return {
      minDuration: 4,
      maxDuration: 30,
      durationTicks: ['4', '5', '10', '15', '20', '30'],
      resolutions: ['480p'],
      modes: ['txt2vid', 'img2vid', 'first_last', 'omni'],
    }
  }
  if (m.startsWith('seedance-2.5-flash')) {
    return {
      minDuration: 4,
      maxDuration: 30,
      durationTicks: ['4', '5', '10', '15', '20', '30'],
      resolutions: ['720p'],
      modes: ['txt2vid', 'img2vid', 'first_last', 'omni'],
    }
  }
  if (m === 'hseedance-2.5-pro-time') {
    return {
      minDuration: 4,
      maxDuration: 30,
      durationTicks: ['4', '5', '10', '15', '20', '30'],
      resolutions: ['480p', '720p', '1080p', '2k', '4k'],
      modes: ['txt2vid', 'img2vid', 'first_last', 'omni'],
    }
  }
  if (m === 'mhseedance-2.5-time') {
    return {
      minDuration: 4,
      maxDuration: 30,
      durationTicks: ['4', '5', '10', '15', '20', '30'],
      resolutions: ['480p', '720p', '1080p'],
      modes: ['txt2vid', 'img2vid', 'first_last', 'omni'],
    }
  }
  if (m === 'seedance-2.5-pro-token') {
    return {
      minDuration: 4,
      maxDuration: 30,
      durationTicks: ['4', '5', '10', '15', '20', '30'],
      resolutions: ['720p', '1080p'],
      modes: ['txt2vid', 'img2vid', 'first_last', 'omni'],
    }
  }
  if (m === 'seedance-2.5-token') {
    return {
      minDuration: 4,
      maxDuration: 30,
      durationTicks: ['4', '5', '10', '15', '20', '30'],
      resolutions: ['480p', '720p', '1080p'],
      modes: ['txt2vid', 'img2vid', 'first_last', 'omni'],
    }
  }
  if (m.startsWith('seedance-2.5')) {
    return {
      minDuration: 4,
      maxDuration: 30,
      durationTicks: ['4', '5', '10', '15', '20', '30'],
      resolutions: ['480p', '720p', '1080p', '4k'],
      modes: ['txt2vid', 'img2vid', 'first_last', 'omni'],
    }
  }
  if (m === 'seedance-2.0-pro-token' || m === 'seedance-2.0-token') {
    return {
      minDuration: 4,
      maxDuration: 15,
      durationTicks: ['4', '5', '8', '10', '12', '15'],
      resolutions: ['480p', '720p', '1080p', '4k'],
      modes: ['txt2vid', 'img2vid', 'first_last', 'omni'],
    }
  }
  if (m === 'seedance-2.0-fast-token' || m === 'seedance-2.0-mini-token') {
    return {
      minDuration: 4,
      maxDuration: 15,
      durationTicks: ['4', '5', '8', '10', '12', '15'],
      resolutions: ['480p', '720p', '1080p'],
      modes: ['txt2vid', 'img2vid', 'first_last', 'omni'],
    }
  }
  if (m === 'seedance-2.0-per-call' || m === 'seedance-2.0-stable') {
    return {
      minDuration: 5,
      maxDuration: 15,
      durationTicks: ['5', '8', '10', '12', '15'],
      resolutions: ['720p'],
      modes: ['txt2vid', 'img2vid', 'first_last', 'omni'],
    }
  }
  if (m.startsWith('seedance-2.0-mini') || m.startsWith('seedance-2.0-fast')) {
    return {
      minDuration: 4,
      maxDuration: 15,
      durationTicks: ['4', '5', '8', '10', '12', '15'],
      resolutions: ['480p', '720p'],
      modes: ['txt2vid', 'img2vid', 'first_last', 'omni'],
    }
  }
  if (m.startsWith('seedance-2.0')) {
    return {
      minDuration: 4,
      maxDuration: 15,
      durationTicks: ['4', '5', '8', '10', '12', '15'],
      resolutions: ['480p', '720p', '1080p', '4k'],
      modes: ['txt2vid', 'img2vid', 'first_last', 'omni'],
    }
  }
  if (m === 'happywan-per-video-2') {
    return {
      minDuration: 20,
      maxDuration: 45,
      durationTicks: ['20', '25', '30', '40', '45'],
      resolutions: ['480p', '720p', '1080p'],
      modes: ['txt2vid', 'img2vid', 'first_last', 'omni'],
    }
  }
  if (m.includes('happywan')) {
    return {
      minDuration: 4,
      maxDuration: 45,
      durationTicks: ['4', '5', '10', '15', '30', '45'],
      resolutions: ['480p', '720p', '1080p'],
      modes: ['txt2vid', 'img2vid', 'first_last', 'omni'],
    }
  }
  if (m === 'kling-4.5') {
    return {
      minDuration: 4,
      maxDuration: 45,
      durationTicks: ['4', '5', '10', '15', '30', '45'],
      resolutions: ['480p', '1080p'],
      modes: ['txt2vid', 'img2vid', 'first_last'],
    }
  }
  if (m === 'kling-4.0-per-video') {
    return {
      minDuration: 5,
      maxDuration: 6,
      durationTicks: ['5', '6'],
      resolutions: ['720p', '1080p'],
      modes: ['txt2vid', 'img2vid', 'first_last'],
    }
  }
  if (m === 'kling-4.0-flash') {
    return {
      minDuration: 5,
      maxDuration: 11,
      durationTicks: ['5', '10', '11'],
      resolutions: ['720p', '1080p'],
      modes: ['txt2vid', 'img2vid'],
    }
  }
  if (m === 'kling-3.0') {
    return {
      minDuration: 10,
      maxDuration: 10,
      durationTicks: ['10'],
      resolutions: ['720p', '1080p'],
      modes: ['txt2vid', 'img2vid', 'first_last'],
    }
  }
  if (m === 'kling-2.6') {
    return {
      minDuration: 5,
      maxDuration: 10,
      durationTicks: ['5', '10'],
      resolutions: ['720p', '1080p'],
      modes: ['txt2vid', 'img2vid', 'first_last'],
    }
  }
  if (m.includes('kling')) {
    return {
      minDuration: 4,
      maxDuration: 30,
      durationTicks: ['4', '5', '10', '15', '30'],
      resolutions: ['720p', '1080p'],
      modes: ['txt2vid', 'img2vid', 'first_last', 'omni'],
    }
  }
  if (m.includes('wan')) {
    return {
      minDuration: 2,
      maxDuration: 30,
      durationTicks: ['2', '5', '10', '15', '30'],
      resolutions: ['480p', '720p', '1080p'],
      modes: ['txt2vid', 'img2vid', 'first_last'],
    }
  }
  if (m === 'magi-2-per-second-deal') {
    return {
      minDuration: 4,
      maxDuration: 18,
      durationTicks: ['4', '5', '10', '15', '18'],
      resolutions: ['1080p'],
      modes: ['txt2vid', 'img2vid', 'omni'],
    }
  }
  if (m.includes('magi')) {
    return {
      minDuration: 4,
      maxDuration: 30,
      durationTicks: ['4', '5', '10', '15', '30'],
      resolutions: ['1080p'],
      modes: ['txt2vid', 'img2vid', 'omni'],
    }
  }
  if (m === 'minimax-h3-pro') {
    return {
      minDuration: 4,
      maxDuration: 30,
      durationTicks: ['4', '5', '10', '15', '30'],
      resolutions: ['480p', '768p'],
      modes: ['txt2vid', 'img2vid', 'first_last', 'omni'],
    }
  }
  if (m === 'minimax-h3-per-video') {
    return {
      minDuration: 4,
      maxDuration: 15,
      durationTicks: ['4', '5', '8', '10', '15'],
      resolutions: ['480p', '768p', '1440p'],
      modes: ['txt2vid', 'img2vid', 'first_last', 'omni'],
    }
  }
  if (m.includes('minimax') || m.includes('hailuo')) {
    return {
      minDuration: 4,
      maxDuration: 15,
      durationTicks: ['4', '5', '8', '10', '15'],
      resolutions: ['480p', '768p', '1080p'],
      modes: ['txt2vid', 'img2vid', 'first_last', 'omni'],
    }
  }
  if (m.includes('pixverse')) {
    return {
      minDuration: 4,
      maxDuration: 15,
      durationTicks: ['4', '5', '8', '10', '15'],
      resolutions: ['480p', '720p', '1080p', '2k'],
      modes: ['txt2vid', 'img2vid'],
    }
  }
  if (m === 'muse-video-v2') {
    return {
      minDuration: 5,
      maxDuration: 30,
      durationTicks: ['5', '10', '15', '30'],
      resolutions: ['720p', '1080p'],
      modes: ['txt2vid', 'img2vid', 'omni'],
    }
  }
  if (m.includes('muse-video')) {
    return {
      minDuration: 1,
      maxDuration: 60,
      durationTicks: ['5', '10', '15', '30', '60'],
      resolutions: ['720p', '1080p'],
      modes: ['txt2vid', 'img2vid', 'omni'],
    }
  }
  return {
    minDuration: 4,
    maxDuration: 30,
    durationTicks: ['4', '5', '10', '15', '30'],
    resolutions: ['480p', '720p', '1080p'],
    modes: ['txt2vid', 'img2vid'],
  }
}

export type ChannelStrategyMode = 'stable' | 'price' | 'speed' | 'quality'

export const CHANNEL_STRATEGY_LIST: {
  id: ChannelStrategyMode
  label: string
  hint: string
}[] = [
  {
    id: 'stable',
    label: '稳定优先',
    hint: '优先挑选近 24h 成功率高、稳健可靠的直连通道',
  },
  {
    id: 'price',
    label: '价格优先',
    hint: '按当前时长与清晰度自动选价格更低的经济通道',
  },
  {
    id: 'speed',
    label: '速度优先',
    hint: '优先平均返回耗时更短、响应更快的极速通道',
  },
  {
    id: 'quality',
    label: '质量优先',
    hint: '优先支持 4K / 2K / 1080P 原生高规格输出通道',
  },
]

export interface VideoTierConfig {
  id: string
  name: string
  desc: string
  tag: string
  defaultModel: string
  channels: readonly string[]
  isSpecialTier?: boolean
  matches: (lowerId: string) => boolean
}

export const VIDEO_TIER_MODELS: VideoTierConfig[] = [
  {
    id: 'seedance-2.5-sec',
    name: 'Seedance 2.5 · 按秒',
    desc: '按秒实时计费 · 含标准直连 / Pro 2K-4K / 经济线 · 4~30s',
    tag: '2.5按秒',
    defaultModel: 'seedance-2.5',
    channels: [
      'seedance-2.5',
      'hseedance-2.5-pro-time',
      'seedance-2.5-per-second',
    ],
    matches: (m) =>
      (m.includes('seedance-2.5') ||
        m.includes('hseedance-2.5') ||
        m.includes('mhseedance-2.5')) &&
      !m.includes('flash') &&
      !m.includes('per-call') &&
      !m.includes('stable') &&
      !m.endsWith('-token'),
  },
  {
    id: 'seedance-2.5-call',
    name: 'Seedance 2.5 · 特价按次',
    desc: '按次特惠一口价 · 5~30s 同价出片 · 支持 480P / 720P',
    tag: '2.5按次',
    isSpecialTier: true,
    defaultModel: 'seedance-2.5-per-call',
    channels: ['seedance-2.5-per-call', 'seedance-2.5-stable'],
    matches: (m) =>
      m.includes('seedance-2.5') &&
      !m.includes('flash') &&
      (m.includes('per-call') || m.includes('stable')),
  },
  {
    id: 'seedance-2.5-token',
    name: 'Seedance 2.5',
    desc: '2.5 满血按量 · Pro / 标准双线 · 480P~1080P · 4~30s',
    tag: '2.5',
    defaultModel: 'seedance-2.5-pro-token',
    channels: ['seedance-2.5-pro-token', 'seedance-2.5-token'],
    matches: (m) => m.includes('seedance-2.5') && m.endsWith('-token'),
  },
  {
    id: 'seedance-2.5-flash',
    name: 'Seedance 2.5 Flash',
    desc: '2.5 Flash 极速按秒 · 官方 / 极速双线 · 720P · 4~30s',
    tag: '2.5 Flash',
    defaultModel: 'seedance-2.5-flash-per-second',
    channels: [
      'seedance-2.5-flash-per-second',
      'seedance-2.5-flash-official',
    ],
    matches: (m) => m.includes('seedance-2.5-flash'),
  },
  {
    id: 'seedance-2.6-sec',
    name: 'Seedance 2.6 · 按秒',
    desc: '新一代 2.6 按秒旗舰 · 支持 720P / 1080P / 4K · 4~45s',
    tag: '2.6按秒',
    defaultModel: 'seedance-2.6',
    channels: ['seedance-2.6'],
    matches: (m) =>
      m.includes('seedance-2.6') &&
      !m.includes('flash') &&
      !m.includes('per-call'),
  },
  {
    id: 'seedance-2.6-flash-sec',
    name: 'Seedance 2.6 Flash · 按秒',
    desc: '2.6 Flash 极速按秒 · 支持 720P / 1080P · 4~45s',
    tag: '2.6 Flash按秒',
    defaultModel: 'seedance-2.6-flash',
    channels: ['seedance-2.6-flash'],
    matches: (m) =>
      m.includes('seedance-2.6-flash') && !m.includes('per-call'),
  },
  {
    id: 'seedance-2.6-flash-call',
    name: 'Seedance 2.6 Flash · 特价按次',
    desc: '2.6 Flash 特价按次 · 4~45s 同价 · 720P 高清',
    tag: '2.6 Flash按次',
    isSpecialTier: true,
    defaultModel: 'seedance-2.6-flash-per-call',
    channels: ['seedance-2.6-flash-per-call'],
    matches: (m) => m.includes('seedance-2.6-flash') && m.includes('per-call'),
  },
  {
    id: 'seedance-2.0-call',
    name: 'Seedance 2.0 · 特价按次',
    desc: '经典 2.0 按次 / 稳定一口价 · 多镜头连贯 · 720P · 5~15s',
    tag: '2.0按次',
    isSpecialTier: true,
    defaultModel: 'seedance-2.0-per-call',
    channels: ['seedance-2.0-per-call', 'seedance-2.0-stable'],
    matches: (m) =>
      (m.includes('seedance-2.0') || m === 'seedance-2.0') &&
      !m.includes('fast') &&
      !m.includes('mini') &&
      !m.endsWith('-token'),
  },
  {
    id: 'seedance-2.0-token',
    name: 'Seedance 2.0 · 按Token',
    desc: '2.0 按 Token 计费 · Pro / 标准双通道 · 480P~4K · 4~15s',
    tag: '2.0 Token',
    defaultModel: 'seedance-2.0-pro-token',
    channels: ['seedance-2.0-pro-token', 'seedance-2.0-token'],
    matches: (m) =>
      m.includes('seedance-2.0') &&
      m.endsWith('-token') &&
      !m.includes('fast') &&
      !m.includes('mini'),
  },
  {
    id: 'seedance-2.0-fast',
    name: 'Seedance 2.0 Fast',
    desc: '2.0 Fast 极速版 · 含按次特惠与按 Token 双通道 · 4~15s',
    tag: '2.0 Fast',
    defaultModel: 'seedance-2.0-fast-stable',
    channels: ['seedance-2.0-fast-stable', 'seedance-2.0-fast-token'],
    matches: (m) => m.includes('seedance-2.0-fast'),
  },
  {
    id: 'seedance-2.0-mini',
    name: 'Seedance 2.0 Mini',
    desc: '2.0 Mini 轻量特惠 · 按 Token 计费 · 480P~1080P · 4~15s',
    tag: '2.0 Mini',
    defaultModel: 'seedance-2.0-mini-token',
    channels: ['seedance-2.0-mini-token'],
    matches: (m) => m.includes('seedance-2.0-mini'),
  },
  {
    id: 'happywan',
    name: 'HappyWan',
    desc: '通义 HappyWan 原生有声视频引擎 · 按秒 / 按次多通道 · 4~45s',
    tag: '45s有声',
    defaultModel: 'happywan',
    channels: [
      'happywan',
      'happywan-stable-2',
      'happywan-per-video-2',
      'happywan-prime-per-video',
    ],
    matches: (m) => m.includes('happywan'),
  },
  {
    id: 'kling',
    name: '可灵 Kling',
    desc: '快手可灵 4.5 / 4.0 / 3.0 / 2.6 · 电影物理规律与首尾帧',
    tag: '可灵',
    defaultModel: 'kling-4.5',
    channels: [
      'kling-4.5',
      'kling-4.0',
      'kling-4.0-flash',
      'kling-4.0-per-video',
      'kling-3.0',
      'kling-2.6',
    ],
    matches: (m) => m.includes('kling'),
  },
  {
    id: 'wan-3.0',
    name: 'Wan 3.0',
    desc: '阿里通义万相 3.0 · 官方按秒 / N 线 / 特惠按次多通道',
    tag: 'Wan 3.0',
    defaultModel: 'wan3.0-video-official-key',
    channels: [
      'wan3.0-video-official-key',
      'wan3.0-video-N',
      'wan3.0-video-deal',
    ],
    matches: (m) => m.includes('wan') && !m.includes('happywan'),
  },
  {
    id: 'magi-2',
    name: 'MAGI-2',
    desc: '自回归可控视频大模型 · 原生 1080P 超长镜头续写',
    tag: '1080P',
    defaultModel: 'MAGI-2-per-second',
    channels: ['MAGI-2-per-second', 'MAGI-2-per-second-deal'],
    matches: (m) => m.includes('magi'),
  },
  {
    id: 'minimax-h3',
    name: 'MiniMax H3',
    desc: '海螺 MiniMax H3 · 电影航拍大动态与主体锁定 · 480P / 768P / 1440P',
    tag: '海螺 H3',
    defaultModel: 'MiniMax H3',
    channels: ['MiniMax H3', 'minimax-h3-pro', 'minimax-h3-per-video'],
    matches: (m) => m.includes('minimax') || m.includes('hailuo'),
  },
  {
    id: 'pixverse',
    name: 'PixVerse V7',
    desc: 'PixVerse V7 · 480P / 720P / 1080P / 2K 创意视频生成',
    tag: 'PixVerse',
    defaultModel: 'pixverse-v7',
    channels: ['pixverse-v7'],
    matches: (m) => m.includes('pixverse'),
  },
  {
    id: 'muse',
    name: 'Muse Video',
    desc: 'Muse Video V2 / 标准版 · 最长 60s 写实运动生成',
    tag: 'Muse',
    defaultModel: 'muse-video-v2',
    channels: ['muse-video-v2', 'muse-video'],
    matches: (m) => m.includes('muse'),
  },
  {
    id: 'video-upscale',
    name: '视频超分 4K',
    desc: 'Video Upscale 4K · 视频清晰度超分增强',
    tag: '超分 4K',
    defaultModel: 'video-upscale-4k',
    channels: ['video-upscale-4k'],
    matches: (m) => m.includes('upscale'),
  },
]

const OPTIONAL_DYNAMIC_TIERS: VideoTierConfig[] = [
  {
    id: 'sora',
    name: 'Sora',
    desc: 'OpenAI Sora 视频生成通道',
    tag: 'Sora',
    defaultModel: 'sora-2',
    channels: [],
    matches: (m) => m.includes('sora'),
  },
  {
    id: 'veo',
    name: 'Veo',
    desc: 'Google Veo 视频生成通道',
    tag: 'Veo',
    defaultModel: 'veo-3',
    channels: [],
    matches: (m) => m.includes('veo'),
  },
  {
    id: 'runway',
    name: 'Runway',
    desc: 'Runway 视频生成通道',
    tag: 'Runway',
    defaultModel: 'runway',
    channels: [],
    matches: (m) => m.includes('runway'),
  },
]

/**
 * Merge newly enabled video channels into their matching billing tier without duplicating.
 */
export function mergeDynamicVideoTiers(
  userModels: readonly string[],
  pricingMap: Record<string, PricingModel>,
  matchKeywords: readonly string[],
  excludeKeywords: readonly string[]
): VideoTierConfig[] {
  const excluded = excludeKeywords.map((k) => k.toLowerCase())
  const isVideoCandidate = (id: string) => {
    const lower = id.toLowerCase().trim()
    if (!lower || excluded.some((k) => lower.includes(k))) return false
    const eps =
      pricingMap[id]?.supported_endpoint_types ??
      pricingMap[lower]?.supported_endpoint_types
    if (eps?.includes('openai-video')) return true
    return matchKeywords.some((kw) => lower.includes(kw))
  }

  const extraCandidates = new Set<string>()
  for (const id of userModels) {
    if (isVideoCandidate(id)) extraCandidates.add(id)
  }
  for (const id of Object.keys(pricingMap)) {
    if (isVideoCandidate(id)) extraCandidates.add(id)
  }

  const merged = VIDEO_TIER_MODELS.map((tier) => {
    const seen = new Set(tier.channels.map((c) => c.toLowerCase()))
    const channels = [...tier.channels]
    for (const candidate of extraCandidates) {
      const lower = candidate.toLowerCase()
      if (tier.matches(lower) && !seen.has(lower)) {
        seen.add(lower)
        channels.push(candidate)
      }
    }
    return { ...tier, channels }
  })

  for (const optTier of OPTIONAL_DYNAMIC_TIERS) {
    const matched: string[] = []
    for (const candidate of extraCandidates) {
      if (optTier.matches(candidate.toLowerCase())) {
        matched.push(candidate)
      }
    }
    if (matched.length > 0) {
      merged.push({
        ...optTier,
        defaultModel: matched[0],
        channels: matched,
      })
    }
  }

  return merged
}

/**
 * Find the tier owning a specific channel ID.
 */
export function resolveTierForModel(
  modelId: string,
  tiers: readonly VideoTierConfig[]
): VideoTierConfig {
  const lower = modelId.toLowerCase().trim()
  return (
    tiers.find(
      (t) =>
        t.channels.some((c) => c.toLowerCase() === lower) || t.matches(lower)
    ) ?? tiers[0]
  )
}

/**
 * Normalize legacy model IDs to current tier defaults.
 */
export function normalizeInitialVideoModel(raw?: string): string {
  const trimmed = (raw || '').trim()
  if (
    !trimmed ||
    trimmed === 'seedance-2.5-vip' ||
    trimmed === 'seedance-2.5-special'
  ) {
    return 'seedance-2.5'
  }
  if (trimmed === 'seedance-2.0') {
    return 'seedance-2.0-per-call'
  }
  if (trimmed === 'wan-3.0') {
    return 'wan3.0-video-official-key'
  }
  if (trimmed === 'kling-v4.0') {
    return 'kling-4.0'
  }
  if (trimmed === 'magi-2') {
    return 'MAGI-2-per-second'
  }
  if (trimmed === 'minimax-h3') {
    return 'MiniMax H3'
  }
  return trimmed
}

/**
 * Return concise remark chips describing channel billing and feature support.
 */
export function getChannelRemarks(
  channelId: string,
  pricingMap: Record<string, PricingModel>
): { upstream: string; badges: string[] } {
  const caps = getVideoModelCapabilities(channelId)
  const info = pricingMap[channelId] || pricingMap[channelId.toLowerCase()]
  const lower = channelId.toLowerCase()
  const badges: string[] = []

  const isToken = info?.quota_type === 0 || lower.endsWith('-token')
  const isPerSecond =
    info?.billing_mode === 'tiered_expr' &&
    Boolean(info.billing_expr) &&
    /\bu\(\s*["']seconds["']\s*\)/.test(info.billing_expr || '')

  let upstream = '直连主线'
  if (isToken) {
    upstream = '官方满血直连'
    badges.push('按Token')
  } else if (
    lower === 'hseedance-2.5-pro-time' ||
    lower === 'seedance-2.5' ||
    lower.includes('stable')
  ) {
    upstream = '双线智能直连'
  }

  if (!isToken) {
    if (
      isPerSecond ||
      lower.includes('per-second') ||
      lower.includes('pro-time') ||
      lower.includes('-time')
    ) {
      badges.push('按秒')
    } else {
      badges.push('按次同价')
    }
  }

  if (caps.resolutions.includes('4k')) {
    badges.push('4K超清')
  } else if (caps.resolutions.includes('2k') || caps.resolutions.includes('1440p')) {
    badges.push('2K超清')
  } else if (caps.resolutions.includes('1080p')) {
    badges.push('1080P')
  } else {
    const topRes = caps.resolutions.at(-1)
    if (topRes) {
      badges.push(topRes.toUpperCase())
    }
  }

  if (caps.modes.includes('omni')) {
    badges.push('全能参考')
  }
  if (lower.includes('flash') || lower.includes('fast')) {
    badges.push('极速')
  }

  return { upstream, badges }
}

function getResolutionScore(resolutions: readonly string[]): number {
  if (resolutions.includes('4k')) return 400
  if (resolutions.includes('2k') || resolutions.includes('1440p')) return 300
  if (resolutions.includes('1080p')) return 200
  if (resolutions.includes('768p') || resolutions.includes('720p')) return 100
  return 50
}

/**
 * Automatically pick the optimal channel within a tier given the active routing strategy.
 */
export function pickChannelByStrategy(params: {
  tier: VideoTierConfig
  strategy: ChannelStrategyMode
  pricingMap: Record<string, PricingModel>
  perfMap: Record<string, PerfModelSummary>
  durationSeconds: number
  resolution: string
}): string {
  const {
    tier,
    strategy,
    pricingMap,
    perfMap,
    durationSeconds,
    resolution,
  } = params
  const channels =
    tier.channels.length > 0 ? tier.channels : [tier.defaultModel]
  if (channels.length === 1) return channels[0]

  const evaluated = channels.map((chId, index) => {
    const caps = getVideoModelCapabilities(chId)
    const clampedSecs = Math.max(
      caps.minDuration,
      Math.min(caps.maxDuration, durationSeconds)
    )
    let chRes = caps.resolutions[0]
    if (caps.resolutions.includes(resolution)) {
      chRes = resolution
    } else if (caps.resolutions.includes('720p')) {
      chRes = '720p'
    }
    const priceInfo = formatStudioModelPrice(chId, pricingMap, 1, {
      seconds: clampedSecs,
      resolution: chRes,
    })
    const perf = perfMap[chId] ?? perfMap[chId.toLowerCase()]
    const isFastHint =
      chId.toLowerCase().includes('flash') ||
      chId.toLowerCase().includes('fast')
    return {
      chId,
      index,
      successRate:
        perf && Number.isFinite(perf.success_rate) ? perf.success_rate : -1,
      latencyMs:
        perf && Number.isFinite(perf.avg_latency_ms) && perf.avg_latency_ms > 0
          ? perf.avg_latency_ms
          : Number.POSITIVE_INFINITY,
      totalUsd: priceInfo.totalUsd ?? Number.POSITIVE_INFINITY,
      qualityScore: getResolutionScore(caps.resolutions),
      isFastHint,
    }
  })

  const sorted = [...evaluated].sort((a, b) => {
    if (strategy === 'stable') {
      if (a.successRate !== b.successRate) return b.successRate - a.successRate
      return a.index - b.index
    }
    if (strategy === 'price') {
      if (a.totalUsd !== b.totalUsd) return a.totalUsd - b.totalUsd
      return a.index - b.index
    }
    if (strategy === 'speed') {
      if (a.latencyMs !== b.latencyMs) return a.latencyMs - b.latencyMs
      if (a.isFastHint !== b.isFastHint) return a.isFastHint ? -1 : 1
      return a.index - b.index
    }
    // quality
    if (a.qualityScore !== b.qualityScore) {
      return b.qualityScore - a.qualityScore
    }
    if (a.chId.includes('pro') && !b.chId.includes('pro')) return -1
    if (!a.chId.includes('pro') && b.chId.includes('pro')) return 1
    return a.index - b.index
  })

  return sorted[0]?.chId ?? tier.defaultModel
}
