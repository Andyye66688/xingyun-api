/*
 * Copyright (C) 2023-2026 QuantumNous
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as
 * published by the Free Software Foundation, either version 3 of the
 * License, or (at your option) any later version.
 */
import { Download, PanelLeftOpen, Plus, Sparkles } from 'lucide-react'
import { useCallback, useState } from 'react'

import { Header } from '@/components/layout'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { PlaygroundChat } from './components/chat/playground-chat'
import { PlaygroundEmptyState } from './components/chat/playground-empty-state'
import { AgentComposer } from './components/composer/agent-composer'
import { PlaygroundParameterPanel } from './components/input/playground-parameter-panel'
import { AgentSidebar } from './components/sidebar/agent-sidebar'
import {
  useChatHandler,
  usePlaygroundConversation,
  usePlaygroundOptions,
  usePlaygroundState,
} from './hooks'
import { usePlaygroundSessions } from './hooks/use-playground-sessions'
import { AGENT_SKILLS, exportConversationMarkdown } from './lib/agent-meta'

export function Playground() {
  const {
    config,
    parameterEnabled,
    messages,
    isLoadingMessages,
    models,
    groups,
    setModels,
    setGroups,
    updateConfig,
    updateParameterEnabled,
    updateMessages,
    clearMessages,
  } = usePlaygroundState()

  const [inputText, setInputText] = useState('')
  const [activeSkillId, setActiveSkillId] = useState('general')
  const [settingsOpen, setSettingsOpen] = useState(false)

  const handleLoadMessages = useCallback(
    (nextMessages: typeof messages) => {
      updateMessages(nextMessages)
    },
    [updateMessages]
  )

  const handleModelChange = useCallback(
    (model: string) => {
      updateConfig('model', model)
    },
    [updateConfig]
  )

  const handleSkillChange = useCallback(
    (skillId: string) => {
      setActiveSkillId(skillId)
      const skill = AGENT_SKILLS.find((s) => s.id === skillId)
      updateConfig('systemPrompt', skill?.prompt ?? '')
    },
    [updateConfig]
  )

  const { isLoadingModels } = usePlaygroundOptions({
    currentGroup: config.group,
    currentModel: config.model,
    setModels,
    setGroups,
    updateConfig,
  })

  const {
    sessions,
    activeSession,
    activeSessionId,
    sidebarOpen,
    toggleSidebar,
    syncWithUpdater,
    startNewSession,
    switchSession,
    togglePinSession,
    renameSession,
    deleteSession,
  } = usePlaygroundSessions({
    isLoadingMessages,
    activeModel: config.model,
    activeSkillId,
    onLoadMessages: handleLoadMessages,
    onSelectModel: handleModelChange,
    onSelectSkill: setActiveSkillId,
  })

  const syncedUpdateMessages = useCallback(
    (updater: Parameters<typeof updateMessages>[0]) => {
      syncWithUpdater(updater, updateMessages)
    },
    [syncWithUpdater, updateMessages]
  )

  const { isGenerating, sendChat, stopGeneration } = useChatHandler({
    config,
    parameterEnabled,
    onMessageUpdate: syncedUpdateMessages,
  })

  const {
    editingMessageKey,
    handleSendMessage,
    handleRegenerateMessage,
    handleEditMessage,
    handleEditOpenChange,
    applyEdit,
    handleDeleteMessage,
  } = usePlaygroundConversation({
    messages,
    updateMessages: syncedUpdateMessages,
    sendChat,
  })

  const hasChatMessages = messages.length > 0
  const activeSkill =
    AGENT_SKILLS.find((s) => s.id === activeSkillId) ?? AGENT_SKILLS[0]

  const composerElement = (
    <AgentComposer
      text={inputText}
      onTextChange={setInputText}
      onSubmit={(composed) => {
        setInputText('')
        handleSendMessage(composed)
      }}
      isGenerating={isGenerating}
      isModelLoading={isLoadingModels}
      onStop={stopGeneration}
      models={models}
      modelValue={config.model}
      onModelChange={handleModelChange}
      groups={groups}
      groupValue={config.group}
      onGroupChange={(group) => updateConfig('group', group)}
      reasoningEffort={config.reasoningEffort ?? 'medium'}
      onReasoningEffortChange={(effort) =>
        updateConfig('reasoningEffort', effort)
      }
      activeSkillId={activeSkillId}
      onSkillChange={handleSkillChange}
      onOpenSettings={() => setSettingsOpen(true)}
    />
  )

  return (
    <div className='flex h-full min-h-0 flex-1 flex-col overflow-hidden'>
      <Header />
      <div
        className={`ag-playground-root ag-v2 ${hasChatMessages ? 'is-chat' : ''}`}
      >
        <AgentSidebar
          open={sidebarOpen}
          sessions={sessions}
          activeSessionId={activeSessionId}
          disabled={isGenerating}
          onToggleOpen={toggleSidebar}
          onNewSession={() => {
            if (!isGenerating) {
              startNewSession()
              setInputText('')
            }
          }}
          onSelectSession={(id) => {
            if (!isGenerating) switchSession(id)
          }}
          onTogglePin={togglePinSession}
          onRenameSession={renameSession}
          onDeleteSession={deleteSession}
        />

        <main className='ag-main'>
          {hasChatMessages ? (
            <div className='ag-thread-top'>
              {!sidebarOpen ? (
                <button
                  type='button'
                  className='ag-icon-btn md:hidden'
                  onClick={() => toggleSidebar(true)}
                  aria-label='展开会话列表'
                >
                  <PanelLeftOpen className='size-4' />
                </button>
              ) : null}
              <strong title={activeSession?.title || 'Agent 会话'}>
                {activeSession?.title || 'Agent 会话'}
              </strong>
              {activeSkillId !== 'general' ? (
                <span className='inline-flex items-center gap-1 rounded-full bg-[var(--a-accent-bg)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--a-accent)]'>
                  <Sparkles className='size-3' />
                  {activeSkill.name}
                </span>
              ) : null}
              <span className='flex-1' />
              <button
                type='button'
                className='ag-ghost-btn'
                disabled={isGenerating}
                onClick={() =>
                  exportConversationMarkdown(
                    activeSession?.title || 'Agent 会话',
                    messages,
                    config.model
                  )
                }
              >
                <Download className='size-3.5' />
                <span className='hidden sm:inline'>导出 Markdown</span>
              </button>
              <button
                type='button'
                className='ag-ghost-btn'
                disabled={isGenerating}
                onClick={() => {
                  clearMessages()
                  startNewSession()
                }}
              >
                <Plus className='size-3.5' />
                <span>新会话</span>
              </button>
            </div>
          ) : null}

          {!isLoadingMessages && !hasChatMessages ? (
            <PlaygroundEmptyState
              onSelectPrompt={(prompt) => setInputText(prompt)}
              composerSlot={composerElement}
            />
          ) : (
            <>
              <div className='ag-center-col flex-1 py-4'>
                <PlaygroundChat
                  editingKey={editingMessageKey}
                  isGenerating={isGenerating}
                  isLoadingMessages={isLoadingMessages}
                  messages={messages}
                  onCancelEdit={handleEditOpenChange}
                  onSaveEdit={(newContent) => applyEdit(newContent, false)}
                  onSaveEditAndSubmit={(newContent) =>
                    applyEdit(newContent, true)
                  }
                  onDeleteMessage={handleDeleteMessage}
                  onEditMessage={handleEditMessage}
                  onRegenerateMessage={handleRegenerateMessage}
                  onSelectPrompt={(prompt) => setInputText(prompt)}
                />
              </div>
              <div className='ag-composer-wrap'>
                <div className='ag-center-col'>{composerElement}</div>
              </div>
            </>
          )}
        </main>
      </div>

      <Sheet open={settingsOpen} onOpenChange={setSettingsOpen}>
        <SheetContent className='w-full sm:max-w-md'>
          <SheetHeader>
            <SheetTitle>Agent 设置与采样参数</SheetTitle>
          </SheetHeader>
          <div className='mt-4 space-y-5 px-1'>
            <div className='space-y-2'>
              <label
                htmlFor='ag-system-prompt'
                className='text-foreground text-xs font-medium'
              >
                系统提示词 (System Prompt)
              </label>
              <Textarea
                id='ag-system-prompt'
                rows={4}
                disabled={isGenerating}
                value={config.systemPrompt}
                onChange={(e) => updateConfig('systemPrompt', e.target.value)}
                placeholder='设定专家角色、回答风格或输出格式规范...'
                className='text-xs leading-relaxed'
              />
            </div>

            <div className='space-y-2'>
              <div className='text-foreground text-xs font-medium'>
                生成参数调节
              </div>
              <PlaygroundParameterPanel
                config={config}
                parameterEnabled={parameterEnabled}
                onConfigChange={updateConfig}
                onParameterEnabledChange={updateParameterEnabled}
                disabled={isGenerating}
              />
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
