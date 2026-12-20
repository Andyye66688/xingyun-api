import {
  Bot,
  Check,
  ChevronLeft,
  PanelLeftOpen,
  Pencil,
  Plus,
  Search,
  SquarePen,
  Star,
  Trash2,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'

import {
  getSessionDayGroup,
  type AgentSession,
} from '../../hooks/use-playground-sessions'
import { AgentModelLogo } from '../model-logo'

type AgentSidebarProps = {
  open: boolean
  sessions: AgentSession[]
  activeSessionId: string | null
  disabled?: boolean
  onToggleOpen: (open: boolean) => void
  onNewSession: () => void
  onSelectSession: (id: string) => void
  onTogglePin: (id: string) => void
  onRenameSession: (id: string, title: string) => void
  onDeleteSession: (id: string) => void
}

function formatSessionTime(ts: number): string {
  const d = new Date(ts)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}

export function AgentSidebar({
  open,
  sessions,
  activeSessionId,
  disabled,
  onToggleOpen,
  onNewSession,
  onSelectSession,
  onTogglePin,
  onRenameSession,
  onDeleteSession,
}: AgentSidebarProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameDraft, setRenameDraft] = useState('')

  const groupedSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const filtered = sessions.filter(
      (s) =>
        !q ||
        s.title.toLowerCase().includes(q) ||
        s.model.toLowerCase().includes(q)
    )
    return [
      { key: 'pinned', label: '置顶', items: filtered.filter((s) => s.pinned) },
      {
        key: 'today',
        label: '今天',
        items: filtered.filter(
          (s) => !s.pinned && getSessionDayGroup(s.updatedAt) === 'today'
        ),
      },
      {
        key: 'week',
        label: '7 天内',
        items: filtered.filter(
          (s) => !s.pinned && getSessionDayGroup(s.updatedAt) === 'week'
        ),
      },
      {
        key: 'earlier',
        label: '更早',
        items: filtered.filter(
          (s) => !s.pinned && getSessionDayGroup(s.updatedAt) === 'earlier'
        ),
      },
    ].filter((g) => g.items.length > 0)
  }, [sessions, searchQuery])

  const commitRename = (sessionId: string) => {
    if (renameDraft.trim()) {
      onRenameSession(sessionId, renameDraft.trim())
    }
    setRenamingId(null)
    setRenameDraft('')
  }

  if (!open) {
    return (
      <aside className='ag-rail' aria-label='Agent 会话导航'>
        <button
          type='button'
          className='ag-rail-btn'
          onClick={() => onToggleOpen(true)}
          title='展开会话栏'
        >
          <PanelLeftOpen className='size-4' />
        </button>
        <button
          type='button'
          className='ag-rail-btn is-primary'
          disabled={disabled}
          onClick={onNewSession}
          title='新会话'
        >
          <SquarePen className='size-4' />
        </button>
        <button
          type='button'
          className='ag-rail-btn'
          onClick={() => onToggleOpen(true)}
          title='搜索历史会话'
        >
          <Search className='size-4' />
        </button>
      </aside>
    )
  }

  let emptyStateMessage = ''
  if (sessions.length === 0) {
    emptyStateMessage = '还没有会话，发送第一条消息即自动保存'
  } else if (groupedSessions.length === 0) {
    emptyStateMessage = '没有匹配的会话'
  }

  return (
    <>
      <div
        className='ag-scrim md:hidden'
        onClick={() => onToggleOpen(false)}
      />
      <aside className='ag-drawer' aria-label='Agent 会话'>
        <div className='ag-drawer-head'>
          <strong>
            <Bot className='size-4' />
            Agent 会话
          </strong>
          <button
            type='button'
            className='ag-icon-btn'
            onClick={() => onToggleOpen(false)}
            title='收起侧栏'
          >
            <ChevronLeft className='size-4' />
          </button>
        </div>

        <button
          type='button'
          className='ag-drawer-new'
          disabled={disabled}
          onClick={onNewSession}
        >
          <Plus className='size-4' />
          <span>新会话</span>
        </button>

        {sessions.length > 3 ? (
          <label className='ag-drawer-search'>
            <Search className='size-3.5 shrink-0' />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder='搜索会话标题…'
            />
          </label>
        ) : null}

        <div className='ag-drawer-list'>
          {emptyStateMessage ? (
            <div className='ag-drawer-empty'>{emptyStateMessage}</div>
          ) : (
            groupedSessions.map((group) => (
              <div key={group.key}>
                <div className='ag-drawer-group'>{group.label}</div>
                {group.items.map((session) => {
                  if (renamingId === session.id) {
                    return (
                      <div key={session.id} className='ag-conv'>
                        <input
                          className='ag-rename'
                          value={renameDraft}
                          maxLength={60}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              commitRename(session.id)
                            } else if (e.key === 'Escape') {
                              setRenamingId(null)
                            }
                          }}
                        />
                        <button
                          type='button'
                          className='ag-conv-act'
                          onClick={() => commitRename(session.id)}
                          title='保存'
                        >
                          <Check className='size-3.5' />
                        </button>
                        <button
                          type='button'
                          className='ag-conv-act'
                          onClick={() => setRenamingId(null)}
                          title='取消'
                        >
                          <X className='size-3.5' />
                        </button>
                      </div>
                    )
                  }
                  return (
                    <div
                      key={session.id}
                      role='button'
                      tabIndex={0}
                      className={`ag-conv ${session.id === activeSessionId ? 'is-on' : ''}`}
                      onClick={() => {
                        if (!disabled) onSelectSession(session.id)
                      }}
                      onKeyDown={(e) => {
                        if (
                          (e.key === 'Enter' || e.key === ' ') &&
                          !disabled
                        ) {
                          e.preventDefault()
                          onSelectSession(session.id)
                        }
                      }}
                    >
                      <AgentModelLogo modelId={session.model || ''} size='sm' />
                      <span className='ag-conv-tx'>
                        <strong>
                          {session.pinned ? (
                            <Star className='size-3 shrink-0 fill-amber-400 text-amber-400' />
                          ) : null}
                          <span className='truncate'>{session.title}</span>
                        </strong>
                        <em>
                          {session.model || 'Default'} ·{' '}
                          {formatSessionTime(session.updatedAt)}
                        </em>
                      </span>
                      <span
                        className='ag-conv-acts'
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type='button'
                          className={`ag-conv-act ${session.pinned ? 'is-on' : ''}`}
                          onClick={() => onTogglePin(session.id)}
                          title={session.pinned ? '取消置顶' : '置顶'}
                        >
                          <Star className='size-3' />
                        </button>
                        <button
                          type='button'
                          className='ag-conv-act'
                          onClick={() => {
                            setRenamingId(session.id)
                            setRenameDraft(session.title)
                          }}
                          title='重命名'
                        >
                          <Pencil className='size-3' />
                        </button>
                        <button
                          type='button'
                          className='ag-conv-act is-del'
                          onClick={() => onDeleteSession(session.id)}
                          title='删除'
                        >
                          <Trash2 className='size-3' />
                        </button>
                      </span>
                    </div>
                  )
                })}
              </div>
            ))
          )}
        </div>
      </aside>
    </>
  )
}
