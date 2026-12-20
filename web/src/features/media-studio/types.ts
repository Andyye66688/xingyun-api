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

export interface StudioTokenSummary {
  id: number
  name: string
  key: string
  status: number
  remain_quota: number
  unlimited_quota: boolean
}

export interface GeneratedImageEntry {
  id: string
  src: string
  prompt: string
  revisedPrompt?: string
  model: string
  size: string
  mode: 'txt2img' | 'img2img'
  createdAt: number
  taskId?: string
  status?: 'completed' | 'processing' | 'failed'
  stageLabel?: string
  error?: string
}

export type VideoEndpointMode = 'video_generations' | 'videos'

export type VideoTaskState = 'queued' | 'in_progress' | 'completed' | 'failed'

export interface VideoTaskEntry {
  id: string
  taskId: string
  model: string
  prompt: string
  mode: 'txt2vid' | 'img2vid'
  endpoint: VideoEndpointMode
  aspectRatio: string
  duration: string
  resolution: string
  status: VideoTaskState
  progress: number
  videoUrl?: string
  error?: string
  createdAt: number
  updatedAt: number
}
