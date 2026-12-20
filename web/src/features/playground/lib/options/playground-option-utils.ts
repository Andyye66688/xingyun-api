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
import type { GroupOption, ModelOption } from '../../types'

const NON_CHAT_MEDIA_RE =
  /seedance|hseedance|mhseedance|happywan|kling|wan\d|wan-3|magi[-_\s]|minimax[\s_-]*h\d|hailuo|pixverse|muse-video|video-upscale|upscale|sora|veo|runway|luma|vidu|pika|cogvideo|midjourney|^mj[-_]|dall-e|gpt-image|flux|seedream|nano-banana|stable-diffusion|sdxl|whisper|^tts-|embedding/i

export function isNonChatMediaModel(modelId: string): boolean {
  return NON_CHAT_MEDIA_RE.test(modelId.trim())
}

export function filterChatAgentModels(
  models: ModelOption[],
  nonChatNames?: Set<string>
): ModelOption[] {
  return models.filter(
    (m) =>
      !isNonChatMediaModel(m.value) &&
      !(nonChatNames && nonChatNames.has(m.value))
  )
}

export function getModelFallback(
  models: ModelOption[],
  currentModel: string
): string | null {
  const hasCurrentModel = models.some((model) => model.value === currentModel)

  if (
    (hasCurrentModel && !isNonChatMediaModel(currentModel)) ||
    models.length === 0
  ) {
    return null
  }

  const preferredChat =
    models.find(
      (model) =>
        !isNonChatMediaModel(model.value) &&
        /deepseek-v4\.1-flash|deepseek/i.test(model.value)
    ) ?? models.find((model) => !isNonChatMediaModel(model.value))
  return preferredChat?.value ?? null
}

export function shouldClearModelForGroup(
  models: ModelOption[],
  currentModel: string
): boolean {
  if (currentModel === '') {
    return false
  }

  return !models.some((model) => model.value === currentModel)
}

export function getGroupFallback(
  groups: GroupOption[],
  currentGroup: string
): string | null {
  const hasCurrentGroup = groups.some((group) => group.value === currentGroup)

  if (hasCurrentGroup || groups.length === 0) {
    return null
  }

  const preferredOrder = ['default', '国模官key', '国模分组', 'auto']
  for (const name of preferredOrder) {
    const match = groups.find((group) => group.value === name)
    if (match) return match.value
  }
  const nonMedia = groups.find(
    (group) =>
      !group.value.includes('视频') && !group.value.includes('生图')
  )
  return nonMedia?.value ?? groups[0].value
}

export function getOptionLoadErrorMessage(
  error: unknown,
  fallbackMessage: string
): string {
  return error instanceof Error ? error.message : fallbackMessage
}
