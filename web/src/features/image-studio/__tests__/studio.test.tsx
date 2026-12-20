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

import { ImageStudio } from '../index'

beforeEach(() => {
  localStorage.clear()
  let createdToken = false
  vi.spyOn(api, 'get').mockImplementation(async (url) => {
    if (url.startsWith('/api/pricing')) {
      return {
        data: {
          success: true,
          data: [
            {
              id: 1,
              model_name: 'seedream-5.5',
              quota_type: 1,
              model_ratio: 1,
              completion_ratio: 1,
              model_price: 0.04,
              enable_groups: ['default'],
            },
          ],
        },
      }
    }
    if (url.startsWith('/api/token/')) {
      return {
        data: {
          success: true,
          data: {
            items: createdToken
              ? [
                  {
                    id: 101,
                    name: 'Platform Studio',
                    key: 'abcd',
                    status: 1,
                    remain_quota: 0,
                    unlimited_quota: true,
                  },
                ]
              : [],
          },
        },
      }
    }
    if (url.startsWith('/api/user/self')) {
      return { data: { success: true, data: { quota: 5000000 } } }
    }
    return {
      data: {
        success: true,
        data: [
          'gpt-image-1',
          'dall-e-3',
          'MiniMax H3',
          'happywan',
          'seedance-2.5',
        ],
      },
    }
  })

  vi.spyOn(api, 'post').mockImplementation(async (url) => {
    if (url === '/api/token/') {
      createdToken = true
      return { data: { success: true, data: { id: 101 } } }
    }
    return {
      data: { success: true, data: { key: 'sk-platform-auto-key' } },
    }
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

async function renderImageStudio() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const router = createRouter({
    routeTree: createRootRoute({ component: ImageStudio }),
    history: createMemoryHistory({ initialEntries: ['/image-studio'] }),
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

describe('AI Image Studio', () => {
  it('renders platform pricing estimate, curated showcase gallery, and sample remix without key prompt', async () => {
    const user = userEvent.setup()
    await renderImageStudio()
    expect(await screen.findByText('AI Image Studio')).toBeInTheDocument()
    expect(screen.getByText('Seedream 5.5')).toBeInTheDocument()
    expect(screen.queryByText('选择令牌')).not.toBeInTheDocument()
    expect(await screen.findByText('$0.04 / 次')).toBeInTheDocument()

    await user.click(screen.getByText('Seedream 5.5'))
    expect(screen.getByText('Nano Banana 3')).toBeInTheDocument()
    expect(screen.getAllByText('GPT-Image 2.6').length).toBeGreaterThanOrEqual(
      1
    )
    expect(screen.getAllByText('Midjourney V9').length).toBeGreaterThanOrEqual(
      1
    )

    await user.click(screen.getByText('液态铬银先锋高定肖像'))
    expect(
      screen.getByPlaceholderText(
        'Describe subject, lighting, camera lens, and composition...'
      )
    ).toHaveValue(
      '先锋高定时尚杂志人像，东亚模特身着雕塑感液态铬银肩甲与垂坠黑丝绸，暗黑棚拍强烈轮廓光，哈苏中画幅胶片颗粒'
    )
  })

  it('auto-provisions platform execution key on submit and renders generated image', async () => {
    const user = userEvent.setup()
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          data: [
            {
              url: 'https://example.com/generated-image.png',
              revised_prompt: 'A refined futuristic glass studio',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    )

    await renderImageStudio()

    await user.type(
      screen.getByPlaceholderText(
        'Describe subject, lighting, camera lens, and composition...'
      ),
      'A sleek glass studio'
    )
    await user.click(screen.getByRole('button', { name: /立即生成图像/i }))

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        '/v1/images/generations',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            Authorization: 'Bearer sk-platform-auto-key',
          }),
        })
      )
    })

    const images = await screen.findAllByAltText('A sleek glass studio')
    expect(images.length).toBeGreaterThanOrEqual(1)
    expect(images[0]).toHaveAttribute(
      'src',
      'https://example.com/generated-image.png'
    )

    // Default model (seedream-5.5) automatically routes to 人工精制交付 and sends X-Studio-Manual: 1
    expect(screen.getByText(/通道：人工精制交付/i)).toBeInTheDocument()
    const firstHeaders = fetchSpy.mock.calls[0]?.[1]?.headers as Record<
      string,
      string
    >
    expect(firstHeaders['X-Studio-Manual']).toBe('1')

    // All featured models remain visible; switching to Nano Banana 3 automatically uses API channel without X-Studio-Manual
    await user.click(screen.getByRole('button', { name: 'Model' }))
    expect(screen.getAllByText(/Google 新一代 Nano Banana 3/i).length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Midjourney V9').length).toBeGreaterThanOrEqual(
      1
    )
    await user.click(screen.getByText('Nano Banana 3'))
    expect(screen.getByText(/通道：AI API 直出/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /立即生成图像/i }))
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(2)
    })
    const secondHeaders = fetchSpy.mock.calls[1]?.[1]?.headers as Record<
      string,
      string
    >
    expect(secondHeaders['X-Studio-Manual']).toBeUndefined()

    // Switching to GPT-Image / Midjourney automatically routes back to 人工精制交付
    await user.click(screen.getByRole('button', { name: 'Model' }))
    await user.click(screen.getAllByText('GPT-Image 2.6')[0])
    expect(screen.getByText(/通道：人工精制交付/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /立即生成图像/i }))
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenLastCalledWith(
        '/v1/images/generations',
        expect.objectContaining({
          headers: expect.objectContaining({
            'X-Studio-Manual': '1',
          }),
        })
      )
    })
  })

  it('excludes video models from image dropdown and uses official Seedream resolutions', async () => {
    const user = userEvent.setup()
    await renderImageStudio()

    await user.click(screen.getByRole('button', { name: 'Model' }))
    expect(screen.queryByText('平台渠道已启用模型')).not.toBeInTheDocument()
    expect(screen.queryByText('MiniMax H3')).not.toBeInTheDocument()
    expect(screen.queryByText('happywan')).not.toBeInTheDocument()
    expect(screen.queryByText('seedance-2.5')).not.toBeInTheDocument()
    await user.click(screen.getAllByText('GPT-Image 2.6')[0])
    await user.click(screen.getByText('High 精细'))
    expect(screen.getByText('Auto 自动')).toBeInTheDocument()

    await user.click(screen.getAllByText('GPT-Image 2.6')[0])
    await user.click(screen.getByText('Seedream 5.5'))
    await user.click(screen.getByText('2K 超清'))
    expect(screen.getByText('4K 原生超清')).toBeInTheDocument()

    // Selecting Midjourney V9 displays official 1 组 (4张) instead of 1 张
    await user.click(screen.getByText('Seedream 5.5'))
    await user.click(screen.getAllByText('Midjourney V9')[0])
    expect(screen.getByText('1 组 (4张)')).toBeInTheDocument()
  })
})
