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
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Gamepad2,
  Home,
  Image as ImageIcon,
  Info,
  LayoutDashboard,
  Store,
  Video,
} from 'lucide-react'

import { useStatus } from '@/hooks/use-status'
import { useIsSidebarModuleVisible } from '@/hooks/use-sidebar-config'
import { parseHeaderNavModulesFromStatus } from '@/lib/nav-modules'
import { useAuthStore } from '@/stores/auth-store'

export type TopNavLink = {
  title: string
  href: string
  icon?: React.ElementType
  disabled?: boolean
  requiresAuth?: boolean
  external?: boolean
}

/**
 * Generate top navigation links based on HeaderNavModules configuration from backend /api/status
 * Backend format example (stringified JSON):
 * {
 *   home: true,
 *   console: true,
 *   pricing: { enabled: true, requireAuth: false },
 *   rankings: { enabled: true, requireAuth: false },
 *   docs: true,
 *   about: true
 * }
 */
export function useTopNavLinks(): TopNavLink[] {
  const { t } = useTranslation()
  const { status } = useStatus()
  const { auth } = useAuthStore()

  const showPlayground = useIsSidebarModuleVisible('/playground')
  const showImageStudio = useIsSidebarModuleVisible('/image-studio')
  const showVideoStudio = useIsSidebarModuleVisible('/video-studio')

  // Parse HeaderNavModules
  const modules = useMemo(() => {
    return parseHeaderNavModulesFromStatus(
      status as Record<string, unknown> | null
    )
  }, [status])

  const isAuthed = !!auth?.user

  const links: TopNavLink[] = []

  // Home
  if (modules?.home !== false) {
    links.push({ title: t('Home'), href: '/', icon: Home })
  }

  // Console -> /dashboard (new console path)
  if (modules?.console !== false) {
    links.push({ title: t('Console'), href: '/dashboard', icon: LayoutDashboard })
  }

  // Studio workspaces — moved here from the left sidebar so they're
  // reachable from the main top nav instead of being buried in a
  // collapsible rail item.
  if (showPlayground) {
    links.push({ title: t('Playground'), href: '/playground', icon: Gamepad2 })
  }
  if (showImageStudio) {
    links.push({
      title: t('AI Image Studio'),
      href: '/image-studio',
      icon: ImageIcon,
    })
  }
  if (showVideoStudio) {
    links.push({
      title: t('AI Video Studio'),
      href: '/video-studio',
      icon: Video,
    })
  }

  // Pricing
  const pricing = modules?.pricing
  if (pricing && typeof pricing === 'object' && pricing.enabled) {
    const requiresAuth = pricing.requireAuth && !isAuthed
    links.push({
      title: t('Model Square'),
      href: '/pricing',
      requiresAuth,
      icon: Store,
    })
  }

  // About
  if (modules?.about !== false) {
    links.push({ title: t('About'), href: '/about', icon: Info })
  }

  return links
}
