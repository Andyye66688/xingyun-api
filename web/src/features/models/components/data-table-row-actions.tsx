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
import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { Row } from '@tanstack/react-table'
import { Eye, EyeOff, Star, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { DataTableRowActionMenu } from '@/components/data-table/core/row-action-menu'
import { Button } from '@/components/ui/button'
import {
  DropdownMenuItem,
  DropdownMenuShortcut,
} from '@/components/ui/dropdown-menu'
import { useCanEditModelPricing } from '@/features/model-pricing/api'
import { updateSystemOption } from '@/features/system-settings/api'
import {
  getOptionValue,
  useSystemOptions,
} from '@/features/system-settings/hooks/use-system-options'
import { handleServerError } from '@/lib/handle-server-error'
import { ROLE } from '@/lib/roles'
import { requireServerSuccess } from '@/lib/server-error-message'
import { useAuthStore } from '@/stores/auth-store'

import { handleToggleModelStatus, isModelEnabled } from '../lib'
import type { Model } from '../types'
import { ModelDeleteDialog } from './dialogs/model-delete-dialog'
import { useModels } from './models-provider'

interface DataTableRowActionsProps {
  row: Row<Model>
}

export function DataTableRowActions({ row }: DataTableRowActionsProps) {
  const { t } = useTranslation()
  const canPrice = useCanEditModelPricing()
  const model = row.original
  const { setOpen, setCurrentRow } = useModels()
  const queryClient = useQueryClient()
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const isRoot = useAuthStore((s) => s.auth.user?.role === ROLE.SUPER_ADMIN)
  const { data: systemOptions } = useSystemOptions(isRoot)
  const savedOrder = getOptionValue(systemOptions?.data, {
    'model_square_setting.sort_mode': 'mixed',
    'model_square_setting.sort_models': [] as string[],
  })
  const sortMode = savedOrder['model_square_setting.sort_mode']
  const pinnedList = savedOrder['model_square_setting.sort_models']
  const isPinnedRecommended = pinnedList.includes(model.model_name)

  const toggleRecommendedMutation = useMutation({
    mutationFn: async () => {
      const next = isPinnedRecommended
        ? pinnedList.filter((name) => name !== model.model_name)
        : [model.model_name, ...pinnedList]
      if (sortMode === 'usage') {
        requireServerSuccess(
          await updateSystemOption({
            key: 'model_square_setting.sort_mode',
            value: 'mixed',
          })
        )
      }
      requireServerSuccess(
        await updateSystemOption({
          key: 'model_square_setting.sort_models',
          value: JSON.stringify(next),
        })
      )
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['system-options'] })
      void queryClient.invalidateQueries({ queryKey: ['pricing'] })
      toast.success(
        isPinnedRecommended
          ? `已将 ${model.model_name} 移出推荐模型`
          : `已将 ${model.model_name} 设为模型广场推荐`
      )
    },
    onError: (err) => handleServerError(err, '更新推荐模型失败'),
  })

  const isEnabled = isModelEnabled(model)

  const handleEdit = () => {
    setCurrentRow(model)
    setOpen('update-model')
  }

  const handleToggleStatus = () => {
    handleToggleModelStatus(model.id, model.status, queryClient)
  }

  const toggleLabel = isEnabled
    ? t('Hide from model square')
    : t('Show in model square')

  return (
    <div className='-ml-1.5 flex min-w-0 items-center gap-1 [&>button]:min-w-0 [&>button]:shrink'>
      <Button
        variant='ghost'
        size='sm'
        onClick={handleEdit}
        title={model.id > 0 ? t('Edit') : t('Add metadata')}
      >
        <span className='truncate'>
          {model.id > 0 ? t('Edit') : t('Add metadata')}
        </span>
      </Button>

      {canPrice && (
        <Button
          variant='ghost'
          size='sm'
          onClick={() => {
            setCurrentRow(model)
            setOpen('price-model')
          }}
        >
          <span className='truncate'>{t('Pricing')}</span>
        </Button>
      )}

      {model.id > 0 && (
        <DataTableRowActionMenu ariaLabel={t('Open menu')}>
          <DropdownMenuItem onClick={handleToggleStatus}>
            {toggleLabel}
            <DropdownMenuShortcut>
              {isEnabled ? <EyeOff size={16} /> : <Eye size={16} />}
            </DropdownMenuShortcut>
          </DropdownMenuItem>
          {isRoot && (
            <DropdownMenuItem
              onClick={() => toggleRecommendedMutation.mutate()}
              disabled={toggleRecommendedMutation.isPending}
            >
              {isPinnedRecommended ? '取消广场推荐' : '设为广场推荐'}
              <DropdownMenuShortcut>
                <Star
                  size={16}
                  className={
                    isPinnedRecommended
                      ? 'fill-amber-400 text-amber-400'
                      : undefined
                  }
                />
              </DropdownMenuShortcut>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            onSelect={(e) => {
              e.preventDefault()
              setDeleteConfirmOpen(true)
            }}
            className='text-destructive focus:text-destructive'
          >
            {t('Delete')}
            <DropdownMenuShortcut>
              <Trash2 size={16} />
            </DropdownMenuShortcut>
          </DropdownMenuItem>
        </DataTableRowActionMenu>
      )}

      {deleteConfirmOpen && (
        <ModelDeleteDialog
          models={[model]}
          onClose={() => setDeleteConfirmOpen(false)}
        />
      )}
    </div>
  )
}
