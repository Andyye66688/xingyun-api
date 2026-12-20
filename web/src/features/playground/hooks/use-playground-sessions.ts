import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { applyMessageStateUpdate, loadMessages, type MessageStateUpdater } from '../lib'
import type { Message } from '../types'

const SESSIONS_STORAGE_KEY = 'newapi_agent_sessions_v1'
const ACTIVE_SESSION_STORAGE_KEY = 'newapi_agent_active_session_v1'
const SIDEBAR_OPEN_STORAGE_KEY = 'newapi_agent_sidebar_open_v1'

export interface AgentSession {
  id: string
  title: string
  model: string
  skillId: string
  pinned: boolean
  updatedAt: number
  messages: Message[]
}

function makeSessionId(): string {
  return `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}

function deriveTitle(messages: Message[]): string {
  const firstUser = messages.find((m) => m.from === 'user')
  if (!firstUser) return '新会话'
  const raw = firstUser.versions[0]?.content?.trim() ?? ''
  if (!raw) return '新会话'
  const cleaned = raw
    .replaceAll(/【附件：[^】]+】[\s\S]*?【附件结束】/g, '')
    .replaceAll(/!\[[^\]]*\]\([^)]*\)/g, '[图片]')
    .replaceAll(/\s+/g, ' ')
    .trim()
  if (!cleaned) return '新会话'
  return cleaned.length > 26 ? `${cleaned.slice(0, 26)}…` : cleaned
}

function readInitialSessions(): AgentSession[] {
  try {
    const raw = localStorage.getItem(SESSIONS_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (item): item is AgentSession =>
            Boolean(item && typeof item.id === 'string' && Array.isArray(item.messages))
        )
      }
    }
    const legacy = loadMessages()
    if (legacy && legacy.length > 0) {
      return [
        {
          id: makeSessionId(),
          title: deriveTitle(legacy),
          model: '',
          skillId: 'general',
          pinned: false,
          updatedAt: Date.now(),
          messages: legacy,
        },
      ]
    }
  } catch {
    // Ignore storage parse failures
  }
  return []
}

function writeSessions(sessions: AgentSession[]) {
  try {
    const trimmed = sessions.slice(0, 60)
    localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(trimmed))
  } catch {
    // Ignore quota overflow
  }
}

export function getSessionDayGroup(
  updatedAt: number
): 'today' | 'week' | 'earlier' {
  const now = new Date()
  const d = new Date(updatedAt)
  if (d.toDateString() === now.toDateString()) return 'today'
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const targetStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const diffDays = (todayStart - targetStart) / 86_400_000
  return diffDays <= 7 ? 'week' : 'earlier'
}

export function usePlaygroundSessions(options: {
  isLoadingMessages: boolean
  activeModel: string
  activeSkillId: string
  onLoadMessages: (messages: Message[]) => void
  onSelectModel?: (model: string) => void
  onSelectSkill?: (skillId: string) => void
}) {
  const {
    isLoadingMessages,
    activeModel,
    activeSkillId,
    onLoadMessages,
    onSelectModel,
    onSelectSkill,
  } = options

  const [sessions, setSessions] = useState<AgentSession[]>(readInitialSessions)
  const [activeSessionId, setActiveSessionId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY) || null
    } catch {
      return null
    }
  })
  const activeSessionIdRef = useRef<string | null>(activeSessionId)
  useEffect(() => {
    activeSessionIdRef.current = activeSessionId
  }, [activeSessionId])
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(SIDEBAR_OPEN_STORAGE_KEY)
      return saved === null ? true : saved === '1'
    } catch {
      return true
    }
  })

  const toggleSidebar = useCallback((next?: boolean) => {
    setSidebarOpen((prev) => {
      const resolved = typeof next === 'boolean' ? next : !prev
      try {
        localStorage.setItem(SIDEBAR_OPEN_STORAGE_KEY, resolved ? '1' : '0')
      } catch {
        // ignore
      }
      return resolved
    })
  }, [])

  // Persist active session id
  useEffect(() => {
    try {
      if (activeSessionId) {
        localStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, activeSessionId)
      } else {
        localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY)
      }
    } catch {
      // ignore
    }
  }, [activeSessionId])

  const syncSessionForMessages = useCallback(
    (nextMessages: Message[]) => {
      if (isLoadingMessages) return
      let targetId = activeSessionIdRef.current
      if (!targetId) {
        if (nextMessages.length === 0) return
        targetId = makeSessionId()
        activeSessionIdRef.current = targetId
        setActiveSessionId(targetId)
      }

      setSessions((prev) => {
        const idx = prev.findIndex((s) => s.id === targetId)
        if (idx === -1) {
          if (nextMessages.length === 0) return prev
          const created: AgentSession = {
            id: targetId,
            title: deriveTitle(nextMessages),
            model: activeModel,
            skillId: activeSkillId,
            pinned: false,
            updatedAt: Date.now(),
            messages: nextMessages,
          }
          const next = [created, ...prev]
          writeSessions(next)
          return next
        }

        const existing = prev[idx]
        const updatedTitle =
          existing.title === '新会话' || !existing.title
            ? deriveTitle(nextMessages)
            : existing.title
        const nextSession: AgentSession = {
          ...existing,
          title: updatedTitle,
          model: activeModel || existing.model,
          skillId: activeSkillId || existing.skillId,
          updatedAt: Date.now(),
          messages: nextMessages,
        }
        const next = [nextSession, ...prev.filter((s) => s.id !== targetId)]
        writeSessions(next)
        return next
      })
    },
    [isLoadingMessages, activeModel, activeSkillId]
  )

  const syncSessionRef = useRef(syncSessionForMessages)
  useEffect(() => {
    syncSessionRef.current = syncSessionForMessages
  }, [syncSessionForMessages])

  const syncWithUpdater = useCallback(
    (
      updater: MessageStateUpdater,
      baseUpdate: (u: MessageStateUpdater) => void
    ) => {
      baseUpdate((prev) => {
        const nextMessages = applyMessageStateUpdate(prev, updater)
        queueMicrotask(() => syncSessionRef.current(nextMessages))
        return nextMessages
      })
    },
    []
  )

  const startNewSession = useCallback(() => {
    activeSessionIdRef.current = null
    setActiveSessionId(null)
    onLoadMessages([])
  }, [onLoadMessages])

  const switchSession = useCallback(
    (sessionId: string) => {
      const target = sessions.find((s) => s.id === sessionId)
      if (!target) return
      activeSessionIdRef.current = target.id
      setActiveSessionId(target.id)
      onLoadMessages(target.messages)
      if (target.model && onSelectModel) {
        onSelectModel(target.model)
      }
      if (target.skillId && onSelectSkill) {
        onSelectSkill(target.skillId)
      }
    },
    [sessions, onLoadMessages, onSelectModel, onSelectSkill]
  )

  const togglePinSession = useCallback((sessionId: string) => {
    setSessions((prev) => {
      const next = prev.map((s) =>
        s.id === sessionId ? { ...s, pinned: !s.pinned } : s
      )
      writeSessions(next)
      return next
    })
  }, [])

  const renameSession = useCallback((sessionId: string, title: string) => {
    const cleaned = title.trim().slice(0, 60)
    if (!cleaned) return
    setSessions((prev) => {
      const next = prev.map((s) =>
        s.id === sessionId ? { ...s, title: cleaned } : s
      )
      writeSessions(next)
      return next
    })
  }, [])

  const deleteSession = useCallback(
    (sessionId: string) => {
      setSessions((prev) => {
        const next = prev.filter((s) => s.id !== sessionId)
        writeSessions(next)
        return next
      })
      if (activeSessionIdRef.current === sessionId) {
        activeSessionIdRef.current = null
        setActiveSessionId(null)
        onLoadMessages([])
      }
    },
    [onLoadMessages]
  )

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) ?? null,
    [sessions, activeSessionId]
  )

  return {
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
  }
}
