import { act, render, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { PlaygroundEmptyState } from '../components/chat/playground-empty-state'
import { AgentComposer } from '../components/composer/agent-composer'
import { AgentSidebar } from '../components/sidebar/agent-sidebar'
import { usePlaygroundSessions } from '../hooks/use-playground-sessions'
import { getModelFallback, isNonChatMediaModel } from '../lib'
import { groupModelsByVendor } from '../lib/agent-meta'
import type { Message } from '../types'

describe('Agent Playground UI', () => {
  it('renders ai-hub-studio Agent hero and 6 starter cards', async () => {
    const user = userEvent.setup()
    const onSelectPrompt = vi.fn()
    render(<PlaygroundEmptyState onSelectPrompt={onSelectPrompt} />)

    expect(screen.getByText('今天想让 Agent 完成什么？')).toBeInTheDocument()
    expect(screen.getByText('策划一场新品发布')).toBeInTheDocument()
    expect(screen.getByText('改写成小红书爆款')).toBeInTheDocument()
    expect(screen.getByText('拆解短视频分镜脚本')).toBeInTheDocument()
    expect(screen.getByText('商业与定价分析')).toBeInTheDocument()
    expect(screen.getByText('长文深度总结提炼')).toBeInTheDocument()
    expect(screen.getByText('写一段高效脚本代码')).toBeInTheDocument()

    await user.click(screen.getByText('策划一场新品发布'))
    expect(onSelectPrompt).toHaveBeenCalledTimes(1)
  })

  it('prefers chat models over video/image models in fallback selection', () => {
    expect(isNonChatMediaModel('seedance-2.5')).toBe(true)
    expect(isNonChatMediaModel('gpt-4o')).toBe(false)

    const fallback = getModelFallback(
      [
        { label: 'seedance-2.5', value: 'seedance-2.5' },
        { label: 'deepseek-chat', value: 'deepseek-chat' },
      ],
      'seedance-2.5'
    )
    expect(fallback).toBe('deepseek-chat')
  })

  it('groups models by vendor and renders AgentSidebar & AgentComposer popovers', async () => {
    const user = userEvent.setup()
    const grouped = groupModelsByVendor(
      [
        { label: 'gpt-4o', value: 'gpt-4o' },
        { label: 'deepseek-chat', value: 'deepseek-chat' },
      ],
      '',
      ''
    )
    expect(grouped.map((g) => g.vendor)).toEqual(['openai', 'deepseek'])

    const onModelChange = vi.fn()
    const onSkillChange = vi.fn()
    render(
      <>
        <AgentSidebar
          open
          sessions={[
            {
              id: 's1',
              title: '新品发布策划',
              model: 'gpt-4o',
              skillId: 'general',
              pinned: true,
              updatedAt: Date.now(),
              messages: [],
            },
          ]}
          activeSessionId='s1'
          onToggleOpen={vi.fn()}
          onNewSession={vi.fn()}
          onSelectSession={vi.fn()}
          onTogglePin={vi.fn()}
          onRenameSession={vi.fn()}
          onDeleteSession={vi.fn()}
        />
        <AgentComposer
          text=''
          onTextChange={vi.fn()}
          onSubmit={vi.fn()}
          models={[
            { label: 'gpt-4o', value: 'gpt-4o' },
            { label: 'deepseek-chat', value: 'deepseek-chat' },
          ]}
          modelValue='gpt-4o'
          onModelChange={onModelChange}
          groups={[{ label: 'default', value: 'default', ratio: '1' }]}
          groupValue='default'
          onGroupChange={vi.fn()}
          reasoningEffort='medium'
          onReasoningEffortChange={vi.fn()}
          activeSkillId='general'
          onSkillChange={onSkillChange}
          onOpenSettings={vi.fn()}
        />
      </>
    )

    expect(screen.getByText('Agent 会话')).toBeInTheDocument()
    expect(screen.getByText('置顶')).toBeInTheDocument()
    expect(screen.getByText('新品发布策划')).toBeInTheDocument()

    // Sidebar and composer pill show SVG brand logos instead of text monograms
    expect(screen.getAllByAltText('OpenAI').length).toBeGreaterThan(0)

    await user.click(screen.getByTitle('选择对话模型'))
    expect(screen.getByText('选哪个就由哪个回答')).toBeInTheDocument()
    expect(screen.getByAltText('DeepSeek')).toHaveAttribute(
      'src',
      '/studio-assets/logos/deepseek-color.svg'
    )
    await user.click(screen.getByText('deepseek-chat'))
    expect(onModelChange).toHaveBeenCalledWith('deepseek-chat')

    await user.click(screen.getByTitle('切换专家 Skill 角色'))
    await user.click(screen.getByText('全栈开发'))
    expect(onSkillChange).toHaveBeenCalledWith('coder')
  })

  it('creates strictly one session when rapid message updates fire before React commit', async () => {
    localStorage.clear()
    const { result } = renderHook(() => {
      const [messages, setMessages] = useState<Message[]>([])
      const sessionsHook = usePlaygroundSessions({
        isLoadingMessages: false,
        activeModel: 'deepseek-v3.2',
        activeSkillId: 'general',
        onLoadMessages: setMessages,
      })
      return { messages, setMessages, ...sessionsHook }
    })

    act(() => {
      result.current.syncWithUpdater(
        () => [
          {
            key: 'u1',
            from: 'user',
            versions: [{ id: 'v1', content: '你好' }],
            createdAt: 1,
          },
        ],
        result.current.setMessages
      )
      result.current.syncWithUpdater(
        (prev) => [
          ...prev,
          {
            key: 'a1',
            from: 'assistant',
            versions: [{ id: 'v1', content: '思考中' }],
            createdAt: 2,
          },
        ],
        result.current.setMessages
      )
      result.current.syncWithUpdater(
        (prev) => [
          prev[0],
          {
            key: 'a1',
            from: 'assistant',
            versions: [{ id: 'v1', content: '你好！' }],
            createdAt: 3,
          },
        ],
        result.current.setMessages
      )
    })

    await waitFor(() => {
      expect(result.current.sessions).toHaveLength(1)
      expect(result.current.sessions[0].title).toBe('你好')
      expect(result.current.sessions[0].messages).toHaveLength(2)
    })
  })
})
