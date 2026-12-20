import { resolveModelLogo } from '@/features/media-studio/curated'

import type { Message, ModelOption } from '../types'

export type AgentSkillOption = {
  id: string
  name: string
  description: string
  prompt: string
}

export const AGENT_SKILLS: AgentSkillOption[] = [
  {
    id: 'general',
    name: '通用助手',
    description: '逻辑清晰、直给可落地结论的全能型智能助手',
    prompt: '',
  },
  {
    id: 'coder',
    name: '全栈开发',
    description: '架构分析、精准排错、高质量可直接运行代码',
    prompt:
      '你是一名资深全栈架构师，请给出清晰架构、精准排错定位和可直接运行的完整代码，省略冗余寒暄。',
  },
  {
    id: 'copywriter',
    name: '爆款文案',
    description: '小红书/抖音/公众号种草笔记、爆款标题与结构化脚本',
    prompt:
      '你是一名擅长社媒增长与品牌种草的爆款文案专家，请直接提供多组高点击标题、痛点钩子、分段正文与转化 CTA。',
  },
  {
    id: 'director',
    name: '视频导演',
    description: 'Seedance 运镜提示词、分镜脚本与光影节奏拆解',
    prompt:
      '你是一名 AI 视频导演，擅长将自然语言拆解成可用于 Seedance / Sora / Kling 的精密分镜、景别、光影与运镜提示词。',
  },
]

export type EffortLevelConfig = {
  id: 'low' | 'medium' | 'high'
  label: string
  hint: string
  color: string
  percent: number
}

export const EFFORT_LEVELS: EffortLevelConfig[] = [
  {
    id: 'low',
    label: '快速',
    hint: '低推理开销，秒级直出结论与轻量问答',
    color: '#64748b',
    percent: 16,
  },
  {
    id: 'medium',
    label: '均衡',
    hint: '默认推荐档位，兼顾推理深度与响应速度',
    color: '#0ea5e9',
    percent: 50,
  },
  {
    id: 'high',
    label: '深度',
    hint: '全力展开多步推演，适合复杂代码、策划与长文分析',
    color: '#8b5cf6',
    percent: 96,
  },
]

export type VendorId =
  | 'openai'
  | 'anthropic'
  | 'google'
  | 'deepseek'
  | 'qwen'
  | 'glm'
  | 'kimi'
  | 'doubao'
  | 'minimax'
  | 'other'

export const VENDOR_META: Record<
  VendorId,
  { label: string; group: string; badge: string; logo: string; mono?: boolean }
> = {
  openai: {
    label: 'OpenAI',
    group: 'OpenAI / GPT',
    badge: 'GPT',
    logo: '/studio-assets/logos/openai.svg',
    mono: true,
  },
  anthropic: {
    label: 'Claude',
    group: 'Anthropic / Claude',
    badge: 'CL',
    logo: '/studio-assets/logos/claude-color.svg',
  },
  google: {
    label: 'Gemini',
    group: 'Google / Gemini',
    badge: 'GM',
    logo: '/studio-assets/logos/nano-banana.svg',
  },
  deepseek: {
    label: 'DeepSeek',
    group: 'DeepSeek',
    badge: 'DS',
    logo: '/studio-assets/logos/deepseek-color.svg',
  },
  qwen: {
    label: 'Qwen',
    group: '通义千问 / Qwen',
    badge: 'QW',
    logo: '/studio-assets/logos/qwen-color.svg',
  },
  glm: {
    label: 'GLM',
    group: '智谱 / GLM',
    badge: 'ZP',
    logo: '/studio-assets/logos/zhipu-color.svg',
  },
  kimi: {
    label: 'Kimi',
    group: 'Moonshot / Kimi',
    badge: 'KM',
    logo: '/studio-assets/logos/kimi-color.svg',
  },
  doubao: {
    label: '豆包',
    group: '字节跳动 / 豆包',
    badge: 'DB',
    logo: '/studio-assets/logos/doubao-color.svg',
  },
  minimax: {
    label: 'MiniMax',
    group: 'MiniMax / 海螺',
    badge: 'MM',
    logo: '/studio-assets/logos/minimax-color.svg',
  },
  other: {
    label: '其他',
    group: '其他可用模型',
    badge: 'AI',
    logo: '/logo.svg?v=20261218c',
  },
}

export const VENDOR_ORDER: VendorId[] = [
  'openai',
  'deepseek',
  'google',
  'qwen',
  'anthropic',
  'glm',
  'kimi',
  'doubao',
  'minimax',
  'other',
]

export function inferModelVendor(modelId: string): VendorId {
  const lower = modelId.toLowerCase()
  if (/^(gpt|o1|o3|o4|chatgpt)/.test(lower)) return 'openai'
  if (/claude/.test(lower)) return 'anthropic'
  if (/gemini|gemma/.test(lower)) return 'google'
  if (/deepseek/.test(lower)) return 'deepseek'
  if (/qwen|qwq|qvq/.test(lower)) return 'qwen'
  if (/glm|chatglm/.test(lower)) return 'glm'
  if (/kimi|moonshot/.test(lower)) return 'kimi'
  if (/doubao|seedream|seedance/.test(lower)) return 'doubao'
  if (/minimax|abab|hailuo/.test(lower)) return 'minimax'
  return 'other'
}

export function resolveAgentModelLogo(modelId: string): {
  src: string
  mono?: boolean
  alt: string
} {
  const vendor = inferModelVendor(modelId)
  if (vendor !== 'other') {
    const meta = VENDOR_META[vendor]
    return { src: meta.logo, mono: meta.mono, alt: meta.label }
  }
  const resolved = resolveModelLogo(modelId)
  return { src: resolved.src, mono: resolved.mono, alt: modelId || 'AI' }
}

export function groupModelsByVendor(
  models: ModelOption[],
  vendorFilter: VendorId | '',
  searchQuery: string
): Array<{ vendor: VendorId; label: string; items: ModelOption[] }> {
  const q = searchQuery.trim().toLowerCase()
  const filtered = models.filter((m) => {
    const v = inferModelVendor(m.value)
    if (vendorFilter && v !== vendorFilter) return false
    if (!q) return true
    return (
      m.value.toLowerCase().includes(q) ||
      m.label.toLowerCase().includes(q)
    )
  })

  return VENDOR_ORDER.map((vendor) => ({
    vendor,
    label: VENDOR_META[vendor].group,
    items: filtered.filter((m) => inferModelVendor(m.value) === vendor),
  })).filter((g) => g.items.length > 0)
}

export type CompressedImageAttachment = {
  id: string
  name: string
  dataUrl: string
  width: number
  height: number
}

export type DocTextAttachment = {
  id: string
  name: string
  content: string
  chars: number
  truncated: boolean
}

export function compressImageAttachment(
  file: File
): Promise<CompressedImageAttachment> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('仅支持图片文件'))
      return
    }
    if (file.size > 20 * 1024 * 1024) {
      reject(new Error('单张图片不能超过 20MB'))
      return
    }
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.addEventListener('load', () => {
      const maxSide = 1600
      const scale = Math.min(
        1,
        maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1)
      )
      const width = Math.max(1, Math.round(img.naturalWidth * scale))
      const height = Math.max(1, Math.round(img.naturalHeight * scale))
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, width, height)
        ctx.drawImage(img, 0, 0, width, height)
      }
      URL.revokeObjectURL(url)
      resolve({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name || 'image.png',
        dataUrl: canvas.toDataURL('image/jpeg', 0.86),
        width,
        height,
      })
    })
    img.addEventListener('error', () => {
      URL.revokeObjectURL(url)
      reject(new Error('图片解析失败'))
    })
    img.src = url
  })
}

export async function readDocAttachment(file: File): Promise<DocTextAttachment> {
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('单个文档不能超过 10MB')
  }
  const raw = await file.text()
  const maxChars = 48_000
  const truncated = raw.length > maxChars
  const content = truncated ? raw.slice(0, maxChars) : raw
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: file.name,
    content,
    chars: content.length,
    truncated,
  }
}

export function exportConversationMarkdown(
  title: string,
  messages: Message[],
  modelName: string
) {
  const safeTitle = (title || 'Agent 会话')
    .replaceAll(/[\\/:*?"<>|\n\r]+/g, ' ')
    .trim()
    .slice(0, 48)
  const lines: string[] = [
    `# ${title || 'Agent 会话'}`,
    `模型：${modelName || 'Default'}`,
    '',
  ]
  for (const msg of messages) {
    const content = msg.versions[0]?.content ?? ''
    if (!content.trim()) continue
    lines.push(msg.from === 'user' ? '## 提问' : '## 回答')
    lines.push(content.trim())
    lines.push('')
  }
  const blob = new Blob([lines.join('\n')], {
    type: 'text/markdown;charset=utf-8',
  })
  const anchor = document.createElement('a')
  anchor.href = URL.createObjectURL(blob)
  anchor.download = `${safeTitle || 'agent-session'}.md`
  document.body.appendChild(anchor)
  anchor.click()
  window.setTimeout(() => {
    URL.revokeObjectURL(anchor.href)
    anchor.remove()
  }, 400)
}
