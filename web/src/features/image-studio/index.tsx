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
  AiSparklesIcon,
  Image02Icon,
  Layers01Icon,
  Video01Icon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import {
  Copy,
  Download,
  Loader2,
  Maximize2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react'
import { type FormEvent, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Header, Main } from '@/components/layout'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  editImages,
  ensurePlatformStudioKey,
  fetchManualImageTaskStatus,
  fetchStudioPricingMap,
  generateImages,
  type ImageApiOutputItem,
  type ImageSubmissionResult,
  refreshStudioUserBalance,
} from '@/features/media-studio/api'
import {
  type AspectOption,
  DockAspectPill,
  DockModelPill,
  DockSelectPill,
  type ModelSpecCard,
  StudioAccountStrip,
} from '@/features/media-studio/components/dock-controls'
import { StudioPromptBox } from '@/features/media-studio/components/prompt-mention-editor'
import type { StudioMentionAsset } from '@/features/media-studio/lib/prompt-mention'
import {
  CURATED_IMAGE_GALLERY,
  formatStudioModelPrice,
} from '@/features/media-studio/curated'
import {
  readLocalHistory,
  writeLocalHistory,
} from '@/features/media-studio/storage'
import type { GeneratedImageEntry } from '@/features/media-studio/types'

const HISTORY_STORAGE_KEY = 'newapi_image_studio_history_v1'

const IMAGE_FEATURED_MODELS: ModelSpecCard[] = [
  {
    id: 'seedream-5.5',
    name: 'Seedream 5.5',
    desc: '字节即梦 Seedream 5.5 旗舰绘图 · 顶级中文字体排版、国风电影美学（支持10张参考图）',
    tag: '🍪 0.14/张',
  },
  {
    id: 'gemini-nano-banana-3',
    name: 'Nano Banana 3',
    desc: 'Google 新一代 Nano Banana 3 · 1K/2K/4K/8K 原生超写实与透明背景直出',
    tag: '🍪 0.15/张',
  },
  {
    id: 'gemini-3-pro-image-preview',
    name: 'Nano Banana Pro',
    desc: 'Google Nano Banana Pro 旗舰 · 超强人像一致性与多图融合精修',
    tag: '🍪 0.15/张',
  },
  {
    id: 'gpt-image-2.6',
    name: 'GPT-Image 2.6',
    desc: '自回归架构 · 字符级精准中文海报排版与高效商业直出',
    tag: '🍪 0.05/张',
  },
  {
    id: 'gpt-image-2-原生2k4k',
    name: 'GPT-Image 2 · 原生 2K/4K',
    desc: '支持原生 2K/4K 高分辨率图像生成与精细视觉排版',
    tag: '原生4K',
  },
  {
    id: 'doubao-seedream-5-0-pro',
    name: 'Seedream 5.0 Pro',
    desc: '豆包 Seedream 5.0 Pro 高精商业画质与复杂光线还原',
    tag: 'Pro',
  },
  {
    id: 'doubao-seedream-5-0-lite',
    name: 'Seedream 5.0 Lite',
    desc: '豆包 Seedream 5.0 轻量高速通道 · 批量创意探索优选',
    tag: '高性价比',
  },
  {
    id: 'mj-v8.2',
    name: 'Midjourney V9',
    desc: 'Midjourney V8.2 / V9 旗舰四宫格 · 极致美学构图与摄影光影（单次出4图）',
    tag: '四宫格',
  },
  {
    id: 'mj-v7',
    name: 'Midjourney V7',
    desc: '经典 Midjourney V7 四宫格创作 · 细节质感稳定输出',
    tag: '经典V7',
  },
  {
    id: 'gpt-image-2',
    name: 'GPT-Image 2',
    desc: '稳定商业直出 · 文本渲染准确、快速生成与垫图编辑',
    tag: '通用直出',
  },
]

const IMAGE_MATCH_KEYWORDS = [
  'image',
  'flux',
  'dall',
  'midjourney',
  'mj',
  'ideogram',
  'recraft',
  'stable-diffusion',
  'sdxl',
  'sd3',
  'imagen',
  'seedream',
  'nano-banana',
  'gpt-image',
  'wanx',
  'qwen-image',
]

const IMAGE_EXCLUDE_KEYWORDS = [
  'seedance',
  'hseedance',
  'mhseedance',
  'happywan',
  'kling',
  'wan3',
  'wan-3',
  'magi',
  'minimax',
  'pixverse',
  'muse-video',
  'upscale',
  'sora',
  'veo',
  'runway',
  'jimeng',
  '-special',
]

const ALL_IMAGE_ASPECT_OPTIONS: AspectOption[] = [
  { value: '1:1', label: '1:1 方图', w: 18, h: 18 },
  { value: '16:9', label: '16:9 横屏', w: 24, h: 14 },
  { value: '9:16', label: '9:16 竖屏', w: 14, h: 24 },
  { value: '4:3', label: '4:3 横版', w: 22, h: 16 },
  { value: '3:4', label: '3:4 竖版', w: 16, h: 22 },
  { value: '21:9', label: '21:9 超宽', w: 26, h: 11 },
]

const ASPECT_TO_SIZE_BY_QUALITY: Record<string, Record<string, string>> = {
  '2K': {
    '1:1': '2048x2048',
    '16:9': '2560x1440',
    '9:16': '1440x2560',
    '4:3': '2304x1728',
    '3:4': '1728x2304',
    '21:9': '2560x1088',
  },
  '4K': {
    '1:1': '4096x4096',
    '16:9': '4096x2304',
    '9:16': '2304x4096',
    '4:3': '4096x3072',
    '3:4': '3072x4096',
    '21:9': '4096x1728',
  },
  dalle3: {
    '1:1': '1024x1024',
    '16:9': '1792x1024',
    '9:16': '1024x1792',
  },
  default: {
    '1:1': '1024x1024',
    '16:9': '1536x1024',
    '9:16': '1024x1536',
    '4:3': '1472x1104',
    '3:4': '1104x1472',
    '21:9': '1792x768',
  },
}

interface ImageModelCapabilities {
  aspects: readonly string[]
  qualities: { value: string; label: string; hint: string }[]
  defaultQuality: string
}

function isManualSupportedImageModel(modelId: string): boolean {
  return /(seedream|mj-|midjourney|gpt-image)/i.test(modelId)
}

function getImageModelCapabilities(modelId: string): ImageModelCapabilities {
  const m = modelId.toLowerCase().trim()
  if (m.includes('seedream')) {
    return {
      aspects: ['1:1', '4:3', '3:4', '16:9', '9:16', '21:9'],
      qualities: [
        { value: '2K', label: '2K 超清', hint: '官方标准 2K 像素直出' },
        { value: '4K', label: '4K 原生超清', hint: '官方高像素印刷级输出' },
      ],
      defaultQuality: '2K',
    }
  }
  if (m.includes('nano-banana') || m.includes('gemini-3')) {
    return {
      aspects: ['1:1', '16:9', '9:16', '4:3', '3:4'],
      qualities: [
        { value: '1K', label: '1K 标准', hint: '1024px 极速出图' },
        { value: '2K', label: '2K 超清', hint: '2048px 均衡细节' },
        { value: '4K', label: '4K 原生直出', hint: '4096px 旗舰画质' },
      ],
      defaultQuality: m.includes('pro') || m.includes('3') ? '4K' : '2K',
    }
  }
  if (m.includes('gpt-image')) {
    return {
      aspects: ['1:1', '16:9', '9:16'],
      qualities: [
        { value: 'auto', label: 'Auto 自动', hint: '官方默认自适应画质' },
        { value: 'low', label: 'Low 快速', hint: '低算力快速草图' },
        { value: 'medium', label: 'Medium 标准', hint: '均衡速度与细节' },
        { value: 'high', label: 'High 精细', hint: '最高商业海报精修质量' },
      ],
      defaultQuality: 'high',
    }
  }
  if (m.includes('dall-e')) {
    return {
      aspects: ['1:1', '16:9', '9:16'],
      qualities: [
        { value: 'standard', label: 'Standard 标准', hint: 'OpenAI 官方标准画质' },
        { value: 'hd', label: 'HD 高清', hint: 'OpenAI 官方 HD 精细渲染' },
      ],
      defaultQuality: 'hd',
    }
  }
  if (m.includes('midjourney') || m.startsWith('mj')) {
    return {
      aspects: ['1:1', '16:9', '9:16', '4:3', '3:4', '21:9'],
      qualities: [
        { value: 'standard', label: '标准 (1024px)', hint: '四宫格标准出图' },
        { value: 'hd', label: 'HD (2048px)', hint: '高清精修输出' },
        { value: 'raw', label: 'Raw 写实模式', hint: '降低过度美化，保留真实摄影质感' },
      ],
      defaultQuality: 'hd',
    }
  }
  if (m.includes('flux')) {
    return {
      aspects: ['1:1', '16:9', '9:16', '4:3', '3:4', '21:9'],
      qualities: [
        { value: '1K', label: '1MP 标准', hint: '官方标准分辨率' },
        { value: '2K', label: '2MP 高清', hint: '高清商业直出' },
        { value: '4K', label: '4MP Ultra', hint: '最高写实细节输出' },
      ],
      defaultQuality: '2K',
    }
  }
  return {
    aspects: ['1:1', '16:9', '9:16', '4:3', '3:4'],
    qualities: [
      { value: '1K', label: '1K 标准', hint: '标准清晰度输出' },
      { value: '2K', label: '2K 超清', hint: '超清细腻输出' },
    ],
    defaultQuality: '2K',
  }
}

const IMAGE_STYLE_OPTIONS = [
  { value: 'none', label: '不限风格' },
  { value: '电影胶片写实', label: '电影胶片写实' },
  { value: '商业棚拍广告', label: '商业棚拍广告' },
  { value: '国风新中式', label: '国风新中式' },
  { value: '赛博朋克霓虹', label: '赛博朋克霓虹' },
  { value: '3D 潮玩手办', label: '3D 潮玩手办' },
  { value: '日系二次元', label: '日系二次元' },
]

const IMAGE_COUNT_OPTIONS = [
  { value: '1', label: '1 张' },
  { value: '2', label: '2 张' },
  { value: '4', label: '4 张' },
]

const MIDJOURNEY_GROUP_OPTIONS = [{ value: '1', label: '1 组 (4张)' }]

function isMidjourneyImageModel(modelId: string): boolean {
  const lower = modelId.toLowerCase().trim()
  return lower.startsWith('mj-') || lower.includes('midjourney')
}

type ImageStudioTab = 'all' | 'mine' | 'curated'
type OpenPopover = 'model' | 'aspect' | 'quality' | 'style' | 'count' | null

function resolveImageSrc(item: ImageApiOutputItem): string | null {
  if (item.url) return item.url
  if (item.b64_json) return `data:image/png;base64,${item.b64_json}`
  return null
}

function readUrlPrefill(): {
  prompt?: string
  model?: string
  aspect?: string
} {
  if (typeof window === 'undefined') return {}
  const sp = new URLSearchParams(window.location.search)
  return {
    prompt: sp.get('prompt') || undefined,
    model: sp.get('model') || undefined,
    aspect: sp.get('aspect') || undefined,
  }
}

export function ImageStudio() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const prefill = readUrlPrefill()

  const initialCaps = getImageModelCapabilities(prefill.model || 'seedream-5.5')
  const [model, setModel] = useState(prefill.model || 'seedream-5.5')
  const [prompt, setPrompt] = useState(prefill.prompt || '')
  const [aspect, setAspect] = useState(prefill.aspect || '1:1')
  const [quality, setQuality] = useState(initialCaps.defaultQuality)
  const [stylePreset, setStylePreset] = useState('none')
  const [batchCount, setBatchCount] = useState('1')

  const [referenceFile, setReferenceFile] = useState<File | null>(null)
  const [referencePreviewUrl, setReferencePreviewUrl] = useState('')
  const isManualModel = isManualSupportedImageModel(model)

  const mentionAssets: StudioMentionAsset[] = useMemo(
    () =>
      referenceFile && referencePreviewUrl
        ? [
            {
              id: 'img_ref_1',
              token: '@图1',
              label: referenceFile.name,
              previewUrl: referencePreviewUrl,
              hint: '垫图参考图',
            },
          ]
        : [],
    [referenceFile, referencePreviewUrl]
  )

  const [activeTab, setActiveTab] = useState<ImageStudioTab>('all')
  const [searchQ, setSearchQ] = useState('')
  const [openPop, setOpenPop] = useState<OpenPopover>(null)

  const [isGenerating, setIsGenerating] = useState(false)
  const [history, setHistory] = useState<GeneratedImageEntry[]>(() =>
    readLocalHistory<GeneratedImageEntry>(HISTORY_STORAGE_KEY)
  )
  const [lightboxItem, setLightboxItem] = useState<{
    src: string
    title: string
    prompt: string
    model: string
    modeLabel: string
  } | null>(null)

  const { data: pricingMap = {} } = useQuery({
    queryKey: ['studio-pricing-map'],
    queryFn: fetchStudioPricingMap,
    staleTime: 60_000,
  })

  useEffect(() => {
    writeLocalHistory(HISTORY_STORAGE_KEY, history)
  }, [history])

  useEffect(() => {
    const pendingTasks = history.filter(
      (item) => item.status === 'processing' && item.taskId
    )
    if (pendingTasks.length === 0) return

    let cancelled = false
    const poll = async () => {
      for (const pending of pendingTasks) {
        if (cancelled || !pending.taskId) continue
        const res = await fetchManualImageTaskStatus(pending.taskId)
        if (!res || cancelled) continue

        if (res.status === 'SUCCESS') {
          const urls = res.detail?.result_urls ?? []
          const primary = urls[0] || ''
          setHistory((prev) =>
            prev.flatMap((entry) => {
              if (entry.id !== pending.id) return [entry]
              if (urls.length <= 1) {
                return [
                  {
                    ...entry,
                    status: 'completed' as const,
                    src: primary,
                    stageLabel: res.detail?.stage_label || '交付完成',
                  },
                ]
              }
              return urls.map((url, idx) => ({
                ...entry,
                id: idx === 0 ? entry.id : `${entry.id}-${idx}`,
                status: 'completed' as const,
                src: url,
                stageLabel: res.detail?.stage_label || '交付完成',
              }))
            })
          )
          toast.success('高清作品已生成送达！')
        } else if (res.status === 'FAILURE') {
          setHistory((prev) =>
            prev.map((entry) =>
              entry.id === pending.id
                ? {
                    ...entry,
                    status: 'failed' as const,
                    error: res.fail_reason || '已退单并全额退款',
                  }
                : entry
            )
          )
          void refreshStudioUserBalance()
          toast.error(res.fail_reason || '生图任务已退单，额度已全额退还')
        }
      }
    }

    const timer = window.setInterval(() => {
      void poll()
    }, 4000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [history])

  useEffect(() => {
    return () => {
      if (referencePreviewUrl) URL.revokeObjectURL(referencePreviewUrl)
    }
  }, [referencePreviewUrl])

  const togglePop = (key: Exclude<OpenPopover, null>) => {
    setOpenPop((prev) => (prev === key ? null : key))
  }

  const handleReferenceFile = (file?: File) => {
    if (!file) return
    if (referencePreviewUrl) URL.revokeObjectURL(referencePreviewUrl)
    setReferenceFile(file)
    setReferencePreviewUrl(URL.createObjectURL(file))
    toast.success('已设为垫图参考（自动切换为图生图改绘）')
  }

  const clearReferenceFile = () => {
    if (referencePreviewUrl) URL.revokeObjectURL(referencePreviewUrl)
    setReferenceFile(null)
    setReferencePreviewUrl('')
  }

  const imageCaps = getImageModelCapabilities(model)
  const imageAspectOptions = ALL_IMAGE_ASPECT_OPTIONS.filter((opt) =>
    imageCaps.aspects.includes(opt.value)
  )
  const imageQualityOptions = imageCaps.qualities

  const handleImageModelChange = (nextModel: string) => {
    const nextCaps = getImageModelCapabilities(nextModel)
    setModel(nextModel)
    if (isMidjourneyImageModel(nextModel)) {
      setBatchCount('1')
    }
    if (!nextCaps.aspects.includes(aspect)) {
      setAspect(nextCaps.aspects[0] ?? '1:1')
    }
    if (!nextCaps.qualities.some((q) => q.value === quality)) {
      setQuality(nextCaps.defaultQuality)
    }
  }

  const handleUseGeneratedAsReference = async (entry: GeneratedImageEntry) => {
    try {
      const response = await fetch(entry.src)
      const blob = await response.blob()
      const file = new File([blob], `reference-${entry.id}.png`, {
        type: blob.type || 'image/png',
      })
      handleReferenceFile(file)
      setPrompt(entry.prompt)
      handleImageModelChange(entry.model)
      setLightboxItem(null)
    } catch {
      toast.error(t('Could not load image into reference slot'))
    }
  }

  const handleSubmit = async (e?: FormEvent) => {
    e?.preventDefault()
    const cleanPrompt = prompt.trim()
    if (!cleanPrompt) {
      toast.error(t('Please enter a visual prompt'))
      return
    }

    const finalPrompt =
      stylePreset !== 'none' ? `${cleanPrompt}, ${stylePreset}` : cleanPrompt
    const isDalle = model.toLowerCase().includes('dall-e')
    const isSeedream55 = model.toLowerCase().includes('seedream-5.5')
    const sizeTable = isDalle
      ? ASPECT_TO_SIZE_BY_QUALITY.dalle3
      : (ASPECT_TO_SIZE_BY_QUALITY[quality] ?? ASPECT_TO_SIZE_BY_QUALITY.default)
    let size = sizeTable[aspect] || '1024x1024'
    if (isSeedream55) {
      size = ['1:1', '16:9', '9:16', '4:3', '3:4'].includes(aspect)
        ? aspect
        : '1:1'
    }
    const mode: 'txt2img' | 'img2img' = referenceFile ? 'img2img' : 'txt2img'

    setIsGenerating(true)
    setOpenPop(null)
    const effectiveCount = isMidjourneyImageModel(model) ? 1 : Number(batchCount) || 1
    try {
      // Automatically obtain/create platform execution key tied to guest account balance
      const platformKey = await ensurePlatformStudioKey()

      let result: ImageSubmissionResult
      if (referenceFile) {
        const fd = new FormData()
        fd.append('model', model.trim())
        fd.append('prompt', finalPrompt)
        fd.append('n', String(effectiveCount))
        fd.append('size', size)
        fd.append('image', referenceFile)
        result = await editImages(platformKey, fd, {
          manualMode: isManualModel,
        })
      } else {
        result = await generateImages(
          platformKey,
          {
            model: model.trim(),
            prompt: finalPrompt,
            n: effectiveCount,
            size,
            quality: quality === 'auto' ? undefined : quality,
            response_format: 'b64_json',
          },
          { manualMode: isManualModel }
        )
      }

      if (result.manualTask) {
        const now = Date.now()
        const pendingEntry: GeneratedImageEntry = {
          id: result.manualTask.taskId,
          taskId: result.manualTask.taskId,
          src: '',
          prompt: cleanPrompt,
          model: model.trim(),
          size,
          mode,
          status: 'processing',
          stageLabel: result.manualTask.stageLabel,
          createdAt: now,
        }
        setHistory((prev) => [pendingEntry, ...prev])
        setActiveTab('all')
        void refreshStudioUserBalance()
        toast.success('已进入高清精制生成队列，完成后将自动展示结果')
        return
      }

      const outputs: ImageApiOutputItem[] = result.items
      const now = Date.now()
      const created: GeneratedImageEntry[] = []
      outputs.forEach((item, idx) => {
        const src = resolveImageSrc(item)
        if (!src) return
        created.push({
          id: `${now}-${idx}`,
          src,
          prompt: cleanPrompt,
          revisedPrompt: item.revised_prompt,
          model: model.trim(),
          size,
          mode,
          status: 'completed',
          createdAt: now,
        })
      })

      if (created.length === 0) {
        toast.error(t('No image data returned by upstream model'))
        return
      }

      setHistory((prev) => [...created, ...prev])
      setActiveTab('all')
      void refreshStudioUserBalance()
      toast.success(`已成功生成 ${created.length} 张高清作品`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('Generation failed'))
    } finally {
      setIsGenerating(false)
    }
  }

  const isMidjourney = isMidjourneyImageModel(model)
  const priceSummary = formatStudioModelPrice(
    model,
    pricingMap,
    isMidjourney ? 1 : Number(batchCount) || 1
  )
  const priceBadgeText =
    isMidjourney && priceSummary.estimate
      ? `${priceSummary.estimate} / 组 (4张)`
      : priceSummary.badge

  const q = searchQ.trim().toLowerCase()
  const filteredHistory = history.filter(
    (item) =>
      !q ||
      item.prompt.toLowerCase().includes(q) ||
      item.model.toLowerCase().includes(q)
  )
  const filteredCurated = CURATED_IMAGE_GALLERY.filter(
    (item) =>
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.prompt.toLowerCase().includes(q) ||
      item.badge.toLowerCase().includes(q)
  )

  const showMine = activeTab === 'all' || activeTab === 'mine'
  const showCurated = activeTab === 'all' || activeTab === 'curated'

  return (
    <>
      <Header>
        <div className='flex w-full items-center justify-between gap-3'>
          <div className='flex items-center gap-2.5'>
            <span className='bg-primary/10 text-primary flex size-8 items-center justify-center rounded-lg'>
              <HugeiconsIcon
                icon={Image02Icon}
                strokeWidth={1.8}
                className='size-4'
              />
            </span>
            <div>
              <h1 className='text-sm font-semibold tracking-tight sm:text-base'>
                {t('AI Image Studio')}
              </h1>
              <p className='text-muted-foreground hidden text-xs sm:block'>
                免配置直连 · 账户余额自动结算 · 支持文生图与垫图改绘
              </p>
            </div>
          </div>
          <div className='hidden md:block'>
            <StudioAccountStrip />
          </div>
        </div>
      </Header>

      <Main className='overflow-y-auto p-0'>
        <div
          className='studio-cinema-root'
          onClick={() => openPop && setOpenPop(null)}
        >
          {/* 1. Cinema Studio Top Filter Bar */}
          <div className='hf-studio-bar'>
            <div className='hf-studio-tabs'>
              <button
                type='button'
                className={`hf-tab-pill ${activeTab === 'all' ? 'active' : ''}`}
                onClick={() => setActiveTab('all')}
              >
                全部视觉画廊
              </button>
              <button
                type='button'
                className={`hf-tab-pill ${activeTab === 'mine' ? 'active' : ''}`}
                onClick={() => setActiveTab('mine')}
              >
                我的作品
                <span className='hf-tab-count'>{history.length}</span>
              </button>
              <button
                type='button'
                className={`hf-tab-pill ${activeTab === 'curated' ? 'active' : ''}`}
                onClick={() => setActiveTab('curated')}
              >
                4K 商业样片
              </button>
            </div>

            <div className='flex items-center gap-2 pb-2 sm:pb-0'>
              <div className='relative'>
                <Search className='pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[var(--v-dim)]' />
                <input
                  type='text'
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder='搜索提示词或风格...'
                  className='h-9 w-48 rounded-xl border border-transparent bg-[var(--v-hover)] pr-3 pl-9 text-xs text-[var(--v-text)] transition-all outline-none focus:w-64 focus:border-[var(--v-line3)]'
                />
              </div>
            </div>
          </div>

          {/* 2. Unified ai-hub-studio Command Dock */}
          <div className='hf-dock-wrap'>
            <header className='vd-head'>
              <div>
                <div className='vd-eyebrow'>
                  <i />
                  AI IMAGE<span>/</span>视觉生图
                </div>
                <h2 className='vd-title'>AI 视觉生图工作台</h2>
              </div>
              <div className='vd-head-r'>
                <span>平台算力直连 · 无需配置密钥</span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                    isManualModel
                      ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                      : 'border-[var(--v-line2)] bg-[var(--v-field)] text-[var(--v-text2)]'
                  }`}
                  title={
                    isManualModel
                      ? 'Seedream / GPT / MJ 系列自动走平台人工精制交付'
                      : '当前模型自动走 AI 上游 API 极速直出'
                  }
                >
                  {isManualModel ? '通道：人工精制交付' : '通道：AI API 直出'}
                </span>
                <span>{referenceFile ? '图生图 / 垫图改绘' : '文生图高清直出'}</span>
                <span>{priceBadgeText}</span>
              </div>
            </header>

            <form className='hf-dock' onSubmit={handleSubmit}>
              {referenceFile && (
                <div className='flex flex-wrap items-center gap-2 px-5 pt-4'>
                  <span className='inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--v-line2)] bg-[var(--v-field)] pr-2 pl-1 text-xs text-[var(--v-text2)]'>
                    {referencePreviewUrl && (
                      <img
                        src={referencePreviewUrl}
                        alt=''
                        className='size-8 rounded-lg object-cover'
                      />
                    )}
                    <span>垫图参考：{referenceFile.name.slice(0, 20)}</span>
                    <button
                      type='button'
                      onClick={clearReferenceFile}
                      className='flex size-5 items-center justify-center rounded-md text-[var(--v-muted)] hover:bg-[var(--v-hover)] hover:text-[var(--v-text)]'
                      aria-label='移除参考图'
                    >
                      <X className='size-3.5' />
                    </button>
                  </span>
                </div>
              )}

              <div className='hf-dock-input-row'>
                <label
                  className='hf-dock-upload'
                  title='上传参考垫图（自动进入图生图模式）'
                >
                  <input
                    type='file'
                    accept='image/*'
                    className='hidden'
                    onChange={(e) => {
                      handleReferenceFile(e.target.files?.[0])
                      e.currentTarget.value = ''
                    }}
                  />
                  <Plus className='size-4.5' />
                </label>

                <StudioPromptBox
                  value={prompt}
                  onChange={setPrompt}
                  onSubmit={() => void handleSubmit()}
                  onPasteImage={handleReferenceFile}
                  onUploadImage={handleReferenceFile}
                  assets={mentionAssets}
                  showMentionButton={false}
                  title='AI 生图提示词全屏编辑器'
                  placeholder={t(
                    'Describe subject, lighting, camera lens, and composition...'
                  )}
                  extraActions={
                    <button
                      type='button'
                      onClick={() => {
                        const pick =
                          CURATED_IMAGE_GALLERY[
                            Math.floor(
                              Math.random() * CURATED_IMAGE_GALLERY.length
                            )
                          ]
                        if (pick) {
                          setPrompt(pick.prompt)
                          setAspect(pick.aspect)
                        }
                      }}
                      className='inline-flex h-7 items-center gap-1.5 rounded-full border border-[var(--v-line2)] bg-[var(--v-field)] px-3 text-xs font-medium text-[var(--v-text2)] transition hover:border-[var(--v-line3)] hover:text-[var(--v-text)]'
                    >
                      <Wand2 className='size-3.5 text-indigo-500 dark:text-[#d1fe17]' />
                      <span>灵感填入</span>
                    </button>
                  }
                />
              </div>

              {/* Footer Toolbar Strip with Clickable Popover Pills */}
              <div className='hf-dock-foot'>
                <div className='hf-dock-pills'>
                  <DockModelPill
                    model={model}
                    onModelChange={handleImageModelChange}
                    featuredModels={IMAGE_FEATURED_MODELS}
                    matchKeywords={IMAGE_MATCH_KEYWORDS}
                    excludeKeywords={IMAGE_EXCLUDE_KEYWORDS}
                    strictFilter
                    hideExtraModels
                    pricingMap={pricingMap}
                    isOpen={openPop === 'model'}
                    onToggle={() => togglePop('model')}
                    onClose={() => setOpenPop(null)}
                  />

                  <DockAspectPill
                    label='比例'
                    value={aspect}
                    options={imageAspectOptions}
                    onChange={setAspect}
                    isOpen={openPop === 'aspect'}
                    onToggle={() => togglePop('aspect')}
                    onClose={() => setOpenPop(null)}
                  />

                  <DockSelectPill
                    label='清晰度'
                    value={quality}
                    options={imageQualityOptions}
                    onChange={setQuality}
                    isOpen={openPop === 'quality'}
                    onToggle={() => togglePop('quality')}
                    onClose={() => setOpenPop(null)}
                  />

                  <DockSelectPill
                    label='风格'
                    value={stylePreset}
                    options={IMAGE_STYLE_OPTIONS}
                    onChange={setStylePreset}
                    isOpen={openPop === 'style'}
                    onToggle={() => togglePop('style')}
                    onClose={() => setOpenPop(null)}
                  />

                  <DockSelectPill
                    label='数量'
                    value={isMidjourney ? '1' : batchCount}
                    options={
                      isMidjourney
                        ? MIDJOURNEY_GROUP_OPTIONS
                        : IMAGE_COUNT_OPTIONS
                    }
                    onChange={setBatchCount}
                    isOpen={openPop === 'count'}
                    onToggle={() => togglePop('count')}
                    onClose={() => setOpenPop(null)}
                  />
                </div>

                <div className='flex items-center gap-3 sm:ml-auto'>
                  <span className='hidden text-xs text-[var(--v-muted)] xl:inline'>
                    {referenceFile ? '垫图改绘 · 余额结算' : '高清直出 · 余额结算'}
                  </span>
                  <button
                    type='submit'
                    disabled={isGenerating}
                    className='hf-cta-ink'
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className='size-4 animate-spin' />
                        <span>生成中...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className='size-4' />
                        <span>{referenceFile ? '立即改绘' : '立即生成图像'}</span>
                        {priceSummary.estimate && (
                          <span className='rounded-lg bg-[var(--v-ink-chip)] px-2 py-0.5 text-xs font-semibold tabular-nums'>
                            {priceSummary.estimate}
                          </span>
                        )}
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>

          {/* 3. My Generated Works Grid */}
          {showMine && (filteredHistory.length > 0 || activeTab === 'mine') && (
            <section className='mb-10'>
              <div className='mb-3.5 flex items-center justify-between gap-4'>
                <div className='flex items-center gap-2 text-base font-semibold text-[var(--v-text)]'>
                  <HugeiconsIcon
                    icon={Layers01Icon}
                    strokeWidth={1.8}
                    className='size-4 text-[var(--v-muted)]'
                  />
                  <span>我的视觉作品 ({filteredHistory.length})</span>
                </div>
                {history.length > 0 && (
                  <button
                    type='button'
                    onClick={() => setHistory([])}
                    className='text-xs text-[var(--v-muted)] hover:text-destructive'
                  >
                    清空记录
                  </button>
                )}
              </div>

              {filteredHistory.length === 0 ? (
                <div className='flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--v-line2)] bg-[var(--v-card)] px-6 py-14 text-center'>
                  <div className='mb-2 text-sm font-semibold text-[var(--v-text)]'>
                    还没有生成过图片作品
                  </div>
                  <p className='max-w-md text-xs leading-relaxed text-[var(--v-muted)]'>
                    在上方指令台输入画面描述（支持粘贴或上传参考图），或点击下方商业样片一键复刻同款。
                  </p>
                </div>
              ) : (
                <div className='hf-media-grid'>
                  {filteredHistory.map((item) => (
                    <article
                      key={item.id}
                      className='group flex flex-col overflow-hidden rounded-2xl border border-[var(--v-line)] bg-[var(--v-card)] transition duration-300 hover:-translate-y-1 hover:border-[var(--v-line3)]'
                    >
                      <div
                        className={`relative aspect-[4/3] overflow-hidden bg-zinc-950 ${item.src && item.status !== 'processing' && item.status !== 'failed' ? 'cursor-pointer' : ''}`}
                        onClick={() => {
                          if (!item.src || item.status === 'processing' || item.status === 'failed') return
                          setLightboxItem({
                            src: item.src,
                            title: item.model,
                            prompt: item.prompt,
                            model: item.model,
                            modeLabel:
                              item.mode === 'img2img' ? '垫图改绘' : '文生图',
                          })
                        }}
                      >
                        {item.status === 'processing' && (
                          <div className='flex size-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-zinc-900 to-zinc-950 px-4 text-center'>
                            <Loader2 className='size-6 animate-spin text-[#d1fe17]' />
                            <span className='text-xs font-semibold text-white'>
                              {item.stageLabel || '高清精制渲染队列中…'}
                            </span>
                            <span className='text-[11px] text-zinc-400'>
                              完成后将自动呈现在画廊中
                            </span>
                          </div>
                        )}
                        {item.status === 'failed' && (
                          <div className='flex size-full flex-col items-center justify-center gap-1.5 bg-red-950/30 px-4 text-center'>
                            <span className='text-xs font-semibold text-red-400'>
                              订单已退单退款
                            </span>
                            <span className='line-clamp-2 text-[11px] text-red-200/80'>
                              {item.error || '额度已全额退还至您的账户'}
                            </span>
                          </div>
                        )}
                        {item.status !== 'processing' &&
                          item.status !== 'failed' && (
                            <>
                              <img
                                src={item.src}
                                alt={item.prompt}
                                className='size-full object-cover transition duration-500 group-hover:scale-105'
                              />
                              <div className='absolute inset-0 flex items-center justify-center gap-2 bg-black/50 opacity-0 backdrop-blur-[2px] transition group-hover:opacity-100'>
                                <button
                                  type='button'
                                  className='inline-flex h-8 items-center gap-1 rounded-full bg-white px-3 text-xs font-semibold text-zinc-950'
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setLightboxItem({
                                      src: item.src,
                                      title: item.model,
                                      prompt: item.prompt,
                                      model: item.model,
                                      modeLabel:
                                        item.mode === 'img2img'
                                          ? '垫图改绘'
                                          : '文生图',
                                    })
                                  }}
                                >
                                  <Maximize2 className='size-3.5' />
                                  全屏看图
                                </button>
                                <button
                                  type='button'
                                  className='inline-flex h-8 items-center gap-1 rounded-full border border-white/25 bg-black/60 px-3 text-xs font-medium text-white'
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    void handleUseGeneratedAsReference(item)
                                  }}
                                >
                                  作为参考图
                                </button>
                              </div>
                            </>
                          )}
                        <span className='hf-poster-pill absolute top-2.5 left-2.5'>
                          {item.model}
                        </span>
                        <span className='hf-poster-pill absolute top-2.5 right-2.5 gap-1.5'>
                          <span className='size-1.5 rounded-full bg-[#d1fe17]' />
                          {item.size}
                        </span>
                      </div>

                      <div className='flex flex-1 flex-col justify-between gap-2.5 p-3.5'>
                        <p className='line-clamp-2 text-xs leading-relaxed text-[var(--v-text)]'>
                          {item.prompt}
                        </p>
                        <div className='flex items-center justify-between gap-2 text-[11px] text-[var(--v-dim)]'>
                          <button
                            type='button'
                            className='hover:text-[var(--v-text)]'
                            onClick={() => {
                              setPrompt(item.prompt)
                              setModel(item.model)
                            }}
                          >
                            ✦ 做同款
                          </button>
                          <div className='flex items-center gap-1.5'>
                            <a
                              href={item.src}
                              download={`newapi-image-${item.id}.png`}
                              className='rounded-md px-2 py-1 hover:bg-[var(--v-hover)] hover:text-[var(--v-text)]'
                            >
                              下载
                            </a>
                            <button
                              type='button'
                              onClick={() =>
                                setHistory((prev) =>
                                  prev.filter((x) => x.id !== item.id)
                                )
                              }
                              className='rounded-md p-1 hover:bg-destructive/10 hover:text-destructive'
                              aria-label='删除图片'
                            >
                              <Trash2 className='size-3.5' />
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 4. Curated 4K Commercial Visual Showcase Gallery */}
          {showCurated && (
            <section>
              <div className='mb-3.5 flex flex-wrap items-center justify-between gap-2'>
                <div className='flex items-center gap-2 text-base font-semibold text-[var(--v-text)]'>
                  <HugeiconsIcon
                    icon={AiSparklesIcon}
                    strokeWidth={1.8}
                    className='size-4 text-indigo-500 dark:text-[#d1fe17]'
                  />
                  <span>4K 商业视觉灵感画廊 · 点击一键做同款</span>
                </div>
                <span className='text-xs text-[var(--v-dim)]'>
                  GPT-Image · FLUX Pro · Midjourney · Seedream
                </span>
              </div>

              <div className='hf-media-grid'>
                {filteredCurated.map((sample) => (
                  <article
                    key={sample.title}
                    className='hf-poster-card'
                    onClick={() => {
                      setModel(sample.model)
                      setAspect(sample.aspect)
                      setPrompt(sample.prompt)
                      toast.success(`已载入「${sample.title}」同款模型与提示词`)
                    }}
                  >
                    <img src={sample.img} alt={sample.title} loading='lazy' />
                    <div className='hf-poster-scrim'>
                      <div className='flex items-center justify-between gap-2'>
                        <span className='hf-poster-pill'>{sample.badge}</span>
                        <button
                          type='button'
                          className='hf-poster-pill hover:bg-white hover:text-zinc-950'
                          onClick={(e) => {
                            e.stopPropagation()
                            setLightboxItem({
                              src: sample.img,
                              title: sample.title,
                              prompt: sample.prompt,
                              model: sample.model,
                              modeLabel: sample.badge,
                            })
                          }}
                        >
                          预览
                        </button>
                      </div>

                      <div className='flex items-end justify-between gap-2'>
                        <div className='min-w-0'>
                          <div className='truncate text-sm font-bold text-white'>
                            {sample.title}
                          </div>
                          <div className='mt-0.5 truncate text-[11px] text-zinc-300/80'>
                            {sample.prompt}
                          </div>
                        </div>
                        <span className='hf-poster-action shrink-0 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-zinc-950'>
                          ✦ 做同款
                        </span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      </Main>

      {/* Darkroom Image Lightbox Modal */}
      <Dialog
        open={Boolean(lightboxItem)}
        onOpenChange={(open) => {
          if (!open) setLightboxItem(null)
        }}
      >
        <DialogContent className='max-w-4xl border-zinc-800 bg-zinc-950 text-zinc-100'>
          <DialogHeader>
            <DialogTitle className='text-sm font-semibold text-white'>
              {lightboxItem?.title} · {lightboxItem?.modeLabel}
            </DialogTitle>
            <DialogDescription className='text-xs text-zinc-400'>
              {lightboxItem?.prompt}
            </DialogDescription>
          </DialogHeader>

          {lightboxItem && (
            <div className='space-y-4'>
              <div className='overflow-hidden rounded-xl border border-white/10 bg-black'>
                <img
                  src={lightboxItem.src}
                  alt={lightboxItem.title}
                  className='max-h-[65vh] w-full object-contain'
                />
              </div>

              <div className='flex flex-wrap items-center justify-between gap-2'>
                <div className='flex flex-wrap gap-2'>
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    className='border-white/20 bg-white/5 text-white hover:bg-white/15'
                    onClick={() => {
                      void navigator.clipboard?.writeText(lightboxItem.prompt)
                      toast.success('已复制提示词')
                    }}
                  >
                    <Copy className='mr-1.5 size-3.5' />
                    复制提示词
                  </Button>
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    className='border-white/20 bg-white/5 text-white hover:bg-white/15'
                    onClick={() => {
                      setPrompt(lightboxItem.prompt)
                      setModel(lightboxItem.model)
                      setLightboxItem(null)
                      toast.success('已装入提示词与模型')
                    }}
                  >
                    ✦ 做同款
                  </Button>
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    className='border-white/20 bg-white/5 text-white hover:bg-white/15'
                    onClick={() => {
                      navigate({
                        to: '/video-studio',
                        search: { prompt: lightboxItem.prompt } as Record<
                          string,
                          string
                        >,
                      })
                    }}
                  >
                    <HugeiconsIcon
                      icon={Video01Icon}
                      strokeWidth={1.8}
                      className='mr-1.5 size-3.5 text-sky-400'
                    />
                    去生成视频 →
                  </Button>
                </div>

                <Button
                  size='sm'
                  className='bg-white text-zinc-950 hover:bg-zinc-200'
                  render={
                    <a
                      href={lightboxItem.src}
                      download='newapi-image.png'
                    />
                  }
                >
                  <Download className='mr-1.5 size-3.5' />
                  下载高清原图
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
