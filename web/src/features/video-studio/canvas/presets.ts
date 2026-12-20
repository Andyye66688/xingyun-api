/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.
*/
import { CURATED_IMAGE_GALLERY, CURATED_VIDEO_GALLERY } from '@/features/media-studio/curated'

import type {
  CanvasConnectedInput,
  CanvasCuratedAssetItem,
  CanvasEdge,
  CanvasNode,
  CanvasNodeType,
  CanvasPresetTemplate,
  CanvasProject,
  CanvasVoiceProfile,
} from './types'

export const CANVAS_CARD_WIDTHS: Record<CanvasNodeType, number> = {
  text: 316,
  image: 440,
  video: 440,
  audio: 336,
  group: 560,
}

export const CANVAS_VOICE_PRESETS: readonly [string, string, string][] = [
  ['narrator', '沉稳旁白', '低沉从容、富有电影叙事磁性的旁白声线'],
  ['male_deep', '磁性青年男', '低沉冷静的青年男声，略带质感与压迫感'],
  ['female_cool', '清冷御姐', '清冷克制、声线干练利落的御姐女声'],
  ['female_sweet', '甜美少女', '元气灵动、清澈自然的少女声线'],
  ['boy_hot', '少年热血', '清亮张扬、情感饱满的少年音色'],
  ['en_pro', '英文旁白', 'Deep cinematic English narration voice'],
]

export const CANVAS_AGENT_SKILLS: {
  id:
    | 'auto'
    | 'image'
    | 'video'
    | 'grid'
    | 'reverse'
    | 'drama'
    | 'adapt'
    | 'threeview'
  label: string
}[] = [
  { id: 'auto', label: '智能编排' },
  { id: 'image', label: '做图' },
  { id: 'video', label: '视频' },
  { id: 'grid', label: '分镜' },
  { id: 'reverse', label: '视频反推' },
  { id: 'drama', label: '剧本原创' },
  { id: 'adapt', label: '剧本改编' },
  { id: 'threeview', label: '三视图' },
]

export const CANVAS_STYLE_PRESETS = [
  '不限风格',
  '电影胶片写实',
  '国风新中式',
  '3D国漫番剧',
  '赛博朋克霓虹',
  '商业棚拍广告',
  '日系清新治愈',
] as const

export const CANVAS_CAMERA_PRESETS = [
  '运镜：默认',
  '缓慢推镜推进',
  '航拍俯冲环绕',
  '电影升格慢动作',
  '希区柯克变焦',
  '一镜到底跟拍',
  '手持微震纪实',
  '360°环绕展示',
  '低角度仰拍',
  '微距光影流动',
] as const

export function isCharacterCard(node: CanvasNode): boolean {
  return (
    node.config.roleKind === 'character' ||
    String(node.config.tag || '').startsWith('@角色') ||
    node.title.includes('角色')
  )
}

export const CANVAS_ASPECT_OPTIONS = ['16:9', '9:16', '1:1', '4:3', '3:4'] as const

export const CANVAS_IMAGE_MODELS: {
  id: string
  name: string
  desc: string
  resolutions: string[]
}[] = [
  {
    id: 'seedream-5.5',
    name: 'Seedream 5.5',
    desc: '高审美写实与东方美学旗舰',
    resolutions: ['1K', '2K', '4K'],
  },
  {
    id: 'gemini-nano-banana-3',
    name: 'Nano Banana 3',
    desc: '极致光影与人物质感一致（1K-8K）',
    resolutions: ['1K', '2K', '4K'],
  },
  {
    id: 'gpt-image-2.6',
    name: 'GPT-Image 2.6',
    desc: '精准语义遵循与商业海报排版',
    resolutions: ['1K', '2K'],
  },
  {
    id: 'mj-v8.2',
    name: 'Midjourney V8.2',
    desc: '极致美学四宫格与商业大片质感',
    resolutions: ['1K', '2K'],
  },
]

export const CANVAS_AGENT_MODELS: {
  id: string
  name: string
  desc: string
  logo: string
  tag: string
}[] = [
  {
    id: 'deepseek-v4.1-flash',
    name: 'DeepSeek V4.1 Flash',
    desc: '极速分镜脚本与镜头语言拆解',
    logo: '/studio-assets/logos/deepseek-color.svg',
    tag: '推荐',
  },
  {
    id: 'deepseek-v3.2',
    name: 'DeepSeek V3.2',
    desc: '电影叙事张力与复杂长脚本编排',
    logo: '/studio-assets/logos/deepseek-color.svg',
    tag: '稳定',
  },
  {
    id: 'qwen4-max',
    name: 'Qwen4 Max',
    desc: '东方美学意境与短剧对白润色',
    logo: '/studio-assets/logos/qwen-color.svg',
    tag: '均衡',
  },
  {
    id: 'glm-5.4',
    name: 'GLM 5.4',
    desc: '高细腻场景光影与运镜提示词',
    logo: '/studio-assets/logos/zhipu-color.svg',
    tag: '影视',
  },
  {
    id: 'kimi-k3.1-pro',
    name: 'Kimi K3.1 Pro',
    desc: '长篇连贯分镜与多角色设定梳理',
    logo: '/studio-assets/logos/kimi-color.svg',
    tag: '长文',
  },
]

export const CANVAS_CURATED_LIBRARY: CanvasCuratedAssetItem[] = [
  ...CURATED_IMAGE_GALLERY.slice(0, 6).map((item, idx) => ({
    id: `lib_img_${idx}`,
    type: 'image' as const,
    title: item.title,
    url: item.img,
    prompt: item.prompt,
  })),
  ...CURATED_VIDEO_GALLERY.slice(0, 4).map((item, idx) => ({
    id: `lib_vid_${idx}`,
    type: 'video' as const,
    title: item.title,
    url: item.img,
    poster: item.img,
    prompt: item.prompt,
    duration: Number.parseInt(item.dur, 10) || 5,
  })),
]

export function getOrCreateVoiceProfile(node: CanvasNode): CanvasVoiceProfile {
  return (
    node.config.voiceProfile ?? {
      roleName: node.title || '未命名角色',
      lookName: '基础形象',
      voiceMode: 'text',
      voiceDesc: '',
      voicePreset: 'female_cool',
      audioUrl: '',
      audioName: '',
      audioSourceNodeId: '',
    }
  )
}

let idCounter = 1

export function nextCanvasId(prefix: string): string {
  idCounter += 1
  return `${prefix}_${Date.now().toString(36)}_${idCounter}`
}

export function getCardWidth(node: CanvasNode): number {
  if (node.type === 'group') {
    return node.config.width || CANVAS_CARD_WIDTHS.group
  }
  return CANVAS_CARD_WIDTHS[node.type]
}

export function getCardEstimatedHeight(node: CanvasNode): number {
  if (node.type === 'group') return node.config.height || 360
  if (node.type === 'text') return 188
  if (node.type === 'audio') return node.output?.url ? 176 : 196
  if (node.output?.url) {
    const ar = node.config.aspect || '16:9'
    if (ar === '9:16' || ar === '3:4') return 380
    if (ar === '1:1') return 340
    return 276
  }
  return 264
}

export function getNodePortPos(
  node: CanvasNode,
  side: 'left' | 'right'
): { x: number; y: number } {
  const w = getCardWidth(node)
  const h = getCardEstimatedHeight(node)
  return {
    x: side === 'right' ? node.x + w : node.x,
    y: node.y + 30 + h / 2,
  }
}

export function wouldCreateCycle(
  fromId: string,
  toId: string,
  edges: CanvasEdge[]
): boolean {
  if (fromId === toId) return true
  const visited = new Set<string>()
  const queue = [toId]
  while (queue.length > 0) {
    const cur = queue.shift()
    if (!cur) continue
    if (cur === fromId) return true
    if (visited.has(cur)) continue
    visited.add(cur)
    for (const e of edges) {
      if (e.from === cur) queue.push(e.to)
    }
  }
  return false
}

export function getConnectedInputs(
  nodeId: string,
  nodes: CanvasNode[],
  edges: CanvasEdge[]
): CanvasConnectedInput[] {
  const out: CanvasConnectedInput[] = []
  for (const e of edges) {
    if (e.to !== nodeId) continue
    const src = nodes.find((n) => n.id === e.from)
    if (!src) continue
    out.push({
      edgeId: e.id,
      nodeId: src.id,
      title: src.title,
      tag: src.config.tag || `@${src.title}`,
      type: src.type,
      url: src.output?.url || src.output?.poster,
      text: src.config.text || src.config.override_prompt,
    })
  }
  return out
}

export function buildResolvedPromptAndRefs(
  node: CanvasNode,
  nodes: CanvasNode[],
  edges: CanvasEdge[]
): {
  prompt: string
  referenceImages: string[]
  upstreamTexts: string[]
} {
  const inputs = getConnectedInputs(node.id, nodes, edges)
  const upstreamTexts: string[] = []
  const referenceImages: string[] = []

  for (const inp of inputs) {
    if (inp.type === 'text' && inp.text?.trim()) {
      upstreamTexts.push(inp.text.trim())
    }
    if ((inp.type === 'image' || inp.type === 'video') && inp.url) {
      referenceImages.push(inp.url)
    }
    if (inp.type === 'image' && inp.text?.trim() && !node.config.override_prompt) {
      upstreamTexts.push(inp.text.trim())
    }
  }

  const voiceNotes: string[] = []
  if (node.type === 'video') {
    for (const inp of inputs) {
      const src = nodes.find((n) => n.id === inp.nodeId)
      if (!src) continue
      if (isCharacterCard(src) && src.config.voiceProfile) {
        const vp = src.config.voiceProfile
        if (vp.voiceDesc?.trim()) {
          voiceNotes.push(`${src.title}音色：${vp.voiceDesc.trim()}`)
        } else if (vp.audioName?.trim()) {
          voiceNotes.push(`${src.title}参考音频：${vp.audioName.trim()}`)
        }
      }
      if (src.type === 'audio' && (src.config.text || src.output?.text)) {
        voiceNotes.push(
          `配音台词：${(src.config.text || src.output?.text || '').trim()}`
        )
      }
    }
  }

  let basePrompt = (
    node.config.override_prompt ||
    node.config.text ||
    ''
  ).trim()

  // Expand @tag tokens found in prompt if matching an upstream connected card
  for (const inp of inputs) {
    if (inp.tag && basePrompt.includes(inp.tag) && inp.text?.trim()) {
      basePrompt = `${basePrompt}\n${inp.tag}设定：${inp.text.trim()}`
    }
  }

  const parts: string[] = []
  if (basePrompt) {
    parts.push(basePrompt)
  }
  if (upstreamTexts.length > 0 && !basePrompt) {
    parts.push(upstreamTexts.join('；'))
  } else if (upstreamTexts.length > 0) {
    const joined = upstreamTexts.join('；')
    if (!basePrompt.includes(joined)) {
      parts.push(`上游分镜剧本参考：${joined}`)
    }
  }

  if (voiceNotes.length > 0) {
    parts.push(`角色音色与配音：${voiceNotes.join('；')}`)
  }

  if (node.config.style && node.config.style !== '不限风格') {
    parts.push(`视觉风格：${node.config.style}`)
  }
  if (
    node.type === 'video' &&
    node.config.camera &&
    node.config.camera !== '运镜：默认'
  ) {
    parts.push(`镜头运动：${node.config.camera}`)
  }

  return {
    prompt: parts.join('，').trim(),
    referenceImages,
    upstreamTexts,
  }
}

export function createBlankCanvasProject(title = '自由无限画布'): CanvasProject {
  const n1Id = nextCanvasId('txt')
  const n2Id = nextCanvasId('img')
  const n3Id = nextCanvasId('vid')
  return {
    id: nextCanvasId('proj'),
    title,
    description: '从零搭建剧本 → 分镜生图 → 动态视频的自由创作工作流',
    updatedAt: Date.now(),
    viewport: { panX: 40, panY: 60, zoom: 0.84 },
    nodes: [
      {
        id: n1Id,
        type: 'text',
        title: '镜头剧本 #01',
        x: 60,
        y: 120,
        status: 'done',
        config: {
          tag: '@剧本1',
          text: '暴雨深夜的未来都市高架桥，一辆哑光黑超跑高速穿行，轮胎卷起水花与霓虹倒影，低机位推进。',
        },
      },
      {
        id: n2Id,
        type: 'image',
        title: '关键首帧概念图',
        x: 450,
        y: 90,
        status: 'idle',
        config: {
          tag: '@首帧1',
          model_id: 'seedream-5.5',
          aspect: '16:9',
          resolution: '2K',
          style: '电影质感',
          override_prompt: '',
        },
      },
      {
        id: n3Id,
        type: 'video',
        title: 'AI 成片输出',
        x: 950,
        y: 90,
        status: 'idle',
        config: {
          tag: '@成片1',
          model_id: 'seedance-2.5',
          aspect: '16:9',
          resolution: '720p',
          duration: 5,
          ref_mode: '图生视频',
          camera: '低机位跟拍',
          style: '电影质感',
          override_prompt: '',
        },
      },
    ],
    edges: [
      { id: nextCanvasId('e'), from: n1Id, to: n2Id },
      { id: nextCanvasId('e'), from: n2Id, to: n3Id },
    ],
  }
}

function createWuxiaPreset(): CanvasProject {
  const g1 = nextCanvasId('grp')
  const t1 = nextCanvasId('txt')
  const i1 = nextCanvasId('img')
  const i2 = nextCanvasId('img')
  const v1 = nextCanvasId('vid')
  return {
    id: nextCanvasId('proj'),
    title: '国风短剧《竹林剑影》全链路工作流',
    description: '人物设定卡 + 场景首帧 + 图生视频多线并行演示',
    updatedAt: Date.now(),
    viewport: { panX: 30, panY: 50, zoom: 0.78 },
    nodes: [
      {
        id: g1,
        type: 'group',
        title: '第一场 · 暮雨竹林对峙分镜',
        x: 36,
        y: 28,
        status: 'done',
        config: {
          width: 1410,
          height: 520,
          subtitle: '角色与场景并行出图 → 首尾帧连入 Seedance 2.6 出片',
        },
      },
      {
        id: t1,
        type: 'text',
        title: '导演分镜脚本 · 场次 01',
        x: 68,
        y: 120,
        status: 'done',
        config: {
          tag: '@剧本1',
          text: '雾气缭绕的深山古竹林，一袭青衫孤侠怀抱长剑立于青苔断碑旁，细雨打落翠竹叶片。镜头低机位缓慢环绕推进，剑柄流苏随山风轻拂，氛围萧杀清冷。',
        },
      },
      {
        id: i1,
        type: 'image',
        title: '角色定妆 · 青衫孤侠',
        x: 446,
        y: 80,
        status: 'done',
        config: {
          tag: '@角色1',
          model_id: 'seedream-5.5',
          aspect: '16:9',
          resolution: '2K',
          style: '国风仙侠',
          override_prompt: '古装武侠剑客，青衫束发立于翠竹雨雾间，电影质感写实光影',
        },
        output: {
          type: 'image',
          url: '/studio-assets/showcase/hf-wuxia.jpg',
          prompt: '古装武侠剑客，青衫立于翠竹雨雾间',
        },
      },
      {
        id: i2,
        type: 'image',
        title: '水墨意境参考尾帧',
        x: 446,
        y: 356,
        status: 'done',
        config: {
          tag: '@场景1',
          model_id: 'nano-banana-3',
          aspect: '16:9',
          resolution: '2K',
          style: '国风仙侠',
          override_prompt: '水墨青绿仙侠云海古寺飞檐，孤影拔剑剪影',
        },
        output: {
          type: 'image',
          url: '/studio-assets/showcase/hf-xianxia-ink.jpg',
          prompt: '水墨云海古寺飞檐剪影',
        },
      },
      {
        id: v1,
        type: 'video',
        title: '成片输出 · 竹林剑影 5s',
        x: 960,
        y: 130,
        status: 'done',
        config: {
          tag: '@成片1',
          model_id: 'seedance-2.6',
          aspect: '16:9',
          resolution: '1080p',
          duration: 5,
          ref_mode: '首尾帧',
          camera: '360° 环绕',
          style: '国风仙侠',
          override_prompt: '@角色1 长袍与竹叶随寒风高速飘动，剑气震开周围雨雾，流畅衔接至 @场景1 远景云海。',
        },
        output: {
          type: 'video',
          url: '/studio-assets/showcase/hf-wuxia.jpg',
          poster: '/studio-assets/showcase/hf-wuxia.jpg',
          modelName: 'Seedance 2.6 · 1080P',
          duration: 5,
          isDemo: true,
        },
      },
    ],
    edges: [
      { id: nextCanvasId('e'), from: t1, to: i1 },
      { id: nextCanvasId('e'), from: i1, to: v1 },
      { id: nextCanvasId('e'), from: i2, to: v1 },
    ],
  }
}

function createLuxuryTvcPreset(): CanvasProject {
  const t1 = nextCanvasId('txt')
  const i1 = nextCanvasId('img')
  const v1 = nextCanvasId('vid')
  return {
    id: nextCanvasId('proj'),
    title: '商业高定香水 TVC · 海报到流体大片',
    description: '高奢静物KV直接驱动微观液态动态视频',
    updatedAt: Date.now(),
    viewport: { panX: 50, panY: 70, zoom: 0.85 },
    nodes: [
      {
        id: t1,
        type: 'text',
        title: 'TVC 创意简报',
        x: 70,
        y: 140,
        status: 'done',
        config: {
          tag: '@简报1',
          text: '黑曜石菱形切割高定香水瓶矗立在液态水银波纹中，暗金色微光轮廓勾勒玻璃折射质感，1000fps 慢动作升格。',
        },
      },
      {
        id: i1,
        type: 'image',
        title: '高定静物主视觉 KV',
        x: 450,
        y: 100,
        status: 'done',
        config: {
          tag: '@主视觉',
          model_id: 'nano-banana-3',
          aspect: '16:9',
          resolution: '4K',
          style: '商业高定',
          override_prompt: '黑曜石切割高定香水瓶静物摄影，水银波纹与暗金微光',
        },
        output: {
          type: 'image',
          url: '/studio-assets/showcase/hf-perfume.jpg',
          prompt: '黑曜石香水瓶商业静物主视觉',
        },
      },
      {
        id: v1,
        type: 'video',
        title: '动态流体 TVC · 10s',
        x: 940,
        y: 100,
        status: 'idle',
        config: {
          tag: '@成片',
          model_id: 'seedance-2.5',
          aspect: '16:9',
          resolution: '1080p',
          duration: 10,
          ref_mode: '图生视频',
          camera: '缓慢推镜',
          style: '商业高定',
          override_prompt: '水银涟漪如丝绸般缓缓漫过 @主视觉 瓶身，金色香氛水雾升腾散开',
        },
      },
    ],
    edges: [
      { id: nextCanvasId('e'), from: t1, to: i1 },
      { id: nextCanvasId('e'), from: i1, to: v1 },
    ],
  }
}

function createCyberMultiAnglePreset(): CanvasProject {
  const t1 = nextCanvasId('txt')
  const i1 = nextCanvasId('img')
  const i2 = nextCanvasId('img')
  const v1 = nextCanvasId('vid')
  const v2 = nextCanvasId('vid')
  return {
    id: nextCanvasId('proj'),
    title: '赛博朋克电影感多机位分镜矩阵',
    description:
      '1 份雨夜赛博剧本并行拓展双机位视觉卡片，分别接入动态视频批量成片',
    updatedAt: Date.now(),
    viewport: { panX: 30, panY: 50, zoom: 0.76 },
    nodes: [
      {
        id: t1,
        type: 'text',
        title: '雨夜赛博分镜剧本',
        x: 60,
        y: 210,
        status: 'done',
        config: {
          tag: '@剧本1',
          text: '2099 年雨夜霓虹东京街头，手持透明雨伞的少女在湿润沥青倒影中回眸，青蓝与洋红霓虹光晕穿透雨幕，莱卡 50mm f/1.2 电影质感。',
        },
      },
      {
        id: i1,
        type: 'image',
        title: '镜1 · 霓虹雨夜超跑概念',
        x: 450,
        y: 70,
        status: 'done',
        config: {
          tag: '@镜1',
          model_id: 'seedream-5.5',
          aspect: '16:9',
          resolution: '2K',
          style: '赛博朋克霓虹',
          override_prompt: '雨夜赛博朋克霓虹高架桥超跑疾驰，青粉霓虹倒影',
        },
        output: {
          type: 'image',
          url: '/studio-assets/showcase/mj-neon-hypercar.jpg',
          prompt: '雨夜赛博霓虹高架桥超跑',
        },
      },
      {
        id: i2,
        type: 'image',
        title: '镜2 · 银甲人物情绪特写',
        x: 450,
        y: 370,
        status: 'done',
        config: {
          tag: '@镜2',
          model_id: 'nano-banana-3',
          aspect: '16:9',
          resolution: '2K',
          style: '赛博朋克霓虹',
          override_prompt: '电影情绪人像特写，自然胶片颗粒，浅景深光影',
        },
        output: {
          type: 'image',
          url: '/studio-assets/showcase/mj-xianxia-silver.jpg',
          prompt: '电影级情绪人像特写',
        },
      },
      {
        id: v1,
        type: 'video',
        title: 'Wan3.0 雨夜跟拍镜头',
        x: 940,
        y: 70,
        status: 'idle',
        config: {
          tag: '@成片1',
          model_id: 'wan3.0-video-N',
          aspect: '16:9',
          resolution: '1080p',
          duration: 5,
          ref_mode: '图生视频',
          camera: '一镜到底跟拍',
          style: '赛博朋克霓虹',
          override_prompt: '保持霓虹高架桥湿度反光与疾驰动势，低机位高速跟拍',
        },
      },
      {
        id: v2,
        type: 'video',
        title: 'MiniMax H3 情绪缓推镜头',
        x: 940,
        y: 370,
        status: 'idle',
        config: {
          tag: '@成片2',
          model_id: 'minimax-h3-pro',
          aspect: '16:9',
          resolution: '720p',
          duration: 6,
          ref_mode: '图生视频',
          camera: '缓慢推镜推进',
          style: '电影胶片写实',
          override_prompt: '人物眼眸高光微闪，发丝随夜雨微风轻摆，缓慢推近特写',
        },
      },
    ],
    edges: [
      { id: nextCanvasId('e'), from: t1, to: i1 },
      { id: nextCanvasId('e'), from: t1, to: i2 },
      { id: nextCanvasId('e'), from: i1, to: v1 },
      { id: nextCanvasId('e'), from: i2, to: v2 },
    ],
  }
}

export const CANVAS_PRESET_TEMPLATES: CanvasPresetTemplate[] = [
  {
    id: 'preset_wuxia',
    badge: '短剧全链路',
    title: '国风短剧《竹林剑影》分镜画布',
    description: '分镜打组 · 角色与意境双图输入首尾帧合成成片',
    cover: '/studio-assets/showcase/hf-wuxia.jpg',
    nodeCountLabel: '5 个节点 · 首尾帧连线',
    createProject: createWuxiaPreset,
  },
  {
    id: 'preset_luxury',
    badge: '商业 TVC',
    title: '高定香水静物到流体动态大片',
    description: '简报文本 → 4K 静物主视觉 → 10s 升格流体视频',
    cover: '/studio-assets/showcase/hf-perfume.jpg',
    nodeCountLabel: '3 个节点 · 静物动效',
    createProject: createLuxuryTvcPreset,
  },
  {
    id: 'preset_cyber',
    badge: '多机位矩阵',
    title: '赛博朋克电影感多机位分镜矩阵',
    description: '1 份剧本并行裂变双机位图生视频流水线',
    cover: '/studio-assets/showcase/mj-neon-hypercar.jpg',
    nodeCountLabel: '5 个节点 · 多线并行',
    createProject: createCyberMultiAnglePreset,
  },
  {
    id: 'preset_blank',
    badge: '空白起手',
    title: '自由创建空白无限画布',
    description: '预置剧本 → 生图 → 视频三连线骨架，随时增删拖拽连线',
    cover: '/studio-assets/showcase/hf-hypercar.jpg',
    nodeCountLabel: '3 个起步节点',
    createProject: () => createBlankCanvasProject('自由无限画布'),
  },
]
