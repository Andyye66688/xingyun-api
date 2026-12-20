/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.
*/
import {
  type CreateVideoPayload,
  createVideoGeneration,
  editImages,
  ensurePlatformStudioKey,
  fetchManualImageTaskStatus,
  generateImages,
  pollVideoGeneration,
  refreshStudioUserBalance,
  uploadStudioAsset,
} from '@/features/media-studio/api'

import { buildResolvedPromptAndRefs } from './presets'
import type { CanvasAgentSkill, CanvasEdge, CanvasNode } from './types'

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms)
  })
}

export function resolveCanvasImageSize(
  aspect = '16:9',
  resolution = '2K'
): string {
  const high = resolution === '4K'
  if (aspect === '9:16') return high ? '1440x2560' : '1024x1792'
  if (aspect === '1:1') return high ? '2048x2048' : '1024x1024'
  if (aspect === '4:3') return high ? '2048x1536' : '1408x1056'
  if (aspect === '3:4') return high ? '1536x2048' : '1056x1408'
  return high ? '2560x1440' : '1792x1024'
}

function imageItemToUrl(item: { url?: string; b64_json?: string }): string {
  if (item.url && item.url.trim()) return item.url.trim()
  if (item.b64_json && item.b64_json.trim()) {
    const raw = item.b64_json.trim()
    return raw.startsWith('data:') ? raw : `data:image/png;base64,${raw}`
  }
  return ''
}

async function urlToImageFile(
  url: string,
  filename = 'reference.png'
): Promise<File | null> {
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    const blob = await res.blob()
    return new File([blob], filename, { type: blob.type || 'image/png' })
  } catch {
    return null
  }
}

export async function runCanvasImageNode(
  node: CanvasNode,
  nodes: CanvasNode[],
  edges: CanvasEdge[],
  onProgress: (progress: number, stageLabel: string) => void
): Promise<{ url: string; prompt: string; taskId?: string; isManual?: boolean }> {
  const resolved = buildResolvedPromptAndRefs(node, nodes, edges)
  if (!resolved.prompt) {
    throw new Error('请先填写画面描述，或从左侧连线接入剧本节点')
  }

  onProgress(15, '获取平台算力密钥')
  const apiKey = await ensurePlatformStudioKey()
  const modelId = node.config.model_id || 'seedream-5.5'
  const size = resolveCanvasImageSize(node.config.aspect, node.config.resolution)

  onProgress(35, `正在生成 · ${modelId}`)

  let submission
  const firstRef = resolved.referenceImages[0]
  if (firstRef) {
    const refFile = await urlToImageFile(firstRef, 'canvas-ref.png')
    if (refFile) {
      const fd = new FormData()
      fd.append('model', modelId)
      fd.append('prompt', resolved.prompt)
      fd.append('size', size)
      fd.append('n', '1')
      fd.append('image', refFile)
      try {
        submission = await editImages(apiKey, fd)
      } catch {
        // Fallback to standard generation endpoint if channel does not expose /edits
        submission = await generateImages(apiKey, {
          model: modelId,
          prompt: resolved.prompt,
          n: 1,
          size,
          quality: node.config.resolution === '4K' ? 'hd' : 'standard',
        })
      }
    }
  }

  if (!submission) {
    submission = await generateImages(apiKey, {
      model: modelId,
      prompt: resolved.prompt,
      n: 1,
      size,
      quality: node.config.resolution === '4K' ? 'hd' : 'standard',
    })
  }

  if (submission.manualTask) {
    const taskId = submission.manualTask.taskId
    onProgress(50, submission.manualTask.stageLabel || '人工精制队列中')
    for (let attempt = 0; attempt < 90; attempt += 1) {
      await delay(3000)
      const detail = await fetchManualImageTaskStatus(taskId)
      if (!detail) continue
      const st = detail.status.toUpperCase()
      if (st === 'SUCCESS') {
        const resultUrl = detail.detail.result_urls?.[0] || ''
        if (!resultUrl) throw new Error('交付完成但未返回图片链接')
        void refreshStudioUserBalance()
        return {
          url: resultUrl,
          prompt: resolved.prompt,
          taskId,
          isManual: true,
        }
      }
      if (st === 'FAILURE') {
        throw new Error(detail.fail_reason || '人工交付任务已退回')
      }
      const nextStage = detail.detail.stage_label || '人工精制中'
      onProgress(Math.min(92, 52 + attempt * 2), nextStage)
    }
    throw new Error('人工精制等待超时，请在任务日志查看进度')
  }

  const firstItem = submission.items[0]
  const url = firstItem ? imageItemToUrl(firstItem) : ''
  if (!url) {
    throw new Error('生图完成但未返回可用图片 URL')
  }
  void refreshStudioUserBalance()
  return { url, prompt: resolved.prompt }
}

function mapCanvasRefModeToApi(
  refMode: string,
  refCount: number
): 'txt2vid' | 'img2vid' | 'first_last' | 'omni' {
  if (refMode === '文生视频') return 'txt2vid'
  if (refMode === '首尾帧') return refCount >= 2 ? 'first_last' : 'img2vid'
  if (refMode === '全参考' || refCount > 2) return refCount > 0 ? 'omni' : 'txt2vid'
  return refCount > 0 ? 'img2vid' : 'txt2vid'
}

async function resolveCanvasRefUrl(rawUrl: string): Promise<string> {
  if (/^https?:\/\//i.test(rawUrl)) return rawUrl
  const file = await urlToImageFile(rawUrl, 'canvas-ref.png')
  if (!file) return rawUrl
  try {
    return await uploadStudioAsset(file)
  } catch {
    return rawUrl
  }
}

export async function runCanvasVideoNode(
  node: CanvasNode,
  nodes: CanvasNode[],
  edges: CanvasEdge[],
  onProgress: (progress: number, stageLabel: string) => void
): Promise<{ url: string; prompt: string; taskId: string; modelName: string; duration: number }> {
  const resolved = buildResolvedPromptAndRefs(node, nodes, edges)
  if (!resolved.prompt && resolved.referenceImages.length === 0) {
    throw new Error('请填写视频描述，或从左侧连入剧本 / 首帧图片节点')
  }

  onProgress(12, '初始化视频生成通道')
  const apiKey = await ensurePlatformStudioKey()
  const modelId = node.config.model_id || 'seedance-2.5'
  const duration = Number(node.config.duration) || 5
  const aspectRatio = node.config.aspect || '16:9'
  const resolution = node.config.resolution || '720p'
  const refModeLabel =
    node.config.ref_mode ||
    (resolved.referenceImages.length > 0 ? '图生视频' : '文生视频')

  let uploadedRefs: string[] = []
  if (resolved.referenceImages.length > 0) {
    onProgress(16, '同步云端参考资产图')
    uploadedRefs = await Promise.all(
      resolved.referenceImages.map((u) => resolveCanvasRefUrl(u))
    )
  }

  const payload: CreateVideoPayload = {
    model: modelId,
    prompt: resolved.prompt || 'Cinematic smooth camera motion, high fidelity',
    seconds: String(duration),
    aspect_ratio: aspectRatio,
    ratio: aspectRatio,
    resolution,
    mode: mapCanvasRefModeToApi(refModeLabel, uploadedRefs.length),
  }

  if (uploadedRefs.length > 0) {
    payload.image = uploadedRefs[0]
    payload.image_url = uploadedRefs[0]
    payload.images = uploadedRefs
    if (refModeLabel === '首尾帧' && uploadedRefs.length >= 2) {
      payload.tail_image = uploadedRefs[1]
      payload.last_frame_image = uploadedRefs[1]
    }
    if (refModeLabel === '全参考' || uploadedRefs.length > 2) {
      payload.reference_images = uploadedRefs
    }
  }

  onProgress(22, `提交云端渲染 · ${modelId}`)
  const created = await createVideoGeneration(apiKey, 'video_generations', payload)
  const taskId = created.taskId

  if (created.status === 'completed' && created.videoUrl) {
    void refreshStudioUserBalance()
    return {
      url: created.videoUrl,
      prompt: payload.prompt,
      taskId,
      modelName: modelId,
      duration,
    }
  }

  for (let attempt = 0; attempt < 120; attempt += 1) {
    await delay(4200)
    const polled = await pollVideoGeneration(apiKey, 'video_generations', taskId)
    if (polled.status === 'completed' && polled.videoUrl) {
      void refreshStudioUserBalance()
      return {
        url: polled.videoUrl,
        prompt: payload.prompt,
        taskId,
        modelName: modelId,
        duration,
      }
    }
    if (polled.status === 'failed') {
      throw new Error(polled.error || '视频生成任务失败')
    }
    const pct = Math.max(25, Math.min(95, polled.progress || 25 + attempt * 2))
    onProgress(pct, polled.status === 'queued' ? '云端算力排队中' : '视频帧序列渲染中')
  }

  throw new Error('视频渲染超时，请前往「云端任务记录」查看最终成片')
}

async function callPlatformChat(
  model: string,
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  const apiKey = await ensurePlatformStudioKey()
  const res = await fetch('/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey.trim()}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.7,
    }),
  })
  const data = (await res.json().catch(() => null)) as {
    choices?: { message?: { content?: string } }[]
    error?: { message?: string }
  } | null
  if (!res.ok) {
    throw new Error(data?.error?.message || `模型调用失败 (${res.status})`)
  }
  const text = data?.choices?.[0]?.message?.content?.trim()
  if (!text) {
    throw new Error('模型未返回有效文本')
  }
  void refreshStudioUserBalance()
  return text
}

export async function polishCanvasPrompt(
  rawText: string,
  kind: 'text' | 'image' | 'video',
  model = 'deepseek-v4.1-flash'
): Promise<string> {
  const sysMap = {
    text: '你是影视剧分镜与创意编剧专家。请将用户输入扩写为一段画面感极强、包含主体、环境光影与镜头动感的中文分镜描述（120字以内），直接输出正文，不要标题或前缀。',
    image:
      '你是AI商业视觉摄影指导。请将用户的画面描述润色成高精度生图提示词（包含景别、光影、材质细节、色彩基调，100字以内），直接输出正文。',
    video:
      '你是AI视频运镜导演。请将描述优化为适配视频生成的动态提示词（强调动作连贯性、物理细节与镜头推进方式，110字以内），直接输出正文。',
  }
  return callPlatformChat(model, sysMap[kind], rawText)
}

export async function splitScriptToThreeShots(
  scriptText: string,
  model = 'deepseek-v4.1-flash'
): Promise<string[]> {
  try {
    const reply = await callPlatformChat(
      model,
      '你是专业短片分镜师。请将给定剧本精确拆解为【全景建立】、【中景互动】、【特写高潮】3个连续镜头描述。每行一个镜头，以 "1. " / "2. " / "3. " 开头，不要其他解释文字。',
      scriptText
    )
    const lines = reply
      .split(/\r?\n/)
      .map((line) => line.replace(/^\s*\d+[.、)）]\s*/, '').trim())
      .filter((line) => line.length > 4)
    if (lines.length >= 2) {
      return lines.slice(0, 3)
    }
  } catch {
    // Fallback below if chat channel is not enabled
  }
  return [
    `镜头1 · 广角建立镜头：${scriptText.slice(0, 48)}，交代空间纵深与冷暖光影氛围，缓缓推进。`,
    `镜头2 · 中景动作衔接：聚焦核心人物或主体的关键动作延续，背景景深虚化，侧面跟拍。`,
    `镜头3 · 特写情绪定格：微距捕捉细节质感、眼神高光或粒子飞溅瞬间，推向情绪高潮。`,
  ]
}

export async function planMultiAngleShots(
  conceptText: string,
  model = 'deepseek-v4.1-flash'
): Promise<{ title: string; prompt: string }[]> {
  try {
    const reply = await callPlatformChat(
      model,
      '你是影视导演。请围绕用户创意设计 3 个连贯不同景别分镜（特写/中景/全景），严格输出 3 行，格式为「标题|画面提示词」，不要多余解释。',
      conceptText
    )
    const rows = reply
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.includes('|'))
      .slice(0, 3)
      .map((l) => {
        const [t, ...rest] = l.split('|')
        return {
          title: t.trim() || '分镜镜头',
          prompt: rest.join('|').trim() || conceptText,
        }
      })
    if (rows.length >= 2) return rows
  } catch {
    // Fallback below
  }
  return [
    {
      title: '镜1 · 情绪特写',
      prompt: `${conceptText}，85mm 电影特写，浅景深光影`,
    },
    {
      title: '镜2 · 动态中景',
      prompt: `${conceptText}，中景跟拍，电影动作张力`,
    },
    {
      title: '镜3 · 宏大全景',
      prompt: `${conceptText}，广角史诗全景，大气光影`,
    },
  ]
}

export async function reversePromptFromCard(
  conceptText: string,
  model = 'deepseek-v4.1-flash'
): Promise<string> {
  return callPlatformChat(
    model,
    '你是 AI 视觉提示词逆向专家。请将此画面概念反推拆解为一段高精度、可直接复刻同款光影与构图的专业提示词，直接输出正文。',
    conceptText
  )
}

export async function runCanvasDirectorAgent(params: {
  prompt: string
  skill: CanvasAgentSkill
  model: string
  nodes: CanvasNode[]
  refIds: string[]
}): Promise<string> {
  const referenced = params.refIds
    .map((id) => params.nodes.find((n) => n.id === id))
    .filter((n): n is CanvasNode => Boolean(n))

  const contextLines = referenced.map((n) => {
    const snippet = (
      n.config.text ||
      n.config.override_prompt ||
      n.output?.prompt ||
      ''
    ).slice(0, 180)
    return `- [${n.config.tag || n.title}] (${n.type}): ${snippet || '暂无文字内容'}`
  })

  const skillGuide: Record<CanvasAgentSkill, string> = {
    auto: '你是在无限画布旁协助创作的 AI 导演，擅长构思分镜、生成生图/视频提示词、梳理多节点工作流。回答精炼实用，中文输出。',
    storyboard:
      '请把用户想法拆解为 3 镜电影级连贯分镜脚本（全景/中景/特写），每镜标出画面与运镜方式。',
    grid: '请将用户创意设计为 3 组连贯不同景别的分镜方案，严格按每行「镜头标题|画面提示词」输出 3 行。',
    image:
      '请输出直接可用于 Seedream / Nano Banana 的高细节电影感生图提示词方案（含构图、光线、色调）。',
    threeview:
      '请输出角色标准三视图设定提示词（正面、侧面、背面全身立绘，中性灰棚拍光影，服化道细节一致）。',
    video:
      '请输出适配 Seedance / Kling 的动态视频生成导演指令（重点写明运镜轨迹、物理运动速度与首尾帧过渡）。',
    reverse:
      '你是爆款短视频拆解专家。请从黄金 3 秒钩子、镜头节奏、人物情绪与画面构图拆解内容，并给出可直接复刻的绘图与视频提示词。',
    drama:
      '你是爆款 AI 短剧总编剧。请根据用户的想法创作一部包含角色设定、场次冲突与分镜台词的原创短剧剧本。',
    adapt:
      '你是资深短剧改编编剧。请保留核心爽点，将用户提供的故事改编为节奏紧凑、反转强烈的分场短视频脚本，并附首帧画面提示词。',
  }

  const composedUserPrompt =
    contextLines.length > 0
      ? `已引用当前画布卡片上下文：\n${contextLines.join('\n')}\n\n导演需求：${params.prompt}`
      : params.prompt

  return callPlatformChat(params.model, skillGuide[params.skill], composedUserPrompt)
}
