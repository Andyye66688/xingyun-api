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
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { SidebarProvider } from '@/components/ui/sidebar'
import { api } from '@/lib/api'

import { VideoStudio } from '../index'

beforeEach(() => {
  localStorage.clear()
  vi.spyOn(api, 'get').mockImplementation(async (url) => {
    if (url.startsWith('/api/pricing')) {
      return {
        data: {
          success: true,
          data: [
            {
              id: 2,
              model_name: 'hseedance-2.5-pro-time',
              quota_type: 1,
              model_ratio: 1,
              completion_ratio: 1,
              model_price: 1.6,
              billing_mode: 'tiered_expr',
              billing_expr:
                'u("resolution") == "480p" ? tier("480p", u("seconds") * 0.82) : u("resolution") == "720p" ? tier("720p", u("seconds") * 1.6) : u("resolution") == "1080p" ? tier("1080p", u("seconds") * 3.49) : u("resolution") == "2k" ? tier("2k", u("seconds") * 8.6) : tier("4k", u("seconds") * 9.46)',
              enable_groups: ['default'],
            },
            {
              id: 3,
              model_name: 'seedance-2.5-per-call',
              quota_type: 1,
              model_ratio: 1,
              completion_ratio: 1,
              model_price: 0.25,
              enable_groups: ['default'],
            },
            {
              id: 4,
              model_name: 'seedance-2.5',
              quota_type: 1,
              model_ratio: 1,
              completion_ratio: 1,
              model_price: 0.54,
              billing_mode: 'tiered_expr',
              billing_expr:
                'u("resolution") == "480p" ? tier("480p", u("seconds") * 0.34) : u("resolution") == "720p" ? tier("720p", u("seconds") * 0.54) : u("resolution") == "1080p" ? tier("1080p", u("seconds") * 2.03) : tier("4k", u("seconds") * 2.97)',
              enable_groups: ['default'],
            },
            {
              id: 5,
              model_name: 'seedance-2.5-pro-token',
              quota_type: 0,
              model_ratio: 42.525,
              completion_ratio: 1,
              model_price: 0,
              enable_groups: ['default'],
            },
          ],
        },
      }
    }
    if (url.startsWith('/api/perf-metrics/summary')) {
      return {
        data: {
          success: true,
          data: {
            models: [
              {
                model_name: 'seedance-2.5',
                avg_latency_ms: 48_000,
                success_rate: 99.1,
                avg_tps: 0,
              },
              {
                model_name: 'hseedance-2.5-pro-time',
                avg_latency_ms: 62_000,
                success_rate: 96.4,
                avg_tps: 0,
              },
              {
                model_name: 'seedance-2.5-per-call',
                avg_latency_ms: 95_000,
                success_rate: 92.0,
                avg_tps: 0,
              },
              {
                model_name: 'seedance-2.5-pro-token',
                avg_latency_ms: 42_000,
                success_rate: 98.5,
                avg_tps: 0,
              },
            ],
          },
        },
      }
    }
    if (url.startsWith('/api/token/')) {
      return {
        data: {
          success: true,
          data: {
            items: [
              {
                id: 2,
                name: 'Platform Studio',
                key: 'efgh',
                status: 1,
                remain_quota: 0,
                unlimited_quota: true,
              },
            ],
          },
        },
      }
    }
    return {
      data: {
        success: true,
        data: [
          'seedance-2.5-special',
          'seedance-2.5-per-call',
          'seedance-2.5',
          'seedance-2.5-flash-official',
          'sora-2',
          'veo-3',
        ],
      },
    }
  })
  vi.spyOn(api, 'post').mockResolvedValue({
    data: { success: true, data: { key: 'sk-test-video-key' } },
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

async function renderVideoStudio() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const router = createRouter({
    routeTree: createRootRoute({ component: VideoStudio }),
    history: createMemoryHistory({ initialEntries: ['/video-studio'] }),
  })
  await router.load()
  return render(
    <QueryClientProvider client={client}>
      <SidebarProvider>
        <RouterProvider router={router} />
      </SidebarProvider>
    </QueryClientProvider>
  )
}

describe('AI Video Studio', () => {
  it('separates billing tiers cleanly, provides strategy routing & channel lock dialog, and renders top mode tabs', async () => {
    const user = userEvent.setup()
    await renderVideoStudio()
    expect(await screen.findByText('AI Video Studio')).toBeInTheDocument()
    const modelBtn = screen.getByRole('button', { name: 'Model' })
    expect(modelBtn).toHaveTextContent('Seedance 2.5 · 按秒')
    expect(
      screen.getByRole('button', { name: /稳定优先 · seedance-2\.5/i })
    ).toBeInTheDocument()
    expect(await screen.findByText('$2.7')).toBeInTheDocument()

    // Top mode tabs include all 4 modes directly on dock
    const modeTabs = screen.getByRole('tablist', { name: '生成模式' })
    expect(modeTabs).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: '文生视频' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: '图生视频' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: '首尾帧' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: '全能参考' })).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: '首尾帧' }))
    expect(screen.getByText('上传首帧图片')).toBeInTheDocument()
    expect(screen.getByText('上传尾帧图片')).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: '全能参考' }))
    expect(screen.getByText('添加参考素材（支持多图）')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: '文生视频' }))

    // Open model dropdown: distinct billing tiers & NO raw 平台渠道已启用模型 section
    await user.click(modelBtn)
    expect(screen.queryByText('平台渠道已启用模型')).not.toBeInTheDocument()
    expect(screen.getByText('Seedance 2.5 · 特价按次')).toBeInTheDocument()
    expect(screen.getByText('Seedance 2.5')).toBeInTheDocument()
    expect(screen.getByText('Seedance 2.5 Flash')).toBeInTheDocument()
    expect(screen.getByText('Seedance 2.6 · 按秒')).toBeInTheDocument()
    expect(screen.getByText('Seedance 2.6 Flash · 按秒')).toBeInTheDocument()
    expect(screen.getByText('Seedance 2.6 Flash · 特价按次')).toBeInTheDocument()
    expect(screen.getByText('Seedance 2.0 · 特价按次')).toBeInTheDocument()
    expect(screen.getByText('Seedance 2.0 · 按Token')).toBeInTheDocument()
    expect(screen.getByText('Seedance 2.0 Fast')).toBeInTheDocument()
    expect(screen.getByText('Seedance 2.0 Mini')).toBeInTheDocument()
    expect(screen.queryByText('seedance-2.5-special')).not.toBeInTheDocument()

    // Switch to 按次 tier shows special amber notice
    await user.click(screen.getByText('Seedance 2.5 · 特价按次'))
    expect(screen.getByText(/当前为特价按次档/)).toBeInTheDocument()

    // Switch back to Seedance 2.5 · 按秒 & open 渠道策略 modal
    await user.click(modelBtn)
    const tierOptions = screen.getAllByText('Seedance 2.5 · 按秒')
    await user.click(tierOptions.at(-1) as HTMLElement)
    await user.click(
      screen.getByRole('button', { name: /稳定优先 · seedance-2\.5/i })
    )
    expect(await screen.findByText('选择渠道')).toBeInTheDocument()
    const dialogEl = screen.getByRole('dialog')
    expect(dialogEl).toHaveClass('fixed')
    expect(dialogEl).toHaveClass('sm:max-w-3xl')
    expect(dialogEl).not.toHaveClass('relative')
    expect(screen.getByText('锁定渠道（可选）')).toBeInTheDocument()
    expect(screen.getByText('99.1%')).toBeInTheDocument()
    expect(screen.getByText('hseedance-2.5-pro-time')).toBeInTheDocument()

    // Selecting 质量优先 strategy switches active channel to hseedance-2.5-pro-time ($8 @ 5s)
    await user.click(screen.getByRole('radio', { name: /质量优先/i }))
    expect(await screen.findByText('$8')).toBeInTheDocument()
  })

  it('locks a specific channel in strategy modal and submits that exact model ID', async () => {
    const user = userEvent.setup()
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          id: 'vid-task-999',
          status: 'completed',
          progress: 100,
          video_url: 'https://example.com/demo.mp4',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    )

    await renderVideoStudio()

    // Switch to Seedance 2.5 tier
    await user.click(await screen.findByRole('button', { name: 'Model' }))
    await user.click(screen.getByText('Seedance 2.5'))

    // Open strategy modal & manually lock seedance-2.5-pro-token
    await user.click(screen.getByRole('button', { name: /稳定优先/i }))
    const pickButtons = screen.getAllByRole('button', { name: '选' })
    await user.click(pickButtons[0])
    expect(
      screen.getByRole('button', { name: /锁定 · seedance-2\.5-pro-token/i })
    ).toBeInTheDocument()

    await user.type(
      screen.getByPlaceholderText(
        'Describe subject action, camera tracking, lighting, and atmosphere...'
      ),
      'Orbit around orbital glass hub'
    )
    await user.click(screen.getByRole('button', { name: /生成视频/i }))

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        '/v1/video/generations',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            Authorization: 'Bearer sk-test-video-key',
          }),
        })
      )
    })
    const sentBody = JSON.parse(
      String(fetchSpy.mock.calls[0]?.[1]?.body ?? '{}')
    )
    expect(sentBody.model).toBe('seedance-2.5-pro-token')
    expect(
      await screen.findByText('Orbit around orbital glass hub', {
        selector: 'p',
      })
    ).toBeInTheDocument()
    const vid = document.querySelector('video')
    expect(vid).toHaveAttribute('src', 'https://example.com/demo.mp4#t=0.1')

    // Click Play button on completed card -> opens Cinema Video Lightbox player
    await user.click(screen.getByRole('button', { name: '播放成片' }))
    const lightboxDialog = await screen.findByRole('dialog')
    expect(lightboxDialog).toBeInTheDocument()
    const lightboxVideo = lightboxDialog.querySelector('video')
    expect(lightboxVideo).toHaveAttribute('src', 'https://example.com/demo.mp4')
    expect(
      screen.getByRole('button', { name: /下载成片 MP4/i })
    ).toBeInTheDocument()
  })

  it('dynamically updates estimated price when duration or resolution changes on per-second models', async () => {
    const user = userEvent.setup()
    await renderVideoStudio()

    // Default Seedance 2.5 · 按秒 -> seedance-2.5 @ 5s 720p = $2.7
    expect(await screen.findByText('$2.7')).toBeInTheDocument()

    // Change duration to 30s -> 30 * 0.54 = $16.2
    await user.click(screen.getByText('5秒'))
    await user.click(screen.getByRole('button', { name: '30s' }))
    expect(await screen.findByText('$16.2')).toBeInTheDocument()

    // Change resolution to 4K -> 30 * 2.97 = $89.1
    await user.click(screen.getByText('720p 高清'))
    await user.click(screen.getByText('4K 影院'))
    expect(await screen.findByText('$89.1')).toBeInTheDocument()
  })

  it('never leaks upstream provider platform names in model tiers or channel remarks', async () => {
    const { VIDEO_TIER_MODELS, getChannelRemarks } = await import(
      '../model-tiers'
    )
    const forbidden = /fastai|senjix|深极|302\.ai/i
    for (const tier of VIDEO_TIER_MODELS) {
      expect(`${tier.name} ${tier.desc}`).not.toMatch(forbidden)
      for (const ch of tier.channels) {
        const remarks = getChannelRemarks(ch, {})
        expect(remarks.upstream).not.toMatch(forbidden)
        expect(remarks.badges.join(' ')).not.toMatch(forbidden)
      }
    }
  })
})
