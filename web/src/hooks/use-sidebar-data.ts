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
import {
  Analytics02Icon,
  CheckListIcon,
  CpuChargeIcon,
  CreditCardIcon,
  CubeIcon,
  DashboardBrowsingIcon,
  File02Icon,
  GitBranchIcon,
  Key01Icon,
  LockKeyIcon,
  PuzzleIcon,
  Route02Icon,
  Settings02Icon,
  Shield01Icon,
  Ticket02Icon,
  UserCircleIcon,
  UserGroupIcon,
  Wallet01Icon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import { createElement } from 'react'
import { useTranslation } from 'react-i18next'

import type { SidebarBadges, SidebarData } from '@/components/layout/types'
import { ROLE } from '@/lib/roles'

function createSidebarIcon(icon: IconSvgElement) {
  return function SidebarHugeIcon(props: { className?: string }) {
    return createElement(HugeiconsIcon, {
      icon,
      strokeWidth: 1.8,
      className: props.className,
    })
  }
}

const OverviewIcon = createSidebarIcon(DashboardBrowsingIcon)
const DashboardIcon = createSidebarIcon(Analytics02Icon)
const ApiKeysIcon = createSidebarIcon(Key01Icon)
const UsageLogsIcon = createSidebarIcon(File02Icon)
const AuditLogsIcon = createSidebarIcon(Shield01Icon)
const TaskLogsIcon = createSidebarIcon(CheckListIcon)
const WalletIcon = createSidebarIcon(Wallet01Icon)
const ProfileIcon = createSidebarIcon(UserCircleIcon)
const SecurityIcon = createSidebarIcon(LockKeyIcon)
const ChannelsIcon = createSidebarIcon(Route02Icon)
const ModelsIcon = createSidebarIcon(CubeIcon)
const UsersIcon = createSidebarIcon(UserGroupIcon)
const RedemptionIcon = createSidebarIcon(Ticket02Icon)
const SubscriptionsIcon = createSidebarIcon(CreditCardIcon)
const SystemInfoIcon = createSidebarIcon(CpuChargeIcon)
const PluginsIcon = createSidebarIcon(PuzzleIcon)
const RequestProcessingIcon = createSidebarIcon(GitBranchIcon)
const SystemSettingsIcon = createSidebarIcon(Settings02Icon)

/**
 * Root navigation groups for the application sidebar.
 *
 * These are shown when the URL does not match any nested sidebar view
 * registered in `layout/lib/sidebar-view-registry.ts`.
 */
export function useSidebarData(badges: SidebarBadges = {}): SidebarData {
  const { t } = useTranslation()

  return {
    navGroups: [
      {
        id: 'general',
        title: t('General'),
        items: [
          {
            title: t('Overview'),
            url: '/dashboard/overview',
            icon: OverviewIcon,
          },
          {
            title: t('Dashboard'),
            url: '/dashboard/models',
            icon: DashboardIcon,
          },
          {
            title: t('API Keys'),
            url: '/keys',
            icon: ApiKeysIcon,
          },
          {
            title: t('Usage Logs'),
            url: '/usage-logs/common',
            icon: UsageLogsIcon,
          },
          {
            title: t('Audit Logs'),
            url: '/usage-logs/audit',
            icon: AuditLogsIcon,
          },
          {
            title: t('Task Logs'),
            url: '/usage-logs/task',
            activeUrls: ['/usage-logs/drawing'],
            configUrls: ['/usage-logs/drawing', '/usage-logs/task'],
            icon: TaskLogsIcon,
          },
        ],
      },
      {
        id: 'personal',
        title: t('Personal'),
        items: [
          {
            title: t('Wallet'),
            url: '/wallet',
            icon: WalletIcon,
          },
          {
            title: t('Profile'),
            url: '/profile',
            icon: ProfileIcon,
          },
          {
            title: t('Security & Access'),
            url: '/security',
            icon: SecurityIcon,
          },
        ],
      },
      {
        id: 'admin',
        title: t('Admin'),
        items: [
          {
            title: t('Channels'),
            url: '/channels',
            icon: ChannelsIcon,
          },
          {
            title: t('Models'),
            url: '/models/metadata',
            icon: ModelsIcon,
          },
          {
            title: t('Users'),
            url: '/users',
            icon: UsersIcon,
          },
          {
            title: t('Redemption Codes'),
            url: '/redemption-codes',
            icon: RedemptionIcon,
          },
          {
            title: t('Subscriptions'),
            url: '/subscriptions',
            icon: SubscriptionsIcon,
          },
          {
            title: t('System Info'),
            url: '/system-info',
            icon: SystemInfoIcon,
            requiredRole: ROLE.SUPER_ADMIN,
          },
          {
            title: t('Plugins'),
            url: '/task-plugins',
            icon: PluginsIcon,
            requiredRole: ROLE.SUPER_ADMIN,
          },
          {
            title: t('Request processing'),
            url: '/request-processing',
            icon: RequestProcessingIcon,
            requiredRole: ROLE.SUPER_ADMIN,
          },
          {
            title: t('System Settings'),
            url: '/system-settings/site',
            activeUrls: ['/system-settings'],
            icon: SystemSettingsIcon,
            requiredRole: ROLE.SUPER_ADMIN,
            // Model pricing lives in System Settings.
            badge: badges.modelPricing,
          },
        ],
      },
    ],
  }
}
