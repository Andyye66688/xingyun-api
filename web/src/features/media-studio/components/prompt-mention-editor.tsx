/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.
*/
import {
  AtSign,
  Check,
  ImagePlus,
  Maximize2,
  Minimize2,
  Sparkles,
} from 'lucide-react'
import {
  type ClipboardEvent,
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

import {
  type ActiveMentionMatch,
  detectMentionAtCursor,
  insertTokenIntoText,
  type StudioMentionAsset,
} from '../lib/prompt-mention'

interface StudioPromptBoxProps {
  value: string
  onChange: (next: string) => void
  onSubmit?: () => void
  onPasteImage?: (file: File) => void
  onUploadImage?: (file: File) => void
  assets: StudioMentionAsset[]
  placeholder: string
  title?: string
  extraActions?: ReactNode
  onRegisterInserter?: (inserter: (token: string) => void) => void
  showMentionButton?: boolean
}

export function StudioPromptBox({
  value,
  onChange,
  onSubmit,
  onPasteImage,
  onUploadImage,
  assets,
  placeholder,
  title = '导演提示词全屏编辑器',
  extraActions,
  onRegisterInserter,
  showMentionButton = true,
}: StudioPromptBoxProps) {
  const inlineRef = useRef<HTMLTextAreaElement | null>(null)
  const modalRef = useRef<HTMLTextAreaElement | null>(null)
  const inlineMirrorRef = useRef<HTMLDivElement | null>(null)
  const modalMirrorRef = useRef<HTMLDivElement | null>(null)
  const inlineBoxRef = useRef<HTMLDivElement | null>(null)
  const modalBoxRef = useRef<HTMLDivElement | null>(null)
  const wrapRef = useRef<HTMLDivElement | null>(null)

  const [isExpanded, setIsExpanded] = useState(false)
  const [mentionMatch, setMentionMatch] = useState<ActiveMentionMatch | null>(
    null
  )
  const [manualMentionOpen, setManualMentionOpen] = useState(false)
  const [highlightIndex, setHighlightIndex] = useState(0)
  const [caretOffset, setCaretOffset] = useState<{
    left: number
    top: number
    flipUp: boolean
  } | null>(null)

  const syncInlineHeight = useCallback(() => {
    const el = inlineRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(280, Math.max(118, el.scrollHeight))}px`
  }, [])

  useEffect(() => {
    syncInlineHeight()
  }, [value, syncInlineHeight])

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) {
        setMentionMatch(null)
        setManualMentionOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  const filteredAssets = useMemo(() => {
    const q = (mentionMatch?.query || '').trim().toLowerCase()
    if (!q) return assets
    return assets.filter(
      (a) =>
        a.token.toLowerCase().includes(q) ||
        a.label.toLowerCase().includes(q) ||
        (a.hint || '').toLowerCase().includes(q)
    )
  }, [assets, mentionMatch])

  const isMentionOpen = Boolean(mentionMatch) || manualMentionOpen
  const safeHighlightIndex =
    filteredAssets.length > 0
      ? Math.min(highlightIndex, filteredAssets.length - 1)
      : 0

  const getActiveTextarea = useCallback(
    () => (isExpanded ? modalRef.current : inlineRef.current),
    [isExpanded]
  )

  const insertTokenAtCursor = useCallback(
    (token: string) => {
      const el = getActiveTextarea()
      const { nextText, nextCursor } = insertTokenIntoText(
        value,
        token,
        el?.selectionStart,
        el?.selectionEnd,
        mentionMatch
      )
      onChange(nextText)
      setMentionMatch(null)
      setManualMentionOpen(false)
      window.requestAnimationFrame(() => {
        const activeEl = getActiveTextarea()
        if (activeEl) {
          activeEl.focus()
          activeEl.setSelectionRange(nextCursor, nextCursor)
        }
      })
    },
    [getActiveTextarea, mentionMatch, onChange, value]
  )

  useEffect(() => {
    onRegisterInserter?.(insertTokenAtCursor)
  }, [insertTokenAtCursor, onRegisterInserter])

  const handleSelectAsset = useCallback(
    (asset: StudioMentionAsset) => {
      insertTokenAtCursor(asset.token)
    },
    [insertTokenAtCursor]
  )

  const validTokens = useMemo(
    () => new Set(assets.map((a) => a.token)),
    [assets]
  )

  const promptSegments = useMemo(() => {
    const tagRe = /@(?:图|视频|音频)\d+/g
    const parts: Array<{
      id: string
      text: string
      isTag: boolean
      isValid: boolean
    }> = []
    let last = 0
    for (const m of value.matchAll(tagRe)) {
      const idx = m.index ?? 0
      if (idx > last) {
        parts.push({
          id: `txt-${last}`,
          text: value.slice(last, idx),
          isTag: false,
          isValid: true,
        })
      }
      const token = m[0]
      parts.push({
        id: `tag-${idx}-${token}`,
        text: token,
        isTag: true,
        isValid: validTokens.has(token),
      })
      last = idx + token.length
    }
    if (last < value.length) {
      parts.push({
        id: `txt-${last}`,
        text: value.slice(last),
        isTag: false,
        isValid: true,
      })
    }
    return parts
  }, [validTokens, value])

  const missingTagCount = useMemo(
    () => promptSegments.filter((p) => p.isTag && !p.isValid).length,
    [promptSegments]
  )

  const computeCaretOffset = useCallback(
    (el: HTMLTextAreaElement | null, boxEl: HTMLDivElement | null, charPos: number) => {
      if (!el || !boxEl || typeof window === 'undefined') {
        setCaretOffset(null)
        return
      }
      const cs = window.getComputedStyle(el)
      const ghost = document.createElement('div')
      ghost.style.position = 'absolute'
      ghost.style.visibility = 'hidden'
      ghost.style.pointerEvents = 'none'
      ghost.style.whiteSpace = 'pre-wrap'
      ghost.style.overflowWrap = 'break-word'
      ghost.style.wordBreak = 'break-word'
      ghost.style.left = '0px'
      ghost.style.top = '0px'
      ghost.style.width = `${el.clientWidth}px`
      ghost.style.fontFamily = cs.fontFamily
      ghost.style.fontSize = cs.fontSize
      ghost.style.fontWeight = cs.fontWeight
      ghost.style.lineHeight = cs.lineHeight
      ghost.style.letterSpacing = cs.letterSpacing
      ghost.style.paddingTop = cs.paddingTop
      ghost.style.paddingRight = cs.paddingRight
      ghost.style.paddingBottom = cs.paddingBottom
      ghost.style.paddingLeft = cs.paddingLeft
      ghost.style.boxSizing = cs.boxSizing
      ghost.textContent = el.value.slice(0, Math.max(0, charPos))
      const marker = document.createElement('span')
      marker.textContent = '\u200b'
      ghost.appendChild(marker)
      boxEl.appendChild(ghost)
      const x = marker.offsetLeft
      const y = marker.offsetTop - el.scrollTop
      const lh = Number.parseFloat(cs.lineHeight) || 24
      ghost.remove()

      const popWidth = Math.min(340, Math.max(240, el.clientWidth))
      const left = Math.max(0, Math.min(x, Math.max(0, el.clientWidth - popWidth)))
      const rect = el.getBoundingClientRect()
      const viewportBottomSpace = window.innerHeight - (rect.top + y + lh)
      const flipUp = viewportBottomSpace < 240
      setCaretOffset({
        left,
        top: flipUp ? Math.max(6, y - 8) : y + lh + 6,
        flipUp,
      })
    },
    []
  )

  const refreshMentionAtCursor = useCallback(
    (
      nextVal: string,
      cursorPos: number | null,
      el: HTMLTextAreaElement | null,
      boxEl: HTMLDivElement | null
    ) => {
      const detected =
        typeof cursorPos === 'number'
          ? detectMentionAtCursor(nextVal, cursorPos)
          : null
      setMentionMatch(detected)
      if (detected) {
        setManualMentionOpen(false)
        setHighlightIndex(0)
        computeCaretOffset(el, boxEl, detected.start)
      } else {
        setCaretOffset(null)
      }
    },
    [computeCaretOffset]
  )

  const handleTextareaChange = (
    nextVal: string,
    cursorPos: number | null,
    el: HTMLTextAreaElement | null,
    boxEl: HTMLDivElement | null
  ) => {
    onChange(nextVal)
    refreshMentionAtCursor(nextVal, cursorPos, el, boxEl)
  }

  const handleTextareaKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (isMentionOpen && filteredAssets.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setHighlightIndex((i) => (i + 1) % filteredAssets.length)
        return
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setHighlightIndex(
          (i) => (i - 1 + filteredAssets.length) % filteredAssets.length
        )
        return
      }
      if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Tab') {
        e.preventDefault()
        handleSelectAsset(filteredAssets[safeHighlightIndex])
        return
      }
      if (e.key === 'Escape') {
        e.preventDefault()
        setMentionMatch(null)
        setManualMentionOpen(false)
        return
      }
    }

    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault()
      setMentionMatch(null)
      setManualMentionOpen(false)
      onSubmit?.()
    }
  }

  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const imgFile = [...(e.clipboardData?.files || [])].find((f) =>
      f.type.startsWith('image/')
    )
    if (imgFile && onPasteImage) {
      e.preventDefault()
      onPasteImage(imgFile)
    }
  }

  const renderMentionPopover = (placement: 'inline' | 'modal') => {
    if (!isMentionOpen) return null
    let posStyle:
      | { left: string; top: string; bottom: string; transform?: string }
      | undefined
    if (caretOffset !== null) {
      posStyle = caretOffset.flipUp
        ? {
            left: `${caretOffset.left}px`,
            top: `${caretOffset.top}px`,
            bottom: 'auto',
            transform: 'translateY(-100%)',
          }
        : {
            left: `${caretOffset.left}px`,
            top: `${caretOffset.top}px`,
            bottom: 'auto',
          }
    }
    return (
      <div
        role='listbox'
        aria-label='选择要引用的资产图片'
        className={`hf-mention-popover ${placement === 'modal' ? 'is-modal' : ''}`}
        style={posStyle}
        onMouseDown={(e) => e.preventDefault()}
      >
        <div className='mb-1.5 flex items-center justify-between px-2 text-[11px] font-semibold text-[var(--v-muted)]'>
          <span>@ 引用已上传资产图（方向键选择，Enter 插入）</span>
          <span>{filteredAssets.length} 张</span>
        </div>

        {filteredAssets.length === 0 ? (
          <div className='space-y-2 rounded-xl border border-dashed border-[var(--v-line2)] px-3 py-3 text-center text-xs text-[var(--v-muted)]'>
            <p>暂未上传参考图或没有匹配的资产</p>
            {onUploadImage && (
              <label className='inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--v-ink)] px-3 py-1 text-[11px] font-semibold text-[var(--v-ink-fg)] hover:opacity-90'>
                <input
                  type='file'
                  accept='image/*'
                  className='hidden'
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) onUploadImage(f)
                    e.currentTarget.value = ''
                  }}
                />
                <ImagePlus className='size-3.5' />
                <span>立即上传资产图</span>
              </label>
            )}
          </div>
        ) : (
          <div className='max-h-60 space-y-1 overflow-y-auto'>
            {filteredAssets.map((asset, idx) => {
              const active = idx === safeHighlightIndex
              return (
                <button
                  key={asset.id}
                  type='button'
                  role='option'
                  aria-selected={active}
                  onMouseEnter={() => setHighlightIndex(idx)}
                  onClick={() => handleSelectAsset(asset)}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition ${
                    active
                      ? 'bg-[var(--v-hover)] ring-1 ring-indigo-500/40 dark:ring-[#d1fe17]/45'
                      : 'hover:bg-[var(--v-hover)]'
                  }`}
                >
                  <img
                    src={asset.previewUrl}
                    alt={asset.label}
                    className='size-9 shrink-0 rounded-lg border border-[var(--v-line2)] object-cover'
                  />
                  <div className='min-w-0 flex-1'>
                    <div className='flex items-center gap-1.5'>
                      <span className='rounded bg-indigo-500/15 px-1.5 py-0.5 text-[11px] font-bold text-indigo-600 dark:bg-[#d1fe17]/15 dark:text-[#d1fe17]'>
                        {asset.token}
                      </span>
                      <span className='truncate text-xs font-medium text-[var(--v-text)]'>
                        {asset.label}
                      </span>
                    </div>
                    {asset.hint && (
                      <div className='mt-0.5 truncate text-[10.5px] text-[var(--v-muted)]'>
                        {asset.hint}
                      </div>
                    )}
                  </div>
                  {active && (
                    <Check className='size-3.5 shrink-0 text-indigo-500 dark:text-[#d1fe17]' />
                  )}
                </button>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  return (
    <>
      <div ref={wrapRef} className='relative flex flex-1 flex-col gap-2 min-w-0'>
        <div ref={inlineBoxRef} className='hf-pb-wrap'>
          {!isExpanded && renderMentionPopover('inline')}
          <div
            ref={inlineMirrorRef}
            aria-hidden='true'
            className='hf-dock-ta hf-pb-mirror'
          >
            {promptSegments.map((seg) =>
              seg.isTag ? (
                <mark
                  key={seg.id}
                  className={seg.isValid ? 'hf-pb-mark' : 'hf-pb-mark is-bad'}
                >
                  {seg.text}
                </mark>
              ) : (
                <span key={seg.id}>{seg.text}</span>
              )
            )}
            {(value.endsWith('\n') || !value) && ' '}
          </div>
          <textarea
            ref={inlineRef}
            value={value}
            onChange={(e) =>
              handleTextareaChange(
                e.target.value,
                e.target.selectionStart,
                inlineRef.current,
                inlineBoxRef.current
              )
            }
            onCompositionEnd={(e) => {
              refreshMentionAtCursor(
                e.currentTarget.value,
                e.currentTarget.selectionStart,
                inlineRef.current,
                inlineBoxRef.current
              )
            }}
            onClick={(e) => {
              refreshMentionAtCursor(
                e.currentTarget.value,
                e.currentTarget.selectionStart ?? e.currentTarget.value.length,
                inlineRef.current,
                inlineBoxRef.current
              )
            }}
            onKeyUp={(e) => {
              if (
                ['ArrowLeft', 'ArrowRight', 'Home', 'End', '@'].includes(e.key)
              ) {
                refreshMentionAtCursor(
                  e.currentTarget.value,
                  e.currentTarget.selectionStart ?? e.currentTarget.value.length,
                  inlineRef.current,
                  inlineBoxRef.current
                )
              }
            }}
            onScroll={(e) => {
              if (inlineMirrorRef.current) {
                inlineMirrorRef.current.scrollTop = e.currentTarget.scrollTop
              }
            }}
            onKeyDown={handleTextareaKeyDown}
            onPaste={handlePaste}
            placeholder={placeholder}
            className='hf-dock-ta hf-pb-ta-overlay'
            rows={4}
          />
        </div>

        <div className='flex flex-wrap items-center justify-between gap-2 pt-0.5'>
          <div className='flex flex-wrap items-center gap-1.5'>
            {showMentionButton && (
              <button
                type='button'
                onClick={() => {
                  setCaretOffset(null)
                  setManualMentionOpen((prev) => !prev)
                  setHighlightIndex(0)
                  inlineRef.current?.focus()
                }}
                className='inline-flex h-7 items-center gap-1 rounded-full border border-[var(--v-line2)] bg-[var(--v-field)] px-2.5 text-[11.5px] font-medium text-[var(--v-text2)] transition hover:border-[var(--v-line3)] hover:text-[var(--v-text)]'
                title='插入 @图1 / @图2 资产引用（也可直接在输入框内键入 @）'
              >
                <AtSign className='size-3 text-indigo-500 dark:text-[#d1fe17]' />
                <span>引用资产</span>
                {assets.length > 0 && (
                  <span className='rounded-full bg-[var(--v-hover)] px-1.5 text-[10px] font-semibold'>
                    {assets.length}
                  </span>
                )}
              </button>
            )}

            <button
              type='button'
              onClick={() => {
                setMentionMatch(null)
                setManualMentionOpen(false)
                setIsExpanded(true)
              }}
              className='inline-flex h-7 items-center gap-1 rounded-full border border-[var(--v-line2)] bg-[var(--v-field)] px-2.5 text-[11.5px] font-medium text-[var(--v-text2)] transition hover:border-[var(--v-line3)] hover:text-[var(--v-text)]'
              title='放大编辑框，舒适编写长篇分镜脚本'
            >
              <Maximize2 className='size-3 text-indigo-500 dark:text-[#d1fe17]' />
              <span>放大</span>
            </button>
          </div>

          <div className='flex items-center gap-2'>
            {missingTagCount > 0 && (
              <span className='rounded-full bg-red-500/12 px-2 py-0.5 text-[11px] font-medium text-red-600 dark:text-red-400'>
                有 {missingTagCount} 处 @引用 未上传对应图片
              </span>
            )}
            <span className='hidden text-[11px] text-[var(--v-dim)] sm:inline'>
              输入 @ 可选择已上传图片 · {value.length} 字
            </span>
            {extraActions}
          </div>
        </div>
      </div>

      {/* Expanded Director Prompt Modal */}
      <Dialog
        open={isExpanded}
        onOpenChange={(open) => {
          setIsExpanded(open)
          if (!open) {
            setMentionMatch(null)
            setManualMentionOpen(false)
          }
        }}
      >
        <DialogContent className='w-[min(1120px,94vw)] max-w-[min(1120px,94vw)] sm:max-w-[min(1120px,94vw)] gap-4 rounded-3xl border-[var(--v-line2)] bg-[var(--v-card)] p-6 text-[var(--v-text)] shadow-2xl sm:p-7'>
          <DialogHeader className='space-y-1.5 pr-8'>
            <DialogTitle className='flex items-center gap-2.5 text-lg font-bold tracking-tight'>
              <span className='inline-flex size-8 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600 dark:bg-[#d1fe17]/15 dark:text-[#d1fe17]'>
                <Sparkles className='size-4' />
              </span>
              <span>{title}</span>
            </DialogTitle>
            <DialogDescription className='text-[13px] text-[var(--v-muted)]'>
              输入 <code className='rounded bg-[var(--v-hover)] px-1.5 py-0.5 font-mono text-[12px]'>@</code> 或点击下方已上传资产标签，即可在光标处精准插入角色/首尾帧引用；按 Ctrl + Enter 立即生成。
            </DialogDescription>
          </DialogHeader>

          {/* Asset Quick-Insert Bar */}
          <div className='flex flex-wrap items-center gap-2.5 rounded-2xl border border-[var(--v-line)] bg-[var(--v-field)] p-3'>
            {assets.map((asset) => (
              <button
                key={asset.id}
                type='button'
                onClick={() => handleSelectAsset(asset)}
                className='inline-flex h-11 items-center gap-2.5 rounded-xl border border-[var(--v-line2)] bg-[var(--v-card)] pr-3.5 pl-1.5 text-[13px] transition hover:border-indigo-500/50 hover:shadow-xs dark:hover:border-[#d1fe17]/50'
              >
                <img
                  src={asset.previewUrl}
                  alt={asset.label}
                  className='size-8 rounded-lg object-cover'
                />
                <span className='font-bold text-indigo-600 dark:text-[#d1fe17]'>
                  {asset.token}
                </span>
                <span className='max-w-[180px] truncate text-[var(--v-muted)]'>
                  {asset.label}
                </span>
              </button>
            ))}

            {onUploadImage && (
              <label className='inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[var(--v-line3)] px-3.5 text-[13px] font-medium text-[var(--v-muted)] transition hover:border-[var(--v-text)] hover:text-[var(--v-text)]'>
                <input
                  type='file'
                  accept='image/*'
                  className='hidden'
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) onUploadImage(f)
                    e.currentTarget.value = ''
                  }}
                />
                <ImagePlus className='size-4' />
                <span>上传新参考图</span>
              </label>
            )}
          </div>

          <div ref={modalBoxRef} className='hf-pb-wrap relative'>
            <div
              ref={modalMirrorRef}
              aria-hidden='true'
              className='hf-pb-mirror min-h-[52vh] max-h-[64vh] w-full rounded-2xl p-5 text-[15.5px] leading-[1.75]'
            >
              {promptSegments.map((seg) =>
                seg.isTag ? (
                  <mark
                    key={`m-${seg.id}`}
                    className={seg.isValid ? 'hf-pb-mark' : 'hf-pb-mark is-bad'}
                  >
                    {seg.text}
                  </mark>
                ) : (
                  <span key={`m-${seg.id}`}>{seg.text}</span>
                )
              )}
              {(value.endsWith('\n') || !value) && ' '}
            </div>
            <textarea
              ref={modalRef}
              value={value}
              onChange={(e) =>
                handleTextareaChange(
                  e.target.value,
                  e.target.selectionStart,
                  modalRef.current,
                  modalBoxRef.current
                )
              }
              onCompositionEnd={(e) => {
                refreshMentionAtCursor(
                  e.currentTarget.value,
                  e.currentTarget.selectionStart,
                  modalRef.current,
                  modalBoxRef.current
                )
              }}
              onClick={(e) => {
                refreshMentionAtCursor(
                  e.currentTarget.value,
                  e.currentTarget.selectionStart ?? e.currentTarget.value.length,
                  modalRef.current,
                  modalBoxRef.current
                )
              }}
              onKeyUp={(e) => {
                if (
                  ['ArrowLeft', 'ArrowRight', 'Home', 'End', '@'].includes(
                    e.key
                  )
                ) {
                  refreshMentionAtCursor(
                    e.currentTarget.value,
                    e.currentTarget.selectionStart ??
                      e.currentTarget.value.length,
                    modalRef.current,
                    modalBoxRef.current
                  )
                }
              }}
              onScroll={(e) => {
                if (modalMirrorRef.current) {
                  modalMirrorRef.current.scrollTop = e.currentTarget.scrollTop
                }
              }}
              onKeyDown={handleTextareaKeyDown}
              onPaste={handlePaste}
              placeholder={placeholder}
              rows={16}
              className='hf-pb-ta-overlay min-h-[52vh] max-h-[64vh] w-full resize-y rounded-2xl border border-[var(--v-line2)] p-5 text-[15.5px] leading-[1.75] outline-none focus:border-indigo-500/50 dark:focus:border-[#d1fe17]/50'
            />
            {isExpanded && renderMentionPopover('modal')}
          </div>

          <div className='flex flex-wrap items-center justify-between gap-3 pt-1'>
            <div className='flex flex-wrap items-center gap-2.5'>
              {showMentionButton && (
                <button
                  type='button'
                  onClick={() => {
                    setCaretOffset(null)
                    setManualMentionOpen((prev) => !prev)
                    setHighlightIndex(0)
                    modalRef.current?.focus()
                  }}
                  className='inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--v-line2)] bg-[var(--v-field)] px-3.5 text-xs font-medium text-[var(--v-text2)] transition hover:border-[var(--v-line3)] hover:text-[var(--v-text)]'
                >
                  <AtSign className='size-3.5 text-indigo-500 dark:text-[#d1fe17]' />
                  <span>插入 @ 引用</span>
                </button>
              )}
              {extraActions}
            </div>

            <div className='flex items-center gap-2.5'>
              <span className='mr-1 text-xs text-[var(--v-muted)] tabular-nums'>
                {value.length} 字符
              </span>
              <Button
                type='button'
                variant='outline'
                size='default'
                onClick={() => setIsExpanded(false)}
              >
                <Minimize2 className='mr-1.5 size-4' />
                收起完成
              </Button>
              {onSubmit && (
                <Button
                  type='button'
                  size='default'
                  onClick={() => {
                    setIsExpanded(false)
                    onSubmit()
                  }}
                >
                  立即提交生成
                </Button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
