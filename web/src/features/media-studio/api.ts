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
import { createApiKey, fetchTokenKey, getApiKeys } from '@/features/keys/api'
import { getPricing } from '@/features/pricing/api'
import type { PricingModel } from '@/features/pricing/types'
import { api } from '@/lib/api'
import { requireServerSuccess } from '@/lib/server-error-message'
import { useAuthStore } from '@/stores/auth-store'

import type { StudioTokenSummary, VideoEndpointMode, VideoTaskState } from './types'

export async function fetchStudioTokens(): Promise<StudioTokenSummary[]> {
  const res = await getApiKeys({ p: 1, size: 50 })
  if (!res.success || !res.data?.items) return []
  return res.data.items
    .filter((item) => item.status === 1)
    .map((item) => ({
      id: item.id,
      name: item.name,
      key: item.key,
      status: item.status,
      remain_quota: item.remain_quota,
      unlimited_quota: item.unlimited_quota,
    }))
}

export async function revealStudioTokenKey(id: number): Promise<string> {
  const res = await fetchTokenKey(id)
  if (!res.success || !res.data?.key) {
    throw new Error(res.message || 'Failed to load API key')
  }
  const raw = res.data.key.trim()
  return raw.startsWith('sk-') ? raw : `sk-${raw}`
}

let inFlightStudioKeyPromise: Promise<string> | null = null
let cachedStudioKey: { userId: number; key: string } | null = null

export function invalidatePlatformStudioKey(): void {
  cachedStudioKey = null
}

/**
 * Automatically ensures an internal platform execution token exists for the
 * logged-in account so guests can generate images/videos directly from their
 * platform balance without creating or pasting API keys manually.
 */
export async function ensurePlatformStudioKey(): Promise<string> {
  const userId = useAuthStore.getState().auth.user?.id ?? 0
  if (cachedStudioKey && cachedStudioKey.userId === userId && cachedStudioKey.key) {
    return cachedStudioKey.key
  }
  if (inFlightStudioKeyPromise) return inFlightStudioKeyPromise

  inFlightStudioKeyPromise = (async () => {
    let tokens = await fetchStudioTokens()
    if (tokens.length === 0) {
      await createApiKey({
        name: 'Platform Studio',
        remain_quota: 0,
        unlimited_quota: true,
        expired_time: -1,
        model_limits_enabled: false,
        model_limits: '',
        allow_ips: '',
        allow_user_quota_query: true,
        group: 'auto',
        auto_groups: [],
        cross_group_retry: true,
      })
      tokens = await fetchStudioTokens()
    }
    if (tokens.length === 0) {
      throw new Error('Platform channel token is not ready yet')
    }
    const preferred =
      tokens.find((tok) => tok.name === 'Platform Studio') || tokens[0]
    const key = await revealStudioTokenKey(preferred.id)
    cachedStudioKey = { userId, key }
    return key
  })().finally(() => {
    inFlightStudioKeyPromise = null
  })

  return inFlightStudioKeyPromise
}

export async function fetchStudioPricingMap(): Promise<
  Record<string, PricingModel>
> {
  try {
    const res = await getPricing()
    const items = Array.isArray(res?.data) ? res.data : []
    const map: Record<string, PricingModel> = {}
    for (const item of items) {
      if (!item?.model_name) continue
      map[item.model_name] = item
      map[item.model_name.toLowerCase()] = item
    }
    return map
  } catch {
    return {}
  }
}

export async function refreshStudioUserBalance(): Promise<void> {
  try {
    const res = await api.get('/api/user/self')
    const latestUser = res.data?.data
    if (res.data?.success && latestUser) {
      const { auth } = useAuthStore.getState()
      auth.setUser({ ...auth.user, ...latestUser })
    }
  } catch {
    // Keep existing cached balance if refresh fails
  }
}

export async function fetchStudioModels(): Promise<string[]> {
  const res = await api.get('/api/user/models')
  requireServerSuccess(res.data)
  return Array.isArray(res.data?.data) ? (res.data.data as string[]) : []
}

function extractRelayErrorMessage(payload: unknown, status: number): string {
  if (typeof payload === 'object' && payload !== null) {
    const obj = payload as Record<string, unknown>
    if (typeof obj.error === 'object' && obj.error !== null) {
      const errObj = obj.error as Record<string, unknown>
      if (typeof errObj.message === 'string' && errObj.message) {
        return errObj.message
      }
    }
    if (typeof obj.message === 'string' && obj.message) {
      return obj.message
    }
  }
  return `Request failed with status ${status}`
}

export interface GenerateImagesPayload {
  model: string
  prompt: string
  n: number
  size: string
  quality?: string
  style?: string
  negative_prompt?: string
  response_format?: 'url' | 'b64_json'
}

export interface ImageApiOutputItem {
  url?: string
  b64_json?: string
  revised_prompt?: string
}

export interface ImageSubmissionResult {
  items: ImageApiOutputItem[]
  manualTask?: {
    taskId: string
    stageLabel: string
  }
}

function parseImageSubmissionResponse(
  data: unknown,
  fallbackError: string
): ImageSubmissionResult {
  if (typeof data === 'object' && data !== null) {
    const obj = data as {
      manual_fulfill?: boolean
      task_id?: string
      stage_label?: string
      data?: unknown
    }
    if (obj.manual_fulfill && typeof obj.task_id === 'string' && obj.task_id) {
      return {
        items: [],
        manualTask: {
          taskId: obj.task_id,
          stageLabel: obj.stage_label || '人工精制队列中 · 待出图',
        },
      }
    }
    if (Array.isArray(obj.data)) {
      return { items: obj.data as ImageApiOutputItem[] }
    }
  }
  throw new Error(fallbackError)
}

export async function generateImages(
  apiKey: string,
  payload: GenerateImagesPayload,
  options?: { manualMode?: boolean }
): Promise<ImageSubmissionResult> {
  const response = await fetch('/v1/images/generations', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey.trim()}`,
      ...(options?.manualMode ? { 'X-Studio-Manual': '1' } : {}),
    },
    body: JSON.stringify(payload),
  })
  const data: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    if (response.status === 401) invalidatePlatformStudioKey()
    throw new Error(extractRelayErrorMessage(data, response.status))
  }
  return parseImageSubmissionResponse(
    data,
    'Unexpected image generation response format'
  )
}

export async function editImages(
  apiKey: string,
  formData: FormData,
  options?: { manualMode?: boolean }
): Promise<ImageSubmissionResult> {
  const response = await fetch('/v1/images/edits', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey.trim()}`,
      ...(options?.manualMode ? { 'X-Studio-Manual': '1' } : {}),
    },
    body: formData,
  })
  const data: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    if (response.status === 401) invalidatePlatformStudioKey()
    throw new Error(extractRelayErrorMessage(data, response.status))
  }
  return parseImageSubmissionResponse(
    data,
    'Unexpected image edit response format'
  )
}

export interface ManualImageStatusResult {
  task_id: string
  status: string
  fail_reason: string
  detail: {
    result_urls?: string[]
    stage_label?: string
    note?: string
  }
}

export async function fetchManualImageTaskStatus(
  taskId: string
): Promise<ManualImageStatusResult | null> {
  try {
    const res = await api.get<{
      success: boolean
      data?: ManualImageStatusResult
    }>(`/api/task/${encodeURIComponent(taskId)}/manual_detail`)
    if (res.data?.success && res.data.data) {
      return res.data.data
    }
    return null
  } catch {
    return null
  }
}

export interface CreateVideoPayload {
  model: string
  prompt: string
  seconds?: string
  size?: string
  aspect_ratio?: string
  ratio?: string
  resolution?: string
  mode?: string
  image?: string
  image_url?: string
  images?: string[]
  tail_image?: string
  last_frame_image?: string
  reference_images?: string[]
}

export interface VideoTaskResponse {
  taskId: string
  status: VideoTaskState
  progress: number
  videoUrl?: string
  error?: string
}

function normalizeVideoStatus(rawStatus: unknown): VideoTaskState {
  const s = String(rawStatus ?? '').toLowerCase()
  if (s === 'succeeded' || s === 'completed' || s === 'success') {
    return 'completed'
  }
  if (s === 'failed' || s === 'failure' || s === 'error' || s === 'cancelled') {
    return 'failed'
  }
  if (s === 'in_progress' || s === 'processing' || s === 'running') {
    return 'in_progress'
  }
  return 'queued'
}

function extractVideoUrl(obj: Record<string, unknown>): string | undefined {
  const directCandidates = [
    obj.video_url,
    obj.result_url,
    obj.url,
    obj.output_url,
    obj.download_url,
  ]
  for (const c of directCandidates) {
    if (typeof c === 'string' && c.trim().length > 0) return c.trim()
  }
  if (typeof obj.data === 'object' && obj.data !== null) {
    const nested = extractVideoUrl(obj.data as Record<string, unknown>)
    if (nested) return nested
  }
  if (Array.isArray(obj.outputs) && obj.outputs.length > 0) {
    const first = obj.outputs[0]
    if (typeof first === 'string' && first) return first
    if (typeof first === 'object' && first !== null) {
      const nested = extractVideoUrl(first as Record<string, unknown>)
      if (nested) return nested
    }
  }
  return undefined
}

function parseVideoResponse(payload: unknown): VideoTaskResponse {
  if (typeof payload !== 'object' || payload === null) {
    throw new Error('Invalid video API response')
  }
  const raw = payload as Record<string, unknown>
  const obj =
    typeof raw.data === 'object' &&
    raw.data !== null &&
    !Array.isArray(raw.data) &&
    (raw.id === undefined && raw.task_id === undefined)
      ? (raw.data as Record<string, unknown>)
      : raw

  const taskId = String(obj.id ?? obj.task_id ?? raw.id ?? raw.task_id ?? '')
  const status = normalizeVideoStatus(obj.status)
  const rawProgress = obj.progress
  let progress = 10
  if (status === 'completed') {
    progress = 100
  } else if (status === 'in_progress') {
    progress = 45
  }
  if (typeof rawProgress === 'number') {
    progress = Math.min(100, Math.max(0, rawProgress))
  } else if (typeof rawProgress === 'string') {
    const parsed = Number.parseFloat(rawProgress.replace('%', ''))
    if (!Number.isNaN(parsed)) progress = Math.min(100, Math.max(0, parsed))
  }

  const videoUrl = extractVideoUrl(obj) ?? extractVideoUrl(raw)
  let error: string | undefined
  if (typeof obj.fail_reason === 'string' && obj.fail_reason) {
    error = obj.fail_reason
  } else if (typeof obj.error === 'string' && obj.error) {
    error = obj.error
  }

  return { taskId, status, progress, videoUrl, error }
}

function getVideoBasePath(endpoint: VideoEndpointMode): string {
  return endpoint === 'videos' ? '/v1/videos' : '/v1/video/generations'
}

export async function createVideoGeneration(
  apiKey: string,
  endpoint: VideoEndpointMode,
  payload: CreateVideoPayload
): Promise<VideoTaskResponse> {
  const response = await fetch(getVideoBasePath(endpoint), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey.trim()}`,
    },
    body: JSON.stringify(payload),
  })
  const data: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    if (response.status === 401) invalidatePlatformStudioKey()
    throw new Error(extractRelayErrorMessage(data, response.status))
  }
  const parsed = parseVideoResponse(data)
  if (!parsed.taskId) {
    throw new Error('Server did not return a video task ID')
  }
  return parsed
}

export async function pollVideoGeneration(
  apiKey: string,
  endpoint: VideoEndpointMode,
  taskId: string
): Promise<VideoTaskResponse> {
  const response = await fetch(
    `${getVideoBasePath(endpoint)}/${encodeURIComponent(taskId)}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey.trim()}`,
      },
    }
  )
  const data: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    if (response.status === 401) invalidatePlatformStudioKey()
    throw new Error(extractRelayErrorMessage(data, response.status))
  }
  return parseVideoResponse(data)
}

export interface ServerVideoTaskRecord {
  id: number
  task_id: string
  action?: string
  platform?: string
  status: string
}

export async function fetchServerVideoTasks(): Promise<
  ServerVideoTaskRecord[]
> {
  try {
    const res = await api.get('/api/task/self', {
      params: { p: 1, page_size: 20 },
    })
    if (res.data?.success && Array.isArray(res.data?.data?.items)) {
      return res.data.data.items as ServerVideoTaskRecord[]
    }
    return []
  } catch {
    return []
  }
}

async function compressImageForUpload(file: File): Promise<File> {
  if (
    typeof document === 'undefined' ||
    !file.type.startsWith('image/') ||
    file.size <= 750 * 1024
  ) {
    return file
  }
  try {
    const objectUrl = URL.createObjectURL(file)
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image()
        el.addEventListener('load', () => resolve(el), { once: true })
        el.addEventListener(
          'error',
          () => reject(new Error('Image load failed')),
          { once: true }
        )
        el.src = objectUrl
      })
      const maxDim = 2048
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
      const targetW = Math.max(1, Math.round(img.width * scale))
      const targetH = Math.max(1, Math.round(img.height * scale))
      const canvas = document.createElement('canvas')
      canvas.width = targetW
      canvas.height = targetH
      const ctx = canvas.getContext('2d')
      if (!ctx) return file
      ctx.drawImage(img, 0, 0, targetW, targetH)
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.9)
      )
      if (!blob || blob.size >= file.size) return file
      const baseName = file.name.replace(/\.[^.]+$/, '') || 'asset'
      return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' })
    } finally {
      URL.revokeObjectURL(objectUrl)
    }
  } catch {
    return file
  }
}

export async function uploadStudioAsset(file: File): Promise<string> {
  const prepared = await compressImageForUpload(file)
  const fd = new FormData()
  fd.append('file', prepared)
  const res = await api.post<{
    success: boolean
    message?: string
    data?: { url?: string }
  }>('/api/studio/upload_asset', fd, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  if (res.data?.success && res.data.data?.url) {
    return res.data.data.url
  }
  throw new Error(res.data?.message || '资产图云端上传失败')
}

export function isValidStudioServerTaskId(taskId?: string | null): boolean {
  if (!taskId) return false
  const trimmed = taskId.trim()
  return (
    trimmed.length > 0 &&
    trimmed !== '云端派单中' &&
    trimmed !== '建单失败'
  )
}

export function buildStudioTaskVideoUrl(
  taskId: string,
  download = false
): string {
  const base = `/api/studio/task_video/${encodeURIComponent(taskId.trim())}`
  return download ? `${base}?download=1` : base
}

function triggerBrowserAnchorDownload(href: string, filename: string): void {
  const a = document.createElement('a')
  a.href = href
  a.download = filename
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  a.remove()
}

export async function downloadStudioMediaFile(
  url: string,
  filename: string,
  taskId?: string
): Promise<'proxy' | 'blob' | 'opened'> {
  const safeFilename = filename.trim() || 'studio-video.mp4'

  if (isValidStudioServerTaskId(taskId) && taskId) {
    try {
      const probe = await fetch(buildStudioTaskVideoUrl(taskId, false), {
        method: 'HEAD',
        credentials: 'include',
      })
      if (probe.ok) {
        triggerBrowserAnchorDownload(
          buildStudioTaskVideoUrl(taskId, true),
          safeFilename
        )
        return 'proxy'
      }
    } catch {
      // Fallback to direct/blob download below when local server proxy is unreachable
    }
  }

  if (url) {
    try {
      const res = await fetch(url)
      if (res.ok) {
        const blob = await res.blob()
        const objUrl = URL.createObjectURL(blob)
        triggerBrowserAnchorDownload(objUrl, safeFilename)
        window.setTimeout(() => URL.revokeObjectURL(objUrl), 60_000)
        return 'blob'
      }
    } catch {
      // Fallback to opening media URL if CORS blocks blob fetch
    }
    window.open(url, '_blank', 'noopener,noreferrer')
    return 'opened'
  }

  throw new Error('媒体下载地址不可用')
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.addEventListener('load', () => resolve(String(reader.result || '')))
    reader.addEventListener('error', () =>
      reject(new Error('Failed to read image file'))
    )
    reader.readAsDataURL(file)
  })
}
