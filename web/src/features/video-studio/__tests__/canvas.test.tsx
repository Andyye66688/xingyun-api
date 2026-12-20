/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.
*/
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { SidebarProvider } from '@/components/ui/sidebar'
import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'

import {
  buildResolvedPromptAndRefs,
  CANVAS_AGENT_MODELS,
  CANVAS_IMAGE_MODELS,
  CANVAS_PRESET_TEMPLATES,
  createBlankCanvasProject,
  wouldCreateCycle,
} from '../canvas/presets'
import { VideoStudio } from '../index'

const FORBIDDEN_UPSTREAM_NAMES = [
  'fastai',
  'senjix',
  '深极云算',
  '302.ai',
  '优创aigc',
]

beforeEach(() => {
  localStorage.clear()
  useAuthStore.setState((state) => ({
    ...state,
    auth: {
      ...state.auth,
      user: {
        id: 1,
        username: 'tester',
        quota: 100_000_000,
      } as never,
    },
  }))
  vi.spyOn(api, 'get').mockImplementation(async (url) => {
    if (url.startsWith('/api/pricing')) {
      return {
        data: {
          success: true,
          data: [
            {
              id: 2,
              model_name: 'seedance-2.5',
              quota_type: 1,
              model_ratio: 1,
              completion_ratio: 1,
              model_price: 0.69,
              enable_groups: ['default'],
            },
            {
              id: 3,
              model_name: 'seedance-2.6',
              quota_type: 1,
              model_ratio: 1,
              completion_ratio: 1,
              model_price: 0.49,
              enable_groups: ['default'],
            },
          ],
        },
      }
    }
    if (url.startsWith('/api/perf-metrics/summary')) {
      return { data: { success: true, data: { models: [] } } }
    }
    if (url.startsWith('/api/user/models')) {
      return {
        data: {
          success: true,
          data: ['seedance-2.5', 'seedance-2.6', 'seedream-5.5'],
        },
      }
    }
    return { data: { success: true, data: { items: [] } } }
  })
})

async function renderStudio() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const rootRoute = createRootRoute({
    component: () => (
      <SidebarProvider>
        <VideoStudio />
      </SidebarProvider>
    ),
  })
  const router = createRouter({
    routeTree: rootRoute,
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  await router.load()
  return render(
    <QueryClientProvider client={qc}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  )
}

describe('Video Studio Infinite Canvas helpers & UI', () => {
  it('resolves connected upstream scripts, @tags, and reference images without cycles', () => {
    const project = createBlankCanvasProject('单元测试画布')
    const [txtNode, imgNode, vidNode] = project.nodes
    imgNode.output = {
      type: 'image',
      url: '/studio-assets/showcase/hf-wuxia.jpg',
      prompt: 'test',
    }
    imgNode.config.override_prompt = '使用 @剧本1 主视觉构图'

    const resolvedImg = buildResolvedPromptAndRefs(
      imgNode,
      project.nodes,
      project.edges
    )
    expect(resolvedImg.upstreamTexts.length).toBe(1)
    expect(resolvedImg.prompt).toContain('@剧本1')

    const resolvedVid = buildResolvedPromptAndRefs(
      vidNode,
      project.nodes,
      project.edges
    )
    expect(resolvedVid.referenceImages).toEqual([
      '/studio-assets/showcase/hf-wuxia.jpg',
    ])

    expect(wouldCreateCycle(vidNode.id, txtNode.id, project.edges)).toBe(true)
    expect(wouldCreateCycle(txtNode.id, vidNode.id, project.edges)).toBe(false)
  })

  it('contains zero upstream platform names across canvas presets and models', () => {
    const haystack = [
      ...CANVAS_PRESET_TEMPLATES.map((t) =>
        JSON.stringify(t.createProject())
      ),
      JSON.stringify(CANVAS_IMAGE_MODELS),
      JSON.stringify(CANVAS_AGENT_MODELS),
    ]
      .join(' ')
      .toLowerCase()

    for (const forbidden of FORBIDDEN_UPSTREAM_NAMES) {
      expect(haystack).not.toContain(forbidden)
    }
  })

  it('launches directly in fullscreen canvas, supports templates, drag, zoom, wiring, undo, and clean exit', async () => {
    const user = userEvent.setup()
    const { container } = await renderStudio()

    const canvasTab = await screen.findByRole('button', { name: /无限画布/i })
    await user.click(canvasTab)

    // Verify true fullscreen container active by default
    await waitFor(() => {
      const fullscreenWrapper = container.querySelector('.fixed.inset-0.z-50')
      expect(fullscreenWrapper).toBeTruthy()
      expect(screen.getByText('AI 导演助手')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /返回工作台/i })).toBeInTheDocument()
    })

    // Verify real account balance badge (¥200 or similar, not unit price ¥0.69)
    expect(screen.queryByText(/账户 ¥0\.69/)).not.toBeInTheDocument()

    // Open project & templates dropdown and switch to Blank preset
    const templateTrigger = screen.getByRole('button', {
      name: /国风短剧《竹林剑影》全链路工作流/i,
    })
    await user.click(templateTrigger)
    const blankBtn = await screen.findByRole('button', { name: /\+ 新建空白/i })
    await user.click(blankBtn)

    await waitFor(() => {
      expect(screen.getAllByText(/自由无限画布/i).length).toBeGreaterThan(0)
    })

    // Add node + Undo stability
    await user.click(screen.getByRole('button', { name: /\+ 剧本卡/i }))
    await waitFor(() => {
      expect(screen.getAllByText(/分镜剧本 #02/i).length).toBeGreaterThan(0)
    })
    await user.click(screen.getByRole('button', { name: /撤销/i }))
    await waitFor(() => {
      expect(screen.queryByText(/分镜剧本 #02/i)).not.toBeInTheDocument()
    })

    // Stress drag a node header, zoom stage, and click-to-wire between ports
    const stageEl = container.querySelector('.xyqp-stage') as HTMLElement
    expect(stageEl).toBeTruthy()
    fireEvent.wheel(stageEl, { deltaY: -120, clientX: 400, clientY: 300 })
    fireEvent.wheel(stageEl, { deltaY: 120, clientX: 400, clientY: 300 })
    fireEvent.mouseDown(stageEl, { button: 0, clientX: 200, clientY: 200 })
    fireEvent.mouseMove(window, { clientX: 260, clientY: 240 })
    fireEvent.mouseUp(window)

    // Wire 镜头剧本 #01 -> AI 成片输出 via click-to-wire
    const rightPort = screen.getByRole('button', {
      name: /从右侧连线输出 镜头剧本 #01/i,
    })
    fireEvent.mouseDown(rightPort, { button: 0, clientX: 100, clientY: 100 })
    fireEvent.mouseUp(window, { clientX: 100, clientY: 100 })
    await waitFor(() => {
      expect(
        screen.getByText(/请点击目标卡片完成连线/i)
      ).toBeInTheDocument()
    })
    const vidTitle = screen.getAllByText('AI 成片输出')[0]
    await user.click(vidTitle)
    await waitFor(() => {
      expect(
        screen.queryByText(/请点击目标卡片完成连线/i)
      ).not.toBeInTheDocument()
    })

    // Test blank-canvas right-click context menu creates node at pointer
    fireEvent.contextMenu(stageEl, { clientX: 520, clientY: 320 })
    const ctxMenu = await screen.findByRole('menu', { name: '画布右键菜单' })
    expect(ctxMenu).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /新建视频生成卡/i }))
    await waitFor(() => {
      expect(screen.queryByRole('menu', { name: '画布右键菜单' })).not.toBeInTheDocument()
    })

    // Test node right-click menu (copy / disconnect / delete)
    const scriptNodeEl = stageEl.querySelector('.xyqp-node') as HTMLElement
    expect(scriptNodeEl).toBeTruthy()
    fireEvent.contextMenu(scriptNodeEl, { clientX: 300, clientY: 220 })
    expect(await screen.findByRole('menu', { name: '画布右键菜单' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /复制节点副本/i })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'Escape' })

    // Verify Minimap & add audio node + DAG arrange
    expect(container.querySelector('.xyqp-minimap')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: /\+ 音频/i }))
    await waitFor(() => {
      expect(screen.getAllByText(/音频配音 #01/i).length).toBeGreaterThan(0)
    })

    // Multi-select via Ctrl+A -> Group Ctrl+G
    fireEvent.keyDown(window, { key: 'a', ctrlKey: true })
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /打组 Ctrl\+G/i })).toBeInTheDocument()
    })
    await user.click(screen.getByRole('button', { name: /打组 Ctrl\+G/i }))
    await waitFor(() => {
      expect(screen.getAllByText(/分镜分组 1/i).length).toBeGreaterThan(0)
    })

    // Switch to Creation Square Hub (画布广场) and return back to canvas editor
    await user.click(screen.getByRole('button', { name: /画布广场/i }))
    await waitFor(() => {
      expect(screen.getAllByText(/创作广场/i).length).toBeGreaterThan(0)
      expect(screen.getByRole('button', { name: /返回自由画布/i })).toBeInTheDocument()
    })
    await user.click(screen.getByRole('button', { name: /返回自由画布/i }))
    await waitFor(() => {
      expect(screen.getByText('AI 导演助手')).toBeInTheDocument()
    })

    // Press Escape safely and verify node list view & clean exit back to Video Studio
    fireEvent.keyDown(window, { key: 'Escape' })
    await user.click(screen.getByRole('button', { name: /分镜列表/i }))
    await waitFor(() => {
      expect(
        screen.getAllByRole('button', { name: /在画布定位/i }).length
      ).toBeGreaterThan(0)
    })

    // Exit back to Video Studio main view cleanly
    await user.click(screen.getByRole('button', { name: /返回工作台/i }))
    await waitFor(() => {
      expect(container.querySelector('.fixed.inset-0.z-50')).toBeNull()
      expect(screen.getByText('AI 视频导演台')).toBeInTheDocument()
    })
  })
})
