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
import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Logo } from '@/assets/logo'
import { AuthLayout } from '@/features/auth/auth-layout'
import { STATUS_QUERY_KEY } from '@/lib/status-query'

import { Features } from '../components/sections/features'
import { Hero } from '../components/sections/hero'
import { HowItWorks } from '../components/sections/how-it-works'
import { Stats } from '../components/sections/stats'

class IntersectionObserverMock {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', IntersectionObserverMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

async function renderWithProviders(node: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  client.setQueryData(STATUS_QUERY_KEY, {})
  const router = createRouter({
    routeTree: createRootRoute({ component: () => node }),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  await router.load()
  return render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  )
}

describe('customized home & auth UI layout', () => {
  it('renders custom interlocking ribbon Logo with New API title', () => {
    render(<Logo />)
    const svg = document.querySelector('#newapi-logo')
    expect(svg).not.toBeNull()
    expect(svg?.querySelector('title')).toHaveTextContent('New API')
    expect(svg?.querySelectorAll('path').length).toBeGreaterThanOrEqual(4)
  })

  it('renders unauthenticated Hero CTAs, cinema search, studios, and supported apps', async () => {
    await renderWithProviders(<Hero isAuthenticated={false} />)
    const getStarted = await screen.findByRole('button', {
      name: /Get Started/i,
    })
    expect(getStarted).toHaveAttribute('href', '/sign-up')
    expect(
      screen.getByRole('button', { name: /View Pricing/i })
    ).toHaveAttribute('href', '/pricing')
    expect(screen.getByText('Cherry Studio')).toBeInTheDocument()
    expect(screen.getByText('CC Switch')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Search model' })).toBeInTheDocument()
    expect(screen.getByText('AI Image Studio')).toBeInTheDocument()
    expect(screen.getByText('AI Video Studio')).toBeInTheDocument()
  })

  it('renders authenticated Hero CTA pointing to Dashboard', async () => {
    await renderWithProviders(<Hero isAuthenticated />)
    const dashboardBtn = await screen.findByRole('button', {
      name: /Go to Dashboard/i,
    })
    expect(dashboardBtn).toHaveAttribute('href', '/dashboard')
    expect(
      screen.queryByRole('button', { name: /Get Started/i })
    ).not.toBeInTheDocument()
  })

  it('renders Stats metric cards, Features bento cards, and HowItWorks step cards', async () => {
    await renderWithProviders(
      <>
        <Stats />
        <Features />
        <HowItWorks />
      </>
    )
    expect(
      screen.getByText('upstream services integrated')
    ).toBeInTheDocument()
    expect(screen.getByText('Lightning Fast')).toBeInTheDocument()
    expect(screen.getByText('Three steps to get started')).toBeInTheDocument()
    expect(screen.getAllByText('01').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('02').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('03').length).toBeGreaterThanOrEqual(1)
  })

  it('renders AuthLayout split showcase highlights alongside child form content', async () => {
    await renderWithProviders(
      <AuthLayout>
        <form aria-label='Sign in form'>
          <button type='submit'>Continue</button>
        </form>
      </AuthLayout>
    )
    expect(
      await screen.findByRole('form', { name: 'Sign in form' })
    ).toBeInTheDocument()
    expect(screen.getByTestId('auth-spotlight-stage')).toBeInTheDocument()
    expect(screen.getByText('返回首页')).toBeInTheDocument()
    expect(screen.getByText('AI 生图')).toBeInTheDocument()
    expect(screen.getByText('AI 视频')).toBeInTheDocument()
    expect(screen.getByText('API 密钥')).toBeInTheDocument()
    expect(screen.queryByText('平台免密钥直连')).not.toBeInTheDocument()
  })
})
