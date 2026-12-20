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
import { SendIcon, SlidersHorizontal, SquareIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { PromptInputButton } from '@/components/ai-elements/prompt-input'
import { ModelGroupSelector } from '@/components/model-group-selector'

import { getInputControlState } from '../../lib'
import type { GroupOption, ModelOption } from '../../types'

type ReasoningEffort = 'low' | 'medium' | 'high'

const EFFORT_CYCLE: { id: ReasoningEffort; label: string }[] = [
  { id: 'low', label: '快速' },
  { id: 'medium', label: '均衡' },
  { id: 'high', label: '深度' },
]

type PlaygroundInputControlsProps = {
  disabled?: boolean
  groups: GroupOption[]
  groupValue: string
  isGenerating?: boolean
  isModelLoading?: boolean
  models: ModelOption[]
  modelValue: string
  reasoningEffort?: ReasoningEffort
  onReasoningEffortChange?: (effort: ReasoningEffort) => void
  onGroupChange: (value: string) => void
  onModelChange: (value: string) => void
  onStop?: () => void
  text: string
  tools: ReactNode
}

export function PlaygroundInputControls({
  disabled,
  groups,
  groupValue,
  isGenerating,
  isModelLoading = false,
  models,
  modelValue,
  reasoningEffort = 'medium',
  onReasoningEffortChange,
  onGroupChange,
  onModelChange,
  onStop,
  text,
  tools,
}: PlaygroundInputControlsProps) {
  const { t } = useTranslation()
  const { canSubmit, isSelectorDisabled, shouldShowStop } =
    getInputControlState({
      disabled,
      groups,
      hasStopHandler: Boolean(onStop),
      isGenerating,
      isModelLoading,
      models,
      text,
    })

  const currentEffortIdx = Math.max(
    0,
    EFFORT_CYCLE.findIndex((item) => item.id === reasoningEffort)
  )
  const currentEffort = EFFORT_CYCLE[currentEffortIdx] ?? EFFORT_CYCLE[1]
  const nextEffort = EFFORT_CYCLE[(currentEffortIdx + 1) % EFFORT_CYCLE.length]

  const renderEffortPill = () => (
    <button
      type='button'
      disabled={disabled}
      onClick={() => onReasoningEffortChange?.(nextEffort.id)}
      className={`ag-eff-pill ${reasoningEffort === 'high' ? 'is-high' : ''}`}
      title={`思考强度：${currentEffort.label}（点击切换为 ${nextEffort.label}）`}
    >
      <SlidersHorizontal className='size-3.5' />
      <span>思考 {currentEffort.label}</span>
    </button>
  )

  const renderSelector = () => (
    <ModelGroupSelector
      selectedModel={modelValue}
      models={models}
      onModelChange={onModelChange}
      selectedGroup={groupValue}
      groups={groups}
      onGroupChange={onGroupChange}
      disabled={isSelectorDisabled}
    />
  )

  const renderSubmitButton = () =>
    shouldShowStop ? (
      <PromptInputButton
        className='border-destructive/25 bg-destructive/10 text-destructive hover:bg-destructive/15 rounded-full px-4 font-medium'
        onClick={onStop}
        variant='secondary'
      >
        <SquareIcon className='fill-current' size={15} />
        <span>{t('Stop')}</span>
      </PromptInputButton>
    ) : (
      <button
        className='ag-send-btn'
        disabled={!canSubmit}
        type='submit'
        aria-label={t('Send')}
      >
        <SendIcon size={14} />
        <span>发送</span>
      </button>
    )

  return (
    <div className='flex w-full flex-col gap-2.5 md:flex-row md:items-center md:justify-between'>
      <div className='flex min-w-0 items-center justify-between gap-2 md:hidden'>
        {renderEffortPill()}
        {renderSelector()}
      </div>

      <div className='flex items-center justify-between gap-2 md:justify-start'>
        {tools}
        <div className='hidden md:block'>{renderEffortPill()}</div>
        <div className='flex items-center gap-1.5 md:hidden'>
          {renderSubmitButton()}
        </div>
      </div>

      <div className='hidden min-w-0 items-center gap-2 md:flex'>
        {renderSelector()}
        {renderSubmitButton()}
      </div>
    </div>
  )
}
