/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.
*/
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Box,
  Check,
  ChevronDown,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  Film,
  FolderKanban,
  FolderOpen,
  Grid3x3,
  Hand,
  Image as ImageIcon,
  LayoutGrid,
  Loader2,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Minus,
  Moon,
  MousePointer2,
  Music,
  PanelRight,
  Play,
  Plus,
  RefreshCw,
  Sparkles,
  SquareDashedMousePointer,
  Sun,
  Trash2,
  Undo2,
  Upload,
  User,
  Wand2,
  Workflow,
  X,
} from 'lucide-react'
import { toast } from 'sonner'

import type { ModelSpecCard } from '@/features/media-studio/components/dock-controls'
import { downloadStudioMediaFile } from '@/features/media-studio/api'
import {
  formatStudioModelPrice,
  resolveModelLogo,
} from '@/features/media-studio/curated'
import type { PricingModel } from '@/features/pricing/types'

import { getVideoModelCapabilities } from '../model-tiers'
import { CanvasHubView } from './canvas-hub'
import { CanvasMinimap } from './canvas-minimap'
import {
  planMultiAngleShots,
  polishCanvasPrompt,
  reversePromptFromCard,
  runCanvasDirectorAgent,
  runCanvasImageNode,
  runCanvasVideoNode,
  splitScriptToThreeShots,
} from './canvas-runner'
import { CharacterVoiceDrawer } from './character-voice-drawer'
import {
  buildResolvedPromptAndRefs,
  CANVAS_AGENT_MODELS,
  CANVAS_AGENT_SKILLS,
  CANVAS_ASPECT_OPTIONS,
  CANVAS_CAMERA_PRESETS,
  CANVAS_CURATED_LIBRARY,
  CANVAS_IMAGE_MODELS,
  CANVAS_PRESET_TEMPLATES,
  CANVAS_STYLE_PRESETS,
  CANVAS_VOICE_PRESETS,
  createBlankCanvasProject,
  getCardEstimatedHeight,
  getCardWidth,
  getConnectedInputs,
  getNodePortPos,
  getOrCreateVoiceProfile,
  isCharacterCard,
  nextCanvasId,
  wouldCreateCycle,
} from './presets'
import {
  readActiveCanvasProjectId,
  readCanvasProjects,
  writeActiveCanvasProjectId,
  writeCanvasProjects,
} from './storage'
import type {
  CanvasAgentMessage,
  CanvasAgentSkill,
  CanvasEdge,
  CanvasNode,
  CanvasNodeType,
  CanvasPresetTemplate,
  CanvasProject,
} from './types'

interface InfiniteCanvasWorkspaceProps {
  videoModels: ModelSpecCard[]
  pricingMap: Record<string, PricingModel>
  accountBalanceLabel: string
  onExitCanvas?: () => void
  onOpenCinemaVideo?: (
    url: string,
    title: string,
    prompt: string,
    specs: string
  ) => void
}

type NodeCreatePreset =
  | 'text'
  | 'image'
  | 'video'
  | 'audio'
  | 'group'
  | 'character'
  | 'scene'

type DragAction =
  | {
      kind: 'pan'
      startX: number
      startY: number
      originPanX: number
      originPanY: number
    }
  | {
      kind: 'node'
      nodeId: string
      startX: number
      startY: number
      selectedOrigins: { id: string; x: number; y: number }[]
      moved: boolean
    }
  | {
      kind: 'resize-group'
      nodeId: string
      startX: number
      startY: number
      originW: number
      originH: number
    }
  | {
      kind: 'marquee'
      startWorldX: number
      startWorldY: number
    }

type MarqueeBox = {
  x: number
  y: number
  w: number
  h: number
}

type WireState = {
  anchorId: string
  direction: 'out' | 'in'
  mode: 'drag' | 'click'
  startClientX: number
  startClientY: number
  pointerX: number
  pointerY: number
  hoverNodeId: string | null
}

type WireDropMenuState = {
  anchorId: string
  direction: 'out' | 'in'
  clientX: number
  clientY: number
  worldX: number
  worldY: number
}

type CanvasContextMenuState = {
  kind: 'stage' | 'node' | 'edge'
  clientX: number
  clientY: number
  worldX: number
  worldY: number
  nodeId?: string
  edgeId?: string
}

function getNodeTypeLabel(type: CanvasNodeType, node?: CanvasNode): string {
  if (type === 'image' && node && isCharacterCard(node)) return '角色'
  if (type === 'text') return '剧本'
  if (type === 'image') return '生图'
  if (type === 'video') return '视频'
  if (type === 'audio') return '音频'
  return '分镜组'
}

function getImageNodeAspectStyle(aspect?: string): string {
  if (aspect === '9:16' || aspect === '3:4') return '3 / 4'
  if (aspect === '1:1') return '1 / 1'
  return '16 / 10'
}

function getDefaultNodeDefaults(
  preset: NodeCreatePreset,
  count: number,
  videoModels: ModelSpecCard[],
  defaultStyle: string,
  defaultAspect: string
): {
  actualType: CanvasNodeType
  title: string
  tag: string
  config: CanvasNode['config']
} {
  if (preset === 'text') {
    return {
      actualType: 'text',
      title: `分镜剧本 #0${count}`,
      tag: `@剧本${count}`,
      config: {
        tag: `@剧本${count}`,
        text: '双击或直接输入剧本大纲、角色设定与分镜运镜描述...',
      },
    }
  }
  if (preset === 'character') {
    const title = `未命名角色 #0${count}`
    return {
      actualType: 'image',
      title,
      tag: `@角色${count}`,
      config: {
        roleKind: 'character',
        tag: `@角色${count}`,
        model_id: CANVAS_IMAGE_MODELS[0].id,
        aspect: '3:4',
        resolution: '2K',
        style:
          defaultStyle === '不限风格' ? '电影胶片写实' : defaultStyle,
        override_prompt:
          '影视主角定妆照与人物设定三视图（正面、侧面、背面），极高服化道细节，中性灰影棚光影',
        voiceProfile: {
          roleName: title,
          lookName: '基础形象',
          voiceMode: 'text',
          voiceDesc: '',
          voicePreset: 'female_cool',
          audioUrl: '',
          audioName: '',
          audioSourceNodeId: '',
        },
      },
    }
  }
  if (preset === 'scene') {
    return {
      actualType: 'image',
      title: `场景概念 #0${count}`,
      tag: `@场景${count}`,
      config: {
        roleKind: 'scene',
        tag: `@场景${count}`,
        model_id: CANVAS_IMAGE_MODELS[0].id,
        aspect: defaultAspect || '16:9',
        resolution: '2K',
        style:
          defaultStyle === '不限风格' ? '电影胶片写实' : defaultStyle,
        override_prompt:
          '电影级主场景美术概念设定图，广角构图，强氛围体积光与丰富环境空间纵深',
      },
    }
  }
  if (preset === 'image') {
    return {
      actualType: 'image',
      title: `视觉概念图 #0${count}`,
      tag: `@图${count}`,
      config: {
        tag: `@图${count}`,
        model_id: CANVAS_IMAGE_MODELS[0].id,
        aspect: defaultAspect || '16:9',
        resolution: '2K',
        style: defaultStyle || '不限风格',
        override_prompt: '',
      },
    }
  }
  if (preset === 'audio') {
    return {
      actualType: 'audio',
      title: `音频配音 #0${count}`,
      tag: `@音频${count}`,
      config: {
        tag: `@音频${count}`,
        voice_preset: 'narrator',
        voice_desc: '',
        text: '',
      },
    }
  }
  if (preset === 'video') {
    return {
      actualType: 'video',
      title: `动态视频 #0${count}`,
      tag: `@视频${count}`,
      config: {
        tag: `@视频${count}`,
        model_id: videoModels[0]?.id || 'seedance-2.5',
        aspect: defaultAspect || '16:9',
        resolution: '720p',
        duration: 5,
        ref_mode: '图生视频',
        camera: '运镜：默认',
        style: defaultStyle || '不限风格',
        override_prompt: '',
      },
    }
  }
  return {
    actualType: 'group',
    title: `分镜打组 #0${count}`,
    tag: `@组${count}`,
    config: {
      width: 560,
      height: 360,
      subtitle: '拖动标题栏可整组移动卡片 · Ctrl+鼠标框选可一键打组',
    },
  }
}

function renderNodeIcon(type: CanvasNodeType, node?: CanvasNode) {
  if (type === 'image' && node && isCharacterCard(node)) {
    return <User className='size-3.5 text-violet-300' />
  }
  if (type === 'video') return <Film className='size-3.5 text-orange-300' />
  if (type === 'image') return <ImageIcon className='size-3.5 text-violet-300' />
  if (type === 'audio') return <Music className='size-3.5 text-sky-300' />
  return <FileText className='size-3.5 text-emerald-300' />
}

function getConnectedChipRole(
  itemType: CanvasNodeType,
  itemTag: string,
  node: CanvasNode,
  idx: number
): string {
  if (itemType === 'text') return '剧本'
  if (itemType === 'audio') return '参考音频'
  if (node.type === 'video' && node.config.ref_mode === '首尾帧') {
    if (idx === 0) return '首帧'
    if (idx === 1) return '尾帧'
    return `参考${idx + 1}`
  }
  return `参考图 ${itemTag}`
}

function getLinkedThumbRole(node: CanvasNode, imgIdx: number): string {
  if (node.type === 'video' && node.config.ref_mode === '首尾帧') {
    if (imgIdx === 1) return '首帧'
    if (imgIdx === 2) return '尾帧'
    return `参考${imgIdx}`
  }
  if (node.type === 'video' && imgIdx === 1) return '首帧/参考'
  return `参考${imgIdx}`
}

function getCharVoiceSummary(node: CanvasNode): string {
  const vp = getOrCreateVoiceProfile(node)
  if (vp.voiceMode === 'audio' && vp.audioUrl) {
    return `音频 · ${vp.audioName || '已绑定'}`
  }
  if ((vp.voiceDesc || '').trim()) {
    return `音色 · ${vp.voiceDesc.slice(0, 14)}`
  }
  return '音色待补充'
}

function getStageCursor(
  editorTool: 'select' | 'marquee' | 'pan',
  spacePressed: boolean
): string {
  if (editorTool === 'marquee') return 'crosshair'
  if (editorTool === 'pan' || spacePressed) return 'grab'
  return 'grab'
}

export function InfiniteCanvasWorkspace({
  videoModels,
  pricingMap,
  accountBalanceLabel,
  onExitCanvas,
  onOpenCinemaVideo,
}: InfiniteCanvasWorkspaceProps) {
  const [projects, setProjects] = useState<CanvasProject[]>(() =>
    readCanvasProjects()
  )
  const [activeProjectId, setActiveProjectId] = useState<string>(() => {
    const saved = readActiveCanvasProjectId()
    const list = readCanvasProjects()
    if (saved && list.some((p) => p.id === saved)) return saved
    return list[0]?.id || ''
  })

  const activeProject = useMemo(() => {
    return (
      projects.find((p) => p.id === activeProjectId) ||
      projects[0] ||
      createBlankCanvasProject()
    )
  }, [projects, activeProjectId])

  // Direct fullscreen editor by default (ai-hub-studio xyqp-shell + Hub toggle)
  const [subView, setSubView] = useState<'editor' | 'hub'>('editor')
  const [isFullscreen, setIsFullscreen] = useState(true)
  const [showTemplatesPop, setShowTemplatesPop] = useState(false)
  const [showAddMenu, setShowAddMenu] = useState(false)
  const [isLightCanvas, setIsLightCanvas] = useState(false)
  const [assetDrawerOpen, setAssetDrawerOpen] = useState(true)
  const [assetDrawerTab, setAssetDrawerTab] = useState<'canvas' | 'library'>(
    'canvas'
  )
  const [assetSearch, setAssetSearch] = useState('')
  const [assetTypeFilter, setAssetTypeFilter] = useState<'all' | CanvasNodeType>(
    'all'
  )
  const [agentColOpen, setAgentColOpen] = useState(true)
  const [centerTab, setCenterTab] = useState<'canvas' | 'list'>('canvas')
  const [hideEdges, setHideEdges] = useState(false)
  const [snapToGrid, setSnapToGrid] = useState(false)
  const [showMinimap, setShowMinimap] = useState(true)
  const [editorTool, setEditorTool] = useState<'select' | 'marquee' | 'pan'>(
    'select'
  )
  const [defaultStyle, setDefaultStyle] = useState<string>('不限风格')
  const [defaultAspect, setDefaultAspect] = useState<string>('16:9')

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    () => activeProject.nodes.find((n) => n.type !== 'group')?.id || null
  )
  const [selectedNodeIds, setSelectedNodeIds] = useState<Set<string>>(() => {
    const first = activeProject.nodes.find((n) => n.type !== 'group')?.id
    return first ? new Set([first]) : new Set()
  })
  const [marqueeBox, setMarqueeBox] = useState<MarqueeBox | null>(null)
  const [charVoiceNodeId, setCharVoiceNodeId] = useState<string | null>(null)
  const [editingTitleId, setEditingTitleId] = useState<string | null>(null)
  const [openComposerMenu, setOpenComposerMenu] = useState<string | null>(null)
  const [undoStack, setUndoStack] = useState<
    { nodes: CanvasNode[]; edges: CanvasEdge[] }[]
  >([])

  const [panX, setPanX] = useState<number>(
    () => activeProject.viewport?.panX ?? 60
  )
  const [panY, setPanY] = useState<number>(
    () => activeProject.viewport?.panY ?? 72
  )
  const [zoom, setZoom] = useState<number>(
    () => activeProject.viewport?.zoom ?? 0.85
  )

  const [wireState, setWireState] = useState<WireState | null>(null)
  const [wireDropMenu, setWireDropMenu] = useState<WireDropMenuState | null>(
    null
  )
  const [contextMenu, setContextMenu] =
    useState<CanvasContextMenuState | null>(null)
  const [stageSize, setStageSize] = useState({ width: 960, height: 640 })

  const uploadInputRef = useRef<HTMLInputElement | null>(null)
  const uploadAudioInputRef = useRef<HTMLInputElement | null>(null)
  const uploadTargetPosRef = useRef<{ x: number; y: number } | null>(null)
  const dragRef = useRef<DragAction | null>(null)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const spacePressedRef = useRef(false)
  const [spacePressed, setSpacePressed] = useState(false)
  const [nowMs, setNowMs] = useState<number>(() => Date.now())

  // Stable refs so window drag/wire listeners never tear down mid-gesture
  const panRef = useRef({ x: panX, y: panY })
  const zoomRef = useRef(zoom)
  const wireRef = useRef<WireState | null>(wireState)
  const marqueeRef = useRef<MarqueeBox | null>(marqueeBox)
  const projectRef = useRef(activeProject)
  const selectedIdsRef = useRef(selectedNodeIds)

  useEffect(() => {
    panRef.current = { x: panX, y: panY }
    zoomRef.current = zoom
    wireRef.current = wireState
    marqueeRef.current = marqueeBox
    projectRef.current = activeProject
    selectedIdsRef.current = selectedNodeIds
  }, [activeProject, marqueeBox, panX, panY, selectedNodeIds, wireState, zoom])

  // AI Director Agent state (1:1 ai-hub-studio)
  const [agentSkill, setAgentSkill] = useState<CanvasAgentSkill>('auto')
  const [agentModel, setAgentModel] = useState<string>(CANVAS_AGENT_MODELS[0].id)
  const [agentImgModel, setAgentImgModel] = useState<string>(
    CANVAS_IMAGE_MODELS[0].id
  )
  const [agentVidModel, setAgentVidModel] = useState<string>(
    videoModels[0]?.id || 'seedance-2.5'
  )
  const [agentModelPopOpen, setAgentModelPopOpen] = useState(false)
  const [agentInput, setAgentInput] = useState('')
  const [agentRefIds, setAgentRefIds] = useState<string[]>([])
  const [agentBusy, setAgentBusy] = useState(false)
  const [agentMessages, setAgentMessages] = useState<CanvasAgentMessage[]>([])

  useEffect(() => {
    writeCanvasProjects(projects)
  }, [projects])

  useEffect(() => {
    if (activeProjectId) writeActiveCanvasProjectId(activeProjectId)
  }, [activeProjectId])

  const selectOnly = useCallback((id: string | null) => {
    setSelectedNodeId(id)
    setSelectedNodeIds(id ? new Set([id]) : new Set())
  }, [])

  const syncSelection = useCallback((ids: Iterable<string>) => {
    const arr = [...ids].filter(Boolean)
    setSelectedNodeIds(new Set(arr))
    setSelectedNodeId(arr.at(-1) || null)
  }, [])

  const fitViewToNodes = useCallback((customNodes?: CanvasNode[]) => {
    const list = customNodes ?? projectRef.current.nodes
    if (list.length === 0) {
      setPanX(80)
      setPanY(80)
      setZoom(0.88)
      return
    }
    const stageEl = stageRef.current
    const availW = Math.max(480, (stageEl?.clientWidth || 960) - 180)
    const availH = Math.max(360, (stageEl?.clientHeight || 640) - 250)
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    for (const n of list) {
      const w = getCardWidth(n)
      const h = getCardEstimatedHeight(n)
      minX = Math.min(minX, n.x)
      minY = Math.min(minY, n.y)
      maxX = Math.max(maxX, n.x + w)
      maxY = Math.max(maxY, n.y + h)
    }
    const cw = Math.max(320, maxX - minX)
    const ch = Math.max(240, maxY - minY)
    const nextZoom = Number(
      Math.max(0.42, Math.min(0.96, Math.min(availW / cw, availH / ch))).toFixed(
        2
      )
    )
    const stageW = stageEl?.clientWidth || 960
    const stageH = stageEl?.clientHeight || 640
    setZoom(nextZoom)
    setPanX(Math.round((stageW - cw * nextZoom) / 2 - minX * nextZoom))
    setPanY(
      Math.round(72 + (Math.max(260, stageH - 220) - ch * nextZoom) / 2 - minY * nextZoom)
    )
  }, [])

  useEffect(() => {
    const stageEl = stageRef.current
    if (!stageEl) return
    setStageSize({ width: stageEl.clientWidth, height: stageEl.clientHeight })
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setStageSize({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        })
      }
    })
    ro.observe(stageEl)
    return () => ro.disconnect()
  }, [subView, centerTab])

  const hasRunningNode = activeProject.nodes.some((n) => n.status === 'running')

  useEffect(() => {
    if (!hasRunningNode) return
    const timer = window.setInterval(() => {
      setNowMs(Date.now())
    }, 1000)
    return () => window.clearInterval(timer)
  }, [hasRunningNode])

  // Auto-fit once on initial fullscreen mount
  useEffect(() => {
    if (!isFullscreen || subView !== 'editor') return
    const timer = window.setTimeout(() => {
      fitViewToNodes(projectRef.current.nodes)
    }, 60)
    return () => window.clearTimeout(timer)
  }, [fitViewToNodes, isFullscreen, subView])

  const updateProject = useCallback(
    (
      updater: (proj: CanvasProject) => CanvasProject,
      recordUndo = false
    ) => {
      const targetId = projectRef.current.id
      setProjects((prev) =>
        prev.map((proj) => {
          if (proj.id !== targetId) return proj
          if (recordUndo) {
            setUndoStack((hist) => [
              ...hist.slice(-19),
              { nodes: proj.nodes, edges: proj.edges },
            ])
          }
          return { ...updater(proj), updatedAt: Date.now() }
        })
      )
    },
    []
  )

  const switchToProject = useCallback(
    (proj: CanvasProject) => {
      setActiveProjectId(proj.id)
      const firstId = proj.nodes.find((n) => n.type !== 'group')?.id || null
      selectOnly(firstId)
      setCharVoiceNodeId(null)
      setAgentRefIds([])
      setUndoStack([])
      setSubView('editor')
      window.requestAnimationFrame(() => fitViewToNodes(proj.nodes))
    },
    [fitViewToNodes, selectOnly]
  )

  const loadPresetTemplate = useCallback(
    (template: CanvasPresetTemplate) => {
      const fresh = template.createProject()
      setProjects((prev) => [fresh, ...prev.slice(0, 19)])
      setShowTemplatesPop(false)
      switchToProject(fresh)
      toast.success(`已载入「${template.title}」`)
    },
    [switchToProject]
  )

  const handleUndo = useCallback(() => {
    const last = undoStack.at(-1)
    if (!last) {
      toast.info('当前没有可撤销的操作')
      return
    }
    setUndoStack((hist) => hist.slice(0, -1))
    updateProject((proj) => ({
      ...proj,
      nodes: last.nodes,
      edges: last.edges,
    }))
    selectOnly(null)
    toast.success('已撤销上一步操作')
  }, [selectOnly, undoStack, updateProject])

  const getGroupMembers = useCallback(
    (grp: CanvasNode, allNodes: CanvasNode[]): CanvasNode[] => {
      if (grp.type !== 'group') return []
      const gw = getCardWidth(grp)
      const gh = grp.config.height || 360
      return allNodes.filter((n) => {
        if (n.id === grp.id || n.type === 'group') return false
        const cx = n.x + getCardWidth(n) / 2
        const cy = n.y + getCardEstimatedHeight(n) / 2
        return (
          cx >= grp.x - 16 &&
          cx <= grp.x + gw + 16 &&
          cy >= grp.y - 16 &&
          cy <= grp.y + gh + 16
        )
      })
    },
    []
  )

  const findNextSpot = useCallback((anchor?: CanvasNode | null) => {
    if (anchor) {
      return {
        x: Math.round(anchor.x + getCardWidth(anchor) + 90),
        y: Math.round(anchor.y),
      }
    }
    const nonGroup = projectRef.current.nodes.filter((n) => n.type !== 'group')
    if (nonGroup.length === 0) return { x: 100, y: 120 }
    let maxRight = 80
    let baseY = 100
    for (const n of nonGroup) {
      const right = n.x + getCardWidth(n)
      if (right > maxRight) {
        maxRight = right
        baseY = n.y
      }
    }
    return { x: Math.round(maxRight + 86), y: Math.round(baseY) }
  }, [])

  const addNode = useCallback(
    (
      preset: NodeCreatePreset,
      pos?: { x: number; y: number },
      overrides?: Partial<CanvasNode>
    ): CanvasNode => {
      const proj = projectRef.current
      const sameCount =
        proj.nodes.filter((n) => n.type === (preset === 'character' || preset === 'scene' ? 'image' : preset))
          .length + 1
      const defaults = getDefaultNodeDefaults(
        preset,
        sameCount,
        videoModels,
        defaultStyle,
        defaultAspect
      )
      const spot = pos || findNextSpot()
      const sx = snapToGrid ? Math.round(spot.x / 22) * 22 : Math.round(spot.x)
      const sy = snapToGrid ? Math.round(spot.y / 22) * 22 : Math.round(spot.y)

      const newNode: CanvasNode = {
        id: nextCanvasId(defaults.actualType),
        type: defaults.actualType,
        title: overrides?.title || defaults.title,
        x: sx,
        y: sy,
        status: overrides?.output ? 'done' : 'idle',
        progress: overrides?.output ? 100 : 0,
        config: {
          ...defaults.config,
          ...overrides?.config,
        },
        output: overrides?.output,
      }

      updateProject(
        (p) => ({
          ...p,
          nodes:
            defaults.actualType === 'group'
              ? [newNode, ...p.nodes]
              : [...p.nodes, newNode],
        }),
        true
      )
      selectOnly(newNode.id)
      setShowAddMenu(false)
      return newNode
    },
    [
      defaultAspect,
      defaultStyle,
      findNextSpot,
      selectOnly,
      snapToGrid,
      updateProject,
      videoModels,
    ]
  )

  const connectNodes = useCallback(
    (fromId: string, toId: string) => {
      const proj = projectRef.current
      if (fromId === toId) return
      if (proj.edges.some((e) => e.from === fromId && e.to === toId)) {
        toast.info('这两个节点已经连线了')
        return
      }
      if (wouldCreateCycle(fromId, toId, proj.edges)) {
        toast.warning('检测到循环依赖，不能反向成环')
        return
      }
      updateProject(
        (p) => ({
          ...p,
          edges: [
            ...p.edges,
            { id: nextCanvasId('edge'), from: fromId, to: toId },
          ],
        }),
        true
      )
      toast.success('节点连线成功，已传递参考上下文')
    },
    [updateProject]
  )

  const removeEdge = useCallback(
    (edgeId: string) => {
      updateProject(
        (p) => ({
          ...p,
          edges: p.edges.filter((e) => e.id !== edgeId),
        }),
        true
      )
    },
    [updateProject]
  )

  const deleteNodesByIds = useCallback(
    (ids: Iterable<string>) => {
      const rmSet = new Set(ids)
      if (rmSet.size === 0) return
      updateProject(
        (p) => ({
          ...p,
          nodes: p.nodes.filter((n) => !rmSet.has(n.id)),
          edges: p.edges.filter((e) => !rmSet.has(e.from) && !rmSet.has(e.to)),
        }),
        true
      )
      setAgentRefIds((prev) => prev.filter((id) => !rmSet.has(id)))
      if (charVoiceNodeId && rmSet.has(charVoiceNodeId)) {
        setCharVoiceNodeId(null)
      }
      selectOnly(null)
    },
    [charVoiceNodeId, selectOnly, updateProject]
  )

  const duplicateNodesByIds = useCallback(
    (ids: string[]) => {
      const proj = projectRef.current
      const srcList = proj.nodes.filter((n) => ids.includes(n.id))
      if (srcList.length === 0) return
      const idMap = new Map<string, string>()
      const copies: CanvasNode[] = []
      const newIds: string[] = []
      srcList.forEach((src) => {
        const nextId = nextCanvasId(src.type)
        idMap.set(src.id, nextId)
        const cloned: CanvasNode = {
          ...structuredClone(src),
          id: nextId,
          title: `${src.title} 副本`,
          x: src.x + 48,
          y: src.y + 48,
          status: src.output ? 'done' : 'idle',
          progress: src.output ? 100 : 0,
          error: undefined,
        }
        copies.push(cloned)
        newIds.push(nextId)
      })

      const extraEdges: CanvasEdge[] = []
      proj.edges.forEach((e) => {
        const nf = idMap.get(e.from)
        const nt = idMap.get(e.to)
        if (nf && nt) {
          extraEdges.push({ id: nextCanvasId('edge'), from: nf, to: nt })
        }
      })

      updateProject(
        (p) => ({
          ...p,
          nodes: [
            ...copies.filter((c) => c.type === 'group'),
            ...p.nodes,
            ...copies.filter((c) => c.type !== 'group'),
          ],
          edges: [...p.edges, ...extraEdges],
        }),
        true
      )
      syncSelection(newIds)
      toast.success(`已复制 ${newIds.length} 个画布节点`)
    },
    [syncSelection, updateProject]
  )

  const groupSelectedNodes = useCallback(() => {
    const proj = projectRef.current
    const work = proj.nodes.filter(
      (n) => selectedIdsRef.current.has(n.id) && n.type !== 'group'
    )
    if (work.length === 0) {
      addNode('group')
      return
    }
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    work.forEach((n) => {
      minX = Math.min(minX, n.x)
      minY = Math.min(minY, n.y)
      maxX = Math.max(maxX, n.x + getCardWidth(n))
      maxY = Math.max(maxY, n.y + getCardEstimatedHeight(n))
    })
    const padX = 28
    const padTop = 58
    const padBottom = 30
    const grp = addNode(
      'group',
      { x: Math.round(minX - padX), y: Math.round(minY - padTop) },
      {
        title: `分镜分组 ${proj.nodes.filter((n) => n.type === 'group').length + 1}`,
        config: {
          width: Math.max(360, Math.round(maxX - minX + padX * 2)),
          height: Math.max(260, Math.round(maxY - minY + padTop + padBottom)),
          subtitle: `包含 ${work.length} 张画布卡片 · 拖动标题栏可整组移动`,
        },
      }
    )
    toast.success(`已将 ${work.length} 张卡片打组为「${grp.title}」`)
  }, [addNode])

  const ungroupNode = useCallback(
    (groupId: string) => {
      const proj = projectRef.current
      const grp = proj.nodes.find((n) => n.id === groupId && n.type === 'group')
      if (!grp) return
      const memberIds = getGroupMembers(grp, proj.nodes).map((m) => m.id)
      updateProject(
        (p) => ({
          ...p,
          nodes: p.nodes.filter((n) => n.id !== groupId),
        }),
        true
      )
      syncSelection(memberIds)
      toast.success('已解除编组，组内卡片已保留')
    },
    [getGroupMembers, syncSelection, updateProject]
  )

  const alignSelectedNodes = useCallback(
    (mode: 'horizontal' | 'vertical') => {
      const proj = projectRef.current
      const work = proj.nodes.filter(
        (n) => selectedIdsRef.current.has(n.id) && n.type !== 'group'
      )
      if (work.length < 2) return
      const posMap = new Map<string, { x: number; y: number }>()
      if (mode === 'horizontal') {
        work.sort((a, b) => a.x - b.x)
        const baseY = Math.round(
          work.reduce((s, n) => s + n.y, 0) / work.length
        )
        let cx = work[0].x
        work.forEach((n) => {
          posMap.set(n.id, {
            x: Math.round(cx / 22) * 22,
            y: Math.round(baseY / 22) * 22,
          })
          cx += getCardWidth(n) + 72
        })
      } else {
        work.sort((a, b) => a.y - b.y)
        const baseX = Math.round(
          work.reduce((s, n) => s + n.x, 0) / work.length
        )
        let cy = work[0].y
        work.forEach((n) => {
          posMap.set(n.id, {
            x: Math.round(baseX / 22) * 22,
            y: Math.round(cy / 22) * 22,
          })
          cy += getCardEstimatedHeight(n) + 56
        })
      }
      updateProject(
        (p) => ({
          ...p,
          nodes: p.nodes.map((n) => {
            const np = posMap.get(n.id)
            return np ? { ...n, x: np.x, y: np.y } : n
          }),
        }),
        true
      )
      toast.success(
        mode === 'horizontal' ? '已水平整齐排列选中卡片' : '已垂直整齐排列选中卡片'
      )
    },
    [updateProject]
  )

  const patchNode = useCallback(
    (
      nodeId: string,
      patch: Partial<CanvasNode>,
      configPatch?: Partial<CanvasNode['config']>
    ) => {
      const targetProjId = projectRef.current.id
      setProjects((prev) =>
        prev.map((proj) => {
          if (proj.id !== targetProjId) return proj
          return {
            ...proj,
            updatedAt: Date.now(),
            nodes: proj.nodes.map((n) => {
              if (n.id !== nodeId) return n
              return {
                ...n,
                ...patch,
                config: configPatch
                  ? { ...n.config, ...configPatch }
                  : n.config,
              }
            }),
          }
        })
      )
    },
    []
  )

  const handleUploadImageToNode = useCallback(
    (file: File, targetNode?: CanvasNode | null, atPos?: { x: number; y: number } | null) => {
      const reader = new FileReader()
      reader.addEventListener('load', () => {
        const dataUrl = String(reader.result || '')
        if (!dataUrl) return
        if (targetNode && targetNode.type === 'video') {
          const imgNode = addNode(
            'image',
            { x: targetNode.x - 490, y: targetNode.y },
            {
              title: file.name.slice(0, 16) || '上传参考首帧',
              output: { type: 'image', url: dataUrl, prompt: '' },
            }
          )
          connectNodes(imgNode.id, targetNode.id)
          toast.success('已上传参考图并自动连线到视频节点')
          return
        }
        if (targetNode && targetNode.type === 'image') {
          patchNode(targetNode.id, {
            status: 'done',
            output: {
              type: 'image',
              url: dataUrl,
              prompt: targetNode.config.override_prompt,
            },
          })
          toast.success('参考图片已置入当前节点')
          return
        }
        addNode('image', atPos || undefined, {
          title: file.name.slice(0, 16) || '上传参考图',
          output: { type: 'image', url: dataUrl, prompt: '' },
        })
        toast.success(`已上传图片：${file.name}`)
      })
      reader.readAsDataURL(file)
    },
    [addNode, connectNodes, patchNode]
  )

  const handleUploadAudioToNode = useCallback(
    (file: File, targetNode?: CanvasNode | null, atPos?: { x: number; y: number } | null) => {
      const reader = new FileReader()
      reader.addEventListener('load', () => {
        const dataUrl = String(reader.result || '')
        if (!dataUrl) return
        if (targetNode && targetNode.type === 'audio') {
          patchNode(targetNode.id, {
            status: 'done',
            progress: 100,
            output: {
              type: 'audio',
              url: dataUrl,
              filename: file.name,
              mode: 'upload',
              voice_label: '本地音频',
              text: targetNode.config.text,
            },
          })
          toast.success(`已加载音频：${file.name}`)
          return
        }
        addNode('audio', atPos || undefined, {
          title: file.name.replace(/\.[^.]+$/, '').slice(0, 18) || '本地音频',
          output: {
            type: 'audio',
            url: dataUrl,
            filename: file.name,
            mode: 'upload',
            voice_label: '本地音频',
          },
        })
        toast.success(`已添加音频卡片：${file.name}`)
      })
      reader.readAsDataURL(file)
    },
    [addNode, patchNode]
  )

  const runSingleNode = useCallback(
    async (nodeId: string) => {
      const proj = projectRef.current
      const node = proj.nodes.find((n) => n.id === nodeId)
      if (!node || node.type === 'group') return

      if (node.type === 'audio') {
        const line = (node.config.text || '').trim()
        if (!line) {
          toast.info('音频节点可上传本地 MP3/WAV 音频，或在右侧关联角色音色描述')
          return
        }
        patchNode(node.id, {
          status: 'done',
          progress: 100,
          stageLabel: '已就绪（将在视频生成时注入台词与声线）',
        })
        toast.success('已保存配音台词，连线至视频卡时将自动注入声线提示')
        return
      }

      if (node.type === 'text') {
        const raw = (node.config.text || '').trim()
        if (!raw) {
          toast.error('请先在剧本卡内输入内容')
          return
        }
        patchNode(node.id, {
          status: 'running',
          progress: 35,
          stageLabel: 'AI 编剧润色中',
          error: undefined,
        })
        try {
          const polished = await polishCanvasPrompt(raw, 'text', agentModel)
          patchNode(
            node.id,
            { status: 'done', progress: 100 },
            { text: polished }
          )
          toast.success('剧本已润色升级')
        } catch (err) {
          patchNode(node.id, {
            status: 'error',
            error: err instanceof Error ? err.message : '润色失败',
          })
        }
        return
      }

      if (node.type === 'image') {
        patchNode(node.id, {
          status: 'running',
          progress: 12,
          stageLabel: '准备生成图片',
          startedAtMs: Date.now(),
          error: undefined,
        })
        try {
          const result = await runCanvasImageNode(
            node,
            proj.nodes,
            proj.edges,
            (progress, stageLabel) => {
              patchNode(node.id, { progress, stageLabel })
            }
          )
          patchNode(node.id, {
            status: 'done',
            progress: 100,
            stageLabel: result.isManual ? '人工精制交付完成' : '生图完成',
            output: {
              type: 'image',
              url: result.url,
              prompt: result.prompt,
              taskId: result.taskId,
              isManual: result.isManual,
            },
          })
          toast.success(`「${node.title}」生成完成`)
        } catch (err) {
          const msg = err instanceof Error ? err.message : '图片生成失败'
          patchNode(node.id, { status: 'error', error: msg })
          toast.error(msg)
        }
        return
      }

      if (node.type === 'video') {
        patchNode(node.id, {
          status: 'running',
          progress: 10,
          stageLabel: '提交视频任务',
          startedAtMs: Date.now(),
          error: undefined,
        })
        try {
          const result = await runCanvasVideoNode(
            node,
            proj.nodes,
            proj.edges,
            (progress, stageLabel) => {
              patchNode(node.id, { progress, stageLabel })
            }
          )
          patchNode(node.id, {
            status: 'done',
            progress: 100,
            stageLabel: '视频成片完成',
            output: {
              type: 'video',
              url: result.url,
              prompt: result.prompt,
              taskId: result.taskId,
              modelName: result.modelName,
              duration: result.duration,
              isDemo: false,
            },
          })
          toast.success(`「${node.title}」视频渲染完成`)
        } catch (err) {
          const msg = err instanceof Error ? err.message : '视频渲染失败'
          patchNode(node.id, { status: 'error', error: msg })
          toast.error(msg)
        }
      }
    },
    [agentModel, patchNode]
  )

  const spawnConnectedImgToVid = useCallback(
    (imgNode: CanvasNode) => {
      const vidNode = addNode(
        'video',
        { x: imgNode.x + 500, y: imgNode.y },
        {
          title: `图生视频 · ${imgNode.title.slice(0, 10)}`,
          config: {
            model_id: videoModels[0]?.id || 'seedance-2.5',
            ref_mode: '图生视频',
            aspect: imgNode.config.aspect || '16:9',
            resolution: '720p',
            duration: 5,
            style: imgNode.config.style || defaultStyle,
            override_prompt:
              imgNode.config.override_prompt || imgNode.output?.prompt || '',
          },
        }
      )
      connectNodes(imgNode.id, vidNode.id)
      selectOnly(vidNode.id)
    },
    [addNode, connectNodes, defaultStyle, selectOnly, videoModels]
  )

  const spawnConnectedTextToImg = useCallback(
    (txtNode: CanvasNode) => {
      const imgNode = addNode(
        'image',
        { x: txtNode.x + 400, y: txtNode.y - 20 },
        {
          title: `分镜出图 · ${txtNode.title.slice(0, 10)}`,
          config: {
            model_id: CANVAS_IMAGE_MODELS[0].id,
            aspect: defaultAspect || '16:9',
            resolution: '2K',
            style: defaultStyle || '不限风格',
            override_prompt: '',
          },
        }
      )
      connectNodes(txtNode.id, imgNode.id)
      selectOnly(imgNode.id)
    },
    [addNode, connectNodes, defaultAspect, defaultStyle, selectOnly]
  )

  const spawnMultiAngleFromNode = useCallback(
    async (srcNode: CanvasNode) => {
      const seedText =
        srcNode.config.override_prompt ||
        srcNode.config.text ||
        srcNode.output?.prompt ||
        srcNode.title
      toast.info('正在拓展 3 组多机位分镜...')
      const shots = await planMultiAngleShots(seedText, agentModel)
      const base = findNextSpot(srcNode)
      const created: CanvasNode[] = []
      shots.forEach((shot, idx) => {
        const card = addNode(
          'image',
          { x: base.x + idx * 488, y: base.y },
          {
            title: shot.title,
            config: {
              model_id: CANVAS_IMAGE_MODELS[0].id,
              aspect: srcNode.config.aspect || defaultAspect || '16:9',
              resolution: '2K',
              style: srcNode.config.style || defaultStyle,
              override_prompt: shot.prompt,
            },
          }
        )
        created.push(card)
      })
      updateProject((proj) => ({
        ...proj,
        edges: [
          ...proj.edges,
          ...created.map((c) => ({
            id: nextCanvasId('edge'),
            from: srcNode.id,
            to: c.id,
          })),
        ],
      }))
      syncSelection(created.map((c) => c.id))
      toast.success(`已拓展并连线 ${created.length} 张多机位分镜卡`)
    },
    [
      addNode,
      agentModel,
      defaultAspect,
      defaultStyle,
      findNextSpot,
      syncSelection,
      updateProject,
    ]
  )

  const handleReversePrompt = useCallback(
    async (card: CanvasNode) => {
      const baseText =
        card.output?.prompt || card.config.override_prompt || card.title
      toast.info('正在反推高精度提示词...')
      try {
        const out = await reversePromptFromCard(baseText, agentModel)
        const tc = addNode(
          'text',
          { x: card.x, y: card.y + 320 },
          {
            title: `反推词 · ${card.title.slice(0, 10)}`,
            config: { text: out },
          }
        )
        connectNodes(card.id, tc.id)
        toast.success('反推提示词卡已生成并连线')
      } catch (err) {
        toast.error(err instanceof Error ? err.message : '提示词反推失败')
      }
    },
    [addNode, agentModel, connectNodes]
  )

  const handleSplitScriptThreeShots = useCallback(
    async (txtNode: CanvasNode) => {
      const raw = (txtNode.config.text || '').trim()
      if (!raw) {
        toast.error('请先在剧本卡内输入内容')
        return
      }
      toast.info('正在拆解 3 镜电影分镜...')
      const shots = await splitScriptToThreeShots(raw, agentModel)
      const created: CanvasNode[] = []
      shots.forEach((shotText, idx) => {
        const card = addNode(
          'image',
          { x: txtNode.x + 410, y: txtNode.y - 120 + idx * 305 },
          {
            title: `分镜 0${idx + 1}`,
            config: {
              model_id: CANVAS_IMAGE_MODELS[0].id,
              aspect: defaultAspect || '16:9',
              resolution: '2K',
              style: defaultStyle || '电影胶片写实',
              override_prompt: shotText,
            },
          }
        )
        created.push(card)
      })
      updateProject((proj) => ({
        ...proj,
        edges: [
          ...proj.edges,
          ...created.map((c) => ({
            id: nextCanvasId('edge'),
            from: txtNode.id,
            to: c.id,
          })),
        ],
      }))
      toast.success(`已拆解并连线创建 ${created.length} 个分镜节点`)
    },
    [addNode, agentModel, defaultAspect, defaultStyle, updateProject]
  )

  const handlePolishPromptOnCard = useCallback(
    async (node: CanvasNode) => {
      const proj = projectRef.current
      const resolved = buildResolvedPromptAndRefs(node, proj.nodes, proj.edges)
      const seedText =
        (node.type === 'text'
          ? node.config.text
          : node.config.override_prompt) ||
        resolved.prompt ||
        node.title
      if (!seedText.trim()) {
        toast.error('请先输入基础描述')
        return
      }
      try {
        let kind: 'text' | 'image' | 'video' = 'text'
        if (node.type === 'video') kind = 'video'
        else if (node.type === 'image') kind = 'image'
        const polished = await polishCanvasPrompt(seedText, kind, agentModel)
        patchNode(
          node.id,
          {},
          node.type === 'text'
            ? { text: polished }
            : { override_prompt: polished }
        )
        toast.success('提示词已 AI 扩写润色')
      } catch (err) {
        toast.error(err instanceof Error ? err.message : '润色调用失败')
      }
    },
    [agentModel, patchNode]
  )

  // Topological DAG Auto-Tidy Layout (1:1 ai-hub-studio canvas.js)
  const handleAutoArrangeNodes = useCallback(() => {
    const proj = projectRef.current
    const work = proj.nodes.filter((n) => n.type !== 'group')
    if (work.length === 0) return
    const depth = new Map<string, number>(work.map((n) => [n.id, 0]))
    for (let i = 0; i < work.length; i++) {
      proj.edges.forEach((e) => {
        const fd = depth.get(e.from)
        const td = depth.get(e.to)
        if (fd !== undefined && td !== undefined) {
          depth.set(e.to, Math.max(td, fd + 1))
        }
      })
    }
    const cols = new Map<number, CanvasNode[]>()
    work.forEach((n) => {
      const d = depth.get(n.id) || 0
      const arr = cols.get(d) || []
      arr.push(n)
      cols.set(d, arr)
    })
    const nextPositions = new Map<string, { x: number; y: number }>()
    let curX = 100
    ;[...cols.keys()]
      .sort((a, b) => a - b)
      .forEach((ci) => {
        const list = cols.get(ci) || []
        let maxW = 320
        list.forEach((n, ri) => {
          nextPositions.set(n.id, { x: curX, y: 110 + ri * 340 })
          maxW = Math.max(maxW, getCardWidth(n))
        })
        curX += maxW + 100
      })

    const nextNodes = proj.nodes.map((n) => {
      const p = nextPositions.get(n.id)
      return p ? { ...n, x: p.x, y: p.y } : n
    })
    updateProject((p) => ({ ...p, nodes: nextNodes }), true)
    fitViewToNodes(nextNodes)
    toast.success('画布已按连线拓扑自动整齐排布')
  }, [fitViewToNodes, updateProject])

  const handleSendAgentMessage = useCallback(
    async (customPrompt?: string) => {
      const content = (customPrompt ?? agentInput).trim()
      if (!content || agentBusy) return
      const proj = projectRef.current
      let activeRefList: string[] = []
      if (agentRefIds.length > 0) {
        activeRefList = agentRefIds
      } else if (selectedNodeId) {
        activeRefList = [selectedNodeId]
      }
      const refImgNode = activeRefList
        .map((id) => proj.nodes.find((n) => n.id === id))
        .find((n) => n && n.type === 'image' && n.output?.url)

      const userMsg: CanvasAgentMessage = {
        id: nextCanvasId('msg'),
        role: 'user',
        text: content,
        refs: [...activeRefList],
        createdAt: Date.now(),
      }
      setAgentMessages((prev) => [...prev, userMsg])
      if (!customPrompt) setAgentInput('')
      setAgentBusy(true)

      try {
        if (agentSkill === 'image' || agentSkill === 'threeview') {
          const prompt =
            agentSkill === 'threeview'
              ? `${content}，角色标准设定三视图（正面、侧面、背面全身立绘，棚拍纯色背景，细节高度一致）`
              : content
          const card = addNode('image', findNextSpot(refImgNode || null), {
            title:
              agentSkill === 'threeview'
                ? '角色三视图'
                : content.slice(0, 12),
            config: {
              model_id: agentImgModel,
              aspect: defaultAspect || '16:9',
              resolution: '2K',
              style: defaultStyle || '不限风格',
              override_prompt: prompt,
            },
          })
          if (refImgNode) connectNodes(refImgNode.id, card.id)
          void runSingleNode(card.id)
          setAgentMessages((prev) => [
            ...prev,
            {
              id: nextCanvasId('msg'),
              role: 'assistant',
              text: `已在画布创建图片卡「${card.title}」并启动云端生成，你可以随时选中调整或直接图生视频。`,
              createdAt: Date.now(),
            },
          ])
          return
        }

        if (agentSkill === 'video') {
          const card = addNode('video', findNextSpot(refImgNode || null), {
            title: content.slice(0, 12),
            config: {
              model_id: agentVidModel,
              aspect: defaultAspect || '16:9',
              resolution: '720p',
              duration: 5,
              ref_mode: refImgNode ? '图生视频' : '文生视频',
              style: defaultStyle || '不限风格',
              override_prompt: content,
            },
          })
          if (refImgNode) connectNodes(refImgNode.id, card.id)
          void runSingleNode(card.id)
          setAgentMessages((prev) => [
            ...prev,
            {
              id: nextCanvasId('msg'),
              role: 'assistant',
              text: `已创建视频卡「${card.title}」（${agentVidModel}）并开始提交渲染。`,
              createdAt: Date.now(),
            },
          ])
          return
        }

        if (agentSkill === 'grid') {
          const shots = await planMultiAngleShots(content, agentModel)
          const base = findNextSpot(refImgNode || null)
          const created: CanvasNode[] = []
          shots.forEach((shot, idx) => {
            const card = addNode(
              'image',
              { x: base.x + idx * 488, y: base.y },
              {
                title: shot.title,
                config: {
                  model_id: agentImgModel,
                  aspect: defaultAspect || '16:9',
                  resolution: '2K',
                  style: defaultStyle || '不限风格',
                  override_prompt: shot.prompt,
                },
              }
            )
            if (refImgNode) connectNodes(refImgNode.id, card.id)
            created.push(card)
            void runSingleNode(card.id)
          })
          setAgentMessages((prev) => [
            ...prev,
            {
              id: nextCanvasId('msg'),
              role: 'assistant',
              text: `已在画布铺开 ${created.length} 组多机位视觉分镜并同步生成：\n${shots.map((s, i) => `${i + 1}. ${s.title}：${s.prompt}`).join('\n')}`,
              createdAt: Date.now(),
            },
          ])
          return
        }

        const reply = await runCanvasDirectorAgent({
          prompt: content,
          skill: agentSkill,
          model: agentModel,
          nodes: proj.nodes,
          refIds: activeRefList,
        })
        setAgentMessages((prev) => [
          ...prev,
          {
            id: nextCanvasId('msg'),
            role: 'assistant',
            text: reply,
            createdAt: Date.now(),
          },
        ])
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'AI 导演暂不可用'
        setAgentMessages((prev) => [
          ...prev,
          {
            id: nextCanvasId('msg'),
            role: 'assistant',
            text: `提示：${msg}。你仍可手动编辑节点文案或直接在画布节点内生成图片与视频。`,
            createdAt: Date.now(),
          },
        ])
      } finally {
        setAgentBusy(false)
      }
    },
    [
      addNode,
      agentBusy,
      agentImgModel,
      agentInput,
      agentModel,
      agentRefIds,
      agentSkill,
      agentVidModel,
      connectNodes,
      defaultAspect,
      defaultStyle,
      findNextSpot,
      runSingleNode,
      selectedNodeId,
    ]
  )

  const handleSpawnPipelineFromAgent = useCallback(
    (text: string) => {
      const tNode = addNode('text', undefined, {
        title: 'AI 导演剧本卡',
        config: { text: text.slice(0, 380) },
      })
      const iNode = addNode(
        'image',
        { x: tNode.x + 390, y: tNode.y - 20 },
        {
          title: '导演首帧概念图',
          config: {
            model_id: CANVAS_IMAGE_MODELS[0].id,
            aspect: defaultAspect || '16:9',
            resolution: '2K',
            style: '电影胶片写实',
            override_prompt: text.slice(0, 260),
          },
        }
      )
      const vNode = addNode(
        'video',
        { x: iNode.x + 490, y: iNode.y },
        {
          title: '导演动态成片',
          config: {
            model_id: videoModels[0]?.id || 'seedance-2.5',
            aspect: defaultAspect || '16:9',
            resolution: '720p',
            duration: 5,
            ref_mode: '图生视频',
            style: '电影胶片写实',
            override_prompt: text.slice(0, 220),
          },
        }
      )
      updateProject((proj) => ({
        ...proj,
        edges: [
          ...proj.edges,
          { id: nextCanvasId('edge'), from: tNode.id, to: iNode.id },
          { id: nextCanvasId('edge'), from: iNode.id, to: vNode.id },
        ],
      }))
      selectOnly(iNode.id)
      toast.success('已在画布落地「剧本 → 首帧生图 → 视频」3 节点链路')
    },
    [addNode, defaultAspect, selectOnly, updateProject, videoModels]
  )

  const connectNodesRef = useRef(connectNodes)
  const patchNodeRef = useRef(patchNode)
  const groupSelectedRef = useRef(groupSelectedNodes)
  const ungroupRef = useRef(ungroupNode)
  const duplicateRef = useRef(duplicateNodesByIds)
  const deleteRef = useRef(deleteNodesByIds)
  const syncSelectionRef = useRef(syncSelection)
  const snapRef = useRef(snapToGrid)

  useEffect(() => {
    connectNodesRef.current = connectNodes
    patchNodeRef.current = patchNode
    groupSelectedRef.current = groupSelectedNodes
    ungroupRef.current = ungroupNode
    duplicateRef.current = duplicateNodesByIds
    deleteRef.current = deleteNodesByIds
    syncSelectionRef.current = syncSelection
    snapRef.current = snapToGrid
  }, [
    connectNodes,
    deleteNodesByIds,
    duplicateNodesByIds,
    groupSelectedNodes,
    patchNode,
    snapToGrid,
    syncSelection,
    ungroupNode,
  ])

  // Global pointer & keyboard shortcuts (pan/drag/marquee/wire/shortcuts)
  useEffect(() => {
    const findHitTargetNode = (
      cx: number,
      cy: number,
      anchorId: string,
      direction: 'out' | 'in'
    ): string | null => {
      const proj = projectRef.current
      for (const n of proj.nodes) {
        if (n.type === 'group' || n.id === anchorId) continue
        const w = getCardWidth(n)
        const h = getCardEstimatedHeight(n)
        if (
          cx >= n.x - 28 &&
          cx <= n.x + w + 28 &&
          cy >= n.y &&
          cy <= n.y + h + 56
        ) {
          const fromId = direction === 'out' ? anchorId : n.id
          const toId = direction === 'out' ? n.id : anchorId
          if (!wouldCreateCycle(fromId, toId, proj.edges)) {
            return n.id
          }
        }
      }
      return null
    }

    const onMove = (e: MouseEvent) => {
      const d = dragRef.current
      const curZoom = zoomRef.current
      const curProj = projectRef.current
      if (d) {
        if (d.kind === 'pan') {
          setPanX(Math.round(d.originPanX + (e.clientX - d.startX)))
          setPanY(Math.round(d.originPanY + (e.clientY - d.startY)))
        } else if (d.kind === 'node') {
          const dxPx = e.clientX - d.startX
          const dyPx = e.clientY - d.startY
          if (!d.moved && (Math.abs(dxPx) > 2 || Math.abs(dyPx) > 2)) {
            d.moved = true
            setUndoStack((hist) => [
              ...hist.slice(-19),
              { nodes: curProj.nodes, edges: curProj.edges },
            ])
          }
          let dx = Math.round(dxPx / curZoom)
          let dy = Math.round(dyPx / curZoom)
          if (snapRef.current) {
            dx = Math.round(dx / 22) * 22
            dy = Math.round(dy / 22) * 22
          }
          const originMap = new Map(
            d.selectedOrigins.map((m) => [
              m.id,
              { x: m.x + dx, y: m.y + dy },
            ])
          )
          setProjects((prev) =>
            prev.map((proj) =>
              proj.id === curProj.id
                ? {
                    ...proj,
                    nodes: proj.nodes.map((n) => {
                      const nextPos = originMap.get(n.id)
                      return nextPos
                        ? { ...n, x: nextPos.x, y: nextPos.y }
                        : n
                    }),
                  }
                : proj
            )
          )
        } else if (d.kind === 'resize-group') {
          const dx = Math.round((e.clientX - d.startX) / curZoom)
          const dy = Math.round((e.clientY - d.startY) / curZoom)
          patchNodeRef.current(
            d.nodeId,
            {},
            {
              width: Math.max(360, d.originW + dx),
              height: Math.max(240, d.originH + dy),
            }
          )
        } else if (d.kind === 'marquee' && stageRef.current) {
          const rect = stageRef.current.getBoundingClientRect()
          const curWX = (e.clientX - rect.left - panRef.current.x) / curZoom
          const curWY = (e.clientY - rect.top - panRef.current.y) / curZoom
          setMarqueeBox({
            x: Math.min(d.startWorldX, curWX),
            y: Math.min(d.startWorldY, curWY),
            w: Math.abs(curWX - d.startWorldX),
            h: Math.abs(curWY - d.startWorldY),
          })
        }
      }

      const w = wireRef.current
      if (w && stageRef.current) {
        const rect = stageRef.current.getBoundingClientRect()
        const cx = (e.clientX - rect.left - panRef.current.x) / curZoom
        const cy = (e.clientY - rect.top - panRef.current.y) / curZoom
        const hit = findHitTargetNode(cx, cy, w.anchorId, w.direction)
        setWireState((prev) =>
          prev
            ? {
                ...prev,
                pointerX: cx,
                pointerY: cy,
                hoverNodeId: hit,
              }
            : null
        )
      }
    }

    const onUp = (e: MouseEvent) => {
      const d = dragRef.current
      if (d) {
        if (d.kind === 'marquee') {
          const box = marqueeRef.current
          setMarqueeBox(null)
          if (box && box.w > 10 && box.h > 10) {
            const hitIds = projectRef.current.nodes
              .filter((n) => {
                if (n.type === 'group') return false
                const nw = getCardWidth(n)
                const nh = getCardEstimatedHeight(n)
                return !(
                  n.x + nw < box.x ||
                  n.x > box.x + box.w ||
                  n.y + nh < box.y ||
                  n.y > box.y + box.h
                )
              })
              .map((n) => n.id)
            if (hitIds.length > 0) {
              syncSelectionRef.current(hitIds)
              toast.success(`已框选 ${hitIds.length} 张卡片（Ctrl+G 可一键打组）`)
            }
          }
        }
        dragRef.current = null
      }

      const w = wireRef.current
      if (w) {
        const dragged =
          Math.abs(e.clientX - w.startClientX) > 6 ||
          Math.abs(e.clientY - w.startClientY) > 6
        if (dragged && w.hoverNodeId) {
          const fromId = w.direction === 'out' ? w.anchorId : w.hoverNodeId
          const toId = w.direction === 'out' ? w.hoverNodeId : w.anchorId
          connectNodesRef.current(fromId, toId)
          setWireState(null)
        } else if (dragged && !w.hoverNodeId && stageRef.current) {
          const rect = stageRef.current.getBoundingClientRect()
          const wx = Math.round(
            (e.clientX - rect.left - panRef.current.x) / zoomRef.current
          )
          const wy = Math.round(
            (e.clientY - rect.top - panRef.current.y) / zoomRef.current
          )
          setWireDropMenu({
            anchorId: w.anchorId,
            direction: w.direction,
            clientX: e.clientX,
            clientY: e.clientY,
            worldX: wx,
            worldY: wy,
          })
          setWireState(null)
        } else if (!dragged && w.mode === 'drag') {
          setWireState((prev) => (prev ? { ...prev, mode: 'click' } : null))
        }
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setWireState(null)
        setWireDropMenu(null)
        setContextMenu(null)
        setShowAddMenu(false)
        setOpenComposerMenu(null)
        setAgentModelPopOpen(false)
        setShowTemplatesPop(false)
        setEditingTitleId(null)
        setCharVoiceNodeId(null)
        return
      }
      const activeEl = document.activeElement
      const isTyping =
        activeEl instanceof HTMLInputElement ||
        activeEl instanceof HTMLTextAreaElement ||
        activeEl instanceof HTMLSelectElement ||
        (activeEl instanceof HTMLElement && activeEl.isContentEditable)
      if (e.code === 'Space' && !isTyping) {
        e.preventDefault()
        spacePressedRef.current = true
        setSpacePressed(true)
        return
      }
      if (isTyping) return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        setUndoStack((hist) => {
          const last = hist.at(-1)
          if (!last) return hist
          const targetId = projectRef.current.id
          setProjects((prev) =>
            prev.map((p) =>
              p.id === targetId
                ? {
                    ...p,
                    nodes: last.nodes,
                    edges: last.edges,
                    updatedAt: Date.now(),
                  }
                : p
            )
          )
          return hist.slice(0, -1)
        })
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault()
        const workIds = projectRef.current.nodes
          .filter((x) => x.type !== 'group')
          .map((x) => x.id)
        syncSelectionRef.current(workIds)
        if (workIds.length > 0) {
          toast.info(`已全选 ${workIds.length} 张卡片（Ctrl+G 可一键打组）`)
        }
      } else if (
        (e.metaKey || e.ctrlKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === 'g'
      ) {
        e.preventDefault()
        const grp = projectRef.current.nodes.find(
          (n) => selectedIdsRef.current.has(n.id) && n.type === 'group'
        )
        if (grp) ungroupRef.current(grp.id)
      } else if (
        (e.metaKey || e.ctrlKey) &&
        !e.shiftKey &&
        e.key.toLowerCase() === 'g'
      ) {
        e.preventDefault()
        groupSelectedRef.current()
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        if (selectedIdsRef.current.size > 0) {
          e.preventDefault()
          duplicateRef.current([...selectedIdsRef.current])
        }
      } else if (
        (e.key === 'Delete' || e.key === 'Backspace') &&
        selectedIdsRef.current.size > 0
      ) {
        e.preventDefault()
        deleteRef.current(selectedIdsRef.current)
      }
    }

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        spacePressedRef.current = false
        setSpacePressed(false)
      }
    }

    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [])

  const focusNode = useCallback(
    (nodeId: string) => {
      const target = projectRef.current.nodes.find((n) => n.id === nodeId)
      if (!target) return
      selectOnly(target.id)
      const stageEl = stageRef.current
      const stageW = stageEl?.clientWidth || 920
      const stageH = stageEl?.clientHeight || 620
      const z = Math.max(0.78, Math.min(1, zoomRef.current))
      setZoom(z)
      setPanX(Math.round(stageW / 2 - (target.x + getCardWidth(target) / 2) * z))
      setPanY(Math.round((stageH - 120) / 2 - (target.y + 130) * z))
    },
    [selectOnly]
  )

  const filteredCanvasAssets = useMemo(() => {
    const kw = assetSearch.trim().toLowerCase()
    return activeProject.nodes
      .filter((n) => n.type !== 'group')
      .filter((n) =>
        assetTypeFilter === 'all' ? true : n.type === assetTypeFilter
      )
      .filter(
        (n) =>
          !kw ||
          n.title.toLowerCase().includes(kw) ||
          (n.config.tag || '').toLowerCase().includes(kw)
      )
  }, [activeProject.nodes, assetSearch, assetTypeFilter])

  const filteredCuratedAssets = useMemo(() => {
    const kw = assetSearch.trim().toLowerCase()
    return CANVAS_CURATED_LIBRARY.filter((a) =>
      assetTypeFilter === 'all' ? true : a.type === assetTypeFilter
    ).filter(
      (a) =>
        !kw ||
        a.title.toLowerCase().includes(kw) ||
        a.prompt.toLowerCase().includes(kw)
    )
  }, [assetSearch, assetTypeFilter])

  const selectedNode = useMemo(
    () => activeProject.nodes.find((n) => n.id === selectedNodeId) || null,
    [activeProject.nodes, selectedNodeId]
  )

  const canvasAudioNodes = useMemo(
    () =>
      activeProject.nodes.filter(
        (n) => n.type === 'audio' && Boolean(n.output?.url)
      ),
    [activeProject.nodes]
  )

  const renderWideCardComposer = (node: CanvasNode) => {
    if (
      selectedNodeId !== node.id ||
      selectedNodeIds.size > 1 ||
      (node.type !== 'image' && node.type !== 'video' && node.type !== 'audio')
    ) {
      return null
    }

    const connected = getConnectedInputs(
      node.id,
      activeProject.nodes,
      activeProject.edges
    )

    const connectedRefsStrip = connected.length > 0 && (
      <div className='xyqp-cc-refs'>
        <span className='text-[11px] opacity-60'>已连线输入：</span>
        {connected.map((item, idx) => {
          const role = getConnectedChipRole(item.type, item.tag, node, idx)
          return (
            <span key={item.edgeId} className='xyqp-cc-ref-chip'>
              {item.url && item.type !== 'text' && item.type !== 'audio' ? (
                <img src={item.url} alt='' />
              ) : null}
              <span>
                {role} · {item.tag}
              </span>
              <button
                type='button'
                className='xyqp-cc-ref-rm'
                title='断开此连线'
                onClick={() => removeEdge(item.edgeId)}
              >
                ×
              </button>
            </span>
          )
        })}
      </div>
    )

    if (node.type === 'audio') {
      const vpId = node.config.voice_preset || 'narrator'
      const vpObj =
        CANVAS_VOICE_PRESETS.find((v) => v[0] === vpId) ||
        CANVAS_VOICE_PRESETS[0]
      const hasLine = Boolean(
        (node.config.text || '').trim() ||
          connected.some((c) => c.type === 'text')
      )
      return (
        <div
          className='xyqp-card-composer'
          style={{ width: 520 }}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          {connectedRefsStrip}
          <textarea
            className='xyqp-cc-ta'
            value={node.config.text || ''}
            placeholder='输入台词文本、旁白配音稿（或从左侧文本卡片连线接入），也可直接上传 MP3/WAV 音频'
            onChange={(e) => patchNode(node.id, {}, { text: e.target.value })}
          />
          <div className='xyqp-cc-bar'>
            <div className='xyqp-cc-left'>
              <label className='xyqp-cc-ico cursor-pointer' title='上传本地 MP3/WAV/M4A 音频'>
                <input
                  type='file'
                  accept='audio/*'
                  className='hidden'
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) handleUploadAudioToNode(file, node)
                    e.currentTarget.value = ''
                  }}
                />
                <Upload className='size-3.5' />
              </label>

              <div className='xyqp-cc-dropwrap'>
                <button
                  type='button'
                  className={`xyqp-cc-pill ${openComposerMenu === `${node.id}:vpreset` ? 'open' : ''}`}
                  onClick={() =>
                    setOpenComposerMenu((prev) =>
                      prev === `${node.id}:vpreset`
                        ? null
                        : `${node.id}:vpreset`
                    )
                  }
                >
                  <Music className='size-3' />
                  <span>{vpObj[1]}</span>
                  <ChevronDown className='size-3 opacity-60' />
                </button>
                {openComposerMenu === `${node.id}:vpreset` && (
                  <div className='xyqp-cc-menu'>
                    {CANVAS_VOICE_PRESETS.map(([id, lbl]) => (
                      <button
                        key={id}
                        type='button'
                        className={`xyqp-cc-mitem ${vpId === id ? 'active' : ''}`}
                        onClick={() => {
                          patchNode(node.id, {}, { voice_preset: id })
                          setOpenComposerMenu(null)
                        }}
                      >
                        <span>{lbl}</span>
                        {vpId === id && <Check className='size-3' />}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <span className='ml-1 text-[11px] opacity-60'>
                支持连线绑定到「角色」或「视频」
              </span>
            </div>
            <div className='xyqp-cc-right'>
              <button
                type='button'
                className={`xyqp-cc-send ${hasLine ? 'ready' : ''}`}
                onClick={() => void runSingleNode(node.id)}
                title='保存配音设置'
              >
                <ArrowUp className='size-4' />
              </button>
            </div>
          </div>
        </div>
      )
    }

    const isVideo = node.type === 'video'
    const currentModelId =
      node.config.model_id ||
      (isVideo
        ? videoModels[0]?.id || 'seedance-2.5'
        : CANVAS_IMAGE_MODELS[0].id)
    const videoSpec = isVideo ? getVideoModelCapabilities(currentModelId) : null
    const currentImageModelObj =
      CANVAS_IMAGE_MODELS.find((m) => m.id === currentModelId) ||
      CANVAS_IMAGE_MODELS[0]
    const currentVideoModelObj =
      videoModels.find((m) => m.id === currentModelId) || videoModels[0]

    const currentModelLabel = isVideo
      ? currentVideoModelObj?.name || currentModelId
      : currentImageModelObj.name

    const curAspect = node.config.aspect || '16:9'
    const curResolution =
      node.config.resolution ||
      (isVideo ? videoSpec?.resolutions[0] || '720p' : '2K')
    const curDuration = node.config.duration || 5
    const curRefMode = node.config.ref_mode || '图生视频'
    const curStyle = node.config.style || '不限风格'
    const curCamera = node.config.camera || '运镜：默认'

    const priceSummary = formatStudioModelPrice(currentModelId, pricingMap, 1, {
      seconds: curDuration,
      resolution: curResolution,
    })

    const hasPromptOrRef =
      Boolean((node.config.override_prompt || '').trim()) ||
      connected.length > 0
    const nonSelfNodes = activeProject.nodes.filter(
      (n) => n.id !== node.id && n.type !== 'group'
    )

    return (
      <div
        className='xyqp-card-composer'
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        {connectedRefsStrip}

        <div className='relative'>
          <textarea
            className='xyqp-cc-ta'
            value={node.config.override_prompt || ''}
            onChange={(e) =>
              patchNode(node.id, {}, { override_prompt: e.target.value })
            }
            placeholder={
              isVideo
                ? '描述短片镜头运动、主体动作与光影，支持 @引用 或直接从左侧连线接入参考图...'
                : '描述你想生成的画面细节、构图与色调，支持从左侧剧本卡连线接入...'
            }
          />
          <button
            type='button'
            className='xyqp-cc-ico absolute top-0 right-0 opacity-70 hover:opacity-100'
            onClick={() => void handlePolishPromptOnCard(node)}
            title='AI 润色扩展提示词'
          >
            <Wand2 className='size-3.5' />
          </button>
        </div>

        <div className='xyqp-cc-bar'>
          <div className='xyqp-cc-left'>
            <label
              className='xyqp-cc-ico cursor-pointer'
              title='上传本地图片作为参考素材'
            >
              <input
                type='file'
                accept='image/*'
                className='hidden'
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) handleUploadImageToNode(file, node)
                  e.currentTarget.value = ''
                }}
              />
              <Plus className='size-3.5' />
            </label>

            <div className='xyqp-cc-dropwrap'>
              <button
                type='button'
                className={`xyqp-cc-ico ${openComposerMenu === `${node.id}:at` ? 'open' : ''}`}
                onClick={() =>
                  setOpenComposerMenu((prev) =>
                    prev === `${node.id}:at` ? null : `${node.id}:at`
                  )
                }
                title='连线引用画布其他卡片'
              >
                <span className='text-xs font-bold'>@</span>
              </button>
              {openComposerMenu === `${node.id}:at` && (
                <div className='xyqp-cc-menu' style={{ minWidth: 220 }}>
                  <div className='px-2 py-1 text-[10.5px] font-bold opacity-60'>
                    选择素材引用（自动连线）
                  </div>
                  {nonSelfNodes.length === 0 ? (
                    <div className='px-2 py-2 text-[11px] opacity-60'>
                      画布暂无其他可引用节点
                    </div>
                  ) : (
                    nonSelfNodes.map((candidate) => {
                      const already = activeProject.edges.some(
                        (e) => e.from === candidate.id && e.to === node.id
                      )
                      return (
                        <button
                          key={candidate.id}
                          type='button'
                          className={`xyqp-cc-mitem ${already ? 'active' : ''}`}
                          onClick={() => {
                            if (!already) connectNodes(candidate.id, node.id)
                            setOpenComposerMenu(null)
                          }}
                        >
                          <span className='truncate'>
                            {candidate.config.tag || candidate.title} ·{' '}
                            {candidate.title}
                          </span>
                          <span className='text-[10px] text-sky-400'>
                            {already ? '已连线' : '+ 连线'}
                          </span>
                        </button>
                      )
                    })
                  )}
                </div>
              )}
            </div>

            <div className='xyqp-cc-dropwrap'>
              <button
                type='button'
                className={`xyqp-cc-pill ${openComposerMenu === `${node.id}:style` ? 'open' : ''}`}
                onClick={() =>
                  setOpenComposerMenu((prev) =>
                    prev === `${node.id}:style` ? null : `${node.id}:style`
                  )
                }
              >
                <Sparkles className='size-3' />
                <span>{curStyle === '不限风格' ? '风格' : curStyle}</span>
                <ChevronDown className='xyqp-ct-chev size-3' />
              </button>
              {openComposerMenu === `${node.id}:style` && (
                <div className='xyqp-cc-menu'>
                  {CANVAS_STYLE_PRESETS.map((s) => (
                    <button
                      key={s}
                      type='button'
                      className={`xyqp-cc-mitem ${curStyle === s ? 'active' : ''}`}
                      onClick={() => {
                        patchNode(node.id, {}, { style: s })
                        setOpenComposerMenu(null)
                      }}
                    >
                      <span>{s}</span>
                      {curStyle === s && <Check className='size-3' />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className='xyqp-cc-dropwrap'>
              <button
                type='button'
                className={`xyqp-cc-pill ${openComposerMenu === `${node.id}:model` ? 'open' : ''}`}
                onClick={() =>
                  setOpenComposerMenu((prev) =>
                    prev === `${node.id}:model` ? null : `${node.id}:model`
                  )
                }
              >
                <img
                  src={resolveModelLogo(currentModelId).src}
                  alt=''
                  className='size-3.5 rounded-sm object-contain'
                />
                <span className='max-w-[110px] truncate'>
                  {currentModelLabel}
                </span>
                <ChevronDown className='xyqp-ct-chev size-3' />
              </button>
              {openComposerMenu === `${node.id}:model` && (
                <div className='xyqp-cc-menu' style={{ minWidth: 220 }}>
                  {isVideo
                    ? videoModels.map((vm) => (
                        <button
                          key={vm.id}
                          type='button'
                          className={`xyqp-cc-mitem ${currentModelId === vm.id ? 'active' : ''}`}
                          onClick={() => {
                            const caps = getVideoModelCapabilities(vm.id)
                            patchNode(
                              node.id,
                              {},
                              {
                                model_id: vm.id,
                                duration: caps.durationTicks.includes(
                                  String(curDuration)
                                )
                                  ? curDuration
                                  : Number(caps.durationTicks[0]) || 5,
                                resolution: caps.resolutions.includes(
                                  curResolution.toLowerCase()
                                )
                                  ? curResolution.toLowerCase()
                                  : caps.resolutions[0],
                              }
                            )
                            setOpenComposerMenu(null)
                          }}
                        >
                          <span className='truncate'>{vm.name}</span>
                          {currentModelId === vm.id && (
                            <Check className='size-3 shrink-0' />
                          )}
                        </button>
                      ))
                    : CANVAS_IMAGE_MODELS.map((im) => (
                        <button
                          key={im.id}
                          type='button'
                          className={`xyqp-cc-mitem ${currentModelId === im.id ? 'active' : ''}`}
                          onClick={() => {
                            patchNode(node.id, {}, { model_id: im.id })
                            setOpenComposerMenu(null)
                          }}
                        >
                          <span>{im.name}</span>
                          {currentModelId === im.id && (
                            <Check className='size-3 shrink-0' />
                          )}
                        </button>
                      ))}
                </div>
              )}
            </div>

            <div className='xyqp-cc-dropwrap'>
              <button
                type='button'
                className={`xyqp-cc-pill ${openComposerMenu === `${node.id}:aspect` ? 'open' : ''}`}
                onClick={() =>
                  setOpenComposerMenu((prev) =>
                    prev === `${node.id}:aspect` ? null : `${node.id}:aspect`
                  )
                }
              >
                <span>{curAspect}</span>
                <ChevronDown className='xyqp-ct-chev size-3' />
              </button>
              {openComposerMenu === `${node.id}:aspect` && (
                <div className='xyqp-cc-menu'>
                  {CANVAS_ASPECT_OPTIONS.map((ar) => (
                    <button
                      key={ar}
                      type='button'
                      className={`xyqp-cc-mitem ${curAspect === ar ? 'active' : ''}`}
                      onClick={() => {
                        patchNode(node.id, {}, { aspect: ar })
                        setOpenComposerMenu(null)
                      }}
                    >
                      <span>{ar}</span>
                      {curAspect === ar && <Check className='size-3' />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className='xyqp-cc-dropwrap'>
              <button
                type='button'
                className={`xyqp-cc-pill ${openComposerMenu === `${node.id}:res` ? 'open' : ''}`}
                onClick={() =>
                  setOpenComposerMenu((prev) =>
                    prev === `${node.id}:res` ? null : `${node.id}:res`
                  )
                }
              >
                <span>{curResolution.toUpperCase()}</span>
                <ChevronDown className='xyqp-ct-chev size-3' />
              </button>
              {openComposerMenu === `${node.id}:res` && (
                <div className='xyqp-cc-menu'>
                  {(isVideo
                    ? videoSpec?.resolutions || ['720p', '1080p']
                    : currentImageModelObj.resolutions
                  ).map((resOpt) => (
                    <button
                      key={resOpt}
                      type='button'
                      className={`xyqp-cc-mitem ${curResolution.toLowerCase() === resOpt.toLowerCase() ? 'active' : ''}`}
                      onClick={() => {
                        patchNode(node.id, {}, { resolution: resOpt })
                        setOpenComposerMenu(null)
                      }}
                    >
                      <span>{resOpt.toUpperCase()}</span>
                      {curResolution.toLowerCase() ===
                        resOpt.toLowerCase() && <Check className='size-3' />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {isVideo && videoSpec && (
              <>
                <div className='xyqp-cc-dropwrap'>
                  <button
                    type='button'
                    className={`xyqp-cc-pill ${openComposerMenu === `${node.id}:dur` ? 'open' : ''}`}
                    onClick={() =>
                      setOpenComposerMenu((prev) =>
                        prev === `${node.id}:dur` ? null : `${node.id}:dur`
                      )
                    }
                  >
                    <span>{curDuration}s</span>
                    <ChevronDown className='xyqp-ct-chev size-3' />
                  </button>
                  {openComposerMenu === `${node.id}:dur` && (
                    <div className='xyqp-cc-menu'>
                      {videoSpec.durationTicks.map((tick) => (
                        <button
                          key={tick}
                          type='button'
                          className={`xyqp-cc-mitem ${String(curDuration) === tick ? 'active' : ''}`}
                          onClick={() => {
                            patchNode(node.id, {}, { duration: Number(tick) })
                            setOpenComposerMenu(null)
                          }}
                        >
                          <span>{tick} 秒</span>
                          {String(curDuration) === tick && (
                            <Check className='size-3' />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className='xyqp-cc-dropwrap'>
                  <button
                    type='button'
                    className={`xyqp-cc-pill ${openComposerMenu === `${node.id}:ref` ? 'open' : ''}`}
                    onClick={() =>
                      setOpenComposerMenu((prev) =>
                        prev === `${node.id}:ref` ? null : `${node.id}:ref`
                      )
                    }
                  >
                    <span>{curRefMode}</span>
                    <ChevronDown className='xyqp-ct-chev size-3' />
                  </button>
                  {openComposerMenu === `${node.id}:ref` && (
                    <div className='xyqp-cc-menu'>
                      {(
                        ['文生视频', '图生视频', '首尾帧', '全参考'] as const
                      ).map((rm) => (
                        <button
                          key={rm}
                          type='button'
                          className={`xyqp-cc-mitem ${curRefMode === rm ? 'active' : ''}`}
                          onClick={() => {
                            patchNode(node.id, {}, { ref_mode: rm })
                            setOpenComposerMenu(null)
                          }}
                        >
                          <span>{rm}</span>
                          {curRefMode === rm && <Check className='size-3' />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className='xyqp-cc-dropwrap'>
                  <button
                    type='button'
                    className={`xyqp-cc-pill ${openComposerMenu === `${node.id}:cam` ? 'open' : ''}`}
                    onClick={() =>
                      setOpenComposerMenu((prev) =>
                        prev === `${node.id}:cam` ? null : `${node.id}:cam`
                      )
                    }
                  >
                    <Film className='size-3' />
                    <span>
                      {curCamera === '运镜：默认' ? '运镜' : curCamera}
                    </span>
                  </button>
                  {openComposerMenu === `${node.id}:cam` && (
                    <div className='xyqp-cc-menu'>
                      {CANVAS_CAMERA_PRESETS.map((cam) => (
                        <button
                          key={cam}
                          type='button'
                          className={`xyqp-cc-mitem ${curCamera === cam ? 'active' : ''}`}
                          onClick={() => {
                            patchNode(node.id, {}, { camera: cam })
                            setOpenComposerMenu(null)
                          }}
                        >
                          <span>{cam}</span>
                          {curCamera === cam && <Check className='size-3' />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          <div className='xyqp-cc-right'>
            {priceSummary.estimate && (
              <span className='rounded-lg bg-white/10 px-2 py-0.5 text-[11px] font-semibold tabular-nums'>
                {priceSummary.estimate}
              </span>
            )}
            <button
              type='button'
              disabled={node.status === 'running'}
              className={`xyqp-cc-send ${hasPromptOrRef ? 'ready' : ''}`}
              onClick={() => void runSingleNode(node.id)}
              title={isVideo ? '生成此视频节点' : '生成此图片节点'}
            >
              {node.status === 'running' ? (
                <Loader2 className='size-3.5 animate-spin' />
              ) : (
                <ArrowUp className='size-4' />
              )}
            </button>
          </div>
        </div>
      </div>
    )
  }

  const renderNodeBody = (node: CanvasNode) => {
    if (node.status === 'running') {
      const elapsedSec = node.startedAtMs
        ? Math.max(0, Math.round((nowMs - node.startedAtMs) / 1000))
        : 0
      return (
        <div className='flex h-56 flex-col items-center justify-center gap-3 p-6'>
          <Loader2 className='size-7 animate-spin text-violet-400' />
          <div className='text-xs font-semibold text-violet-300'>
            {node.stageLabel || '云端渲染中'} · {node.progress || 15}%
          </div>
          <div className='h-1.5 w-3/4 overflow-hidden rounded-full bg-white/10'>
            <div
              className='h-full rounded-full bg-violet-400 transition-all'
              style={{ width: `${node.progress || 15}%` }}
            />
          </div>
          <div className='text-[11px] opacity-60'>
            已耗时 {elapsedSec}s
          </div>
        </div>
      )
    }

    if (node.status === 'error') {
      return (
        <div className='flex h-44 flex-col items-center justify-center gap-3 p-5 text-center'>
          <div className='text-xs text-rose-400'>{node.error}</div>
          <button
            type='button'
            className='rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold hover:bg-white/20'
            onClick={() => void runSingleNode(node.id)}
          >
            重试生成
          </button>
        </div>
      )
    }

    if (node.type === 'text') {
      return (
        <div>
          <textarea
            className='xyq-text-card-inline-ta'
            value={node.config.text || ''}
            placeholder='请输入分镜描述、场景构图与动作细节...'
            onMouseDown={(e) => e.stopPropagation()}
            onFocus={() => selectOnly(node.id)}
            onChange={(e) => patchNode(node.id, {}, { text: e.target.value })}
          />
          <div
            className='xyq-text-card-foot'
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className='flex items-center gap-1'>
              <button
                type='button'
                className='xyqp-ct-btn'
                onClick={() => void handlePolishPromptOnCard(node)}
              >
                <Wand2 className='size-3' />
                <span>AI 润色</span>
              </button>
              <button
                type='button'
                className='xyqp-ct-btn'
                onClick={() => void handleSplitScriptThreeShots(node)}
              >
                <LayoutGrid className='size-3' />
                <span>拆 3 镜</span>
              </button>
            </div>
            <button
              type='button'
              className='xyqp-ct-btn accent'
              onClick={() => spawnConnectedTextToImg(node)}
            >
              <ImageIcon className='size-3' />
              <span>一键生图</span>
            </button>
          </div>
        </div>
      )
    }

    if (node.type === 'audio') {
      const vpObj =
        CANVAS_VOICE_PRESETS.find((v) => v[0] === node.config.voice_preset) ||
        CANVAS_VOICE_PRESETS[0]
      if (node.output?.url) {
        return (
          <div
            className='xyqp-audio-body'
            data-no-drag='1'
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className='flex items-center justify-between gap-2'>
              <div className='flex min-w-0 items-center gap-2'>
                <div className='xyqp-audio-ico'>
                  <Music className='size-4' />
                </div>
                <div className='min-w-0'>
                  <div className='truncate text-xs font-bold'>
                    {node.output.filename || node.title}
                  </div>
                  <div className='text-[11px] text-sky-400'>
                    {node.output.voice_label || vpObj[1]} · 已就绪
                  </div>
                </div>
              </div>
              <span className='xyqp-wave-bars'>
                <span />
                <span />
                <span />
                <span />
              </span>
            </div>
            <audio
              src={node.output.url}
              controls
              className='h-8 w-full'
            />
            {(node.output.text || node.config.text) && (
              <div className='line-clamp-2 text-[11px] opacity-70'>
                “{node.output.text || node.config.text}”
              </div>
            )}
          </div>
        )
      }
      return (
        <div
          className='xyqp-empty-media'
          style={{ minHeight: 164 }}
          data-no-drag='1'
        >
          <div className='xyqp-empty-play-sq'>
            <Music className='size-4' />
          </div>
          <label className='xyqp-ghost-link cursor-pointer'>
            <input
              type='file'
              accept='audio/*'
              className='hidden'
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) handleUploadAudioToNode(file, node)
                e.currentTarget.value = ''
              }}
            />
            <Upload className='size-3.5' />
            <span>上传音频</span>
          </label>
          <div className='xyqp-empty-hint'>
            上传 MP3 / WAV，可连线绑定至角色或视频节点
          </div>
        </div>
      )
    }

    if (node.type === 'image' && node.output?.url) {
      return (
        <div className='relative'>
          <img
            src={node.output.url}
            alt={node.title}
            className='block w-full object-cover'
            style={{
              aspectRatio: getImageNodeAspectStyle(node.config.aspect),
              pointerEvents: 'none',
            }}
          />
          <span className='xyq-media-overlay-badge'>
            <ImageIcon className='size-3' />
            <span>
              {node.config.model_id || 'seedream-5.5'} ·{' '}
              {node.config.aspect || '16:9'}
            </span>
          </span>
        </div>
      )
    }

    if (node.type === 'video' && node.output?.url) {
      const isPoster =
        node.output.isDemo ||
        /\.(jpg|jpeg|png|webp|svg)$/i.test(node.output.url)
      if (!isPoster) {
        return (
          <video
            src={node.output.url}
            controls
            className='block max-h-[240px] w-full bg-black'
            onMouseDown={(e) => e.stopPropagation()}
          />
        )
      }
      return (
        <div
          className='relative overflow-hidden bg-zinc-950'
          style={{ aspectRatio: '16 / 10' }}
        >
          <img
            src={node.output.poster || node.output.url}
            alt={node.title}
            className='size-full object-cover opacity-80'
            style={{ pointerEvents: 'none' }}
          />
          <div className='absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/30'>
            <button
              type='button'
              className='inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3.5 py-1.5 text-xs font-bold text-zinc-950 shadow-lg transition hover:scale-105'
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation()
                if (
                  onOpenCinemaVideo &&
                  !node.output?.isDemo &&
                  node.output?.url
                ) {
                  onOpenCinemaVideo(
                    node.output.url,
                    node.title,
                    node.output.prompt || '',
                    `${node.output.modelName || 'Seedance'} · ${node.output.duration || 5}s`
                  )
                } else {
                  void runSingleNode(node.id)
                }
              }}
            >
              <Play className='size-3.5 fill-current' />
              <span>生成动态视频</span>
            </button>
          </div>
          <span className='xyq-media-overlay-badge'>
            <Film className='size-3' />
            <span>
              {node.output.modelName || node.config.model_id} ·{' '}
              {node.output.duration || 5}s
            </span>
          </span>
        </div>
      )
    }

    // Empty media node (image or video) with 1:1 ai-hub-studio linked preview thumbnails
    const connected = getConnectedInputs(
      node.id,
      activeProject.nodes,
      activeProject.edges
    )
    let imgIdx = 0
    return (
      <div className='xyqp-empty-media'>
        {connected.length > 0 ? (
          <div className='xyqp-linked-preview'>
            <div className='xyqp-linked-preview-head'>
              <span className='inline-flex items-center gap-1 font-bold text-violet-300'>
                <Check className='size-3' />
                <span>已连线接入 {connected.length} 项上游素材</span>
              </span>
              <span className='text-[10.5px] opacity-65'>
                将在生成时自动作为参考输入
              </span>
            </div>
            <div
              className='xyqp-linked-thumbs'
              onMouseDown={(e) => e.stopPropagation()}
            >
              {connected.map((item) => {
                if (item.type === 'image' && item.url) {
                  imgIdx += 1
                  const role = getLinkedThumbRole(node, imgIdx)
                  return (
                    <div key={item.edgeId} className='xyqp-linked-thumb-card'>
                      <img src={item.url} alt={item.title} />
                      <span className='xyqp-linked-thumb-tag'>
                        {role} · {item.tag}
                      </span>
                      <button
                        type='button'
                        className='xyqp-linked-thumb-rm'
                        title='断开此连线'
                        onClick={() => removeEdge(item.edgeId)}
                      >
                        ×
                      </button>
                    </div>
                  )
                }
                return (
                  <div
                    key={item.edgeId}
                    className='xyqp-linked-thumb-card flex flex-col justify-between bg-[#18181d] p-2'
                    style={{ width: 146 }}
                  >
                    <div className='text-[10.5px] font-bold text-sky-400'>
                      {item.type === 'text' ? '上游剧本' : '上游素材'} ·{' '}
                      {item.tag}
                    </div>
                    <div className='line-clamp-2 text-[11px] text-zinc-400'>
                      {item.text || item.title}
                    </div>
                    <button
                      type='button'
                      className='xyqp-linked-thumb-rm'
                      title='断开此连线'
                      onClick={() => removeEdge(item.edgeId)}
                    >
                      ×
                    </button>
                  </div>
                )
              })}
            </div>
            <div
              className='flex items-center justify-between border-t border-white/10 pt-2'
              onMouseDown={(e) => e.stopPropagation()}
            >
              <div className='flex items-center gap-1.5'>
                <label className='xyqp-ghost-link cursor-pointer'>
                  <input
                    type='file'
                    accept='image/*'
                    className='hidden'
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) handleUploadImageToNode(file, node)
                      e.currentTarget.value = ''
                    }}
                  />
                  <Upload className='size-3' />
                  <span>追加上传</span>
                </label>
                <button
                  type='button'
                  className='xyqp-ghost-link'
                  onClick={() => {
                    setAssetDrawerOpen(true)
                    setAssetDrawerTab('library')
                  }}
                >
                  <FolderOpen className='size-3' />
                  <span>资源库</span>
                </button>
              </div>
              <span className='text-[11px] opacity-55'>在下方点 ↑ 生成</span>
            </div>
          </div>
        ) : (
          <>
            <div className='xyqp-empty-play-sq'>
              {node.type === 'video' ? (
                <Play className='size-4' />
              ) : (
                <ImageIcon className='size-4' />
              )}
            </div>
            <div
              className='flex items-center gap-2'
              onMouseDown={(e) => e.stopPropagation()}
            >
              <label className='xyqp-ghost-link cursor-pointer'>
                <input
                  type='file'
                  accept='image/*'
                  className='hidden'
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) handleUploadImageToNode(file, node)
                    e.currentTarget.value = ''
                  }}
                />
                <Upload className='size-3.5' />
                <span>上传</span>
              </label>
              <button
                type='button'
                className='xyqp-ghost-link'
                onClick={() => {
                  setAssetDrawerOpen(true)
                  setAssetDrawerTab('library')
                }}
              >
                <FolderOpen className='size-3.5' />
                <span>资源库</span>
              </button>
            </div>
            <div className='xyqp-empty-hint'>
              拖动其他卡片的 + 连线至此，或直接拖入本地图片
            </div>
          </>
        )}
      </div>
    )
  }

  const activeAgentModelObj =
    CANVAS_AGENT_MODELS.find((m) => m.id === agentModel) ||
    CANVAS_AGENT_MODELS[0]

  const wrapperClass = isFullscreen
    ? 'fixed inset-0 z-50 flex flex-col bg-[#09090b]'
    : 'relative overflow-hidden rounded-[22px] border border-[var(--v-line2)] shadow-2xl'

  const multiSelectedArr = useMemo(
    () => activeProject.nodes.filter((n) => selectedNodeIds.has(n.id)),
    [activeProject.nodes, selectedNodeIds]
  )

  return (
    <div className={wrapperClass}>
      <input
        ref={uploadInputRef}
        type='file'
        accept='image/*'
        className='hidden'
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) {
            handleUploadImageToNode(
              file,
              null,
              uploadTargetPosRef.current || undefined
            )
            uploadTargetPosRef.current = null
          }
          e.currentTarget.value = ''
        }}
      />
      <input
        ref={uploadAudioInputRef}
        type='file'
        accept='audio/*'
        className='hidden'
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) {
            handleUploadAudioToNode(
              file,
              null,
              uploadTargetPosRef.current || undefined
            )
            uploadTargetPosRef.current = null
          }
          e.currentTarget.value = ''
        }}
      />

      {subView === 'hub' ? (
        <CanvasHubView
          projects={projects}
          activeProjectId={activeProject.id}
          onBackToEditor={() => setSubView('editor')}
          onExitStudio={() => onExitCanvas?.()}
          onSelectProject={(id) => {
            const p = projects.find((x) => x.id === id)
            if (p) switchToProject(p)
          }}
          onDeleteProject={(id) => {
            const remaining = projects.filter((p) => p.id !== id)
            setProjects(remaining)
            if (activeProjectId === id && remaining[0]) {
              setActiveProjectId(remaining[0].id)
            }
            toast.success('已删除画布项目')
          }}
          onLoadPreset={loadPresetTemplate}
          onCreateBlankWithIdea={(idea, file) => {
            const proj = createBlankCanvasProject(
              idea.trim() ? idea.trim().slice(0, 16) : '自由无限画布'
            )
            if (idea.trim() && proj.nodes[0]) {
              proj.nodes[0].config.text = idea.trim()
            }
            if (file) {
              const reader = new FileReader()
              reader.addEventListener('load', () => {
                const dataUrl = String(reader.result || '')
                if (proj.nodes[1] && dataUrl) {
                  proj.nodes[1].output = {
                    type: 'image',
                    url: dataUrl,
                    prompt: idea.trim(),
                  }
                  proj.nodes[1].status = 'done'
                }
                setProjects((prev) => [proj, ...prev.slice(0, 19)])
                switchToProject(proj)
              })
              reader.readAsDataURL(file)
            } else {
              setProjects((prev) => [proj, ...prev.slice(0, 19)])
              switchToProject(proj)
            }
          }}
          onInsertLibraryItem={(item) => {
            addNode(item.type === 'video' ? 'video' : 'image', undefined, {
              title: item.title,
              config: { override_prompt: item.prompt },
              output: {
                type: item.type,
                url: item.url,
                poster: item.poster,
                prompt: item.prompt,
                duration: item.duration,
                isDemo: item.type === 'video',
              },
            })
            setSubView('editor')
            toast.success(`已插入「${item.title}」到自由画布`)
          }}
        />
      ) : (
        <div
          className={`xyqp-shell ${isLightCanvas ? 'is-light' : ''}`}
          style={{
            height: isFullscreen ? '100vh' : 'calc(100vh - 135px)',
            minHeight: isFullscreen ? '100vh' : 680,
          }}
          onClick={() => {
            setOpenComposerMenu(null)
            setAgentModelPopOpen(false)
            setShowTemplatesPop(false)
            setShowAddMenu(false)
            setContextMenu(null)
            setWireDropMenu(null)
          }}
        >
          {/* Col 1A: Left 44px Icon Rail (1:1 ai-hub-studio) */}
          <nav
            className='xyqp-icon-rail'
            onClick={(e) => e.stopPropagation()}
          >
            <div className='xyqp-rail-stack'>
              <button
                type='button'
                className='xyqp-rail-i'
                onClick={() => setSubView('hub')}
                title='返回无限画布创作广场 / 模板库'
              >
                <FolderKanban className='size-4' />
              </button>
              <button
                type='button'
                className={`xyqp-rail-i ${assetDrawerOpen ? 'active' : ''}`}
                onClick={() => setAssetDrawerOpen((v) => !v)}
                title='显示 / 收起资产库'
              >
                <FolderOpen className='size-4' />
              </button>
              <button
                type='button'
                className='xyqp-rail-i'
                onClick={() => addNode('group')}
                title='新建分镜打组框'
              >
                <Box className='size-4' />
              </button>
              <button
                type='button'
                className='xyqp-rail-i'
                onClick={() => fitViewToNodes()}
                title='居中适配所有节点'
              >
                <Maximize2 className='size-4' />
              </button>
              <button
                type='button'
                className={`xyqp-rail-i ${hideEdges ? '' : 'active'}`}
                onClick={() => setHideEdges((v) => !v)}
                title={hideEdges ? '显示节点连线' : '隐藏节点连线'}
              >
                {hideEdges ? (
                  <EyeOff className='size-4' />
                ) : (
                  <Eye className='size-4' />
                )}
              </button>
            </div>
            <div className='xyqp-rail-stack'>
              <button
                type='button'
                className='xyqp-rail-i'
                onClick={() => setIsLightCanvas((v) => !v)}
                title='切换深色 / 浅色画布'
              >
                {isLightCanvas ? (
                  <Moon className='size-4' />
                ) : (
                  <Sun className='size-4' />
                )}
              </button>
              <button
                type='button'
                className={`xyqp-rail-i ${agentColOpen ? 'active' : ''}`}
                onClick={() => setAgentColOpen((v) => !v)}
                title='展开 / 收起右侧 AI 导演'
              >
                <PanelRight className='size-4' />
              </button>
              <button
                type='button'
                className='xyqp-rail-i'
                onClick={() => setIsFullscreen((v) => !v)}
                title={isFullscreen ? '退出全屏' : '进入全屏'}
              >
                {isFullscreen ? (
                  <Minimize2 className='size-4' />
                ) : (
                  <Maximize2 className='size-4' />
                )}
              </button>
            </div>
          </nav>

          {/* Col 1B: Collapsible Left Asset Drawer */}
          <aside
            className={`xyqp-asset-drawer ${assetDrawerOpen ? '' : 'collapsed'}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className='xyqp-ad-head'>
              <input
                className='xyqp-ad-title'
                value={activeProject.title}
                onChange={(e) =>
                  updateProject((proj) => ({ ...proj, title: e.target.value }))
                }
                title='编辑当前画布名称'
              />
            </div>
            <div className='flex items-center justify-between px-3 pt-2.5 text-xs font-bold'>
              <span>画布资产库</span>
              <span className='text-[11px] font-normal opacity-60'>
                {assetDrawerTab === 'canvas'
                  ? `${filteredCanvasAssets.length} 节点`
                  : `${filteredCuratedAssets.length} 样片`}
              </span>
            </div>
            <div className='xyqp-ad-tabs'>
              <button
                type='button'
                className={`xyqp-ad-tab ${assetDrawerTab === 'canvas' ? 'active' : ''}`}
                onClick={() => setAssetDrawerTab('canvas')}
              >
                画布节点
              </button>
              <button
                type='button'
                className={`xyqp-ad-tab ${assetDrawerTab === 'library' ? 'active' : ''}`}
                onClick={() => setAssetDrawerTab('library')}
              >
                精选素材库
              </button>
            </div>
            <div className='xyqp-ad-search'>
              <input
                value={assetSearch}
                onChange={(e) => setAssetSearch(e.target.value)}
                placeholder='搜索节点或样片...'
              />
              <select
                value={assetTypeFilter}
                onChange={(e) =>
                  setAssetTypeFilter(e.target.value as 'all' | CanvasNodeType)
                }
                className='xyqp-cc-sel h-7 border border-[var(--p-border)] bg-[var(--p-bg)]'
              >
                <option value='all'>全部</option>
                <option value='image'>图片</option>
                <option value='video'>视频</option>
                <option value='audio'>音频</option>
                <option value='text'>剧本</option>
              </select>
            </div>
            <div className='xyqp-ad-list'>
              {assetDrawerTab === 'canvas' && filteredCanvasAssets.length === 0 && (
                <div className='px-2 py-6 text-center text-[11.5px] opacity-55'>
                  暂无匹配画布节点
                </div>
              )}
              {assetDrawerTab === 'canvas' &&
                filteredCanvasAssets.length > 0 &&
                filteredCanvasAssets.map((n) => (
                  <div
                    key={n.id}
                    className={`xyqp-ad-item ${selectedNodeIds.has(n.id) ? 'border-violet-400/70' : ''}`}
                    onClick={() => focusNode(n.id)}
                  >
                    {n.output?.url && n.type !== 'text' && n.type !== 'audio' ? (
                      <img
                        className='xyqp-ad-thumb'
                        src={n.output.poster || n.output.url}
                        alt=''
                      />
                    ) : (
                      <div className='xyqp-ad-thumb'>
                        {renderNodeIcon(n.type, n)}
                      </div>
                    )}
                    <div className='min-w-0 flex-1'>
                      <div className='truncate text-xs font-semibold'>
                        {n.title}
                      </div>
                      <div className='text-[11px] opacity-60'>
                        {n.config.tag || getNodeTypeLabel(n.type, n)}
                      </div>
                    </div>
                  </div>
                ))}
              {assetDrawerTab === 'library' &&
                filteredCuratedAssets.map((item) => (
                  <div
                    key={item.id}
                    className='xyqp-ad-item flex-col items-stretch'
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer?.setData(
                        'application/x-studio-asset',
                        JSON.stringify(item)
                      )
                    }}
                  >
                    <div className='flex items-center gap-2.5'>
                      <img
                        className='xyqp-ad-thumb'
                        src={item.poster || item.url}
                        alt=''
                      />
                      <div className='min-w-0 flex-1'>
                        <div className='truncate text-xs font-semibold'>
                          {item.title}
                        </div>
                        <div className='truncate text-[10.5px] opacity-60'>
                          {item.prompt.slice(0, 26)}
                        </div>
                      </div>
                    </div>
                    <div className='flex items-center gap-1.5 pt-1'>
                      <button
                        type='button'
                        className='flex-1 rounded-md border border-[var(--p-border)] bg-[var(--p-surface-2)] py-1 text-[10.5px] font-semibold hover:border-violet-400'
                        onClick={() => {
                          addNode(item.type === 'video' ? 'video' : 'image', undefined, {
                            title: item.title,
                            config: { override_prompt: item.prompt },
                            output: {
                              type: item.type,
                              url: item.url,
                              poster: item.poster,
                              prompt: item.prompt,
                              duration: item.duration,
                              isDemo: item.type === 'video',
                            },
                          })
                          toast.success(`已插入「${item.title}」到画布`)
                        }}
                      >
                        + 放入画布
                      </button>
                      {selectedNode &&
                        (selectedNode.type === 'video' ||
                          selectedNode.type === 'image') && (
                          <button
                            type='button'
                            className='rounded-md border border-sky-400/35 bg-sky-500/15 px-2 py-1 text-[10.5px] font-semibold text-sky-400 hover:bg-sky-500/25'
                            onClick={() => {
                              const imgNode = addNode(
                                'image',
                                {
                                  x: selectedNode.x - 490,
                                  y: selectedNode.y,
                                },
                                {
                                  title: item.title,
                                  config: { override_prompt: item.prompt },
                                  output: {
                                    type: 'image',
                                    url: item.poster || item.url,
                                    prompt: item.prompt,
                                  },
                                }
                              )
                              connectNodes(imgNode.id, selectedNode.id)
                            }}
                          >
                            连入当前卡
                          </button>
                        )}
                    </div>
                  </div>
                ))}
            </div>
            <div className='xyqp-ad-foot'>
              <button
                type='button'
                className='xyqp-tbtn w-full justify-center'
                onClick={() => setAssetDrawerOpen(false)}
              >
                收起资产库
              </button>
            </div>
          </aside>

          {/* Col 2: Center Canvas Area */}
          <div className='xyqp-center'>
            <header
              className='xyqp-topbar'
              onClick={(e) => e.stopPropagation()}
            >
              <div className='flex items-center gap-2.5'>
                {onExitCanvas && (
                  <button
                    type='button'
                    className='xyqp-tbtn'
                    onClick={onExitCanvas}
                  >
                    <ArrowLeft className='size-3.5' />
                    <span>返回工作台</span>
                  </button>
                )}

                <div className='relative'>
                  <button
                    type='button'
                    className='xyqp-tbtn'
                    onClick={() => setShowTemplatesPop((v) => !v)}
                  >
                    <Workflow className='size-3.5 text-violet-400' />
                    <span className='max-w-[160px] truncate'>
                      {activeProject.title}
                    </span>
                    <ChevronDown className='size-3 opacity-60' />
                  </button>
                  {showTemplatesPop && (
                    <div
                      className='xyqp-cc-menu'
                      style={{
                        top: 'calc(100% + 6px)',
                        bottom: 'auto',
                        width: 296,
                        maxHeight: 420,
                      }}
                    >
                      <div className='flex items-center justify-between px-2 py-1 text-[11px] font-bold opacity-70'>
                        <span>项目与模板</span>
                        <div className='flex items-center gap-1'>
                          <button
                            type='button'
                            className='text-sky-400 hover:underline'
                            onClick={() => {
                              setShowTemplatesPop(false)
                              setSubView('hub')
                            }}
                          >
                            创作广场
                          </button>
                          <span className='opacity-30'>|</span>
                          <button
                            type='button'
                            className='text-violet-400 hover:underline'
                            onClick={() => {
                              const fresh = createBlankCanvasProject()
                              setProjects((prev) => [fresh, ...prev.slice(0, 19)])
                              switchToProject(fresh)
                              setShowTemplatesPop(false)
                            }}
                          >
                            + 新建空白
                          </button>
                        </div>
                      </div>
                      <div className='my-1 h-px bg-white/10' />
                      {CANVAS_PRESET_TEMPLATES.map((tpl) => (
                        <button
                          key={tpl.id}
                          type='button'
                          className='xyqp-cc-mitem flex-col items-start gap-0.5'
                          onClick={() => loadPresetTemplate(tpl)}
                        >
                          <span className='text-xs font-bold'>{tpl.title}</span>
                          <span className='text-[10.5px] opacity-60'>
                            {tpl.nodeCountLabel}
                          </span>
                        </button>
                      ))}
                      {projects.length > 0 && (
                        <>
                          <div className='my-1 h-px bg-white/10' />
                          <div className='px-2 py-0.5 text-[10.5px] opacity-60'>
                            本地历史画布
                          </div>
                          {projects.slice(0, 5).map((p) => (
                            <button
                              key={p.id}
                              type='button'
                              className={`xyqp-cc-mitem ${p.id === activeProject.id ? 'active' : ''}`}
                              onClick={() => {
                                switchToProject(p)
                                setShowTemplatesPop(false)
                              }}
                            >
                              <span className='truncate'>{p.title}</span>
                              <span className='text-[10px] opacity-60'>
                                {p.nodes.length} 节点
                              </span>
                            </button>
                          ))}
                        </>
                      )}
                    </div>
                  )}
                </div>

                <div className='xyqp-seg'>
                  <button
                    type='button'
                    className={`xyqp-seg-btn ${centerTab === 'canvas' ? 'active' : ''}`}
                    onClick={() => setCenterTab('canvas')}
                  >
                    <Workflow className='size-3' />
                    <span>画布视图</span>
                  </button>
                  <button
                    type='button'
                    className={`xyqp-seg-btn ${centerTab === 'list' ? 'active' : ''}`}
                    onClick={() => setCenterTab('list')}
                  >
                    <LayoutGrid className='size-3' />
                    <span>分镜列表</span>
                  </button>
                </div>

                <span className='hidden items-center gap-1 text-[11.5px] text-emerald-400 xl:inline-flex'>
                  <Check className='size-3.5' />
                  已保存
                </span>
              </div>

              <div className='flex items-center gap-1.5'>
                <select
                  className='xyqp-cc-sel hidden h-7 border border-[var(--p-border)] bg-[var(--p-surface)] md:inline-block'
                  value={defaultStyle}
                  onChange={(e) => setDefaultStyle(e.target.value)}
                  title='默认风格库'
                >
                  {CANVAS_STYLE_PRESETS.map((s) => (
                    <option key={s} value={s}>
                      {s === '不限风格' ? '风格库' : s}
                    </option>
                  ))}
                </select>
                <select
                  className='xyqp-cc-sel hidden h-7 border border-[var(--p-border)] bg-[var(--p-surface)] md:inline-block'
                  value={defaultAspect}
                  onChange={(e) => setDefaultAspect(e.target.value)}
                  title='默认比例'
                >
                  {CANVAS_ASPECT_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      比例 {r}
                    </option>
                  ))}
                </select>
                <button
                  type='button'
                  className='xyqp-tbtn'
                  onClick={() => setSubView('hub')}
                >
                  <Sparkles className='size-3 text-[#d1fe17]' />
                  <span>画布广场</span>
                </button>
                <span className='xyqp-tbtn'>
                  <span>账户 {accountBalanceLabel}</span>
                </span>
                <button
                  type='button'
                  className='xyqp-tbtn solid'
                  onClick={() => {
                    writeCanvasProjects(projects)
                    toast.success('当前画布已保存至本地工作区')
                  }}
                >
                  <span>保存项目</span>
                </button>
              </div>
            </header>

            {centerTab === 'list' ? (
              <div className='xyqp-list-view'>
                <div className='mb-4 flex items-center justify-between'>
                  <strong className='text-sm'>
                    当前项目卡片列表 (
                    {activeProject.nodes.filter((n) => n.type !== 'group').length}
                    )
                  </strong>
                  <button
                    type='button'
                    className='xyqp-tbtn solid'
                    onClick={() => setCenterTab('canvas')}
                  >
                    切回自由画布
                  </button>
                </div>
                <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-3'>
                  {activeProject.nodes
                    .filter((n) => n.type !== 'group')
                    .map((n) => (
                      <div
                        key={n.id}
                        className='xyqp-node-box flex flex-col justify-between p-4'
                      >
                        <div>
                          <div className='mb-2 flex items-center justify-between'>
                            <span className='text-xs font-bold'>{n.title}</span>
                            <span className='rounded-full bg-white/10 px-2 py-0.5 text-[10px]'>
                              {n.config.tag || getNodeTypeLabel(n.type, n)}
                            </span>
                          </div>
                          {renderNodeBody(n)}
                        </div>
                        <div className='mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-2.5'>
                          <button
                            type='button'
                            className='xyqp-tbtn'
                            onClick={() => {
                              setCenterTab('canvas')
                              focusNode(n.id)
                            }}
                          >
                            在画布定位
                          </button>
                          <button
                            type='button'
                            className='xyqp-tbtn solid'
                            onClick={() => void runSingleNode(n.id)}
                          >
                            运行节点
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            ) : (
              <div
                ref={stageRef}
                className={`xyqp-stage ${wireState ? 'is-wiring' : ''}`}
                style={{
                  backgroundPosition: `${panX}px ${panY}px`,
                  cursor: getStageCursor(editorTool, spacePressed),
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  if (!stageRef.current) return
                  const rect = stageRef.current.getBoundingClientRect()
                  const wx = Math.round(
                    (e.clientX - rect.left - panX) / zoom - 200
                  )
                  const wy = Math.round(
                    (e.clientY - rect.top - panY) / zoom - 110
                  )
                  const assetJson = e.dataTransfer?.getData(
                    'application/x-studio-asset'
                  )
                  if (assetJson) {
                    try {
                      const item = JSON.parse(assetJson) as (typeof CANVAS_CURATED_LIBRARY)[number]
                      addNode(
                        item.type === 'video' ? 'video' : 'image',
                        { x: wx, y: wy },
                        {
                          title: item.title,
                          config: { override_prompt: item.prompt },
                          output: {
                            type: item.type,
                            url: item.url,
                            poster: item.poster,
                            prompt: item.prompt,
                            duration: item.duration,
                            isDemo: item.type === 'video',
                          },
                        }
                      )
                      toast.success(`已拖入「${item.title}」`)
                    } catch {
                      // ignore malformed payload
                    }
                    return
                  }
                  const file = e.dataTransfer?.files?.[0]
                  if (file) {
                    if (file.type.startsWith('audio/')) {
                      handleUploadAudioToNode(file, null, { x: wx, y: wy })
                    } else if (file.type.startsWith('image/')) {
                      handleUploadImageToNode(file, null, { x: wx, y: wy })
                    }
                  }
                }}
                onMouseDown={(e) => {
                  setContextMenu(null)
                  setWireDropMenu(null)
                  setShowAddMenu(false)
                  if (e.button !== 0 && e.button !== 1) return
                  setOpenComposerMenu(null)
                  setShowTemplatesPop(false)
                  if (wireState) {
                    setWireState(null)
                    return
                  }
                  const wantsMarquee =
                    (e.button === 0 &&
                      (e.ctrlKey || e.metaKey || editorTool === 'marquee') &&
                      !spacePressedRef.current)
                  if (wantsMarquee && stageRef.current) {
                    const rect = stageRef.current.getBoundingClientRect()
                    const wx = (e.clientX - rect.left - panX) / zoom
                    const wy = (e.clientY - rect.top - panY) / zoom
                    setMarqueeBox({ x: wx, y: wy, w: 0, h: 0 })
                    dragRef.current = {
                      kind: 'marquee',
                      startWorldX: wx,
                      startWorldY: wy,
                    }
                    return
                  }
                  selectOnly(null)
                  setCharVoiceNodeId(null)
                  dragRef.current = {
                    kind: 'pan',
                    startX: e.clientX,
                    startY: e.clientY,
                    originPanX: panX,
                    originPanY: panY,
                  }
                }}
                onContextMenu={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  if (!stageRef.current) return
                  const rect = stageRef.current.getBoundingClientRect()
                  const worldX = Math.round((e.clientX - rect.left - panX) / zoom)
                  const worldY = Math.round((e.clientY - rect.top - panY) / zoom)
                  setOpenComposerMenu(null)
                  setShowTemplatesPop(false)
                  setShowAddMenu(false)
                  setWireDropMenu(null)
                  setContextMenu({
                    kind: 'stage',
                    clientX: e.clientX,
                    clientY: e.clientY,
                    worldX,
                    worldY,
                  })
                }}
                onWheel={(e) => {
                  const targetEl = e.target as HTMLElement | null
                  if (
                    targetEl &&
                    targetEl.closest(
                      'textarea, input, .xyqp-cc-menu, .xyqp-ad-list, .xyqp-ag-body, .xyqp-char-drawer'
                    )
                  ) {
                    return
                  }
                  if (!stageRef.current) return
                  const rect = stageRef.current.getBoundingClientRect()
                  const factor = e.deltaY > 0 ? -0.08 : 0.08
                  const oldZoom = zoomRef.current
                  const nextZoom = Number(
                    Math.max(0.35, Math.min(1.65, oldZoom + factor)).toFixed(2)
                  )
                  if (nextZoom === oldZoom) return
                  const mx = e.clientX - rect.left
                  const my = e.clientY - rect.top
                  const ratio = nextZoom / oldZoom
                  setZoom(nextZoom)
                  setPanX(Math.round(mx - (mx - panRef.current.x) * ratio))
                  setPanY(Math.round(my - (my - panRef.current.y) * ratio))
                }}
              >
                {wireState && (
                  <div className='xyqp-wire-banner'>
                    <span>
                      {wireState.mode === 'click'
                        ? '请点击目标卡片完成连线（点击空白处或按 Esc 取消）'
                        : '拖拽至目标卡片边缘即可连线，或拖至空白处快速新建下游'}
                    </span>
                  </div>
                )}

                {/* Multi-select floating toolbar (1:1 ai-hub-studio) */}
                {selectedNodeIds.size >= 2 && !marqueeBox && !wireState && (
                  <div
                    className='xyqp-multi-toolbar'
                    style={{
                      left: '50%',
                      top: 16,
                      transform: 'translateX(-50%)',
                    }}
                    onMouseDown={(e) => e.stopPropagation()}
                  >
                    <span className='px-1.5 text-[11.5px] font-bold'>
                      已选 {multiSelectedArr.length} 项
                    </span>
                    <span className='h-3.5 w-px bg-white/15' />
                    <button
                      type='button'
                      className='xyqp-ct-btn accent'
                      onClick={groupSelectedNodes}
                    >
                      <Box className='size-3.5' />
                      <span>打组 Ctrl+G</span>
                    </button>
                    <button
                      type='button'
                      className='xyqp-ct-btn'
                      onClick={() => alignSelectedNodes('horizontal')}
                    >
                      横向对齐
                    </button>
                    <button
                      type='button'
                      className='xyqp-ct-btn'
                      onClick={() => alignSelectedNodes('vertical')}
                    >
                      纵向对齐
                    </button>
                    <button
                      type='button'
                      className='xyqp-ct-btn'
                      onClick={() => duplicateNodesByIds([...selectedNodeIds])}
                    >
                      <Copy className='size-3' />
                      <span>复制</span>
                    </button>
                    <button
                      type='button'
                      className='xyqp-ct-btn danger'
                      onClick={() => deleteNodesByIds(selectedNodeIds)}
                    >
                      <Trash2 className='size-3' />
                      <span>删除</span>
                    </button>
                    <button
                      type='button'
                      className='xyqp-ct-btn'
                      onClick={() => selectOnly(null)}
                      title='取消选择'
                    >
                      <X className='size-3' />
                    </button>
                  </div>
                )}

                {/* Transformed Infinite World */}
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    transformOrigin: '0 0',
                    transform: `translate(${panX}px, ${panY}px) scale(${zoom})`,
                  }}
                >
                  {/* Marquee selection rectangle in world coordinates */}
                  {marqueeBox && (
                    <div
                      className='xyqp-marquee-box'
                      style={{
                        left: marqueeBox.x,
                        top: marqueeBox.y,
                        width: marqueeBox.w,
                        height: marqueeBox.h,
                      }}
                    />
                  )}

                  {/* Bezier SVG Wires Layer */}
                  {!hideEdges && (
                    <svg className='xyads-svg'>
                      {activeProject.edges.map((edge) => {
                        const src = activeProject.nodes.find(
                          (n) => n.id === edge.from
                        )
                        const dst = activeProject.nodes.find(
                          (n) => n.id === edge.to
                        )
                        if (!src || !dst) return null
                        const p1 = getNodePortPos(src, 'right')
                        const p2 = getNodePortPos(dst, 'left')
                        const dx = Math.max(64, Math.abs(p2.x - p1.x) * 0.45)
                        const d = `M ${p1.x} ${p1.y} C ${p1.x + dx} ${p1.y}, ${p2.x - dx} ${p2.y}, ${p2.x} ${p2.y}`
                        const isSel =
                          selectedNodeIds.has(src.id) ||
                          selectedNodeIds.has(dst.id)
                        const isFlow =
                          src.status === 'running' || dst.status === 'running'
                        const mx = (p1.x + p2.x) / 2
                        const my = (p1.y + p2.y) / 2
                        return (
                          <g
                            key={edge.id}
                            className={`xyads-edge-group ${isSel ? 'linked-sel' : ''} ${
                              isFlow ? 'is-flowing' : ''
                            }`}
                          >
                            <path
                              d={d}
                              className='xyads-edge-hit'
                              onContextMenu={(e) => {
                                e.preventDefault()
                                e.stopPropagation()
                                setContextMenu({
                                  kind: 'edge',
                                  clientX: e.clientX,
                                  clientY: e.clientY,
                                  worldX: mx,
                                  worldY: my,
                                  edgeId: edge.id,
                                })
                              }}
                            />
                            <path d={d} className='xyads-edge-path' />
                            <circle
                              cx={p1.x}
                              cy={p1.y}
                              r={3}
                              fill={isSel ? '#a78bfa' : 'rgba(255,255,255,0.45)'}
                            />
                            <circle
                              cx={p2.x}
                              cy={p2.y}
                              r={3.5}
                              fill={isSel ? '#38bdf8' : 'rgba(255,255,255,0.55)'}
                            />
                            <g
                              className='xyads-edge-cut'
                              onMouseDown={(e) => e.stopPropagation()}
                              onClick={(e) => {
                                e.stopPropagation()
                                removeEdge(edge.id)
                              }}
                            >
                              <circle
                                cx={mx}
                                cy={my}
                                r={11}
                                fill='#18181c'
                                stroke='#f87171'
                                strokeWidth={1.5}
                              />
                              <text
                                x={mx}
                                y={my + 4}
                                textAnchor='middle'
                                fill='#fca5a5'
                                fontSize={13}
                                fontWeight={700}
                              >
                                ×
                              </text>
                            </g>
                          </g>
                        )
                      })}

                      {wireState && (() => {
                        const anchor = activeProject.nodes.find(
                          (n) => n.id === wireState.anchorId
                        )
                        if (!anchor) return null
                        const hover = wireState.hoverNodeId
                          ? activeProject.nodes.find(
                              (n) => n.id === wireState.hoverNodeId
                            )
                          : null
                        const pointerPt = { x: wireState.pointerX, y: wireState.pointerY }
                        let p1 = pointerPt
                        let p2 = pointerPt
                        if (wireState.direction === 'out') {
                          p1 = getNodePortPos(anchor, 'right')
                          p2 = hover ? getNodePortPos(hover, 'left') : pointerPt
                        } else {
                          p1 = hover ? getNodePortPos(hover, 'right') : pointerPt
                          p2 = getNodePortPos(anchor, 'left')
                        }
                        const dx = Math.max(58, Math.abs(p2.x - p1.x) * 0.45)
                        const col = hover ? '#34d399' : '#38bdf8'
                        return (
                          <g style={{ pointerEvents: 'none' }}>
                            <path
                              d={`M ${p1.x} ${p1.y} C ${p1.x + dx} ${p1.y}, ${p2.x - dx} ${p2.y}, ${p2.x} ${p2.y}`}
                              fill='none'
                              stroke={col}
                              strokeWidth={2.5}
                              strokeDasharray={hover ? undefined : '6 4'}
                            />
                            <circle
                              cx={wireState.direction === 'out' ? p2.x : p1.x}
                              cy={wireState.direction === 'out' ? p2.y : p1.y}
                              r={5}
                              fill={col}
                            />
                          </g>
                        )
                      })()}
                    </svg>
                  )}

                  {/* Canvas Nodes Layer */}
                  {activeProject.nodes.map((node) => {
                    const width = getCardWidth(node)
                    const isSel = selectedNodeIds.has(node.id)
                    const isPrimarySel =
                      selectedNodeId === node.id && selectedNodeIds.size === 1
                    const isWireHover = wireState?.hoverNodeId === node.id
                    const hasInEdge = activeProject.edges.some(
                      (e) => e.to === node.id
                    )
                    const hasOutEdge = activeProject.edges.some(
                      (e) => e.from === node.id
                    )

                    if (node.type === 'group') {
                      const gh = node.config.height || 360
                      const members = getGroupMembers(node, activeProject.nodes)
                      return (
                        <div
                          key={node.id}
                          className={`xyqp-node ${isSel ? 'selected' : ''}`}
                          style={{
                            left: node.x,
                            top: node.y,
                            zIndex: isSel ? 3 : 1,
                          }}
                          onContextMenu={(e) => {
                            e.preventDefault()
                            e.stopPropagation()
                            selectOnly(node.id)
                            setContextMenu({
                              kind: 'node',
                              clientX: e.clientX,
                              clientY: e.clientY,
                              worldX: node.x,
                              worldY: node.y,
                              nodeId: node.id,
                            })
                          }}
                          onMouseDown={(e) => {
                            e.stopPropagation()
                            setContextMenu(null)
                            if (e.button !== 0) return
                            selectOnly(node.id)
                            const origins = [
                              { id: node.id, x: node.x, y: node.y },
                              ...members.map((m) => ({
                                id: m.id,
                                x: m.x,
                                y: m.y,
                              })),
                            ]
                            dragRef.current = {
                              kind: 'node',
                              nodeId: node.id,
                              startX: e.clientX,
                              startY: e.clientY,
                              selectedOrigins: origins,
                              moved: false,
                            }
                          }}
                        >
                          {isPrimarySel && (
                            <div
                              className='xyqp-card-toolbar'
                              onMouseDown={(e) => e.stopPropagation()}
                            >
                              <button
                                type='button'
                                className='xyqp-ct-btn accent'
                                onClick={() => {
                                  const m = getGroupMembers(
                                    node,
                                    activeProject.nodes
                                  )
                                  if (m.length === 0) return
                                  let curX = node.x + 28
                                  const curY = node.y + 62
                                  const posMap = new Map<
                                    string,
                                    { x: number; y: number }
                                  >()
                                  m.forEach((item) => {
                                    posMap.set(item.id, { x: curX, y: curY })
                                    curX += getCardWidth(item) + 46
                                  })
                                  updateProject(
                                    (p) => ({
                                      ...p,
                                      nodes: p.nodes.map((x) => {
                                        if (x.id === node.id) {
                                          return {
                                            ...x,
                                            config: {
                                              ...x.config,
                                              width: Math.max(
                                                560,
                                                curX - node.x + 28
                                              ),
                                              height: 410,
                                            },
                                          }
                                        }
                                        const np = posMap.get(x.id)
                                        return np
                                          ? { ...x, x: np.x, y: np.y }
                                          : x
                                      }),
                                    }),
                                    true
                                  )
                                  toast.success('组内卡片已整齐排布')
                                }}
                              >
                                <LayoutGrid className='size-3' />
                                <span>整理组内 ({members.length})</span>
                              </button>
                              <button
                                type='button'
                                className='xyqp-ct-btn'
                                onClick={() =>
                                  duplicateNodesByIds([
                                    node.id,
                                    ...members.map((m) => m.id),
                                  ])
                                }
                              >
                                <Copy className='size-3' />
                                <span>复制整组</span>
                              </button>
                              <button
                                type='button'
                                className='xyqp-ct-btn'
                                onClick={() => ungroupNode(node.id)}
                              >
                                取消打组
                              </button>
                              <button
                                type='button'
                                className='xyqp-ct-btn danger'
                                onClick={() => deleteNodesByIds([node.id])}
                                title='删除分组框（保留卡片）'
                              >
                                <Trash2 className='size-3' />
                              </button>
                            </div>
                          )}
                          <div
                            className={`xyq-group-frame ${isSel ? 'is-selected' : ''}`}
                            style={{ width, height: gh }}
                          >
                            <div className='flex items-center justify-between gap-2'>
                              <div className='inline-flex items-center gap-2'>
                                <Box className='size-3.5 text-violet-400' />
                                {editingTitleId === node.id ? (
                                  <input
                                    ref={(el) => {
                                      if (el) el.focus()
                                    }}
                                    className='xyqp-title-inline'
                                    value={node.title}
                                    onMouseDown={(e) => e.stopPropagation()}
                                    onChange={(e) =>
                                      patchNode(node.id, {
                                        title: e.target.value,
                                      })
                                    }
                                    onBlur={() => setEditingTitleId(null)}
                                  />
                                ) : (
                                  <strong
                                    className='cursor-text text-xs text-violet-300'
                                    onDoubleClick={(e) => {
                                      e.stopPropagation()
                                      setEditingTitleId(node.id)
                                    }}
                                  >
                                    {node.title}
                                  </strong>
                                )}
                                <span className='rounded-full bg-white/10 px-2 py-0.5 text-[10px]'>
                                  {members.length} 项
                                </span>
                              </div>
                              <div className='flex items-center gap-1'>
                                <button
                                  type='button'
                                  className='xyqp-ct-btn h-6 px-2 text-[11px]'
                                  onMouseDown={(e) => e.stopPropagation()}
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    ungroupNode(node.id)
                                  }}
                                >
                                  解组
                                </button>
                                <button
                                  type='button'
                                  className='xyqp-ct-btn danger h-6 px-1.5'
                                  onMouseDown={(e) => e.stopPropagation()}
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    deleteNodesByIds([node.id])
                                  }}
                                  title='移除分组框'
                                >
                                  <X className='size-3.5' />
                                </button>
                              </div>
                            </div>
                            <div className='pointer-events-none mt-1 text-[11px] opacity-65'>
                              {node.config.subtitle}
                            </div>
                            <div
                              className='xyq-group-resize'
                              onMouseDown={(e) => {
                                e.stopPropagation()
                                dragRef.current = {
                                  kind: 'resize-group',
                                  nodeId: node.id,
                                  startX: e.clientX,
                                  startY: e.clientY,
                                  originW: width,
                                  originH: gh,
                                }
                              }}
                            />
                          </div>
                        </div>
                      )
                    }

                    const isChar =
                      node.type === 'image' && isCharacterCard(node)
                    const vp = isChar ? getOrCreateVoiceProfile(node) : null
                    const hasVoiceSet = Boolean(
                      vp && ((vp.voiceDesc || '').trim() || vp.audioUrl)
                    )
                    const charVoiceSummary = isChar ? getCharVoiceSummary(node) : ''

                    return (
                      <div
                        key={node.id}
                        className={`xyqp-node ${isSel ? 'selected' : ''} ${
                          isWireHover ? 'wire-target-hover' : ''
                        }`}
                        style={{
                          left: node.x,
                          top: node.y,
                          width,
                          zIndex: isSel ? 26 : 8,
                        }}
                        onClick={(e) => {
                          if (
                            wireState &&
                            wireState.mode === 'click' &&
                            wireState.anchorId !== node.id
                          ) {
                            e.stopPropagation()
                            const fromId =
                              wireState.direction === 'out'
                                ? wireState.anchorId
                                : node.id
                            const toId =
                              wireState.direction === 'out'
                                ? node.id
                                : wireState.anchorId
                            connectNodes(fromId, toId)
                            setWireState(null)
                          }
                        }}
                        onContextMenu={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          if (!selectedNodeIds.has(node.id)) {
                            selectOnly(node.id)
                          }
                          setOpenComposerMenu(null)
                          setContextMenu({
                            kind: 'node',
                            clientX: e.clientX,
                            clientY: e.clientY,
                            worldX: node.x,
                            worldY: node.y,
                            nodeId: node.id,
                          })
                        }}
                        onMouseDown={(e) => {
                          e.stopPropagation()
                          setContextMenu(null)
                          setWireDropMenu(null)
                          setShowAddMenu(false)
                          if (e.button !== 0) return
                          if (wireState && wireState.mode === 'click') return

                          if (e.shiftKey || e.ctrlKey || e.metaKey) {
                            const next = new Set(selectedNodeIds)
                            if (next.has(node.id)) next.delete(node.id)
                            else next.add(node.id)
                            syncSelection(next)
                            return
                          }

                          let dragSelection = selectedNodeIds
                          if (!selectedNodeIds.has(node.id)) {
                            selectOnly(node.id)
                            dragSelection = new Set([node.id])
                          }

                          setOpenComposerMenu(null)
                          setShowTemplatesPop(false)
                          const target = e.target as HTMLElement
                          if (
                            target.closest(
                              'button, input, textarea, select, a, label, audio, [data-no-drag], [data-port]'
                            )
                          ) {
                            return
                          }
                          const selectedOrigins = activeProject.nodes
                            .filter((n) => dragSelection.has(n.id))
                            .map((n) => ({ id: n.id, x: n.x, y: n.y }))
                          dragRef.current = {
                            kind: 'node',
                            nodeId: node.id,
                            startX: e.clientX,
                            startY: e.clientY,
                            selectedOrigins:
                              selectedOrigins.length > 0
                                ? selectedOrigins
                                : [{ id: node.id, x: node.x, y: node.y }],
                            moved: false,
                          }
                        }}
                      >
                        {/* Floating Pill Toolbar Above Selected Node */}
                        {isPrimarySel && (
                          <div
                            className='xyqp-card-toolbar'
                            onMouseDown={(e) => e.stopPropagation()}
                          >
                            {node.type === 'text' && (
                              <>
                                <button
                                  type='button'
                                  className='xyqp-ct-btn accent'
                                  onClick={() => spawnConnectedTextToImg(node)}
                                >
                                  <ImageIcon className='size-3' />
                                  <span>一键生图</span>
                                </button>
                                <button
                                  type='button'
                                  className='xyqp-ct-btn'
                                  onClick={() =>
                                    void handleSplitScriptThreeShots(node)
                                  }
                                >
                                  <LayoutGrid className='size-3' />
                                  <span>拆 3 镜</span>
                                </button>
                                <button
                                  type='button'
                                  className='xyqp-ct-btn'
                                  onClick={() =>
                                    void handlePolishPromptOnCard(node)
                                  }
                                >
                                  <Wand2 className='size-3' />
                                  <span>AI 润色</span>
                                </button>
                              </>
                            )}
                            {node.type === 'image' && (
                              <>
                                {isChar && (
                                  <button
                                    type='button'
                                    className='xyqp-ct-btn accent'
                                    onClick={() =>
                                      setCharVoiceNodeId((prev) =>
                                        prev === node.id ? null : node.id
                                      )
                                    }
                                  >
                                    <Music className='size-3' />
                                    <span>音色与音频</span>
                                  </button>
                                )}
                                <button
                                  type='button'
                                  className={`xyqp-ct-btn ${isChar ? '' : 'accent'}`}
                                  onClick={() => spawnConnectedImgToVid(node)}
                                >
                                  <Film className='size-3' />
                                  <span>图生视频</span>
                                </button>
                                <button
                                  type='button'
                                  className='xyqp-ct-btn'
                                  onClick={() =>
                                    void spawnMultiAngleFromNode(node)
                                  }
                                >
                                  <LayoutGrid className='size-3' />
                                  <span>多机位分镜</span>
                                </button>
                                <button
                                  type='button'
                                  className='xyqp-ct-btn'
                                  onClick={() =>
                                    void handleReversePrompt(node)
                                  }
                                >
                                  <FileText className='size-3' />
                                  <span>反推词</span>
                                </button>
                              </>
                            )}
                            {node.type === 'video' && (
                              <>
                                <button
                                  type='button'
                                  className='xyqp-ct-btn accent'
                                  onClick={() => void runSingleNode(node.id)}
                                >
                                  <Play className='size-3' />
                                  <span>立即渲染</span>
                                </button>
                                <button
                                  type='button'
                                  className='xyqp-ct-btn'
                                  onClick={() =>
                                    void spawnMultiAngleFromNode(node)
                                  }
                                >
                                  <LayoutGrid className='size-3' />
                                  <span>拓展分镜</span>
                                </button>
                              </>
                            )}
                            <button
                              type='button'
                              className='xyqp-ct-btn'
                              onClick={() => {
                                setAgentRefIds((prev) =>
                                  prev.includes(node.id)
                                    ? prev
                                    : [...prev, node.id]
                                )
                                setAgentColOpen(true)
                                toast.success(`已引用「${node.title}」到 AI 导演`)
                              }}
                            >
                              <span>@ 引用</span>
                            </button>
                            <button
                              type='button'
                              className='xyqp-ct-btn'
                              onClick={() => duplicateNodesByIds([node.id])}
                              title='复制节点'
                            >
                              <Copy className='size-3' />
                            </button>
                            {node.output?.url && (
                              <button
                                type='button'
                                className='xyqp-ct-btn'
                                title='下载本地'
                                onClick={() => {
                                  const outType = node.output?.type
                                  let ext = 'png'
                                  if (outType === 'video') ext = 'mp4'
                                  else if (outType === 'audio') ext = 'mp3'
                                  void downloadStudioMediaFile(
                                    node.output?.url || '',
                                    `${node.title || 'canvas-asset'}.${ext}`,
                                    node.output?.taskId
                                  )
                                }}
                              >
                                <Download className='size-3' />
                              </button>
                            )}
                            <button
                              type='button'
                              className='xyqp-ct-btn danger'
                              onClick={() => deleteNodesByIds([node.id])}
                              title='删除节点'
                            >
                              <Trash2 className='size-3' />
                            </button>
                          </div>
                        )}

                        {/* Node Label Row Above Card */}
                        <div className='xyqp-node-label-row'>
                          <div className='inline-flex items-center gap-1.5'>
                            {renderNodeIcon(node.type, node)}
                            {editingTitleId === node.id ? (
                              <input
                                ref={(el) => {
                                  if (el) el.focus()
                                }}
                                className='xyqp-title-inline'
                                value={node.title}
                                onMouseDown={(e) => e.stopPropagation()}
                                onChange={(e) =>
                                  patchNode(node.id, { title: e.target.value })
                                }
                                onBlur={() => setEditingTitleId(null)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') setEditingTitleId(null)
                                }}
                              />
                            ) : (
                              <span
                                onDoubleClick={(e) => {
                                  e.stopPropagation()
                                  setEditingTitleId(node.id)
                                }}
                                title='双击重命名节点'
                              >
                                {node.title}
                              </span>
                            )}
                          </div>
                          <span className='text-[11px] opacity-60'>
                            {node.config.tag || getNodeTypeLabel(node.type, node)}
                          </span>
                        </div>

                        {/* Node Body + Outer Connection Ports + Character Drawer */}
                        <div className='xyqp-box-wrap'>
                          <div className='xyqp-node-box'>
                            {renderNodeBody(node)}
                            {isChar && vp && (
                              <div
                                className='xyqp-char-foot'
                                data-no-drag='1'
                                onMouseDown={(e) => e.stopPropagation()}
                              >
                                <div className='flex items-center gap-1.5'>
                                  <button
                                    type='button'
                                    className={`xyqp-char-ico-btn ${hasVoiceSet ? 'has-voice' : ''} ${charVoiceNodeId === node.id ? 'open' : ''}`}
                                    onClick={() =>
                                      setCharVoiceNodeId((prev) =>
                                        prev === node.id ? null : node.id
                                      )
                                    }
                                    title='设置角色音色与音频'
                                  >
                                    <Music className='size-3.5' />
                                  </button>
                                  <label
                                    className='xyqp-char-ico-btn cursor-pointer'
                                    title='上传角色参考图'
                                  >
                                    <input
                                      type='file'
                                      accept='image/*'
                                      className='hidden'
                                      onChange={(e) => {
                                        const file = e.target.files?.[0]
                                        if (file) {
                                          handleUploadImageToNode(file, node)
                                        }
                                        e.currentTarget.value = ''
                                      }}
                                    />
                                    <Plus className='size-3.5' />
                                  </label>
                                  {vp.audioUrl && (
                                    <audio
                                      src={vp.audioUrl}
                                      controls
                                      className='h-6 min-w-[110px] flex-1'
                                    />
                                  )}
                                </div>
                                <div className='mt-2 flex items-center justify-between text-[11px]'>
                                  <span className='font-bold text-zinc-200'>
                                    {vp.lookName || '基础形象'}
                                  </span>
                                  <span
                                    className={`font-semibold ${
                                      hasVoiceSet
                                        ? 'text-[#d1fe17]'
                                        : 'text-amber-400'
                                    }`}
                                  >
                                    {charVoiceSummary}
                                  </span>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Left In Port */}
                          <button
                            type='button'
                            data-port='in'
                            className={`xyqp-outer-port left ${hasInEdge ? 'connected' : ''} ${
                              wireState?.anchorId === node.id &&
                              wireState.direction === 'in'
                                ? 'wiring-anchor'
                                : ''
                            }`}
                            onMouseDown={(e) => {
                              e.stopPropagation()
                              if (!stageRef.current) return
                              const rect = stageRef.current.getBoundingClientRect()
                              setWireState({
                                anchorId: node.id,
                                direction: 'in',
                                mode: 'drag',
                                startClientX: e.clientX,
                                startClientY: e.clientY,
                                pointerX:
                                  (e.clientX - rect.left - panX) / zoom,
                                pointerY: (e.clientY - rect.top - panY) / zoom,
                                hoverNodeId: null,
                              })
                            }}
                            aria-label={`从左侧连线接入 ${node.title}`}
                            title='从左侧接入参考节点（拖拽或点击）'
                          >
                            <Plus className='size-3' />
                          </button>

                          {/* Right Out Port */}
                          <button
                            type='button'
                            data-port='out'
                            className={`xyqp-outer-port right ${hasOutEdge ? 'connected' : ''} ${
                              wireState?.anchorId === node.id &&
                              wireState.direction === 'out'
                                ? 'wiring-anchor'
                                : ''
                            }`}
                            onMouseDown={(e) => {
                              e.stopPropagation()
                              if (!stageRef.current) return
                              const rect = stageRef.current.getBoundingClientRect()
                              setWireState({
                                anchorId: node.id,
                                direction: 'out',
                                mode: 'drag',
                                startClientX: e.clientX,
                                startClientY: e.clientY,
                                pointerX:
                                  (e.clientX - rect.left - panX) / zoom,
                                pointerY: (e.clientY - rect.top - panY) / zoom,
                                hoverNodeId: null,
                              })
                            }}
                            aria-label={`从右侧连线输出 ${node.title}`}
                            title='从右侧拖拽连线到目标节点（或点击选择目标）'
                          >
                            <Plus className='size-3' />
                          </button>

                          {/* Character Voice Side Drawer */}
                          {isChar && charVoiceNodeId === node.id && (
                            <CharacterVoiceDrawer
                              node={node}
                              canvasAudioNodes={canvasAudioNodes}
                              onClose={() => setCharVoiceNodeId(null)}
                              onUpdateNode={(p, cp) =>
                                patchNode(node.id, p, cp)
                              }
                            />
                          )}
                        </div>

                        {/* Wide Bottom Card Composer */}
                        {renderWideCardComposer(node)}
                      </div>
                    )
                  })}
                </div>

                {/* Wire Drop Quick-Spawn Popover (when dragging port to empty canvas) */}
                {wireDropMenu && (() => {
                  const isOut = wireDropMenu.direction === 'out'
                  const existingTargets = activeProject.nodes.filter((x) => {
                    if (x.id === wireDropMenu.anchorId || x.type === 'group') {
                      return false
                    }
                    const f = isOut ? wireDropMenu.anchorId : x.id
                    const t = isOut ? x.id : wireDropMenu.anchorId
                    return (
                      !activeProject.edges.some(
                        (e) => e.from === f && e.to === t
                      ) && !wouldCreateCycle(f, t, activeProject.edges)
                    )
                  })
                  const vw =
                    typeof window !== 'undefined' ? window.innerWidth : 1280
                  const vh =
                    typeof window !== 'undefined' ? window.innerHeight : 800
                  const left = Math.max(
                    12,
                    Math.min(wireDropMenu.clientX, vw - 260)
                  )
                  const top = Math.max(
                    12,
                    Math.min(wireDropMenu.clientY, vh - 320)
                  )
                  const spawnItems: [
                    NodeCreatePreset,
                    string,
                    'vid' | 'img' | 'txt' | 'sky',
                  ][] = isOut
                    ? [
                        ['video', '新建并连线 · AI 视频', 'vid'],
                        ['image', '新建并连线 · AI 图片', 'img'],
                        ['text', '新建并连线 · 文本剧本', 'txt'],
                        ['audio', '新建并连线 · 音频配音', 'sky'],
                      ]
                    : [
                        ['image', '新建上游 · 参考图片', 'img'],
                        ['text', '新建上游 · 剧本文案', 'txt'],
                        ['audio', '新建上游 · 音频配音', 'sky'],
                        ['video', '新建上游 · 参考视频', 'vid'],
                      ]
                  return (
                    <div
                      className='xyqp-ctx-menu'
                      style={{ left, top, width: 248 }}
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className='xyqp-ctx-head'>
                        <span>
                          {isOut ? '连线输出到...' : '从上游接入素材...'}
                        </span>
                      </div>
                      {spawnItems.map(([presetKey, label, cls]) => (
                        <button
                          key={presetKey}
                          type='button'
                          className='xyqp-ctx-item'
                          onClick={() => {
                            const spawnPos = {
                              x: isOut
                                ? wireDropMenu.worldX
                                : wireDropMenu.worldX - 420,
                              y: wireDropMenu.worldY - 110,
                            }
                            const spawned = addNode(presetKey, spawnPos)
                            const fromId = isOut
                              ? wireDropMenu.anchorId
                              : spawned.id
                            const toId = isOut
                              ? spawned.id
                              : wireDropMenu.anchorId
                            connectNodes(fromId, toId)
                            setWireDropMenu(null)
                          }}
                        >
                          <span className='xyqp-ctx-left'>
                            <span className={`xyqp-ctx-ico ${cls}`}>
                              <Plus className='size-3.5' />
                            </span>
                            <span>{label}</span>
                          </span>
                        </button>
                      ))}
                      {existingTargets.length > 0 && (
                        <>
                          <div className='xyqp-ctx-sep' />
                          <div className='xyqp-ctx-head'>
                            <span>直连画布已有卡片</span>
                          </div>
                          {existingTargets.slice(0, 4).map((t) => (
                            <button
                              key={t.id}
                              type='button'
                              className='xyqp-ctx-item'
                              onClick={() => {
                                const f = isOut ? wireDropMenu.anchorId : t.id
                                const to = isOut ? t.id : wireDropMenu.anchorId
                                connectNodes(f, to)
                                setWireDropMenu(null)
                              }}
                            >
                              <span className='truncate'>{t.title}</span>
                              <span className='xyqp-ctx-kbd'>
                                {t.config.tag || ''}
                              </span>
                            </button>
                          ))}
                        </>
                      )}
                    </div>
                  )
                })()}

                {/* Floating +New Add Menu (above bottom-center dock) */}
                {showAddMenu && (
                  <div
                    className='xyqp-ctx-menu'
                    style={{
                      left: '50%',
                      bottom: 66,
                      transform: 'translateX(-50%)',
                      width: 274,
                    }}
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className='xyqp-ctx-head'>
                      <span>添加画布节点</span>
                      <span className='opacity-65'>点击放置</span>
                    </div>
                    {(
                      [
                        ['character', '角色设定', '人物定妆 · 音色与音频绑定', 'img'],
                        ['scene', '场景概念', '影视主场景环境美术设定', 'sky'],
                        ['text', '文本 / 剧本', '故事大纲与分镜提示词', 'txt'],
                        ['image', 'AI 图片', 'Seedream 5.5 · Nano Banana 3', 'img'],
                        ['video', 'AI 视频', 'Seedance · Kling · Wan3.0', 'vid'],
                        ['audio', '音频', '角色配音 · 上传 MP3/WAV', 'sky'],
                        ['group', '分镜打组', '容器分组整理多镜头卡片', 'grp'],
                      ] as [NodeCreatePreset, string, string, string][]
                    ).map(([presetKey, title, sub, cls]) => (
                      <button
                        key={presetKey}
                        type='button'
                        className='xyqp-ctx-item'
                        onClick={() => addNode(presetKey)}
                      >
                        <span className='xyqp-ctx-left'>
                          <span className={`xyqp-ctx-ico ${cls}`}>
                            <Plus className='size-3.5' />
                          </span>
                          <span>
                            <span className='block font-semibold'>{title}</span>
                            <span className='xyqp-ctx-sub block'>{sub}</span>
                          </span>
                        </span>
                      </button>
                    ))}
                    <div className='xyqp-ctx-sep' />
                    <button
                      type='button'
                      className='xyqp-ctx-item'
                      onClick={() => {
                        setShowAddMenu(false)
                        uploadTargetPosRef.current = null
                        uploadInputRef.current?.click()
                      }}
                    >
                      <span className='xyqp-ctx-left'>
                        <span className='xyqp-ctx-ico sky'>
                          <Upload className='size-3.5' />
                        </span>
                        <span>
                          <span className='block font-semibold'>上传本地图片</span>
                          <span className='xyqp-ctx-sub block'>
                            直接生成图片卡片并放上画布
                          </span>
                        </span>
                      </span>
                    </button>
                    <button
                      type='button'
                      className='xyqp-ctx-item'
                      onClick={() => {
                        setShowAddMenu(false)
                        uploadTargetPosRef.current = null
                        uploadAudioInputRef.current?.click()
                      }}
                    >
                      <span className='xyqp-ctx-left'>
                        <span className='xyqp-ctx-ico sky'>
                          <Music className='size-3.5' />
                        </span>
                        <span>
                          <span className='block font-semibold'>上传本地音频</span>
                          <span className='xyqp-ctx-sub block'>
                            生成音频卡片，可绑到角色或视频
                          </span>
                        </span>
                      </span>
                    </button>
                  </div>
                )}

                {/* Right-Click Context Menu (Stage / Node / Multi-Select / Edge) */}
                {contextMenu && (() => {
                  const vw =
                    typeof window !== 'undefined' ? window.innerWidth : 1280
                  const vh =
                    typeof window !== 'undefined' ? window.innerHeight : 800
                  const menuLeft = Math.max(
                    12,
                    Math.min(contextMenu.clientX, vw - 268)
                  )
                  const menuTop = Math.max(
                    12,
                    Math.min(contextMenu.clientY, vh - 410)
                  )
                  const targetNode =
                    contextMenu.kind === 'node' && contextMenu.nodeId
                      ? activeProject.nodes.find(
                          (n) => n.id === contextMenu.nodeId
                        ) || null
                      : null

                  return (
                    <div
                      role='menu'
                      aria-label='画布右键菜单'
                      className='xyqp-ctx-menu'
                      style={{ left: menuLeft, top: menuTop }}
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                    >
                      {contextMenu.kind === 'stage' && (
                        <>
                          <div className='xyqp-ctx-head'>
                            <span>在此处新建</span>
                            <span className='xyqp-ctx-kbd'>右键画布</span>
                          </div>
                          <button
                            type='button'
                            className='xyqp-ctx-item'
                            onClick={() => {
                              addNode('character', {
                                x: contextMenu.worldX,
                                y: contextMenu.worldY,
                              })
                              setContextMenu(null)
                            }}
                          >
                            <span className='xyqp-ctx-left'>
                              <span className='xyqp-ctx-ico img'>
                                <User className='size-3.5' />
                              </span>
                              <span>新建角色设定卡</span>
                            </span>
                          </button>
                          <button
                            type='button'
                            className='xyqp-ctx-item'
                            onClick={() => {
                              addNode('text', {
                                x: contextMenu.worldX,
                                y: contextMenu.worldY,
                              })
                              setContextMenu(null)
                            }}
                          >
                            <span className='xyqp-ctx-left'>
                              <span className='xyqp-ctx-ico txt'>
                                <FileText className='size-3.5' />
                              </span>
                              <span>新建剧本分镜卡</span>
                            </span>
                          </button>
                          <button
                            type='button'
                            className='xyqp-ctx-item'
                            onClick={() => {
                              addNode('image', {
                                x: contextMenu.worldX,
                                y: contextMenu.worldY,
                              })
                              setContextMenu(null)
                            }}
                          >
                            <span className='xyqp-ctx-left'>
                              <span className='xyqp-ctx-ico img'>
                                <ImageIcon className='size-3.5' />
                              </span>
                              <span>新建 AI 生图卡</span>
                            </span>
                          </button>
                          <button
                            type='button'
                            className='xyqp-ctx-item'
                            onClick={() => {
                              addNode('video', {
                                x: contextMenu.worldX,
                                y: contextMenu.worldY,
                              })
                              setContextMenu(null)
                            }}
                          >
                            <span className='xyqp-ctx-left'>
                              <span className='xyqp-ctx-ico vid'>
                                <Film className='size-3.5' />
                              </span>
                              <span>新建视频生成卡</span>
                            </span>
                          </button>
                          <button
                            type='button'
                            className='xyqp-ctx-item'
                            onClick={() => {
                              addNode('audio', {
                                x: contextMenu.worldX,
                                y: contextMenu.worldY,
                              })
                              setContextMenu(null)
                            }}
                          >
                            <span className='xyqp-ctx-left'>
                              <span className='xyqp-ctx-ico sky'>
                                <Music className='size-3.5' />
                              </span>
                              <span>新建音频配音卡</span>
                            </span>
                          </button>
                          <button
                            type='button'
                            className='xyqp-ctx-item'
                            onClick={() => {
                              addNode('group', {
                                x: contextMenu.worldX,
                                y: contextMenu.worldY,
                              })
                              setContextMenu(null)
                            }}
                          >
                            <span className='xyqp-ctx-left'>
                              <span className='xyqp-ctx-ico grp'>
                                <Box className='size-3.5' />
                              </span>
                              <span>新建分镜分组框</span>
                            </span>
                          </button>
                          <div className='xyqp-ctx-sep' />
                          <button
                            type='button'
                            className='xyqp-ctx-item'
                            onClick={() => {
                              uploadTargetPosRef.current = {
                                x: contextMenu.worldX,
                                y: contextMenu.worldY,
                              }
                              setContextMenu(null)
                              uploadInputRef.current?.click()
                            }}
                          >
                            <span className='xyqp-ctx-left'>
                              <span className='xyqp-ctx-ico sky'>
                                <Upload className='size-3.5' />
                              </span>
                              <span>上传本地图片到此处</span>
                            </span>
                          </button>
                          <button
                            type='button'
                            className='xyqp-ctx-item'
                            onClick={() => {
                              setAssetDrawerOpen(true)
                              setAssetDrawerTab('library')
                              setContextMenu(null)
                            }}
                          >
                            <span className='xyqp-ctx-left'>
                              <span className='xyqp-ctx-ico'>
                                <FolderOpen className='size-3.5' />
                              </span>
                              <span>从资产库插入</span>
                            </span>
                          </button>
                          <div className='xyqp-ctx-sep' />
                          <button
                            type='button'
                            className='xyqp-ctx-item'
                            onClick={() => {
                              handleAutoArrangeNodes()
                              setContextMenu(null)
                            }}
                          >
                            <span className='xyqp-ctx-left'>
                              <span className='xyqp-ctx-ico'>
                                <LayoutGrid className='size-3.5' />
                              </span>
                              <span>一键整理排版</span>
                            </span>
                          </button>
                          <button
                            type='button'
                            className='xyqp-ctx-item'
                            onClick={() => {
                              fitViewToNodes()
                              setContextMenu(null)
                            }}
                          >
                            <span className='xyqp-ctx-left'>
                              <span className='xyqp-ctx-ico'>
                                <Maximize2 className='size-3.5' />
                              </span>
                              <span>居中适配视图</span>
                            </span>
                            <span className='xyqp-ctx-kbd'>Fit</span>
                          </button>
                          <button
                            type='button'
                            className='xyqp-ctx-item'
                            onClick={() => {
                              setZoom(1)
                              setContextMenu(null)
                            }}
                          >
                            <span className='xyqp-ctx-left'>
                              <span className='xyqp-ctx-ico'>
                                <RefreshCw className='size-3.5' />
                              </span>
                              <span>重置缩放 100%</span>
                            </span>
                          </button>
                          <button
                            type='button'
                            className='xyqp-ctx-item'
                            disabled={undoStack.length === 0}
                            onClick={() => {
                              handleUndo()
                              setContextMenu(null)
                            }}
                          >
                            <span className='xyqp-ctx-left'>
                              <span className='xyqp-ctx-ico'>
                                <Undo2 className='size-3.5' />
                              </span>
                              <span>撤销上一步</span>
                            </span>
                            <span className='xyqp-ctx-kbd'>Ctrl+Z</span>
                          </button>
                        </>
                      )}

                      {contextMenu.kind === 'node' &&
                        targetNode &&
                        selectedNodeIds.size >= 2 &&
                        selectedNodeIds.has(targetNode.id) && (
                          <>
                            <div className='xyqp-ctx-head'>
                              <span>已选中 {selectedNodeIds.size} 个画布节点</span>
                            </div>
                            <button
                              type='button'
                              className='xyqp-ctx-item accent'
                              onClick={() => {
                                groupSelectedNodes()
                                setContextMenu(null)
                              }}
                            >
                              <span>将选中卡片打组</span>
                              <span className='xyqp-ctx-kbd'>Ctrl+G</span>
                            </button>
                            <button
                              type='button'
                              className='xyqp-ctx-item'
                              onClick={() => {
                                alignSelectedNodes('horizontal')
                                setContextMenu(null)
                              }}
                            >
                              <span>横向整齐对齐</span>
                            </button>
                            <button
                              type='button'
                              className='xyqp-ctx-item'
                              onClick={() => {
                                alignSelectedNodes('vertical')
                                setContextMenu(null)
                              }}
                            >
                              <span>纵向整齐对齐</span>
                            </button>
                            <button
                              type='button'
                              className='xyqp-ctx-item'
                              onClick={() => {
                                duplicateNodesByIds([...selectedNodeIds])
                                setContextMenu(null)
                              }}
                            >
                              <span>复制所选</span>
                              <span className='xyqp-ctx-kbd'>Ctrl+D</span>
                            </button>
                            <div className='xyqp-ctx-sep' />
                            <button
                              type='button'
                              className='xyqp-ctx-item danger'
                              onClick={() => {
                                deleteNodesByIds(selectedNodeIds)
                                setContextMenu(null)
                              }}
                            >
                              <span>删除全部所选</span>
                              <span className='xyqp-ctx-kbd'>Del</span>
                            </button>
                          </>
                        )}

                      {contextMenu.kind === 'node' &&
                        targetNode &&
                        !(
                          selectedNodeIds.size >= 2 &&
                          selectedNodeIds.has(targetNode.id)
                        ) && (
                          <>
                            <div className='xyqp-ctx-head'>
                              <span className='truncate'>{targetNode.title}</span>
                              <span className='xyqp-ctx-kbd'>
                                {getNodeTypeLabel(targetNode.type, targetNode)}
                              </span>
                            </div>
                            {targetNode.type === 'text' && (
                              <>
                                <button
                                  type='button'
                                  className='xyqp-ctx-item'
                                  onClick={() => {
                                    void handlePolishPromptOnCard(targetNode)
                                    setContextMenu(null)
                                  }}
                                >
                                  <span className='inline-flex items-center gap-2'>
                                    <Wand2 className='size-3.5 text-violet-400' />
                                    AI 润色扩写
                                  </span>
                                </button>
                                <button
                                  type='button'
                                  className='xyqp-ctx-item'
                                  onClick={() => {
                                    spawnConnectedTextToImg(targetNode)
                                    setContextMenu(null)
                                  }}
                                >
                                  <span className='inline-flex items-center gap-2'>
                                    <ImageIcon className='size-3.5 text-sky-400' />
                                    一键生图（连线新建）
                                  </span>
                                </button>
                                <button
                                  type='button'
                                  className='xyqp-ctx-item'
                                  onClick={() => {
                                    void handleSplitScriptThreeShots(targetNode)
                                    setContextMenu(null)
                                  }}
                                >
                                  <span className='inline-flex items-center gap-2'>
                                    <LayoutGrid className='size-3.5 text-emerald-400' />
                                    AI 拆解 3 镜分镜
                                  </span>
                                </button>
                              </>
                            )}
                            {targetNode.type === 'image' && (
                              <>
                                <button
                                  type='button'
                                  className='xyqp-ctx-item'
                                  onClick={() => {
                                    void runSingleNode(targetNode.id)
                                    setContextMenu(null)
                                  }}
                                >
                                  <span className='inline-flex items-center gap-2'>
                                    <Sparkles className='size-3.5 text-sky-400' />
                                    立即生图
                                  </span>
                                </button>
                                <button
                                  type='button'
                                  className='xyqp-ctx-item'
                                  onClick={() => {
                                    spawnConnectedImgToVid(targetNode)
                                    setContextMenu(null)
                                  }}
                                >
                                  <span className='inline-flex items-center gap-2'>
                                    <Film className='size-3.5 text-emerald-400' />
                                    图生视频（连线新建）
                                  </span>
                                </button>
                                <button
                                  type='button'
                                  className='xyqp-ctx-item'
                                  onClick={() => {
                                    void handleReversePrompt(targetNode)
                                    setContextMenu(null)
                                  }}
                                >
                                  <span className='inline-flex items-center gap-2'>
                                    <FileText className='size-3.5' />
                                    提示词反推
                                  </span>
                                </button>
                              </>
                            )}
                            {targetNode.type === 'video' && (
                              <button
                                type='button'
                                className='xyqp-ctx-item'
                                onClick={() => {
                                  void runSingleNode(targetNode.id)
                                  setContextMenu(null)
                                }}
                              >
                                <span className='inline-flex items-center gap-2'>
                                  <Play className='size-3.5 text-emerald-400' />
                                  立即渲染视频
                                </span>
                              </button>
                            )}
                            {targetNode.type === 'group' && (
                              <button
                                type='button'
                                className='xyqp-ctx-item'
                                onClick={() => {
                                  ungroupNode(targetNode.id)
                                  setContextMenu(null)
                                }}
                              >
                                <span>解除编组（保留卡片）</span>
                                <span className='xyqp-ctx-kbd'>Ctrl+Shift+G</span>
                              </button>
                            )}
                            <button
                              type='button'
                              className='xyqp-ctx-item'
                              onClick={() => {
                                duplicateNodesByIds([targetNode.id])
                                setContextMenu(null)
                              }}
                            >
                              <span className='inline-flex items-center gap-2'>
                                <Copy className='size-3.5' />
                                复制节点副本
                              </span>
                            </button>
                            <button
                              type='button'
                              className='xyqp-ctx-item'
                              onClick={() => {
                                setEditingTitleId(targetNode.id)
                                setContextMenu(null)
                              }}
                            >
                              <span>重命名节点</span>
                            </button>
                            {targetNode.type !== 'group' && (
                              <button
                                type='button'
                                className='xyqp-ctx-item'
                                onClick={() => {
                                  setAgentRefIds((prev) =>
                                    prev.includes(targetNode.id)
                                      ? prev
                                      : [...prev, targetNode.id]
                                  )
                                  setAgentColOpen(true)
                                  setContextMenu(null)
                                }}
                              >
                                <span className='inline-flex items-center gap-2'>
                                  <Sparkles className='size-3.5 text-violet-400' />
                                  加入 AI 导演上下文
                                </span>
                              </button>
                            )}
                            <div className='xyqp-ctx-sep' />
                            <button
                              type='button'
                              className='xyqp-ctx-item'
                              onClick={() => {
                                updateProject(
                                  (proj) => ({
                                    ...proj,
                                    edges: proj.edges.filter(
                                      (edge) =>
                                        edge.from !== targetNode.id &&
                                        edge.to !== targetNode.id
                                    ),
                                  }),
                                  true
                                )
                                setContextMenu(null)
                                toast.success('已断开该节点全部连线')
                              }}
                            >
                              <span>断开全部连线</span>
                            </button>
                            <button
                              type='button'
                              className='xyqp-ctx-item danger'
                              onClick={() => {
                                deleteNodesByIds([targetNode.id])
                                setContextMenu(null)
                              }}
                            >
                              <span className='inline-flex items-center gap-2'>
                                <Trash2 className='size-3.5' />
                                删除节点
                              </span>
                              <span className='xyqp-ctx-kbd'>Del</span>
                            </button>
                          </>
                        )}

                      {contextMenu.kind === 'edge' &&
                        contextMenu.edgeId &&
                        (() => {
                          const targetEdgeId = contextMenu.edgeId
                          return (
                            <>
                              <div className='xyqp-ctx-head'>
                                <span>连接线操作</span>
                              </div>
                              <button
                                type='button'
                                className='xyqp-ctx-item danger'
                                onClick={() => {
                                  removeEdge(targetEdgeId)
                                  setContextMenu(null)
                                }}
                              >
                                <span className='inline-flex items-center gap-2'>
                                  <Trash2 className='size-3.5' />
                                  断开此连线
                                </span>
                              </button>
                            </>
                          )
                        })()}
                    </div>
                  )
                })()}

                {/* Bottom-Left Minimap & Minimal Canvas Controls (1:1 ai-hub-studio) */}
                <div
                  className='xyqp-bl-bar flex flex-col items-start gap-2'
                  onMouseDown={(e) => e.stopPropagation()}
                >
                  {showMinimap && (
                    <CanvasMinimap
                      nodes={activeProject.nodes}
                      selectedNodeIds={selectedNodeIds}
                      panX={panX}
                      panY={panY}
                      zoom={zoom}
                      stageWidth={stageSize.width}
                      stageHeight={stageSize.height}
                      onJumpTo={(nx, ny) => {
                        setPanX(nx)
                        setPanY(ny)
                      }}
                    />
                  )}
                  <div className='xyqp-bl-pill'>
                    <button
                      type='button'
                      className='xyqp-cc-ico'
                      onClick={handleUndo}
                      aria-label='撤销 (Ctrl+Z)'
                      title='撤销 (Ctrl+Z)'
                    >
                      <Undo2 className='size-3.5' />
                    </button>
                    <button
                      type='button'
                      className={`xyqp-cc-ico ${hideEdges ? 'active' : ''}`}
                      onClick={() => setHideEdges((v) => !v)}
                      title='隐藏/显示连线'
                    >
                      {hideEdges ? (
                        <EyeOff className='size-3.5' />
                      ) : (
                        <Eye className='size-3.5' />
                      )}
                    </button>
                    <button
                      type='button'
                      className='xyqp-cc-ico'
                      onClick={handleAutoArrangeNodes}
                      title='一键整理画布'
                    >
                      <LayoutGrid className='size-3.5' />
                    </button>
                    <button
                      type='button'
                      className={`xyqp-cc-ico ${snapToGrid ? 'active' : ''}`}
                      onClick={() => {
                        setSnapToGrid((v) => !v)
                        toast.info(
                          !snapToGrid ? '已开启 22px 网格吸附' : '已关闭网格吸附'
                        )
                      }}
                      title='网格吸附'
                    >
                      <Grid3x3 className='size-3.5' />
                    </button>
                    <button
                      type='button'
                      className={`xyqp-cc-ico ${showMinimap ? 'active' : ''}`}
                      onClick={() => setShowMinimap((v) => !v)}
                      title='小地图'
                    >
                      <MapIcon className='size-3.5' />
                    </button>
                    <span className='mx-1 h-3.5 w-px bg-white/15' />
                    <button
                      type='button'
                      className='xyqp-cc-ico'
                      onClick={() =>
                        setZoom((z) =>
                          Number(Math.max(0.35, z - 0.1).toFixed(2))
                        )
                      }
                      title='缩小画布'
                    >
                      <Minus className='size-3' />
                    </button>
                    <span className='min-w-[36px] text-center text-[11px] font-bold tabular-nums'>
                      {Math.round(zoom * 100)}%
                    </span>
                    <button
                      type='button'
                      className='xyqp-cc-ico'
                      onClick={() =>
                        setZoom((z) =>
                          Number(Math.min(1.65, z + 0.1).toFixed(2))
                        )
                      }
                      title='放大画布'
                    >
                      <Plus className='size-3' />
                    </button>
                    <button
                      type='button'
                      className='xyqp-tbtn h-6 px-2 text-[11px]'
                      onClick={() => fitViewToNodes()}
                    >
                      适配
                    </button>
                  </div>
                </div>

                {/* Bottom-Center Xiaoyunque Floating Quick-Create Capsule */}
                <div
                  className='xyqp-bc-dock'
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type='button'
                    className='xyqp-bc-plus'
                    onClick={() => setShowAddMenu((v) => !v)}
                    title='添加画布节点'
                  >
                    <Plus className='size-4' />
                    <span className='xyqp-bc-new'>New</span>
                  </button>
                  <button
                    type='button'
                    className='xyqp-bc-btn'
                    onClick={() => addNode('text')}
                  >
                    <FileText className='size-3.5' />
                    <span>+ 剧本卡</span>
                  </button>
                  <button
                    type='button'
                    className='xyqp-bc-btn'
                    onClick={() => addNode('image')}
                  >
                    <ImageIcon className='size-3.5' />
                    <span>+ 生图卡</span>
                  </button>
                  <button
                    type='button'
                    className='xyqp-bc-btn'
                    onClick={() => addNode('video')}
                  >
                    <Film className='size-3.5' />
                    <span>+ 视频卡</span>
                  </button>
                  <button
                    type='button'
                    className='xyqp-bc-btn'
                    onClick={() => addNode('audio')}
                  >
                    <Music className='size-3.5' />
                    <span>+ 音频</span>
                  </button>
                  <button
                    type='button'
                    className='xyqp-bc-btn'
                    onClick={() => addNode('group')}
                  >
                    <Box className='size-3.5' />
                    <span>+ 分镜组</span>
                  </button>
                  <button
                    type='button'
                    className={`xyqp-bc-btn ${editorTool === 'marquee' ? 'active' : ''}`}
                    onClick={() => {
                      const next =
                        editorTool === 'marquee' ? 'select' : 'marquee'
                      setEditorTool(next)
                      toast.info(
                        next === 'marquee'
                          ? '已切换框选模式：拖动画布可框选多张打组'
                          : '已切回默认模式（按住 Ctrl + 鼠标可随时框选）'
                      )
                    }}
                    title='框选多张打组（Ctrl+鼠标左键框选）'
                  >
                    <SquareDashedMousePointer className='size-3.5' />
                  </button>
                  <button
                    type='button'
                    className={`xyqp-bc-btn ${editorTool === 'pan' ? 'active' : ''}`}
                    onClick={() =>
                      setEditorTool((t) => (t === 'pan' ? 'select' : 'pan'))
                    }
                    title='抓手平移 / 默认选择切换'
                  >
                    {editorTool === 'pan' ? (
                      <Hand className='size-3.5' />
                    ) : (
                      <MousePointer2 className='size-3.5' />
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Col 3: Right Minimal AI Director Agent Column (1:1 ai-hub-studio) */}
          <aside
            className={`xyqp-agent-col ${agentColOpen ? '' : 'collapsed'}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className='xyqp-ag-head'>
              <div className='flex items-center gap-2 text-xs font-bold'>
                <Sparkles className='size-3.5 text-violet-400' />
                <span>AI 导演助手</span>
              </div>
              <div className='flex items-center gap-1'>
                <button
                  type='button'
                  className='xyqp-tbtn h-7 px-2'
                  onClick={() => setAgentMessages([])}
                >
                  新对话
                </button>
                <button
                  type='button'
                  className='xyqp-tbtn h-7 px-1.5'
                  onClick={() => fitViewToNodes()}
                  title='居中适配画布'
                >
                  <Maximize2 className='size-3' />
                </button>
                <button
                  type='button'
                  className='xyqp-tbtn h-7 px-1.5'
                  onClick={() => setAgentColOpen(false)}
                >
                  <X className='size-3.5' />
                </button>
              </div>
            </div>

            <div className='xyqp-ag-body'>
              {agentMessages.length === 0 ? (
                <div className='xyqp-ag-empty'>
                  <div className='xyqp-ag-orb' />
                  <div className='mb-4 text-[15px] font-bold tracking-tight'>
                    让星云助手陪你完成每一次创作
                  </div>
                  <div className='flex w-full flex-col gap-1'>
                    {[
                      {
                        skill: 'drama' as CanvasAgentSkill,
                        label: '从一个想法开始剧本原创',
                        txt: '帮我构思一部 60 秒国风悬疑短剧原创剧本，含人物设定与分场冲突',
                        icon: <FileText className='size-3.5 opacity-70' />,
                      },
                      {
                        skill: 'adapt' as CanvasAgentSkill,
                        label: '输入故事来改编分镜脚本',
                        txt: '请把《寒夜客栈侠客相逢》这个故事改编成节奏紧凑的 4 镜短视频脚本',
                        icon: <Wand2 className='size-3.5 opacity-70' />,
                      },
                      {
                        skill: 'auto' as CanvasAgentSkill,
                        label: '用聊天的方式出剧本、做图、生视频',
                        txt: '帮我策划一条雪夜古风女剑客拔剑短片，含首帧图与动态视频运镜方案',
                        icon: <LayoutGrid className='size-3.5 opacity-70' />,
                      },
                    ].map((starter) => (
                      <button
                        key={starter.label}
                        type='button'
                        onClick={() => {
                          setAgentSkill(starter.skill)
                          void handleSendAgentMessage(starter.txt)
                        }}
                        className='xyqp-ag-starter'
                      >
                        <span className='inline-flex items-center gap-2'>
                          {starter.icon}
                          <span>{starter.label}</span>
                        </span>
                        <ArrowRight className='size-3.5 opacity-45' />
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                agentMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-xl border p-3 text-xs leading-relaxed ${
                      msg.role === 'user'
                        ? 'ml-6 border-violet-500/35 bg-violet-500/12'
                        : 'border-[var(--p-border)] bg-[var(--p-surface)]'
                    }`}
                  >
                    <div className='whitespace-pre-wrap'>{msg.text}</div>
                    {msg.role === 'assistant' && (
                      <div className='mt-2.5 flex flex-wrap gap-1.5 border-t border-white/10 pt-2'>
                        <button
                          type='button'
                          className='rounded-lg bg-white/10 px-2 py-1 text-[11px] font-semibold hover:bg-white/20'
                          onClick={() => {
                            addNode('text', undefined, {
                              title: '导演分镜卡',
                              config: { text: msg.text },
                            })
                            toast.success('已放入画布剧本卡')
                          }}
                        >
                          + 存为画布文本卡
                        </button>
                        <button
                          type='button'
                          className='rounded-lg bg-violet-500/20 px-2 py-1 text-[11px] font-semibold text-violet-300 hover:bg-violet-500/30'
                          onClick={() => handleSpawnPipelineFromAgent(msg.text)}
                        >
                          生成 3 节点全链路
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className='xyqp-ag-foot'>
              {/* 8 Skill Chips Row (1:1 ai-hub-studio) */}
              <div className='xyqp-ag-chips'>
                {CANVAS_AGENT_SKILLS.map((sk) => (
                  <button
                    key={sk.id}
                    type='button'
                    className={`xyqp-ag-chip ${agentSkill === sk.id ? 'active' : ''}`}
                    onClick={() => setAgentSkill(sk.id)}
                  >
                    {sk.label}
                  </button>
                ))}
              </div>

              <div className='xyqp-ag-box'>
                {agentRefIds.length > 0 && (
                  <div className='mb-1.5 flex flex-wrap gap-1'>
                    {agentRefIds.map((rid) => {
                      const refNode = activeProject.nodes.find(
                        (n) => n.id === rid
                      )
                      if (!refNode) return null
                      return (
                        <span
                          key={rid}
                          className='inline-flex items-center gap-1 rounded-full bg-violet-500/15 px-2 py-0.5 text-[10.5px] text-violet-300'
                        >
                          <span>@{refNode.title}</span>
                          <button
                            type='button'
                            onClick={() =>
                              setAgentRefIds((prev) =>
                                prev.filter((id) => id !== rid)
                              )
                            }
                          >
                            ×
                          </button>
                        </span>
                      )
                    })}
                  </div>
                )}

                <textarea
                  rows={2}
                  value={agentInput}
                  onChange={(e) => setAgentInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      void handleSendAgentMessage()
                    }
                  }}
                  placeholder='开始你的创作，用聊天的方式直接出剧本、做图、生视频...'
                  className='w-full resize-none bg-transparent text-xs outline-none'
                />

                {/* Inline Engine Selector when in image/grid/threeview/video skill */}
                {(agentSkill === 'image' ||
                  agentSkill === 'threeview' ||
                  agentSkill === 'grid') && (
                  <div className='mt-1.5 flex gap-1.5'>
                    <select
                      className='xyqp-cc-sel h-6 border border-[var(--p-border)] bg-[var(--p-surface-2)]'
                      value={agentImgModel}
                      onChange={(e) => setAgentImgModel(e.target.value)}
                    >
                      {CANVAS_IMAGE_MODELS.map((m) => (
                        <option key={m.id} value={m.id}>
                          生图模型：{m.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {agentSkill === 'video' && (
                  <div className='mt-1.5 flex gap-1.5'>
                    <select
                      className='xyqp-cc-sel h-6 max-w-[210px] border border-[var(--p-border)] bg-[var(--p-surface-2)]'
                      value={agentVidModel}
                      onChange={(e) => setAgentVidModel(e.target.value)}
                    >
                      {videoModels.map((m) => (
                        <option key={m.id} value={m.id}>
                          视频模型：{m.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className='mt-2 flex items-center justify-between'>
                  <div className='xyqp-ag-model-wrap'>
                    <button
                      type='button'
                      className='xyqp-ag-model-btn'
                      onClick={() => setAgentModelPopOpen((v) => !v)}
                    >
                      <img
                        src={activeAgentModelObj.logo}
                        alt=''
                        className='size-3.5 rounded-sm'
                      />
                      <span>{activeAgentModelObj.name}</span>
                      <ChevronDown className='size-3 opacity-60' />
                    </button>
                    {agentModelPopOpen && (
                      <div
                        className='xyqp-ag-model-pop'
                        style={{ left: 0, right: 'auto' }}
                      >
                        {CANVAS_AGENT_MODELS.map((m) => (
                          <button
                            key={m.id}
                            type='button'
                            className={`xyqp-ag-mopt ${agentModel === m.id ? 'active' : ''}`}
                            onClick={() => {
                              setAgentModel(m.id)
                              setAgentModelPopOpen(false)
                            }}
                          >
                            <div className='flex min-w-0 items-center gap-2'>
                              <img
                                src={m.logo}
                                alt=''
                                className='size-5 rounded'
                              />
                              <div className='min-w-0'>
                                <div className='text-xs font-bold'>{m.name}</div>
                                <div className='truncate text-[10px] opacity-65'>
                                  {m.desc}
                                </div>
                              </div>
                            </div>
                            <span className='text-[10.5px] font-semibold text-sky-400'>
                              {m.tag}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type='button'
                    disabled={agentBusy || !agentInput.trim()}
                    onClick={() => void handleSendAgentMessage()}
                    className={`xyqp-cc-send ${agentInput.trim() ? 'ready' : ''}`}
                  >
                    {agentBusy ? (
                      <Loader2 className='size-3.5 animate-spin' />
                    ) : (
                      <ArrowUp className='size-4' />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
