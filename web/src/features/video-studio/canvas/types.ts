/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.
*/

export type CanvasNodeType = 'text' | 'image' | 'video' | 'audio' | 'group'

export type CanvasNodeStatus = 'idle' | 'running' | 'done' | 'error'

export interface CanvasVoiceProfile {
  roleName: string
  lookName: string
  voiceMode: 'text' | 'audio'
  voiceDesc: string
  voicePreset: string
  audioUrl: string
  audioName: string
  audioSourceNodeId: string
}

export interface CanvasNodeConfig {
  tag?: string
  roleKind?: 'character' | 'scene'
  text?: string
  override_prompt?: string
  engine?: string
  model_id?: string
  aspect?: string
  resolution?: string
  duration?: number
  ref_mode?: '文生视频' | '图生视频' | '首尾帧' | '全参考'
  style?: string
  camera?: string
  withAudio?: boolean
  voice_preset?: string
  voice_desc?: string
  voiceProfile?: CanvasVoiceProfile
  width?: number
  height?: number
  subtitle?: string
}

export interface CanvasNodeOutput {
  type: 'image' | 'video' | 'audio'
  url: string
  poster?: string
  prompt?: string
  modelName?: string
  duration?: number
  taskId?: string
  isManual?: boolean
  isDemo?: boolean
  filename?: string
  voice_label?: string
  mode?: string
  text?: string
}

export interface CanvasNode {
  id: string
  type: CanvasNodeType
  title: string
  x: number
  y: number
  status: CanvasNodeStatus
  progress?: number
  stageLabel?: string
  startedAtMs?: number
  error?: string
  config: CanvasNodeConfig
  output?: CanvasNodeOutput
}

export interface CanvasEdge {
  id: string
  from: string
  to: string
}

export interface CanvasViewport {
  panX: number
  panY: number
  zoom: number
}

export interface CanvasProject {
  id: string
  title: string
  description?: string
  updatedAt: number
  nodes: CanvasNode[]
  edges: CanvasEdge[]
  viewport?: CanvasViewport
}

export interface CanvasCuratedAssetItem {
  id: string
  type: 'image' | 'video'
  title: string
  url: string
  poster?: string
  prompt: string
  duration?: number
}

export interface CanvasPresetTemplate {
  id: string
  badge: string
  title: string
  description: string
  cover: string
  nodeCountLabel: string
  createProject: () => CanvasProject
}

export interface CanvasConnectedInput {
  edgeId: string
  nodeId: string
  title: string
  tag: string
  type: CanvasNodeType
  url?: string
  text?: string
}

export type CanvasAgentSkill =
  | 'auto'
  | 'image'
  | 'video'
  | 'grid'
  | 'reverse'
  | 'drama'
  | 'adapt'
  | 'threeview'
  | 'storyboard'

export interface CanvasAgentMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  refs?: string[]
  createdAt: number
}
