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
import { CubeIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import { fetchStudioModels } from '../api'

interface StudioModelPickerProps {
  model: string
  onModelChange: (nextModel: string) => void
  suggestedModels: readonly string[]
  matchKeywords: readonly string[]
}

export function StudioModelPicker(props: StudioModelPickerProps) {
  const { t } = useTranslation()

  const { data: userModels = [] } = useQuery({
    queryKey: ['studio-user-models'],
    queryFn: fetchStudioModels,
    staleTime: 60_000,
  })

  const modelOptions = useMemo(() => {
    const matched = userModels.filter((m) =>
      props.matchKeywords.some((kw) => m.toLowerCase().includes(kw))
    )
    const merged = new Set<string>([
      ...matched,
      ...props.suggestedModels,
      ...userModels,
    ])
    return [...merged]
  }, [userModels, props.matchKeywords, props.suggestedModels])

  return (
    <div className='space-y-2'>
      <Label className='flex items-center gap-1.5 text-xs font-semibold'>
        <HugeiconsIcon
          icon={CubeIcon}
          strokeWidth={1.8}
          className='text-primary size-3.5'
        />
        {t('Model')}
      </Label>
      <Select
        value={modelOptions.includes(props.model) ? props.model : ''}
        onValueChange={(value) => {
          if (value) props.onModelChange(value)
        }}
      >
        <SelectTrigger className='bg-background h-9 text-xs'>
          <SelectValue placeholder={t('Select a model')} />
        </SelectTrigger>
        <SelectContent>
          {modelOptions.map((item) => (
            <SelectItem key={item} value={item}>
              {item}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Input
        value={props.model}
        onChange={(e) => props.onModelChange(e.target.value)}
        placeholder={t('Or enter custom model name')}
        className='bg-background h-8 font-mono text-xs'
      />
    </div>
  )
}
