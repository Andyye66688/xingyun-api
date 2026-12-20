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
  Clock01Icon,
  Video01Icon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useQuery } from '@tanstack/react-query'
import {
  ChevronUp,
  Copy,
  Download,
  Film,
  GitBranch,
  Gem,
  Image as ImageIcon,
  Images,
  LayoutGrid,
  Loader2,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Wand2,
  Workflow,
  X,
} from 'lucide-react'
import {
  type FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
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
  buildStudioTaskVideoUrl,
  createVideoGeneration,
  downloadStudioMediaFile,
  ensurePlatformStudioKey,
  fetchServerVideoTasks,
  fetchStudioModels,
  fetchStudioPricingMap,
  fileToDataUrl,
  isValidStudioServerTaskId,
  pollVideoGeneration,
  refreshStudioUserBalance,
  uploadStudioAsset,
} from '@/features/media-studio/api'
import {
  type AspectOption,
  DockAspectPill,
  DockModelPill,
  DockSelectPill,
  type ModelSpecCard,
  StudioAccountStrip,
} from '@/features/media-studio/components/dock-controls'
import {
  StudioPromptBox,
} from '@/features/media-studio/components/prompt-mention-editor'
import type { StudioMentionAsset } from '@/features/media-studio/lib/prompt-mention'
import {
  CURATED_VIDEO_GALLERY,
  formatStudioModelPrice,
  resolveModelLogo,
} from '@/features/media-studio/curated'
import {
  readLocalHistory,
  writeLocalHistory,
} from '@/features/media-studio/storage'
import type {
  VideoEndpointMode,
  VideoTaskEntry,
} from '@/features/media-studio/types'
import { getPerfMetricsSummary } from '@/features/performance-metrics/api'
import type { PerfModelSummary } from '@/features/performance-metrics/types'
import { formatQuotaWithCurrency } from '@/lib/currency'
import { useAuthStore } from '@/stores/auth-store'

import { InfiniteCanvasWorkspace } from './canvas/infinite-canvas-workspace'
import { ChannelStrategyDialog } from './components/channel-strategy-dialog'
import {
  CHANNEL_STRATEGY_LIST,
  type ChannelStrategyMode,
  VIDEO_GEN_MODE_OPTIONS,
  type VideoGenMode,
  getVideoModelCapabilities,
  mergeDynamicVideoTiers,
  normalizeInitialVideoModel,
  pickChannelByStrategy,
  resolveTierForModel,
} from './model-tiers'

const VIDEO_HISTORY_KEY = 'newapi_video_studio_tasks_v1'
const POLL_INTERVAL_MS = 4500

const VIDEO_MATCH_KEYWORDS = [
  'sora',
  'veo',
  'kling',
  'runway',
  'luma',
  'vidu',
  'hailuo',
  'minimax',
  'wan',
  'happywan',
  'magi',
  'seedance',
  'hseedance',
  'mhseedance',
  'cogvideo',
  'video',
  'pika',
]

const VIDEO_ASPECT_OPTIONS: AspectOption[] = [
  { value: '16:9', label: '横屏', w: 24, h: 14 },
  { value: '9:16', label: '竖屏', w: 14, h: 24 },
  { value: '1:1', label: '方形', w: 18, h: 18 },
  { value: '4:3', label: '经典', w: 22, h: 16 },
  { value: '3:4', label: '竖版', w: 16, h: 22 },
  { value: '21:9', label: '电影', w: 26, h: 11 },
]

const VIDEO_RESOLUTION_OPTIONS = [
  { value: '480p', label: '480p 流畅' },
  { value: '720p', label: '720p 高清' },
  { value: '768p', label: '768p 电影高清' },
  { value: '1080p', label: '1080p 全高清' },
  { value: '1440p', label: '1440p 2K超清' },
  { value: '2k', label: '2K 超清' },
  { value: '4k', label: '4K 影院' },
]

const VIDEO_EXCLUDE_KEYWORDS = [
  'jimeng',
  '-special',
  'gpt-image',
  'dall-e',
  'midjourney',
  'flux',
  'seedream',
  'nano-banana',
]

const RUN_STEPS = ['提交', '排队', '渲染', '同步']

type VideoStudioTab = 'all' | 'mine' | 'curated' | 'account' | 'canvas'
type MineFilter = 'all' | 'completed' | 'active' | 'failed'
type OpenPopover = 'model' | 'duration' | 'aspect' | 'resolution' | null

function readUrlPrefill(): {
  prompt?: string
  model?: string
  aspect?: string
  duration?: string
} {
  if (typeof window === 'undefined') return {}
  const sp = new URLSearchParams(window.location.search)
  return {
    prompt: sp.get('prompt') || undefined,
    model: sp.get('model') || undefined,
    aspect: sp.get('aspect') || undefined,
    duration: sp.get('duration') || undefined,
  }
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

function getRunStageIndex(task: VideoTaskEntry): number {
  const p = task.progress || 0
  if (task.status === 'queued' || p < 20) return 1
  if (p >= 92) return 3
  return 2
}

export function VideoStudio() {
  const { t } = useTranslation()
  const authUser = useAuthStore((s) => s.auth.user)
  const accountBalanceText =
    authUser?.quota != null ? formatQuotaWithCurrency(authUser.quota) : '余额可用'
  const prefill = readUrlPrefill()

  const [model, setModel] = useState(() =>
    normalizeInitialVideoModel(prefill.model)
  )
  const initialCaps = getVideoModelCapabilities(
    normalizeInitialVideoModel(prefill.model)
  )
  const [endpoint] =
    useState<VideoEndpointMode>('video_generations')
  const [prompt, setPrompt] = useState(prefill.prompt || '')
  const [aspectRatio, setAspectRatio] = useState(prefill.aspect || '16:9')
  const [duration, setDuration] = useState(() => {
    const raw = Number(prefill.duration || '5') || 5
    return String(
      Math.max(
        initialCaps.minDuration,
        Math.min(initialCaps.maxDuration, Math.round(raw))
      )
    )
  })
  const [resolution, setResolution] = useState(() =>
    initialCaps.resolutions.includes('720p')
      ? '720p'
      : initialCaps.resolutions[0]
  )

  const [genMode, setGenMode] = useState<VideoGenMode>('txt2vid')
  const [refFile, setRefFile] = useState<File | null>(null)
  const [refPreviewUrl, setRefPreviewUrl] = useState('')
  const [tailFile, setTailFile] = useState<File | null>(null)
  const [tailPreviewUrl, setTailPreviewUrl] = useState('')
  const [omniRefs, setOmniRefs] = useState<
    { file: File; url: string }[]
  >([])

  const [activeTab, setActiveTab] = useState<VideoStudioTab>('all')
  const [mineFilter, setMineFilter] = useState<MineFilter>('all')
  const [searchQ, setSearchQ] = useState('')
  const [openPop, setOpenPop] = useState<OpenPopover>(null)
  const [strategy, setStrategy] = useState<ChannelStrategyMode>('stable')
  const [lockedChannel, setLockedChannel] = useState<string | null>(null)
  const [strategyDialogOpen, setStrategyDialogOpen] = useState(false)

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isPollingNow, setIsPollingNow] = useState(false)
  const [tickNow, setTickNow] = useState(() => Date.now())
  const [tasks, setTasks] = useState<VideoTaskEntry[]>(() =>
    readLocalHistory<VideoTaskEntry>(VIDEO_HISTORY_KEY).filter(
      (item) =>
        item.taskId !== '云端派单中' &&
        !(item.id.startsWith('local-') && item.status === 'queued')
    )
  )
  const [lightboxTask, setLightboxTask] = useState<{
    taskId?: string
    videoUrl: string
    model: string
    prompt: string
    specs: string
  } | null>(null)
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null)

  const handleDownloadStudioVideo = useCallback(
    async (key: string, videoUrl: string, filename: string, taskId?: string) => {
      if (downloadingKey === key) return
      setDownloadingKey(key)
      try {
        const mode = await downloadStudioMediaFile(videoUrl, filename, taskId)
        if (mode === 'opened') {
          toast.info('已在新标签页打开视频，可右键另存为 MP4')
        } else {
          toast.success('已开始下载视频 MP4')
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : '视频下载失败')
      } finally {
        setDownloadingKey((cur) => (cur === key ? null : cur))
      }
    },
    [downloadingKey]
  )

  const tasksRef = useRef(tasks)
  useEffect(() => {
    tasksRef.current = tasks
  }, [tasks])
  const wheelListRef = useRef<HTMLDivElement | null>(null)
  const insertAtCursorRef = useRef<(token: string) => void>(() => {})

  const registerPromptInserter = useCallback(
    (fn: (token: string) => void) => {
      insertAtCursorRef.current = fn
    },
    []
  )

  const insertTokenAtCursor = useCallback((token: string) => {
    insertAtCursorRef.current(token)
  }, [])

  const { data: pricingMap = {} } = useQuery({
    queryKey: ['studio-pricing-map'],
    queryFn: fetchStudioPricingMap,
    staleTime: 60_000,
  })

  const { data: userModels = [] } = useQuery({
    queryKey: ['studio-user-models'],
    queryFn: fetchStudioModels,
    staleTime: 60_000,
  })

  const { data: perfSummary } = useQuery({
    queryKey: ['studio-perf-metrics'],
    queryFn: () => getPerfMetricsSummary(24),
    staleTime: 60_000,
  })

  const perfMap = useMemo(() => {
    const map: Record<string, PerfModelSummary> = {}
    for (const item of perfSummary?.data?.models ?? []) {
      map[item.model_name] = item
      map[item.model_name.toLowerCase()] = item
    }
    return map
  }, [perfSummary])

  const videoTiers = useMemo(
    () =>
      mergeDynamicVideoTiers(
        userModels,
        pricingMap,
        VIDEO_MATCH_KEYWORDS,
        VIDEO_EXCLUDE_KEYWORDS
      ),
    [userModels, pricingMap]
  )

  const tierCards: ModelSpecCard[] = useMemo(
    () =>
      videoTiers.map((tier) => ({
        id: tier.defaultModel,
        name: tier.name,
        desc: tier.desc,
        tag: tier.tag,
      })),
    [videoTiers]
  )

  const activeTier = useMemo(
    () => resolveTierForModel(model, videoTiers),
    [model, videoTiers]
  )

  const activeStrategyMeta =
    CHANNEL_STRATEGY_LIST.find((s) => s.id === strategy) ??
    CHANNEL_STRATEGY_LIST[0]

  const {
    data: serverTasks = [],
    isFetching: loadingServerTasks,
    refetch: refetchServerTasks,
  } = useQuery({
    queryKey: ['studio-server-video-tasks'],
    queryFn: fetchServerVideoTasks,
    staleTime: 30_000,
  })

  useEffect(() => {
    writeLocalHistory(
      VIDEO_HISTORY_KEY,
      tasks.filter(
        (item) =>
          item.taskId !== '云端派单中' &&
          !(item.id.startsWith('local-') && item.status === 'queued')
      )
    )
  }, [tasks])

  useEffect(() => {
    return () => {
      if (refPreviewUrl) URL.revokeObjectURL(refPreviewUrl)
    }
  }, [refPreviewUrl])

  useEffect(() => {
    return () => {
      if (tailPreviewUrl) URL.revokeObjectURL(tailPreviewUrl)
    }
  }, [tailPreviewUrl])

  const modelCaps = getVideoModelCapabilities(model)
  const durationMin = modelCaps.minDuration
  const durationMax = modelCaps.maxDuration
  const durationTicks = modelCaps.durationTicks
  const resolutionOptions = VIDEO_RESOLUTION_OPTIONS.filter((opt) =>
    modelCaps.resolutions.includes(opt.value)
  )
  const genModeOptions = VIDEO_GEN_MODE_OPTIONS.filter((opt) =>
    modelCaps.modes.includes(opt.value)
  )
  const activeGenModeMeta =
    VIDEO_GEN_MODE_OPTIONS.find((opt) => opt.value === genMode) ??
    VIDEO_GEN_MODE_OPTIONS[0]

  const activeTaskCount = tasks.filter(
    (item) => item.status === 'queued' || item.status === 'in_progress'
  ).length

  useEffect(() => {
    if (activeTaskCount === 0) return
    const timer = window.setInterval(() => {
      setTickNow(Date.now())
    }, 1000)
    return () => window.clearInterval(timer)
  }, [activeTaskCount])

  const isPollingRef = useRef(false)

  const pollPendingTasks = useCallback(async () => {
    if (isPollingRef.current) return
    const active = tasksRef.current.filter(
      (item) =>
        (item.status === 'queued' || item.status === 'in_progress') &&
        Boolean(item.taskId) &&
        item.taskId !== '云端派单中' &&
        item.taskId !== '建单失败'
    )
    if (active.length === 0) return

    isPollingRef.current = true
    setIsPollingNow(true)
    try {
      const platformKey = await ensurePlatformStudioKey()
      const updates = await Promise.allSettled(
        active.map(async (item) => {
          const latest = await pollVideoGeneration(
            platformKey,
            item.endpoint,
            item.taskId
          )
          return { id: item.id, latest }
        })
      )

      let finishedAny = false
      setTasks((prev) =>
        prev.map((entry) => {
          const found = updates.find(
            (res) => res.status === 'fulfilled' && res.value.id === entry.id
          )
          if (!found || found.status !== 'fulfilled') return entry
          const { latest } = found.value
          if (
            latest.status === 'completed' ||
            latest.status === 'failed'
          ) {
            finishedAny = true
          }
          return {
            ...entry,
            status: latest.status,
            progress: latest.progress,
            videoUrl: latest.videoUrl ?? entry.videoUrl,
            error: latest.error ?? entry.error,
            updatedAt: Date.now(),
          }
        })
      )
      if (finishedAny) {
        void refreshStudioUserBalance()
      }
    } finally {
      isPollingRef.current = false
      setIsPollingNow(false)
    }
  }, [])

  useEffect(() => {
    if (activeTaskCount === 0) return
    const timer = window.setInterval(() => {
      void pollPendingTasks()
    }, POLL_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [activeTaskCount, pollPendingTasks])

  const togglePop = (key: Exclude<OpenPopover, null>) => {
    setOpenPop((prev) => (prev === key ? null : key))
  }

  const updateDuration = (nextNum: number) => {
    const clamped = Math.max(
      durationMin,
      Math.min(durationMax, Math.round(nextNum))
    )
    setDuration(String(clamped))
  }

  const handleModelChange = (nextModel: string) => {
    const normalized = normalizeInitialVideoModel(nextModel)
    const nextCaps = getVideoModelCapabilities(normalized)
    setModel(normalized)
    const currSec = Number(duration) || nextCaps.minDuration
    const clampedSec = Math.max(
      nextCaps.minDuration,
      Math.min(nextCaps.maxDuration, Math.round(currSec))
    )
    setDuration(String(clampedSec))
    if (!nextCaps.resolutions.includes(resolution)) {
      setResolution(
        nextCaps.resolutions.includes('720p')
          ? '720p'
          : nextCaps.resolutions[0]
      )
    }
    if (!nextCaps.modes.includes(genMode)) {
      setGenMode(nextCaps.modes[0] ?? 'txt2vid')
    }
  }

  const handleTierSelect = (tierDefaultModel: string) => {
    const targetTier = resolveTierForModel(tierDefaultModel, videoTiers)
    setLockedChannel(null)
    const bestChannel = pickChannelByStrategy({
      tier: targetTier,
      strategy,
      pricingMap,
      perfMap,
      durationSeconds: Number(duration) || 5,
      resolution,
    })
    handleModelChange(bestChannel)
  }

  const handleSelectStrategy = (nextStrategy: ChannelStrategyMode) => {
    setStrategy(nextStrategy)
    setLockedChannel(null)
    const bestChannel = pickChannelByStrategy({
      tier: activeTier,
      strategy: nextStrategy,
      pricingMap,
      perfMap,
      durationSeconds: Number(duration) || 5,
      resolution,
    })
    handleModelChange(bestChannel)
  }

  const handleLockChannel = (channelId: string | null) => {
    setLockedChannel(channelId)
    if (channelId) {
      handleModelChange(channelId)
      return
    }
    const bestChannel = pickChannelByStrategy({
      tier: activeTier,
      strategy,
      pricingMap,
      perfMap,
      durationSeconds: Number(duration) || 5,
      resolution,
    })
    handleModelChange(bestChannel)
  }

  const uploadedAssetPromiseRef = useRef(new WeakMap<File, Promise<string>>())

  const resolveReferenceAssetUrl = useCallback((file: File) => {
    const existing = uploadedAssetPromiseRef.current.get(file)
    if (existing) return existing
    const p = uploadStudioAsset(file).catch(() => {
      uploadedAssetPromiseRef.current.delete(file)
      return fileToDataUrl(file)
    })
    uploadedAssetPromiseRef.current.set(file, p)
    return p
  }, [])

  const handleRefImage = (file?: File) => {
    if (!file) return
    void resolveReferenceAssetUrl(file)
    if (genMode === 'omni') {
      const nextUrl = URL.createObjectURL(file)
      setOmniRefs((prev) => (prev.length >= 9 ? prev : [...prev, { file, url: nextUrl }]))
      toast.success('已添加多图参考素材')
      return
    }
    if (refPreviewUrl) URL.revokeObjectURL(refPreviewUrl)
    setRefFile(file)
    setRefPreviewUrl(URL.createObjectURL(file))
    if (genMode === 'txt2vid') {
      setGenMode(modelCaps.modes.includes('img2vid') ? 'img2vid' : 'first_last')
      toast.success('已加载参考首帧（已自动切换为图生视频）')
    } else {
      toast.success('已加载首帧图片')
    }
  }

  const handleTailImage = (file?: File) => {
    if (!file) return
    void resolveReferenceAssetUrl(file)
    if (tailPreviewUrl) URL.revokeObjectURL(tailPreviewUrl)
    setTailFile(file)
    setTailPreviewUrl(URL.createObjectURL(file))
    if (genMode !== 'first_last' && modelCaps.modes.includes('first_last')) {
      setGenMode('first_last')
    }
    toast.success('已加载尾帧图片')
  }

  const clearRefImage = () => {
    if (refPreviewUrl) URL.revokeObjectURL(refPreviewUrl)
    setRefFile(null)
    setRefPreviewUrl('')
  }

  const clearTailImage = () => {
    if (tailPreviewUrl) URL.revokeObjectURL(tailPreviewUrl)
    setTailFile(null)
    setTailPreviewUrl('')
  }

  const removeOmniRef = (index: number) => {
    setOmniRefs((prev) => {
      const target = prev[index]
      if (target) URL.revokeObjectURL(target.url)
      return prev.filter((_, i) => i !== index)
    })
  }

  const handleSubmit = async (e?: FormEvent) => {
    e?.preventDefault()
    if (isSubmitting) return
    const cleanPrompt = prompt.trim()
    if (!cleanPrompt && !refFile && !tailFile && omniRefs.length === 0) {
      toast.error(t('Please enter a video motion prompt'))
      return
    }

    const mode: 'txt2vid' | 'img2vid' =
      genMode === 'txt2vid' && !refFile && !tailFile && omniRefs.length === 0
        ? 'txt2vid'
        : 'img2vid'

    const capturedModel = model.trim()
    const capturedPrompt = cleanPrompt || 'Smooth cinematic camera motion'
    const capturedDuration = duration
    const capturedAspect = aspectRatio
    const capturedResolution = resolution
    const capturedGenMode = genMode
    const capturedRefFile = refFile
    const capturedTailFile = tailFile
    const capturedOmniFiles = omniRefs.map((item) => item.file)
    const localId = `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    const nowTs = Date.now()

    const optimisticEntry: VideoTaskEntry = {
      id: localId,
      taskId: '云端派单中',
      model: capturedModel,
      prompt: capturedPrompt,
      mode,
      endpoint,
      aspectRatio: capturedAspect,
      duration: capturedDuration,
      resolution: capturedResolution,
      status: 'queued',
      progress: 5,
      createdAt: nowTs,
      updatedAt: nowTs,
    }

    setOpenPop(null)
    setIsSubmitting(true)
    window.setTimeout(() => setIsSubmitting(false), 350)
    setTasks((prev) => [optimisticEntry, ...prev])
    setActiveTab('all')
    setMineFilter('all')

    try {
      const platformKey = await ensurePlatformStudioKey()
      let imageDataUrl: string | undefined
      let tailDataUrl: string | undefined
      let omniDataUrls: string[] = []
      if (capturedRefFile) {
        imageDataUrl = await resolveReferenceAssetUrl(capturedRefFile)
      }
      if (capturedTailFile) {
        tailDataUrl = await resolveReferenceAssetUrl(capturedTailFile)
      }
      if (capturedOmniFiles.length > 0) {
        omniDataUrls = await Promise.all(
          capturedOmniFiles.map((f) => resolveReferenceAssetUrl(f))
        )
        if (!imageDataUrl) {
          imageDataUrl = omniDataUrls[0]
        }
      }

      let orderedImages: string[] = []
      if (capturedGenMode === 'omni' && omniDataUrls.length > 0) {
        orderedImages = omniDataUrls
      } else if (capturedGenMode === 'first_last') {
        orderedImages = [imageDataUrl, tailDataUrl].filter(
          (u): u is string => Boolean(u)
        )
      } else if (imageDataUrl) {
        orderedImages = [imageDataUrl]
      }

      const response = await createVideoGeneration(platformKey, endpoint, {
        model: capturedModel,
        prompt: capturedPrompt,
        seconds: capturedDuration,
        aspect_ratio: capturedAspect,
        ratio: capturedAspect,
        resolution: capturedResolution,
        mode: capturedGenMode,
        ...(orderedImages.length > 0 ? { images: orderedImages } : {}),
        ...(imageDataUrl
          ? { image: imageDataUrl, image_url: imageDataUrl }
          : {}),
        ...(capturedGenMode === 'first_last' && tailDataUrl
          ? { tail_image: tailDataUrl, last_frame_image: tailDataUrl }
          : {}),
        ...(capturedGenMode === 'omni' && omniDataUrls.length > 0
          ? { reference_images: omniDataUrls }
          : {}),
      })

      if (!response.taskId) {
        const msg = t('Upstream did not return a video task ID')
        setTasks((prev) =>
          prev.map((item) =>
            item.id === localId
              ? {
                  ...item,
                  status: 'failed',
                  error: msg,
                  updatedAt: Date.now(),
                }
              : item
          )
        )
        toast.error(msg)
        return
      }

      setTasks((prev) =>
        prev.map((item) =>
          item.id === localId
            ? {
                ...item,
                taskId: response.taskId,
                status: response.status,
                progress: Math.max(8, response.progress),
                videoUrl: response.videoUrl,
                error: response.error,
                updatedAt: Date.now(),
              }
            : item
        )
      )
      void refreshStudioUserBalance()
      toast.success(`视频任务已提交云端渲染（任务号 ${response.taskId}）`)
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('Submission failed')
      setTasks((prev) =>
        prev.map((item) =>
          item.id === localId
            ? {
                ...item,
                taskId: '建单失败',
                status: 'failed',
                error: msg,
                updatedAt: Date.now(),
              }
            : item
        )
      )
      toast.error(msg)
    }
  }

  const priceSummary = formatStudioModelPrice(model, pricingMap, 1, {
    seconds: Number(duration) || durationMin,
    resolution,
  })

  const q = searchQ.trim().toLowerCase()
  const mySearched = tasks.filter(
    (item) =>
      !q ||
      item.prompt.toLowerCase().includes(q) ||
      item.model.toLowerCase().includes(q) ||
      item.taskId.toLowerCase().includes(q)
  )
  const completedCount = mySearched.filter(
    (x) => x.status === 'completed'
  ).length
  const runningCount = mySearched.filter(
    (x) => x.status === 'queued' || x.status === 'in_progress'
  ).length
  const failedCount = mySearched.filter((x) => x.status === 'failed').length

  const visibleTasks = mySearched.filter((item) => {
    if (mineFilter === 'completed') return item.status === 'completed'
    if (mineFilter === 'active') {
      return item.status === 'queued' || item.status === 'in_progress'
    }
    if (mineFilter === 'failed') return item.status === 'failed'
    return true
  })

  const filteredCurated = CURATED_VIDEO_GALLERY.filter(
    (item) =>
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.prompt.toLowerCase().includes(q) ||
      item.cam.toLowerCase().includes(q)
  )

  const showMine = activeTab === 'all' || activeTab === 'mine'
  const showCurated = activeTab === 'all' || activeTab === 'curated'
  const showAccountLogs = activeTab === 'account'

  const mentionAssets: StudioMentionAsset[] = useMemo(() => {
    if (genMode === 'omni') {
      return omniRefs.map((item, idx) => ({
        id: `${item.url}_${idx}`,
        token: `@图${idx + 1}`,
        label: item.file.name,
        previewUrl: item.url,
        hint: `全能参考素材 ${idx + 1}`,
      }))
    }
    const list: StudioMentionAsset[] = []
    if (refFile && refPreviewUrl) {
      list.push({
        id: 'ref_first',
        token: '@图1',
        label: refFile.name,
        previewUrl: refPreviewUrl,
        hint: genMode === 'first_last' ? '首帧图片' : '参考首帧',
      })
    }
    if (genMode === 'first_last' && tailFile && tailPreviewUrl) {
      list.push({
        id: 'ref_tail',
        token: '@图2',
        label: tailFile.name,
        previewUrl: tailPreviewUrl,
        hint: '尾帧图片',
      })
    }
    return list
  }, [genMode, omniRefs, refFile, refPreviewUrl, tailFile, tailPreviewUrl])

  const durationSecsList = Array.from(
    { length: durationMax - durationMin + 1 },
    (_, i) => durationMin + i
  )

  return (
    <>
      <Header>
        <div className='flex w-full items-center justify-between gap-3'>
          <div className='flex items-center gap-2.5'>
            <span className='bg-primary/10 text-primary flex size-8 items-center justify-center rounded-lg'>
              <HugeiconsIcon
                icon={Video01Icon}
                strokeWidth={1.8}
                className='size-4'
              />
            </span>
            <div>
              <h1 className='text-sm font-semibold tracking-tight sm:text-base'>
                {t('AI Video Studio')}
              </h1>
              <p className='text-muted-foreground hidden text-xs sm:block'>
                免配置直连 · 账户余额自动结算 · 支持文生视频与首帧参考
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
                全部放映厅
              </button>
              <button
                type='button'
                className={`hf-tab-pill ${activeTab === 'mine' ? 'active' : ''}`}
                onClick={() => setActiveTab('mine')}
              >
                我的作品
                <span className='hf-tab-count'>{tasks.length}</span>
              </button>
              <button
                type='button'
                className={`hf-tab-pill ${activeTab === 'curated' ? 'active' : ''}`}
                onClick={() => setActiveTab('curated')}
              >
                官方运镜样片灵感
              </button>
              <button
                type='button'
                className={`hf-tab-pill ${activeTab === 'account' ? 'active' : ''}`}
                onClick={() => setActiveTab('account')}
              >
                云端任务记录
                <span className='hf-tab-count'>{serverTasks.length}</span>
              </button>
              <button
                type='button'
                className={`hf-tab-pill ${activeTab === 'canvas' ? 'active' : ''}`}
                onClick={() => setActiveTab('canvas')}
              >
                <Workflow className='mr-1 inline size-3.5' />
                无限画布
              </button>
            </div>

            <div className='flex items-center gap-2 pb-2 sm:pb-0'>
              <div className='relative'>
                <Search className='pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[var(--v-dim)]' />
                <input
                  type='text'
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder='搜索提示词或模型...'
                  className='h-9 w-44 rounded-xl border border-transparent bg-[var(--v-hover)] pr-3 pl-9 text-xs text-[var(--v-text)] transition-all outline-none focus:w-60 focus:border-[var(--v-line3)]'
                />
              </div>
              <button
                type='button'
                onClick={() => {
                  void pollPendingTasks()
                  void refetchServerTasks()
                }}
                className='inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-medium text-[var(--v-muted)] transition hover:bg-[var(--v-hover)] hover:text-[var(--v-text)]'
              >
                <RefreshCw
                  className={`size-3.5 ${isPollingNow || loadingServerTasks ? 'animate-spin' : ''}`}
                />
                <span>刷新状态</span>
              </button>
            </div>
          </div>

          {/* 2. Unified Command Dock (hidden when Infinite Canvas workspace is active) */}
          {activeTab === 'canvas' ? (
            <InfiniteCanvasWorkspace
              videoModels={tierCards}
              pricingMap={pricingMap}
              accountBalanceLabel={accountBalanceText}
              onExitCanvas={() => setActiveTab('all')}
              onOpenCinemaVideo={(videoUrl, modelTitle, videoPrompt, specs) =>
                setLightboxTask({
                  videoUrl,
                  model: modelTitle,
                  prompt: videoPrompt,
                  specs,
                })
              }
            />
          ) : (
            <div className='hf-dock-wrap'>
            <header className='vd-head'>
              <div>
                <div className='vd-eyebrow'>
                  <i />
                  AI VIDEO<span>/</span>导演台
                </div>
                <h2 className='vd-title'>AI 视频导演台</h2>
              </div>
              <div className='vd-head-r'>
                <span>Sora · Veo · Kling · Runway · Seedance</span>
                <span>平台算力直连 · 无需配置密钥</span>
                <span>{priceSummary.badge}</span>
              </div>
            </header>

            {activeTier.isSpecialTier && (
              <div className='mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300/60 bg-amber-50/85 px-4 py-2 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300'>
                <span>
                  提示：当前为特价按次档（高峰期可能排队）。如需 1080P/4K 高规格或高并发稳定出片，建议切换按秒档或点击底部「{activeStrategyMeta.label}」调整渠道策略。
                </span>
              </div>
            )}

            <form className='hf-dock' onSubmit={handleSubmit}>
              <div className='flex flex-wrap items-center justify-between gap-2 border-b border-[var(--v-line)] px-4 py-2.5'>
                <div
                  role='tablist'
                  aria-label='生成模式'
                  className='flex flex-wrap items-center gap-1 rounded-full border border-[var(--v-line)] bg-[var(--v-field)] p-1'
                >
                  {genModeOptions.map((opt) => {
                    const active = genMode === opt.value
                    const modeIconMap: Record<VideoGenMode, typeof LayoutGrid> = {
                      txt2vid: LayoutGrid,
                      img2vid: ImageIcon,
                      first_last: Images,
                      omni: Gem,
                    }
                    const Icon = modeIconMap[opt.value] ?? Gem
                    return (
                      <button
                        key={opt.value}
                        type='button'
                        role='tab'
                        aria-selected={active}
                        onClick={() => setGenMode(opt.value)}
                        title={opt.hint}
                        className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'bg-[var(--v-ink)] text-[var(--v-ink-fg)] shadow-xs'
                            : 'text-[var(--v-muted)] hover:bg-[var(--v-hover)] hover:text-[var(--v-text)]'
                        }`}
                      >
                        <Icon className='size-3.5' />
                        {opt.label}
                      </button>
                    )
                  })}
                </div>
                <span className='hidden items-center gap-1.5 font-mono text-[11px] text-[var(--v-dim)] sm:inline-flex'>
                  <span>{activeTier.name}</span>
                  <span>·</span>
                  <span>{model}</span>
                </span>
              </div>

              {(refFile ||
                tailFile ||
                omniRefs.length > 0 ||
                genMode === 'img2vid' ||
                genMode === 'first_last' ||
                genMode === 'omni') && (
                <div className='flex flex-wrap items-center gap-2 px-5 pt-4'>
                  {(genMode === 'img2vid' ||
                    genMode === 'first_last' ||
                    refFile) &&
                    (refFile ? (
                      <span className='inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--v-line2)] bg-[var(--v-field)] pr-2 pl-1 text-xs text-[var(--v-text2)]'>
                        {refPreviewUrl && (
                          <img
                            src={refPreviewUrl}
                            alt=''
                            className='size-8 rounded-lg object-cover'
                          />
                        )}
                        <button
                          type='button'
                          onClick={() => insertTokenAtCursor('@图1')}
                          className='font-semibold text-indigo-500 hover:underline dark:text-[#d1fe17]'
                          title='点击在光标处插入 @图1'
                        >
                          {genMode === 'first_last' ? '首帧' : '@图1'}
                        </button>
                        <span>{refFile.name.slice(0, 14)}</span>
                        <button
                          type='button'
                          onClick={clearRefImage}
                          className='flex size-5 items-center justify-center rounded-md text-[var(--v-muted)] hover:bg-[var(--v-hover)] hover:text-[var(--v-text)]'
                          aria-label='移除首帧图片'
                        >
                          <X className='size-3.5' />
                        </button>
                      </span>
                    ) : (
                      <label className='inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-dashed border-[var(--v-line3)] bg-[var(--v-field)] px-3 text-xs font-medium text-[var(--v-muted)] transition hover:text-[var(--v-text)]'>
                        <input
                          type='file'
                          accept='image/*'
                          className='hidden'
                          onChange={(e) => {
                            handleRefImage(e.target.files?.[0])
                            e.currentTarget.value = ''
                          }}
                        />
                        <Plus className='size-3.5' />
                        <span>上传首帧图片</span>
                      </label>
                    ))}

                  {genMode === 'first_last' &&
                    (tailFile ? (
                      <span className='inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--v-line2)] bg-[var(--v-field)] pr-2 pl-1 text-xs text-[var(--v-text2)]'>
                        {tailPreviewUrl && (
                          <img
                            src={tailPreviewUrl}
                            alt=''
                            className='size-8 rounded-lg object-cover'
                          />
                        )}
                        <span className='font-semibold text-indigo-500 dark:text-[#d1fe17]'>
                          尾帧
                        </span>
                        <span>{tailFile.name.slice(0, 14)}</span>
                        <button
                          type='button'
                          onClick={clearTailImage}
                          className='flex size-5 items-center justify-center rounded-md text-[var(--v-muted)] hover:bg-[var(--v-hover)] hover:text-[var(--v-text)]'
                          aria-label='移除尾帧图片'
                        >
                          <X className='size-3.5' />
                        </button>
                      </span>
                    ) : (
                      <label className='inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-dashed border-[var(--v-line3)] bg-[var(--v-field)] px-3 text-xs font-medium text-[var(--v-muted)] transition hover:text-[var(--v-text)]'>
                        <input
                          type='file'
                          accept='image/*'
                          className='hidden'
                          onChange={(e) => {
                            handleTailImage(e.target.files?.[0])
                            e.currentTarget.value = ''
                          }}
                        />
                        <Plus className='size-3.5' />
                        <span>上传尾帧图片</span>
                      </label>
                    ))}

                  {genMode === 'omni' && (
                    <>
                      {omniRefs.map((item, idx) => (
                        <span
                          key={item.url}
                          className='inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--v-line2)] bg-[var(--v-field)] pr-2 pl-1 text-xs text-[var(--v-text2)]'
                        >
                          <img
                            src={item.url}
                            alt=''
                            className='size-8 rounded-lg object-cover'
                          />
                          <button
                            type='button'
                            onClick={() => insertTokenAtCursor(`@图${idx + 1}`)}
                            className='font-semibold text-indigo-500 hover:underline dark:text-[#d1fe17]'
                            title={`点击在光标处插入 @图${idx + 1}`}
                          >
                            @图{idx + 1}
                          </button>
                          <button
                            type='button'
                            onClick={() => removeOmniRef(idx)}
                            className='flex size-5 items-center justify-center rounded-md text-[var(--v-muted)] hover:bg-[var(--v-hover)] hover:text-[var(--v-text)]'
                          >
                            <X className='size-3.5' />
                          </button>
                        </span>
                      ))}
                      <label className='inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-dashed border-[var(--v-line3)] bg-[var(--v-field)] px-3 text-xs font-medium text-[var(--v-muted)] transition hover:text-[var(--v-text)]'>
                        <input
                          type='file'
                          accept='image/*'
                          multiple
                          className='hidden'
                          onChange={(e) => {
                            const files = [...(e.target.files || [])]
                            files.forEach((f) => handleRefImage(f))
                            e.currentTarget.value = ''
                          }}
                        />
                        <Plus className='size-3.5' />
                        <span>添加参考素材（支持多图）</span>
                      </label>
                    </>
                  )}
                </div>
              )}

              <div className='hf-dock-input-row'>
                <label
                  className='hf-dock-upload'
                  title='上传首帧参考图（支持文生视频 / 图生视频）'
                >
                  <input
                    type='file'
                    accept='image/*'
                    multiple={genMode === 'omni'}
                    className='hidden'
                    onChange={(e) => {
                      const files = [...(e.target.files || [])]
                      if (genMode === 'omni') {
                        files.forEach((f) => handleRefImage(f))
                      } else {
                        handleRefImage(files[0])
                      }
                      e.currentTarget.value = ''
                    }}
                  />
                  <Plus className='size-4.5' />
                </label>

                <StudioPromptBox
                  value={prompt}
                  onChange={setPrompt}
                  onSubmit={() => void handleSubmit()}
                  onPasteImage={handleRefImage}
                  onUploadImage={handleRefImage}
                  assets={mentionAssets}
                  onRegisterInserter={registerPromptInserter}
                  title='AI 视频导演脚本全屏编辑器'
                  placeholder={t(
                    'Describe subject action, camera tracking, lighting, and atmosphere...'
                  )}
                  extraActions={
                    <button
                      type='button'
                      onClick={() => {
                        const pick =
                          CURATED_VIDEO_GALLERY[
                            Math.floor(
                              Math.random() * CURATED_VIDEO_GALLERY.length
                            )
                          ]
                        if (pick) {
                          setPrompt(pick.prompt)
                          setAspectRatio(pick.aspect)
                          updateDuration(Number(pick.dur) || 5)
                        }
                      }}
                      className='inline-flex h-7 items-center gap-1.5 rounded-full border border-[var(--v-line2)] bg-[var(--v-field)] px-3 text-xs font-medium text-[var(--v-text2)] transition hover:border-[var(--v-line3)] hover:text-[var(--v-text)]'
                    >
                      <Wand2 className='size-3.5 text-indigo-500 dark:text-[#d1fe17]' />
                      <span>运镜灵感</span>
                    </button>
                  }
                />
              </div>

              {/* Footer Toolbar Strip with Interactive Pills */}
              <div className='hf-dock-foot'>
                <div className='hf-dock-pills'>
                  <DockModelPill
                    model={model}
                    onModelChange={handleTierSelect}
                    featuredModels={tierCards}
                    matchKeywords={VIDEO_MATCH_KEYWORDS}
                    excludeKeywords={VIDEO_EXCLUDE_KEYWORDS}
                    activeFamilyId={activeTier.defaultModel}
                    activeLabelOverride={activeTier.name}
                    hideExtraModels
                    pricingMap={pricingMap}
                    priceContext={{
                      seconds: Number(duration) || durationMin,
                      resolution,
                    }}
                    isOpen={openPop === 'model'}
                    onToggle={() => togglePop('model')}
                    onClose={() => setOpenPop(null)}
                  />

                  <button
                    type='button'
                    onClick={() => {
                      setOpenPop(null)
                      setStrategyDialogOpen(true)
                    }}
                    title='点击打开「选择渠道策略」，支持自动匹配或锁定单条真实渠道'
                    className={`hf-ctrl-pill font-medium ${lockedChannel ? 'border-sky-400/70 text-sky-600 dark:text-sky-400' : ''}`}
                  >
                    {lockedChannel ? (
                      <Lock className='size-3.5 text-sky-500' />
                    ) : (
                      <GitBranch className='size-3.5 text-indigo-500 dark:text-[#d1fe17]' />
                    )}
                    <span className='max-w-[185px] truncate'>
                      {lockedChannel
                        ? `锁定 · ${lockedChannel}`
                        : `${activeStrategyMeta.label} · ${model}`}
                    </span>
                    <ChevronUp className='size-3 rotate-180 opacity-50' />
                  </button>

                  {/* 3D Scroll-Wheel Duration Pill */}
                  <div
                    className='hf-pop-anchor'
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type='button'
                      className={`hf-ctrl-pill ${openPop === 'duration' ? 'open' : ''}`}
                      onClick={() => togglePop('duration')}
                      onWheel={(e) => {
                        e.preventDefault()
                        updateDuration(
                          (Number(duration) || 5) + (e.deltaY > 0 ? 1 : -1)
                        )
                      }}
                      title='点击打开 3D 时长滚轮，或悬停直接滚动滚轮调整秒数'
                    >
                      <span className='hf-ctrl-label'>时长</span>
                      <span>{duration}秒</span>
                      <ChevronUp
                        className={`size-3 opacity-50 transition-transform ${openPop === 'duration' ? '' : 'rotate-180'}`}
                      />
                    </button>

                    {openPop === 'duration' && (
                      <div className='hf-popover w-md'>
                        <div className='mb-1 flex items-center justify-between px-2 py-1 text-xs'>
                          <span className='font-semibold text-[var(--v-dim)]'>
                            滚轮 / 滑块调节时长 ({durationMin}–{durationMax}s)
                          </span>
                          <strong className='text-[var(--v-text)] tabular-nums'>
                            {duration} 秒
                          </strong>
                        </div>

                        <div
                          className='hf-wheel-stage'
                          onWheel={(e) => {
                            e.preventDefault()
                            updateDuration(
                              (Number(duration) || 5) + (e.deltaY > 0 ? 1 : -1)
                            )
                          }}
                        >
                          <div className='hf-wheel-lens' />
                          <div ref={wheelListRef} className='hf-wheel-list'>
                            {durationSecsList.map((sec) => {
                              const active = Number(duration) === sec
                              return (
                                <div
                                  key={sec}
                                  className={`hf-wheel-row ${active ? 'active' : ''}`}
                                  onClick={() => updateDuration(sec)}
                                >
                                  {sec} 秒
                                </div>
                              )
                            })}
                          </div>
                        </div>

                        <div className='mb-2 flex items-center gap-2'>
                          <button
                            type='button'
                            className='flex size-7 items-center justify-center rounded-lg border border-[var(--v-line2)] text-sm font-bold hover:bg-[var(--v-hover)]'
                            onClick={() =>
                              updateDuration((Number(duration) || 5) - 1)
                            }
                          >
                            −
                          </button>
                          <input
                            type='range'
                            min={durationMin}
                            max={durationMax}
                            step={1}
                            value={duration}
                            onChange={(e) =>
                              updateDuration(Number(e.target.value))
                            }
                            className='flex-1 accent-indigo-600 dark:accent-[#d1fe17]'
                          />
                          <button
                            type='button'
                            className='flex size-7 items-center justify-center rounded-lg border border-[var(--v-line2)] text-sm font-bold hover:bg-[var(--v-hover)]'
                            onClick={() =>
                              updateDuration((Number(duration) || 5) + 1)
                            }
                          >
                            +
                          </button>
                        </div>

                        <div className='flex flex-wrap gap-1.5'>
                          {durationTicks.map((tick) => (
                            <button
                              key={tick}
                              type='button'
                              onClick={() => {
                                setDuration(tick)
                                setOpenPop(null)
                              }}
                              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                                duration === tick
                                  ? 'bg-[var(--v-ink)] text-[var(--v-ink-fg)]'
                                  : 'border border-[var(--v-line)] text-[var(--v-muted)] hover:bg-[var(--v-hover)]'
                              }`}
                            >
                              {tick}s
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <DockAspectPill
                    label='画幅'
                    value={aspectRatio}
                    options={VIDEO_ASPECT_OPTIONS}
                    onChange={setAspectRatio}
                    isOpen={openPop === 'aspect'}
                    onToggle={() => togglePop('aspect')}
                    onClose={() => setOpenPop(null)}
                  />

                  <DockSelectPill
                    label='清晰度'
                    value={resolution}
                    options={resolutionOptions}
                    onChange={setResolution}
                    isOpen={openPop === 'resolution'}
                    onToggle={() => togglePop('resolution')}
                    onClose={() => setOpenPop(null)}
                  />
                </div>

                <div className='flex items-center gap-3 sm:ml-auto'>
                  <span className='hidden items-center gap-1.5 text-xs text-[var(--v-muted)] xl:inline-flex'>
                    <HugeiconsIcon
                      icon={Clock01Icon}
                      strokeWidth={1.8}
                      className='size-3.5'
                    />
                    {activeGenModeMeta.label} · 余额结算
                  </span>
                  <button
                    type='submit'
                    disabled={isSubmitting}
                    className='hf-cta-ink'
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className='size-4 animate-spin' />
                        <span>提交中...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className='size-4' />
                        <span>生成视频</span>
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
          )}

          {/* 3. My Screening Works Wall (.wk) */}
          {showMine && (mySearched.length > 0 || activeTab === 'mine') && (
            <section className='mb-10'>
              <div className='mb-4 flex flex-wrap items-center justify-between gap-3'>
                <div className='flex items-center gap-2 text-base font-semibold text-[var(--v-text)]'>
                  <Film className='size-4 text-[var(--v-muted)]' />
                  <span>我的成片队列 ({mySearched.length})</span>
                </div>

                <div className='flex items-center gap-1 rounded-full border border-[var(--v-line)] p-1'>
                  {(
                    [
                      ['all', '全部', mySearched.length],
                      ['completed', '已成片', completedCount],
                      ['active', '进行中', runningCount],
                      ['failed', '未成功', failedCount],
                    ] as const
                  ).map(([key, label, count]) => (
                    <button
                      key={key}
                      type='button'
                      onClick={() => setMineFilter(key)}
                      className={`inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition ${
                        mineFilter === key
                          ? 'bg-[var(--v-ink)] text-[var(--v-ink-fg)]'
                          : 'text-[var(--v-muted)] hover:text-[var(--v-text)]'
                      }`}
                    >
                      {key === 'active' && count > 0 && (
                        <span className='size-1.5 animate-pulse rounded-full bg-sky-400' />
                      )}
                      <span>{label}</span>
                      <span className='opacity-65'>{count}</span>
                    </button>
                  ))}
                </div>
              </div>

              {visibleTasks.length === 0 ? (
                <div className='flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--v-line2)] bg-[var(--v-card)] px-6 py-14 text-center'>
                  <div className='mb-2 text-sm font-semibold text-[var(--v-text)]'>
                    还没有生成过视频成片
                  </div>
                  <p className='max-w-md text-xs leading-relaxed text-[var(--v-muted)]'>
                    在上方导演台输入镜头描述或上传首帧参考图，或直接点选下方运镜样片一键复刻出片。
                  </p>
                </div>
              ) : (
                <div className='hf-media-grid'>
                  {visibleTasks.map((entry) => {
                    const readyVideoUrl =
                      entry.status === 'completed'
                        ? entry.videoUrl ||
                          (isValidStudioServerTaskId(entry.taskId)
                            ? buildStudioTaskVideoUrl(entry.taskId)
                            : undefined)
                        : undefined
                    const isCompleted = Boolean(readyVideoUrl)
                    const isRunning =
                      entry.status === 'queued' ||
                      entry.status === 'in_progress'
                    const isFailed = entry.status === 'failed'
                    const mLogo = resolveModelLogo(entry.model)
                    const stageIndex = getRunStageIndex(entry)
                    const elapsedSec = Math.max(
                      0,
                      (tickNow - entry.createdAt) / 1000
                    )
                    const openEntryLightbox = () => {
                      if (!readyVideoUrl) return
                      setLightboxTask({
                        taskId: entry.taskId,
                        videoUrl: readyVideoUrl,
                        model: entry.model,
                        prompt: entry.prompt,
                        specs: `${entry.aspectRatio} · ${entry.duration}s · ${entry.resolution}`,
                      })
                    }

                    return (
                      <article
                        key={entry.id}
                        className={`wk group ${readyVideoUrl ? 'cursor-pointer' : ''}`}
                        onClick={openEntryLightbox}
                      >
                        {readyVideoUrl ? (
                          <video
                            src={`${readyVideoUrl}#t=0.1`}
                            muted
                            loop
                            playsInline
                            preload='metadata'
                            onError={(e) => {
                              if (!isValidStudioServerTaskId(entry.taskId)) return
                              const fallbackSrc = `${buildStudioTaskVideoUrl(entry.taskId)}#t=0.1`
                              if (
                                e.currentTarget.getAttribute('src') !==
                                fallbackSrc
                              ) {
                                e.currentTarget.src = fallbackSrc
                              }
                            }}
                            onMouseEnter={(e) => {
                              void e.currentTarget.play().catch(() => {})
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.pause()
                            }}
                            className='absolute inset-0 -z-10 size-full object-cover transition duration-500 group-hover:scale-105'
                          />
                        ) : (
                          <div className='wk-aurora'>
                            <i />
                            <i />
                            <i />
                          </div>
                        )}

                        <div
                          aria-hidden
                          className='pointer-events-none absolute inset-0 -z-10'
                          style={{
                            background:
                              'linear-gradient(180deg, rgba(8,8,10,0.48) 0%, rgba(8,8,10,0) 35%, rgba(8,8,10,0.72) 72%, rgba(8,8,10,0.95) 100%)',
                          }}
                        />

                        {readyVideoUrl && (
                          <button
                            type='button'
                            aria-label='播放成片'
                            onClick={(e) => {
                              e.stopPropagation()
                              openEntryLightbox()
                            }}
                            className='absolute top-1/2 left-1/2 z-20 flex size-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/35 bg-black/45 text-white opacity-85 shadow-lg backdrop-blur-md transition group-hover:scale-105 group-hover:opacity-100 hover:bg-white hover:text-zinc-950'
                          >
                            <Play className='ml-0.5 size-5 fill-current' />
                          </button>
                        )}

                        <div className='pointer-events-none relative z-10 flex h-full flex-col justify-between p-3.5'>
                          <div className='flex items-center justify-between gap-2'>
                            <span className='hf-poster-pill gap-1.5'>
                              <img
                                src={mLogo.src}
                                alt=''
                                className={`size-3.5 object-contain ${mLogo.mono ? 'invert' : ''}`}
                              />
                              <span className='max-w-[110px] truncate'>
                                {entry.model}
                              </span>
                            </span>

                            <div className='pointer-events-auto flex items-center gap-1'>
                              {isRunning && (
                                <span className='hf-poster-pill border-sky-400/40 text-sky-200'>
                                  {entry.status === 'queued'
                                    ? '排队中'
                                    : '渲染中'}
                                </span>
                              )}
                              {!isRunning && (
                                <div className='flex items-center gap-1'>
                                  <button
                                    type='button'
                                    title='复制提示词'
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      void navigator.clipboard?.writeText(
                                        entry.prompt
                                      )
                                      toast.success('已复制提示词')
                                    }}
                                    className='flex size-7 items-center justify-center rounded-lg border border-white/15 bg-black/55 text-white hover:bg-white/20'
                                  >
                                    <Copy className='size-3.5' />
                                  </button>
                                  {isCompleted && readyVideoUrl && (
                                    <button
                                      type='button'
                                      title='下载 MP4'
                                      aria-label='下载 MP4'
                                      disabled={downloadingKey === entry.id}
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        void handleDownloadStudioVideo(
                                          entry.id,
                                          readyVideoUrl,
                                          `newapi-video-${entry.taskId}.mp4`,
                                          entry.taskId
                                        )
                                      }}
                                      className='flex size-7 items-center justify-center rounded-lg border border-white/15 bg-black/55 text-white hover:bg-white/20 disabled:opacity-60'
                                    >
                                      {downloadingKey === entry.id ? (
                                        <Loader2 className='size-3.5 animate-spin' />
                                      ) : (
                                        <Download className='size-3.5' />
                                      )}
                                    </button>
                                  )}
                                  <button
                                    type='button'
                                    title='删除'
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      setTasks((prev) =>
                                        prev.filter((x) => x.id !== entry.id)
                                      )
                                    }}
                                    className='flex size-7 items-center justify-center rounded-lg border border-white/15 bg-black/55 text-white hover:bg-rose-600'
                                  >
                                    <Trash2 className='size-3.5' />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>

                          <div className='space-y-2'>
                            {isRunning && (
                              <>
                                <div className='flex items-baseline justify-between'>
                                  <span className='text-xs font-bold text-white'>
                                    {entry.status === 'queued'
                                      ? '云端算力排队中'
                                      : '云端 GPU 渲染中'}
                                  </span>
                                  <span className='font-mono text-sm font-extrabold text-[#d1fe17] tabular-nums'>
                                    {entry.progress}%
                                  </span>
                                </div>
                                <div className='grid grid-cols-4 gap-1'>
                                  {RUN_STEPS.map((stepLabel, idx) => (
                                    <div key={stepLabel} className='space-y-1'>
                                      <div
                                        className={`h-1 rounded-full ${
                                          idx <= stageIndex
                                            ? 'bg-[#d1fe17]'
                                            : 'bg-white/20'
                                        }`}
                                      />
                                      <div className='text-[10px] text-white/70'>
                                        {stepLabel}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                                <div className='flex items-center justify-between text-[11px] text-white/75'>
                                  <span>
                                    {entry.aspectRatio} · {entry.duration}s ·{' '}
                                    {entry.resolution}
                                  </span>
                                  <span className='font-mono text-[#d1fe17]'>
                                    {formatClock(elapsedSec)}
                                  </span>
                                </div>
                              </>
                            )}
                            {isFailed && (
                              <>
                                <div className='flex items-center justify-between gap-2'>
                                  <p className='line-clamp-2 text-xs text-rose-200'>
                                    {entry.error || '生成失败'}
                                  </p>
                                  <button
                                    type='button'
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      const caps = getVideoModelCapabilities(
                                        entry.model
                                      )
                                      handleModelChange(entry.model)
                                      setPrompt(entry.prompt)
                                      setAspectRatio(entry.aspectRatio)
                                      setDuration(
                                        String(
                                          Math.max(
                                            caps.minDuration,
                                            Math.min(
                                              caps.maxDuration,
                                              Number(entry.duration) || 5
                                            )
                                          )
                                        )
                                      )
                                      if (
                                        caps.resolutions.includes(
                                          entry.resolution
                                        )
                                      ) {
                                        setResolution(entry.resolution)
                                      }
                                      toast.info('已重新填入失败任务参数')
                                    }}
                                    className='pointer-events-auto shrink-0 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-zinc-950'
                                  >
                                    重新生成
                                  </button>
                                </div>
                                <div className='text-[11px] text-white/65'>
                                  {entry.aspectRatio} · {entry.duration}s ·{' '}
                                  {entry.resolution}
                                </div>
                              </>
                            )}
                            {!isRunning && !isFailed && (
                              <>
                                <p className='line-clamp-1 text-xs font-semibold text-white'>
                                  {entry.prompt}
                                </p>
                                <div className='flex items-center justify-between text-[11px] text-white/75'>
                                  <span>
                                    {entry.aspectRatio} · {entry.duration}s ·{' '}
                                    {entry.resolution}
                                  </span>
                                  <button
                                    type='button'
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      setPrompt(entry.prompt)
                                      handleModelChange(entry.model)
                                      setAspectRatio(entry.aspectRatio)
                                      setDuration(entry.duration)
                                    }}
                                    className='pointer-events-auto hover:text-white'
                                  >
                                    ✦ 做同款
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </section>
          )}

          {/* 4. Account Server Logs Shelf */}
          {showAccountLogs && (
            <section className='mb-10'>
              <div className='mb-3.5 flex items-center justify-between'>
                <h3 className='text-base font-semibold text-[var(--v-text)]'>
                  云端任务记录 ({serverTasks.length})
                </h3>
                <Button
                  variant='outline'
                  size='sm'
                  onClick={() => void refetchServerTasks()}
                  disabled={loadingServerTasks}
                >
                  <RefreshCw
                    className={`mr-1.5 size-3.5 ${loadingServerTasks ? 'animate-spin' : ''}`}
                  />
                  刷新
                </Button>
              </div>

              {serverTasks.length === 0 ? (
                <div className='rounded-2xl border border-dashed border-[var(--v-line2)] bg-[var(--v-card)] p-10 text-center text-xs text-[var(--v-muted)]'>
                  当前账号暂无云端视频任务日志
                </div>
              ) : (
                <div className='grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3'>
                  {serverTasks.slice(0, 12).map((item) => {
                    const isSuccess =
                      String(item.status || '').toUpperCase() === 'SUCCESS'
                    const serverVideoSrc = buildStudioTaskVideoUrl(item.task_id)
                    return (
                      <div
                        key={item.id}
                        className='flex items-center justify-between gap-3 rounded-2xl border border-[var(--v-line)] bg-[var(--v-card)] p-4 text-xs'
                      >
                        <div className='min-w-0'>
                          <div className='truncate font-mono font-semibold text-[var(--v-text)]'>
                            {item.task_id}
                          </div>
                          <div className='text-[var(--v-dim)]'>
                            {item.action || 'video'} · {item.platform}
                          </div>
                        </div>
                        <div className='flex shrink-0 items-center gap-1.5'>
                          {isSuccess && (
                            <>
                              <button
                                type='button'
                                title='播放成片'
                                onClick={() =>
                                  setLightboxTask({
                                    taskId: item.task_id,
                                    videoUrl: serverVideoSrc,
                                    model: item.action || 'Cloud Video',
                                    prompt: `云端任务 ${item.task_id}`,
                                    specs: item.status,
                                  })
                                }
                                className='inline-flex items-center gap-1 rounded-full border border-[var(--v-line2)] px-2.5 py-1 text-[11px] font-medium hover:bg-[var(--v-surface-2)]'
                              >
                                <Play className='size-3' />
                                <span>播放</span>
                              </button>
                              <button
                                type='button'
                                title='下载 MP4'
                                onClick={() =>
                                  void handleDownloadStudioVideo(
                                    `srv_${item.id}`,
                                    serverVideoSrc,
                                    `newapi-video-${item.task_id}.mp4`,
                                    item.task_id
                                  )
                                }
                                className='inline-flex items-center gap-1 rounded-full border border-[var(--v-line2)] px-2.5 py-1 text-[11px] font-medium hover:bg-[var(--v-surface-2)]'
                              >
                                <Download className='size-3' />
                                <span>下载</span>
                              </button>
                            </>
                          )}
                          <span className='rounded-full border border-[var(--v-line2)] px-2.5 py-0.5 text-[11px] font-medium'>
                            {item.status}
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          )}

          {/* 5. Curated Cinema Video Shot Gallery */}
          {showCurated && (
            <section>
              <div className='mb-3.5 flex flex-wrap items-center justify-between gap-2'>
                <div className='flex items-center gap-2 text-base font-semibold text-[var(--v-text)]'>
                  <HugeiconsIcon
                    icon={AiSparklesIcon}
                    strokeWidth={1.8}
                    className='size-4 text-indigo-500 dark:text-[#d1fe17]'
                  />
                  <span>电影级运镜样片灵感 · 点击即装入上方创作台</span>
                </div>
                <span className='text-xs text-[var(--v-dim)]'>
                  支持 Sora 2 · Veo 3 · Kling 2 · Seedance 2.5
                </span>
              </div>

              <div className='hf-media-grid'>
                {filteredCurated.map((shot) => (
                  <article
                    key={shot.title}
                    className='hf-poster-card video-aspect'
                    onClick={() => {
                      const caps = getVideoModelCapabilities(shot.model)
                      handleModelChange(shot.model)
                      setAspectRatio(shot.aspect)
                      setDuration(
                        String(
                          Math.max(
                            caps.minDuration,
                            Math.min(caps.maxDuration, Number(shot.dur) || 5)
                          )
                        )
                      )
                      setPrompt(shot.prompt)
                      toast.success(`已载入「${shot.title}」同款运镜与模型`)
                    }}
                  >
                    <img src={shot.img} alt={shot.title} loading='lazy' />
                    <div className='hf-poster-scrim'>
                      <div className='flex items-center justify-between gap-2'>
                        <span className='hf-poster-pill'>{shot.cam}</span>
                        <span className='hf-poster-pill'>{shot.dur}s</span>
                      </div>

                      <div className='flex items-end justify-between gap-2'>
                        <div className='min-w-0'>
                          <div className='truncate text-sm font-bold text-white'>
                            {shot.title}
                          </div>
                          <div className='mt-0.5 truncate text-[11px] text-zinc-300/80'>
                            {shot.prompt}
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

      <ChannelStrategyDialog
        open={strategyDialogOpen}
        onOpenChange={setStrategyDialogOpen}
        tier={activeTier}
        strategy={strategy}
        activeModel={model}
        lockedChannel={lockedChannel}
        durationSeconds={Number(duration) || durationMin}
        resolution={resolution}
        pricingMap={pricingMap}
        perfMap={perfMap}
        onSelectStrategy={handleSelectStrategy}
        onLockChannel={handleLockChannel}
      />

      {/* Cinema Video Lightbox Player Modal */}
      <Dialog
        open={Boolean(lightboxTask)}
        onOpenChange={(open) => {
          if (!open) setLightboxTask(null)
        }}
      >
        <DialogContent className='max-w-4xl border-zinc-800 bg-zinc-950 text-zinc-100'>
          <DialogHeader>
            <DialogTitle className='text-sm font-semibold text-white'>
              {lightboxTask?.model} · {lightboxTask?.specs}
            </DialogTitle>
            <DialogDescription className='text-xs text-zinc-400'>
              {lightboxTask?.prompt}
            </DialogDescription>
          </DialogHeader>

          {lightboxTask && (
            <div className='space-y-4'>
              <div className='overflow-hidden rounded-xl border border-white/10 bg-black'>
                <video
                  src={lightboxTask.videoUrl}
                  controls
                  autoPlay
                  loop
                  playsInline
                  onError={(e) => {
                    if (!isValidStudioServerTaskId(lightboxTask.taskId)) return
                    const fallbackSrc = buildStudioTaskVideoUrl(
                      lightboxTask.taskId as string
                    )
                    if (e.currentTarget.getAttribute('src') !== fallbackSrc) {
                      e.currentTarget.src = fallbackSrc
                    }
                  }}
                  className='max-h-[65vh] w-full'
                />
              </div>

              <div className='flex justify-end gap-2'>
                <Button
                  type='button'
                  variant='outline'
                  size='sm'
                  className='border-white/20 bg-white/5 text-white hover:bg-white/15'
                  onClick={() => {
                    void navigator.clipboard?.writeText(lightboxTask.prompt)
                    toast.success('已复制提示词')
                  }}
                >
                  <Copy className='mr-1.5 size-3.5' />
                  复制提示词
                </Button>
                <Button
                  type='button'
                  size='sm'
                  className='bg-white text-zinc-950 hover:bg-zinc-200'
                  disabled={downloadingKey === 'lightbox'}
                  onClick={() =>
                    void handleDownloadStudioVideo(
                      'lightbox',
                      lightboxTask.videoUrl,
                      `newapi-video-${lightboxTask.taskId || 'studio'}.mp4`,
                      lightboxTask.taskId
                    )
                  }
                >
                  {downloadingKey === 'lightbox' ? (
                    <Loader2 className='mr-1.5 size-3.5 animate-spin' />
                  ) : (
                    <Download className='mr-1.5 size-3.5' />
                  )}
                  下载成片 MP4
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
