/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.
*/
import { evaluateBillingExpression } from '@/features/pricing/lib/billing-expression/runtime'
import type { PricingModel } from '@/features/pricing/types'
import { formatBillingCurrencyFromUSD } from '@/lib/currency'

export interface StudioEngineBadge {
  name: string
  logo: string
  invertInDark?: boolean
}

export interface HeroReelSlide {
  img: string
  thumb: string
  left: string
  width: string
  pos: string
  mobilePos: string
  title: string
  meta: string
}

export interface HomeShowcaseTile {
  img: string
  cat: string
  title: string
  kind: 'video' | 'image'
  target: '/video-studio' | '/image-studio'
  size?: 'feature' | 'tall' | 'wide'
  model: string
  aspect: string
  duration?: string
  prompt: string
}

export interface StudioChapter {
  no: string
  to: '/video-studio' | '/image-studio' | '/playground' | '/pricing'
  img: string
  wide?: boolean
  eyebrow: string
  title: string
  desc: string
  tags: string[]
}

export interface CuratedImageSample {
  title: string
  model: string
  aspect: string
  badge: string
  img: string
  prompt: string
}

export interface CuratedVideoSample {
  title: string
  model: string
  dur: string
  aspect: string
  cam: string
  img: string
  prompt: string
}

export const STUDIO_ENGINES: StudioEngineBadge[] = [
  { name: 'Seedance 2.5', logo: '/studio-assets/logos/jimeng-color.svg' },
  { name: 'HappyWan 45s', logo: '/studio-assets/logos/alibabacloud-color.svg' },
  { name: 'Kling 4.0', logo: '/studio-assets/logos/kling-color.svg' },
  { name: 'Midjourney V9', logo: '/studio-assets/logos/midjourney.svg', invertInDark: true },
  { name: 'Nano Banana 3', logo: '/studio-assets/logos/nano-banana.svg' },
  { name: 'Seedream 5.5', logo: '/studio-assets/logos/bytedance-color.svg' },
  { name: 'GPT-Image', logo: '/studio-assets/logos/openai.svg', invertInDark: true },
  { name: 'MiniMax H3', logo: '/studio-assets/logos/minimax-color.svg' },
  { name: 'Qwen', logo: '/studio-assets/logos/qwen-color.svg' },
  { name: 'Claude', logo: '/studio-assets/logos/claude-color.svg' },
  { name: 'DeepSeek', logo: '/studio-assets/logos/deepseek-color.svg' },
]

export function resolveModelLogo(modelId: string): {
  src: string
  mono?: boolean
} {
  const m = modelId.toLowerCase()
  if (m.includes('kling')) {
    return { src: '/studio-assets/logos/kling-color.svg' }
  }
  if (m.includes('seedance') || m.includes('jimeng')) {
    return { src: '/studio-assets/logos/jimeng-color.svg' }
  }
  if (
    m.includes('seedream') ||
    m.includes('doubao') ||
    m.includes('bytedance')
  ) {
    return { src: '/studio-assets/logos/bytedance-color.svg' }
  }
  if (
    m.includes('happywan') ||
    m.includes('wan') ||
    m.includes('qwen') ||
    m.includes('ali')
  ) {
    return { src: '/studio-assets/logos/alibabacloud-color.svg' }
  }
  if (m.includes('minimax') || m.includes('hailuo')) {
    return { src: '/studio-assets/logos/minimax-color.svg' }
  }
  if (m.includes('magi')) {
    return { src: '/studio-assets/logos/magi-color.svg' }
  }
  if (m.includes('midjourney') || m.includes('mj')) {
    return { src: '/studio-assets/logos/midjourney.svg', mono: true }
  }
  if (
    m.includes('nano') ||
    m.includes('gemini') ||
    m.includes('imagen') ||
    m.includes('veo')
  ) {
    return { src: '/studio-assets/logos/nano-banana.svg' }
  }
  if (m.includes('flux')) {
    return { src: '/studio-assets/logos/flux.svg' }
  }
  if (m.includes('runway')) {
    return { src: '/studio-assets/logos/runway.svg' }
  }
  if (m.includes('deepseek')) {
    return { src: '/studio-assets/logos/deepseek-color.svg' }
  }
  if (m.includes('claude')) {
    return { src: '/studio-assets/logos/claude-color.svg' }
  }
  if (m.includes('zhipu') || m.includes('glm')) {
    return { src: '/studio-assets/logos/zhipu-color.svg' }
  }
  if (m.includes('kimi')) {
    return { src: '/studio-assets/logos/kimi-color.svg' }
  }
  if (
    m.includes('gpt') ||
    m.includes('openai') ||
    m.includes('sora') ||
    m.includes('dall')
  ) {
    return { src: '/studio-assets/logos/openai.svg', mono: true }
  }
  return { src: '/logo.svg?v=20261218c' }
}

function resolveVideoDurationTier(secs: number): string {
  if (secs <= 10) return '1-10s'
  if (secs <= 20) return '11-20s'
  if (secs <= 30) return '21-30s'
  if (secs <= 40) return '31-40s'
  if (secs <= 50) return '41-50s'
  return '51-60s'
}

export interface StudioPriceSummary {
  badge: string
  estimate: string | null
  unitText: string | null
  totalUsd: number | null
  isPerSecond: boolean
  isToken: boolean
}

export function formatStudioModelPrice(
  modelId: string,
  pricingMap: Record<string, PricingModel>,
  multiplier = 1,
  usageContext?: { seconds?: number; resolution?: string }
): StudioPriceSummary {
  const info = pricingMap[modelId] || pricingMap[modelId.toLowerCase()]
  if (!info) {
    return {
      badge: '随平台渠道定价',
      estimate: null,
      unitText: null,
      totalUsd: null,
      isPerSecond: false,
      isToken: false,
    }
  }
  if (info.billing_mode === 'tiered_expr' && info.billing_expr) {
    const secs = Math.max(1, Number(usageContext?.seconds) || 5)
    const res = (usageContext?.resolution || '720p').toLowerCase()
    const durationTier = resolveVideoDurationTier(secs)
    const baseUsage = {
      seconds: secs,
      resolution: res,
      resolution_tier: res === '480p' ? '480p' : '768p',
      duration_tier: durationTier,
      requests: 1,
      task_count: 1,
      ref_seconds: 0,
      reference_seconds: 0,
    }
    const evaluated = evaluateBillingExpression(info.billing_expr, {
      usage: baseUsage,
    })
    if (evaluated.status === 'success') {
      const totalUsd = evaluated.cost * Math.max(1, multiplier)
      const totalFormatted = formatBillingCurrencyFromUSD(totalUsd, {
        digitsSmall: 3,
        digitsLarge: 2,
      })
      const perSecondExpr = /\bu\(\s*["']seconds["']\s*\)/.test(
        info.billing_expr
      )
      if (perSecondExpr) {
        const unitEval = evaluateBillingExpression(info.billing_expr, {
          usage: { ...baseUsage, seconds: 1 },
        })
        if (unitEval.status === 'success') {
          const unitFormatted = formatBillingCurrencyFromUSD(unitEval.cost, {
            digitsSmall: 3,
            digitsLarge: 2,
          })
          return {
            badge: `${unitFormatted} / 秒 · 预估 ${totalFormatted}`,
            estimate: totalFormatted,
            unitText: `${unitFormatted}/秒`,
            totalUsd,
            isPerSecond: true,
            isToken: false,
          }
        }
      }
      return {
        badge: `${totalFormatted} / 次`,
        estimate: totalFormatted,
        unitText: `${totalFormatted}/次`,
        totalUsd,
        isPerSecond: false,
        isToken: false,
      }
    }
  }
  if (info.quota_type === 1 && typeof info.model_price === 'number') {
    const unitUsd = info.model_price
    const totalUsd = unitUsd * Math.max(1, multiplier)
    const unitFormatted = formatBillingCurrencyFromUSD(unitUsd, {
      digitsSmall: 3,
      digitsLarge: 2,
    })
    const totalFormatted = formatBillingCurrencyFromUSD(totalUsd, {
      digitsSmall: 3,
      digitsLarge: 2,
    })
    return {
      badge: `${unitFormatted} / 次`,
      estimate: totalFormatted,
      unitText: `${unitFormatted}/次`,
      totalUsd,
      isPerSecond: false,
      isToken: false,
    }
  }
  if (typeof info.model_ratio === 'number' && info.model_ratio > 0) {
    if (usageContext?.seconds != null) {
      const secs = Math.max(1, Number(usageContext.seconds) || 5)
      const res = (usageContext.resolution || '720p').toLowerCase()
      const TOKENS_PER_SEC: Record<string, number> = {
        '480p': 10_800,
        '720p': 24_300,
        '768p': 26_000,
        '1080p': 48_600,
        '1440p': 68_000,
        '2k': 68_000,
        '4k': 97_200,
      }
      const tokensPerSec = TOKENS_PER_SEC[res] ?? 24_300
      const pricePer1M = info.model_ratio * 2
      const unitUsd = (tokensPerSec / 1_000_000) * pricePer1M
      const totalUsd = unitUsd * secs * Math.max(1, multiplier)
      const unitFormatted = formatBillingCurrencyFromUSD(unitUsd, {
        digitsSmall: 3,
        digitsLarge: 2,
      })
      const totalFormatted = formatBillingCurrencyFromUSD(totalUsd, {
        digitsSmall: 3,
        digitsLarge: 2,
      })
      return {
        badge: `~${unitFormatted} / 秒 · 预估 ${totalFormatted} (按Token)`,
        estimate: `~${totalFormatted}`,
        unitText: `~${unitFormatted}/秒`,
        totalUsd,
        isPerSecond: true,
        isToken: true,
      }
    }
    return {
      badge: `倍率 ${info.model_ratio}x · 按量`,
      estimate: null,
      unitText: `${info.model_ratio}x 倍率`,
      totalUsd: null,
      isPerSecond: false,
      isToken: true,
    }
  }
  return {
    badge: '按平台费率',
    estimate: null,
    unitText: null,
    totalUsd: null,
    isPerSecond: false,
    isToken: false,
  }
}

export const HERO_REEL: HeroReelSlide[] = [
  {
    img: '/studio-assets/showcase/mj-neon-hypercar.jpg',
    thumb: '/studio-assets/showcase/mj-neon-hypercar-thumb.jpg',
    left: '24%',
    width: '86%',
    pos: '0% 62%',
    mobilePos: '70% 60%',
    title: '霓虹雨巷 · 黑曜超跑',
    meta: 'Midjourney V9 · 赛博夜景',
  },
  {
    img: '/studio-assets/showcase/mj-gold-goddess.jpg',
    thumb: '/studio-assets/showcase/mj-gold-goddess-thumb.jpg',
    left: '34%',
    width: '66%',
    pos: '50% 18%',
    mobilePos: '56% 20%',
    title: '金缕神妃 · 星火长发',
    meta: 'Midjourney V9 · 东方神话',
  },
  {
    img: '/studio-assets/showcase/mj-xianxia-silver.jpg',
    thumb: '/studio-assets/showcase/mj-xianxia-silver-thumb.jpg',
    left: '34%',
    width: '66%',
    pos: '50% 12%',
    mobilePos: '60% 18%',
    title: '银霜仙衣 · 古刹风起',
    meta: 'Midjourney V9 · 国风人像',
  },
  {
    img: '/studio-assets/showcase/mj-rain-superbike.jpg',
    thumb: '/studio-assets/showcase/mj-rain-superbike-thumb.jpg',
    left: '30%',
    width: '74%',
    pos: '50% 80%',
    mobilePos: '50% 70%',
    title: '夜雨旧街 · 暗影机车',
    meta: 'Midjourney V9 · 35mm 胶片',
  },
  {
    img: '/studio-assets/showcase/mj-moon-immortal.jpg',
    thumb: '/studio-assets/showcase/mj-moon-immortal-thumb.jpg',
    left: '34%',
    width: '66%',
    pos: '50% 15%',
    mobilePos: '46% 18%',
    title: '月下白衣 · 云海飞仙',
    meta: 'Midjourney V9 · 国风仙侠',
  },
  {
    img: '/studio-assets/showcase/mj-ruin-chains.jpg',
    thumb: '/studio-assets/showcase/mj-ruin-chains-thumb.jpg',
    left: '34%',
    width: '66%',
    pos: '50% 6%',
    mobilePos: '50% 10%',
    title: '金链素衣 · 废城独立',
    meta: 'Midjourney V9 · 战损国风',
  },
  {
    img: '/studio-assets/showcase/mj-char-sheet.jpg',
    thumb: '/studio-assets/showcase/mj-char-sheet-thumb.jpg',
    left: '30%',
    width: '76%',
    pos: '0% 45%',
    mobilePos: '22% 40%',
    title: '绯红礼裙 · 角色三视图',
    meta: 'Midjourney V9 · 角色设定',
  },
]

export const HOME_SHOWCASE_TILES: HomeShowcaseTile[] = [
  {
    img: '/studio-assets/showcase/hf-orbital.jpg',
    cat: '科幻长镜',
    title: '近地轨道太空漫步长镜',
    kind: 'video',
    target: '/video-studio',
    size: 'feature',
    model: 'seedance-2.5-stable',
    aspect: '16:9',
    duration: '10',
    prompt: '深黑宇航服宇航员在巨型钛合金轨道空间站外缓缓飘浮，太阳轮廓光划过面罩，背后地球大气泛起幽蓝弧光，IMAX 摄影长镜',
  },
  {
    img: '/studio-assets/showcase/hf-perfume.jpg',
    cat: '商业 TVC',
    title: '黑水银高定香水大片',
    kind: 'video',
    target: '/video-studio',
    size: 'tall',
    model: 'kling-v4.0',
    aspect: '9:16',
    duration: '5',
    prompt: '雕塑感熏黑玻璃香水瓶矗立在暗黑液态水银涟漪中央，金琥珀逆光穿透细密雾气缓慢扫过瓶身棱面，顶级奢侈品商业广告',
  },
  {
    img: '/studio-assets/showcase/hf-watch-macro.jpg',
    cat: '奢品微距',
    title: '陀飞轮机芯运转特写',
    kind: 'video',
    target: '/video-studio',
    model: 'magi-2',
    aspect: '16:9',
    duration: '5',
    prompt: '极端微距推进至镂空钛金属陀飞轮腕表擒纵机构，精密齿轮高速稳定运转，冰蓝与暖金高光沿蓝宝石表圈流转',
  },
  {
    img: '/studio-assets/showcase/hf-arch.jpg',
    cat: '极简建筑',
    title: '荒漠暮色极简建筑展馆',
    kind: 'image',
    target: '/image-studio',
    model: 'midjourney-v9',
    aspect: '16:9',
    prompt: '蓝调时刻荒漠火山峡谷中的暗黑粗野主义混凝土玻璃建筑，温暖琥珀室内光倒映于镜面无边黑水池，建筑摄影杂志大片',
  },
  {
    img: '/studio-assets/showcase/hf-chrome.jpg',
    cat: '液态金属',
    title: '悬浮液态铬 360° 环绕',
    kind: 'video',
    target: '/video-studio',
    model: 'minimax-h3',
    aspect: '16:9',
    duration: '6',
    prompt: '纯黑极简美术馆空间中悬浮的液态水银与烟熏虹彩玻璃动态雕塑缓缓变形旋转，焦散银光流动，8K 概念视觉',
  },
  {
    img: '/studio-assets/showcase/hf-botanical.jpg',
    cat: '艺术装置',
    title: '暗夜水晶兰温室',
    kind: 'image',
    target: '/image-studio',
    model: 'midjourney-v8.2',
    aspect: '4:3',
    prompt: '暗黑黑曜石玻璃温室内绽放的半透明荧光水晶兰，银色薄雾与月光体积光束，博物馆级静物艺术摄影',
  },
  {
    img: '/studio-assets/showcase/hf-superbike.jpg',
    cat: '赛博街头',
    title: '新东京雨巷电摩微距',
    kind: 'video',
    target: '/video-studio',
    model: 'kling-v4.0',
    aspect: '16:9',
    duration: '5',
    prompt: '蒸汽弥漫的雨夜新东京霓虹暗巷，哑光黑未来电动超跑摩托引擎微震，青绿光影在湿滑地面流淌，35mm 电影推镜',
  },
  {
    img: '/studio-assets/showcase/hf-watch.jpg',
    cat: '腕表主视觉',
    title: '镂空钛金属陀飞轮腕表',
    kind: 'image',
    target: '/image-studio',
    model: 'seedream-5.5',
    aspect: '16:9',
    prompt: '镂空拉丝钛金属机械陀飞轮腕表置于湿润黑火山玄武岩之上，蓝宝石镜面折射冰蓝与暖金高光，瑞士高级制表微距摄影',
  },
  {
    img: '/studio-assets/showcase/hf-ancient-inn.jpg',
    cat: '国风场景',
    title: '古风客栈 · 云纹回廊',
    kind: 'image',
    target: '/image-studio',
    size: 'wide',
    model: 'midjourney-v9',
    aspect: '16:9',
    prompt: '古风客栈二楼回廊，黑金描云纹立柱、雕花木窗与红木栏杆，晨雾中的飞檐楼阁，斜射暖光照亮木地板，电影级场景设定',
  },
  {
    img: '/studio-assets/showcase/hf-xianxia-white.jpg',
    cat: '国风仙侠',
    title: '仙侠白衣 · 鲛绡锁链',
    kind: 'image',
    target: '/image-studio',
    size: 'tall',
    model: 'midjourney-v9',
    aspect: '3:4',
    prompt: '破碎仙山之巅的白衣仙侠女子，半透明鲛绡纱衣随风翻飞，金色锁链缠绕，冷银逆光与镜头光斑，次世代写实质感',
  },
  {
    img: '/studio-assets/showcase/hf-muscle-garage.jpg',
    cat: '机械美学',
    title: '废弃车间复古肌肉车',
    kind: 'image',
    target: '/image-studio',
    model: 'seedream-5.5',
    aspect: '16:9',
    prompt: '废弃钢构厂房改装车间里的复古美式肌肉车，锈蚀芥末黄车身与外露进气，顶棚丁达尔体积光，35mm 电影广角',
  },
  {
    img: '/studio-assets/showcase/hf-dew-macro.jpg',
    cat: '人像微距',
    title: '指尖露珠 · 唯美微距',
    kind: 'image',
    target: '/image-studio',
    model: 'nano-banana-3',
    aspect: '16:9',
    prompt: '晴空下少女指尖轻托带露水的嫩叶，极致微距与浅景深，水珠折射阳光形成光斑，清透日系胶片感',
  },
  {
    img: '/studio-assets/showcase/hf-cafe-golden.jpg',
    cat: '商业空间',
    title: '黄昏街角极简咖啡馆',
    kind: 'image',
    target: '/image-studio',
    model: 'midjourney-v9',
    aspect: '16:9',
    prompt: '黄昏街角的极简灰泥咖啡馆，大落地窗映出吧台与暖色吊灯，户外遮阳伞与长影，柯达 Portra 胶片色调',
  },
  {
    img: '/studio-assets/showcase/hf-char-sheet.jpg',
    cat: '角色设定',
    title: '影视角色设定三视图',
    kind: 'image',
    target: '/image-studio',
    model: 'seedream-5.5',
    aspect: '16:9',
    prompt: '影视角色设定三视图：戴玳瑁框眼镜的东亚男性，灰色亚麻衬衫与深色休闲裤，左侧近景肖像 + 正背面全身站姿，棚拍布光',
  },
]

export const STUDIO_CHAPTERS: StudioChapter[] = [
  {
    no: '01',
    to: '/video-studio',
    img: '/studio-assets/showcase/hf-wuxia.jpg',
    wide: true,
    eyebrow: 'AI VIDEO DIRECTOR',
    title: '一句话，直出电影级镜头',
    desc: '原生对接 Seedance 2.5、HappyWan、可灵 Kling 4.0、Wan 3.0、MAGI-2、MiniMax H3 与 Sora / Veo，文生与首帧参考一站完成。',
    tags: ['文生 & 图生视频', '3D 滚轮调时长', '画幅自由切换', '实时任务轮询'],
  },
  {
    no: '02',
    to: '/image-studio',
    img: '/studio-assets/showcase/hf-perfume.jpg',
    eyebrow: 'AI VISUAL STUDIO',
    title: '商业视觉大片一键直出',
    desc: '支持 Seedream 5.5、Nano Banana 3 / Pro、Midjourney V9 / Niji 6 与 GPT-Image 2.6，支持垫图改绘与一键转视频。',
    tags: ['高清无水印', '垫图改绘', '样片做同款'],
  },
  {
    no: '03',
    to: '/playground',
    img: '/studio-assets/showcase/hf-orbital.jpg',
    eyebrow: 'MODEL PLAYGROUND',
    title: '多协议大模型即时对话调试',
    desc: 'OpenAI Chat、Claude Messages、Gemini Native 同台实测，流式响应、思维链与多模态消息即时比对。',
    tags: ['SSE 流式', '多协议调试', '思维链预览'],
  },
  {
    no: '04',
    to: '/pricing',
    img: '/studio-assets/showcase/hf-hypercar.jpg',
    eyebrow: 'MODEL CATALOG',
    title: '统一计费与全渠道模型广场',
    desc: '一个 API 密钥打通全站文本、生图、音频与视频模型，透明按量计费与费率倍率一目了然。',
    tags: ['统一余额', '模型费率检索', '多渠道调度'],
  },
]

export const CURATED_IMAGE_GALLERY: CuratedImageSample[] = [
  {
    title: '液态铬银先锋高定肖像',
    model: 'nano-banana-3',
    aspect: '3:4',
    badge: 'Nano Banana 3 · 4K',
    img: '/studio-assets/showcase/hf-couture.jpg',
    prompt: '先锋高定时尚杂志人像，东亚模特身着雕塑感液态铬银肩甲与垂坠黑丝绸，暗黑棚拍强烈轮廓光，哈苏中画幅胶片颗粒',
  },
  {
    title: '黑曜石水银高定香水大片',
    model: 'seedream-5.5',
    aspect: '4:3',
    badge: 'Seedream 5.5 · 4K',
    img: '/studio-assets/showcase/hf-perfume.jpg',
    prompt: '无商标雕塑感熏黑玻璃香水瓶静置于暗黑液态水银涟漪之上，戏剧性金琥珀轮廓光穿透细密雾气，奢华商业棚拍 8K',
  },
  {
    title: '荒漠暮色极简建筑展馆',
    model: 'midjourney-v9',
    aspect: '16:9',
    badge: 'Midjourney V9',
    img: '/studio-assets/showcase/hf-arch.jpg',
    prompt: '蓝调时刻荒漠火山峡谷中的暗黑粗野主义混凝土玻璃建筑，温暖琥珀室内光倒映于镜面无边黑水池，建筑摄影杂志大片',
  },
  {
    title: '悬浮液态水银艺术雕塑',
    model: 'nano-banana-pro',
    aspect: '4:3',
    badge: 'Nano Banana Pro',
    img: '/studio-assets/showcase/hf-chrome.jpg',
    prompt: '纯黑极简美术馆空间内悬浮的液态水银与烟熏虹彩玻璃动态雕塑，银色焦散折射与微弱轮廓光，Octane 8K 渲染',
  },
  {
    title: '镂空钛金属陀飞轮腕表',
    model: 'seedream-5.5',
    aspect: '16:9',
    badge: 'Seedream 5.5 · 微距',
    img: '/studio-assets/showcase/hf-watch.jpg',
    prompt: '镂空拉丝钛金属机械陀飞轮腕表置于湿润黑火山玄武岩之上，蓝宝石镜面折射冰蓝与暖金高光，瑞士高级制表微距摄影',
  },
  {
    title: '暗夜水晶兰温室艺术装置',
    model: 'midjourney-v8.2',
    aspect: '4:3',
    badge: 'Midjourney V8.2',
    img: '/studio-assets/showcase/hf-botanical.jpg',
    prompt: '暗黑黑曜石玻璃温室内绽放的半透明荧光水晶兰，银色薄雾与月光体积光束，博物馆级静物艺术摄影',
  },
  {
    title: '新东京雨夜赛博电动超跑',
    model: 'gpt-image-2',
    aspect: '16:9',
    badge: 'GPT-Image 2.6',
    img: '/studio-assets/showcase/hf-superbike.jpg',
    prompt: '蒸汽弥漫的雨夜新东京霓虹暗巷中停放的未来哑光黑电动超跑摩托，青绿与酸橙霓虹倒映湿滑地面，35mm 电影胶片感',
  },
  {
    title: '陀飞轮蓝宝石机芯极微距',
    model: 'nano-banana-3',
    aspect: '16:9',
    badge: 'Nano Banana 3 · 微距',
    img: '/studio-assets/showcase/hf-watch-macro.jpg',
    prompt: '极端微距视角拍摄的瑞士机械腕表镂空陀飞轮机芯与拉丝钛表壳，湿润玄武岩底座与冷暖双色高光反射',
  },
  {
    title: '仙侠白衣 · 鲛绡锁链',
    model: 'midjourney-v9',
    aspect: '1:1',
    badge: 'Midjourney V9 · 国风',
    img: '/studio-assets/showcase/hf-xianxia-white.jpg',
    prompt: '破碎仙山之巅的白衣仙侠女子，半透明鲛绡纱衣随风翻飞，金色锁链缠绕腰间，冷银逆光与镜头光斑，次世代写实质感',
  },
  {
    title: '废弃车间复古肌肉车',
    model: 'seedream-5.5',
    aspect: '16:9',
    badge: 'Seedream 5.5 · 4K',
    img: '/studio-assets/showcase/hf-muscle-garage.jpg',
    prompt: '废弃钢构厂房改装车间里的复古美式肌肉车，锈蚀芥末黄车身与外露增压进气，顶棚破洞投下丁达尔体积光，35mm 广角',
  },
  {
    title: '黄昏街角极简咖啡馆',
    model: 'midjourney-niji',
    aspect: '16:9',
    badge: 'Midjourney Niji 6',
    img: '/studio-assets/showcase/hf-cafe-golden.jpg',
    prompt: '加州黄昏街角的极简灰泥咖啡馆，大落地窗映出吧台与暖色吊灯，户外遮阳伞与长影，柯达 Portra 胶片色调',
  },
  {
    title: '影视角色设定三视图',
    model: 'seedream-5.5',
    aspect: '16:9',
    badge: 'Seedream 5.5 · 角色',
    img: '/studio-assets/showcase/hf-char-sheet.jpg',
    prompt: '影视角色设定三视图：戴玳瑁框眼镜的中年东亚男性，灰色亚麻衬衫与深色休闲裤，左侧近景肖像 + 正背面全身站姿',
  },
]

export const CURATED_VIDEO_GALLERY: CuratedVideoSample[] = [
  {
    title: '碳纤超跑雨夜隧道追拍',
    model: 'seedance-2.5-stable',
    dur: '10',
    aspect: '16:9',
    cam: '低机位高速跟拍 · IMAX',
    img: '/studio-assets/showcase/hf-hypercar.jpg',
    prompt: '哑光碳纤维黑金超跑在雨夜未来东京隧道高速狂飙，猩红尾灯拉出光轨倒映湿润路面，卷起剧烈水雾，IMAX 电影追拍',
  },
  {
    title: '子夜暴雨古刹剑客拔剑',
    model: 'happywan',
    dur: '5',
    aspect: '16:9',
    cam: '升格慢动作 · 水墨暗调',
    img: '/studio-assets/showcase/hf-wuxia.jpg',
    prompt: '子夜暴雨倾盆的青黛瓦顶之上，黑衣剑客持钢剑迎风而立，银白月光定格漫天雨滴与翻飞衣袂，电影级升格慢镜头',
  },
  {
    title: '黑曜石玄龙风暴海崖腾空',
    model: 'happywan',
    dur: '10',
    aspect: '16:9',
    cam: '史诗广角航拍',
    img: '/studio-assets/showcase/hf-dragon.jpg',
    prompt: '庞大黑曜石东方巨龙盘踞在电闪雷鸣的黑色海崖之上，熔金鳞片随呼吸闪烁，海浪滔天撞击礁石，史诗奇幻电影航拍',
  },
  {
    title: '新东京雨巷赛博电摩微距',
    model: 'kling-v4.0',
    dur: '5',
    aspect: '16:9',
    cam: '35mm 变形宽银幕缓推',
    img: '/studio-assets/showcase/hf-superbike.jpg',
    prompt: '蒸汽弥漫的雨夜新东京霓虹暗巷，哑光黑未来电动超跑摩托引擎微震，青绿光影在湿滑地面流淌，电影运镜缓推',
  },
  {
    title: '近地轨道太空漫步长镜',
    model: 'wan-3.0',
    dur: '5',
    aspect: '16:9',
    cam: '失重缓慢横移',
    img: '/studio-assets/showcase/hf-orbital.jpg',
    prompt: '深黑宇航服宇航员在巨型钛合金轨道空间站外缓缓飘浮，太阳轮廓光划过面罩，背后地球大气泛起幽蓝弧光，IMAX 长镜头',
  },
  {
    title: '黑水银高定香水商业 TVC',
    model: 'kling-v4.0',
    dur: '5',
    aspect: '16:9',
    cam: '微距流体升格',
    img: '/studio-assets/showcase/hf-perfume.jpg',
    prompt: '雕塑感熏黑玻璃香水瓶矗立在暗黑液态水银涟漪中央，金琥珀逆光穿透细密雾气缓慢扫过瓶身棱面，奢品商业广告',
  },
  {
    title: '悬浮液态铬雕塑 360° 环绕',
    model: 'minimax-h3',
    dur: '6',
    aspect: '16:9',
    cam: '360° 丝滑环绕',
    img: '/studio-assets/showcase/hf-chrome.jpg',
    prompt: '纯黑极简美术馆空间中悬浮的液态水银与烟熏虹彩玻璃动态雕塑缓缓变形旋转，焦散银光流动，8K 概念视觉',
  },
  {
    title: '瑞士陀飞轮机芯运转特写',
    model: 'magi-2',
    dur: '5',
    aspect: '16:9',
    cam: '极限微距推进',
    img: '/studio-assets/showcase/hf-watch-macro.jpg',
    prompt: '极端微距推进至镂空钛金属陀飞轮腕表擒纵机构，精密齿轮高速稳定运转，冰蓝与暖金高光沿蓝宝石表圈流转',
  },
]
