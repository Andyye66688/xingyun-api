import {
  ArrowUp,
  Bot,
  Check,
  ChevronDown,
  FileText,
  ImagePlus,
  Paperclip,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
  X,
} from 'lucide-react'
import {
  type ChangeEvent,
  type ClipboardEvent,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { toast } from 'sonner'

import {
  AGENT_SKILLS,
  compressImageAttachment,
  type CompressedImageAttachment,
  type DocTextAttachment,
  EFFORT_LEVELS,
  groupModelsByVendor,
  inferModelVendor,
  readDocAttachment,
  VENDOR_META,
  type VendorId,
} from '../../lib/agent-meta'
import type { GroupOption, ModelOption } from '../../types'
import { AgentModelLogo } from '../model-logo'

type ReasoningEffort = 'low' | 'medium' | 'high'
type OpenPopup = 'model' | 'effort' | 'skill' | null

const MAX_IMAGES = 4
const MAX_DOCS = 5

type AgentComposerProps = {
  text: string
  onTextChange: (next: string) => void
  onSubmit: (composedText: string) => void
  isGenerating?: boolean
  isModelLoading?: boolean
  onStop?: () => void
  models: ModelOption[]
  modelValue: string
  onModelChange: (model: string) => void
  groups: GroupOption[]
  groupValue: string
  onGroupChange: (group: string) => void
  reasoningEffort: ReasoningEffort
  onReasoningEffortChange: (effort: ReasoningEffort) => void
  activeSkillId: string
  onSkillChange: (skillId: string) => void
  onOpenSettings: () => void
}

export function AgentComposer({
  text,
  onTextChange,
  onSubmit,
  isGenerating = false,
  isModelLoading = false,
  onStop,
  models,
  modelValue,
  onModelChange,
  groups,
  groupValue,
  onGroupChange,
  reasoningEffort,
  onReasoningEffortChange,
  activeSkillId,
  onSkillChange,
  onOpenSettings,
}: AgentComposerProps) {
  const [openPop, setOpenPop] = useState<OpenPopup>(null)
  const [modelSearch, setModelSearch] = useState('')
  const [vendorFilter, setVendorFilter] = useState<VendorId | ''>('')
  const [images, setImages] = useState<CompressedImageAttachment[]>([])
  const [docs, setDocs] = useState<DocTextAttachment[]>([])
  const [isDragging, setIsDragging] = useState(false)

  const formRef = useRef<HTMLFormElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const imageInputRef = useRef<HTMLInputElement>(null)
  const docInputRef = useRef<HTMLInputElement>(null)
  const modelSearchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (!formRef.current) return
      const target = e.target as HTMLElement | null
      if (!target?.closest('.ag-pop-anchor')) {
        setOpenPop(null)
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    return () => document.removeEventListener('mousedown', handlePointerDown)
  }, [])

  useEffect(() => {
    if (openPop === 'model') {
      const timer = window.setTimeout(() => modelSearchRef.current?.focus(), 0)
      return () => window.clearTimeout(timer)
    }
  }, [openPop])

  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`
  }, [text])

  const selectedModel = useMemo(
    () => models.find((m) => m.value === modelValue) ?? models[0],
    [models, modelValue]
  )
  const activeModelId = selectedModel?.value || modelValue || ''
  const currentEffort =
    EFFORT_LEVELS.find((e) => e.id === reasoningEffort) ?? EFFORT_LEVELS[1]
  const activeSkill =
    AGENT_SKILLS.find((s) => s.id === activeSkillId) ?? AGENT_SKILLS[0]

  const availableVendors = useMemo(() => {
    const present = new Set<VendorId>()
    for (const m of models) {
      present.add(inferModelVendor(m.value))
    }
    return (Object.keys(VENDOR_META) as VendorId[]).filter(
      (v) => v !== 'other' && present.has(v)
    )
  }, [models])

  const groupedModels = useMemo(
    () => groupModelsByVendor(models, vendorFilter, modelSearch),
    [models, vendorFilter, modelSearch]
  )
  const matchedModelCount = useMemo(
    () => groupedModels.reduce((sum, g) => sum + g.items.length, 0),
    [groupedModels]
  )

  const addImageFiles = async (files: FileList | File[]) => {
    const list = [...files].filter((f) => f.type.startsWith('image/'))
    if (list.length === 0) return
    const room = Math.max(0, MAX_IMAGES - images.length)
    if (room === 0) {
      toast.info(`最多附加 ${MAX_IMAGES} 张图片`)
      return
    }
    const results = await Promise.allSettled(
      list.slice(0, room).map((file) => compressImageAttachment(file))
    )
    const added: CompressedImageAttachment[] = []
    for (const r of results) {
      if (r.status === 'fulfilled') {
        added.push(r.value)
      } else {
        toast.error(r.reason instanceof Error ? r.reason.message : '图片处理失败')
      }
    }
    if (added.length > 0) {
      setImages((prev) => [...prev, ...added].slice(0, MAX_IMAGES))
    }
  }

  const addDocFiles = async (files: FileList | File[]) => {
    const list = [...files]
    if (list.length === 0) return
    const room = Math.max(0, MAX_DOCS - docs.length)
    if (room === 0) {
      toast.info(`最多附加 ${MAX_DOCS} 个文档`)
      return
    }
    const results = await Promise.allSettled(
      list.slice(0, room).map((file) => readDocAttachment(file))
    )
    const added: DocTextAttachment[] = []
    for (const r of results) {
      if (r.status === 'fulfilled') {
        added.push(r.value)
      } else {
        toast.error(r.reason instanceof Error ? r.reason.message : '文档读取失败')
      }
    }
    if (added.length > 0) {
      setDocs((prev) => [...prev, ...added].slice(0, MAX_DOCS))
    }
  }

  const handleImageInput = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) void addImageFiles(e.target.files)
    e.target.value = ''
  }

  const handleDocInput = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) void addDocFiles(e.target.files)
    e.target.value = ''
  }

  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const pastedFiles = e.clipboardData?.files
    if (pastedFiles && pastedFiles.length > 0) {
      const hasImage = [...pastedFiles].some((f) =>
        f.type.startsWith('image/')
      )
      if (hasImage) {
        e.preventDefault()
        void addImageFiles(pastedFiles)
      }
    }
  }

  const handleDrop = (e: DragEvent<HTMLFormElement>) => {
    e.preventDefault()
    setIsDragging(false)
    if (e.dataTransfer?.files?.length) {
      void addImageFiles(e.dataTransfer.files)
    }
  }

  const canSubmit =
    !isGenerating &&
    !isModelLoading &&
    models.length > 0 &&
    (text.trim().length > 0 || images.length > 0 || docs.length > 0)

  const submitForm = (e?: FormEvent) => {
    e?.preventDefault()
    if (!canSubmit) return

    const parts: string[] = []
    if (docs.length > 0) {
      for (const d of docs) {
        parts.push(`【附件：${d.name}】\n${d.content}\n【附件结束】`)
      }
    }
    if (text.trim()) {
      parts.push(text.trim())
    }
    if (images.length > 0) {
      for (const img of images) {
        parts.push(`![${img.name}](${img.dataUrl})`)
      }
    }
    onSubmit(parts.join('\n\n'))
    setImages([])
    setDocs([])
    setOpenPop(null)
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      submitForm()
    }
  }

  return (
    <form
      ref={formRef}
      onSubmit={submitForm}
      onDragOver={(e) => {
        e.preventDefault()
        setIsDragging(true)
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={`ag-composer-box ${isDragging ? 'ring-2 ring-sky-500/40' : ''}`}
      autoComplete='off'
    >
      {models.length === 0 && !isModelLoading ? (
        <div className='mb-2.5 flex items-center gap-2 rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-600 dark:text-amber-300'>
          <Sparkles className='size-3.5 shrink-0' />
          <span>当前分组暂无可用对话模型，请切换渠道分组或在后台配置对话渠道。</span>
        </div>
      ) : null}

      {images.length > 0 ? (
        <div className='mb-2.5 flex flex-wrap items-center gap-2'>
          {images.map((img) => (
            <div
              key={img.id}
              className='relative h-14 w-14 overflow-hidden rounded-xl border border-black/10 dark:border-white/15'
            >
              <img
                src={img.dataUrl}
                alt={img.name}
                className='h-full w-full object-cover'
              />
              <button
                type='button'
                onClick={() =>
                  setImages((prev) => prev.filter((item) => item.id !== img.id))
                }
                className='absolute top-1 right-1 rounded-full bg-black/70 p-0.5 text-white hover:bg-red-600'
                aria-label='移除图片'
              >
                <X className='size-2.5' />
              </button>
            </div>
          ))}
          <span className='text-xs text-[var(--a-dim)]'>
            {images.length}/{MAX_IMAGES} 张视觉图片
          </span>
        </div>
      ) : null}

      {docs.length > 0 ? (
        <div className='mb-2.5 flex flex-wrap items-center gap-2'>
          {docs.map((doc) => (
            <span
              key={doc.id}
              className='inline-flex items-center gap-1.5 rounded-xl border border-[var(--a-line2)] bg-[var(--a-hover)] px-2.5 py-1 text-xs'
            >
              <FileText className='size-3.5 text-sky-500' />
              <span className='max-w-[140px] truncate font-medium'>
                {doc.name}
              </span>
              <span className='text-[11px] text-[var(--a-dim)]'>
                {doc.chars >= 10000
                  ? `${(doc.chars / 10000).toFixed(1)} 万字`
                  : `${doc.chars} 字`}
              </span>
              <button
                type='button'
                onClick={() =>
                  setDocs((prev) => prev.filter((item) => item.id !== doc.id))
                }
                className='text-[var(--a-muted)] hover:text-red-500'
                aria-label='移除文档'
              >
                <X className='size-3' />
              </button>
            </span>
          ))}
        </div>
      ) : null}

      <textarea
        ref={textareaRef}
        rows={2}
        value={text}
        onChange={(e) => onTextChange(e.target.value)}
        onPaste={handlePaste}
        onKeyDown={handleKeyDown}
        placeholder='由一个想法或问题开始…（Enter 发送，Shift + Enter 换行，可直接粘贴图片，或上传文档）'
        className='ag-composer-ta'
      />

      <div className='ag-bar'>
        {/* Upload Image */}
        <button
          type='button'
          className='ag-icon-pill'
          onClick={() => imageInputRef.current?.click()}
          title={`上传图片（最多 ${MAX_IMAGES} 张，支持直接粘贴或拖拽）`}
        >
          <ImagePlus className='size-4' />
        </button>
        <input
          ref={imageInputRef}
          type='file'
          accept='image/png,image/jpeg,image/webp,image/gif'
          multiple
          hidden
          onChange={handleImageInput}
        />

        {/* Upload Text/Code Document */}
        <button
          type='button'
          className='ag-icon-pill'
          onClick={() => docInputRef.current?.click()}
          title={`上传文档/代码（TXT / MD / JSON / CSV / 代码等，最多 ${MAX_DOCS} 个）`}
        >
          <Paperclip className='size-4' />
        </button>
        <input
          ref={docInputRef}
          type='file'
          accept='.txt,.md,.markdown,.csv,.tsv,.json,.jsonl,.xml,.yaml,.yml,.log,.html,.css,.js,.ts,.tsx,.jsx,.py,.go,.java,.sql,.sh,.srt'
          multiple
          hidden
          onChange={handleDocInput}
        />

        {/* Model Picker Popover */}
        <div className='ag-pop-anchor'>
          <button
            type='button'
            className={`ag-pill ${openPop === 'model' ? 'is-open' : ''}`}
            disabled={isModelLoading || models.length === 0}
            onClick={() =>
              setOpenPop((prev) => (prev === 'model' ? null : 'model'))
            }
            title='选择对话模型'
          >
            <AgentModelLogo modelId={activeModelId} size='xs' />
            <span className='max-w-[160px] truncate'>
              {selectedModel?.label || modelValue || '选择模型'}
            </span>
            <ChevronDown className='size-3 opacity-55' />
          </button>

          {openPop === 'model' ? (
            <div className='ag-pop ag-ms' role='dialog' aria-label='选择模型'>
              <div className='ag-ms-top'>
                <label className='ag-ms-search'>
                  <Search className='size-3.5 shrink-0' />
                  <input
                    ref={modelSearchRef}
                    type='text'
                    value={modelSearch}
                    onChange={(e) => setModelSearch(e.target.value)}
                    placeholder='搜索模型名称…'
                    autoComplete='off'
                  />
                </label>
                <div className='ag-ms-chips'>
                  <button
                    type='button'
                    className={vendorFilter === '' ? 'is-on' : ''}
                    onClick={() => setVendorFilter('')}
                  >
                    全部
                  </button>
                  {availableVendors.map((v) => (
                    <button
                      key={v}
                      type='button'
                      className={vendorFilter === v ? 'is-on' : ''}
                      onClick={() =>
                        setVendorFilter((prev) => (prev === v ? '' : v))
                      }
                    >
                      <img
                        src={VENDOR_META[v].logo}
                        alt=''
                        className={`size-3.5 shrink-0 object-contain ${VENDOR_META[v].mono ? 'dark:invert' : ''}`}
                      />
                      <span>{VENDOR_META[v].label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className='ag-ms-list'>
                {groupedModels.length === 0 ? (
                  <div className='py-8 text-center text-xs text-[var(--a-dim)]'>
                    没有匹配的模型
                  </div>
                ) : (
                  groupedModels.map((grp) => (
                    <div key={grp.vendor}>
                      <div className='ag-ms-group'>{grp.label}</div>
                      {grp.items.map((item) => {
                        const isSelected = item.value === selectedModel?.value
                        return (
                          <button
                            key={item.value}
                            type='button'
                            className={`ag-ms-item ${isSelected ? 'is-on' : ''}`}
                            onClick={() => {
                              onModelChange(item.value)
                              setOpenPop(null)
                            }}
                          >
                            <AgentModelLogo modelId={item.value} size='md' />
                            <span className='min-w-0 flex-1'>
                              <b className='block truncate text-xs font-medium text-[var(--a-text)]'>
                                {item.label}
                              </b>
                            </span>
                            {isSelected ? (
                              <Check className='size-3.5 shrink-0 text-[var(--a-accent)]' />
                            ) : null}
                          </button>
                        )
                      })}
                    </div>
                  ))
                )}
              </div>

              <div className='ag-ms-foot'>
                <span>共 {matchedModelCount} 个模型</span>
                <div className='flex items-center gap-2'>
                  {groups.length > 1 ? (
                    <select
                      aria-label='渠道分组'
                      value={groupValue}
                      onChange={(e) => onGroupChange(e.target.value)}
                      className='rounded-md border border-[var(--a-line2)] bg-[var(--a-solid)] px-1.5 py-0.5 text-[11px] text-[var(--a-text)] outline-none'
                    >
                      {groups.map((g) => (
                        <option key={g.value} value={g.value}>
                          分组: {g.label}
                        </option>
                      ))}
                    </select>
                  ) : null}
                  <span className='inline-flex items-center gap-1'>
                    <ShieldCheck className='size-3' />
                    选哪个就由哪个回答
                  </span>
                </div>
              </div>
            </div>
          ) : null}
        </div>

        {/* Interactive Thinking Effort Slider Popover */}
        <div className='ag-pop-anchor'>
          <button
            type='button'
            className={`ag-pill ${openPop === 'effort' ? 'is-open' : ''}`}
            onClick={() =>
              setOpenPop((prev) => (prev === 'effort' ? null : 'effort'))
            }
            title={`思考强度：${currentEffort.label}`}
          >
            <span
              className='inline-block size-2 rounded-full'
              style={{ backgroundColor: currentEffort.color }}
            />
            <span>思考 · {currentEffort.label}</span>
            <ChevronDown className='size-3 opacity-55' />
          </button>

          {openPop === 'effort' ? (
            <div className='ag-pop ag-ev' role='dialog' aria-label='思考强度'>
              <div className='mb-2 flex items-center justify-between text-xs'>
                <span className='font-semibold text-[var(--a-text)]'>
                  思考强度：{currentEffort.label}
                </span>
                <span className='rounded-full bg-[var(--a-hover)] px-2 py-0.5 text-[10px] text-[var(--a-muted)]'>
                  {currentEffort.id === 'medium' ? '默认推荐' : currentEffort.id.toUpperCase()}
                </span>
              </div>

              <div
                className='ag-ev-track'
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect()
                  const ratio = (e.clientX - rect.left) / Math.max(1, rect.width)
                  const idx = Math.min(
                    EFFORT_LEVELS.length - 1,
                    Math.max(0, Math.round(ratio * (EFFORT_LEVELS.length - 1)))
                  )
                  onReasoningEffortChange(EFFORT_LEVELS[idx].id)
                }}
              >
                <div className='ag-ev-base'>
                  <div
                    className='ag-ev-fill'
                    style={{ width: `${currentEffort.percent}%` }}
                  />
                </div>
                <div
                  className='ag-ev-knob'
                  style={{
                    left: `${currentEffort.percent}%`,
                    borderColor: currentEffort.color,
                  }}
                />
              </div>

              <div className='mt-2 flex items-center justify-between gap-1'>
                {EFFORT_LEVELS.map((eff) => (
                  <button
                    key={eff.id}
                    type='button'
                    onClick={() => onReasoningEffortChange(eff.id)}
                    className={`rounded-lg px-2 py-1 text-xs font-medium transition ${
                      eff.id === currentEffort.id
                        ? 'bg-[var(--a-active)] text-[var(--a-text)]'
                        : 'text-[var(--a-muted)] hover:text-[var(--a-text)]'
                    }`}
                  >
                    {eff.label}
                  </button>
                ))}
              </div>
              <p className='mt-2 text-[11.5px] leading-relaxed text-[var(--a-muted)]'>
                {currentEffort.hint}
              </p>
            </div>
          ) : null}
        </div>

        {/* Expert Skill Selector Popover */}
        <div className='ag-pop-anchor'>
          <button
            type='button'
            className={`ag-pill ${activeSkillId !== 'general' ? 'is-on' : ''} ${openPop === 'skill' ? 'is-open' : ''}`}
            onClick={() =>
              setOpenPop((prev) => (prev === 'skill' ? null : 'skill'))
            }
            title='切换专家 Skill 角色'
          >
            <Sparkles className='size-3.5' />
            <span>
              {activeSkillId === 'general' ? 'Skill' : activeSkill.name}
            </span>
            <ChevronDown className='size-3 opacity-55' />
          </button>

          {openPop === 'skill' ? (
            <div
              className='ag-pop w-[300px] p-2'
              role='dialog'
              aria-label='选择技能'
            >
              <div className='flex items-center justify-between px-2.5 py-1.5 text-xs'>
                <strong className='text-[var(--a-text)]'>选择专家 Skill</strong>
                <span className='text-[11px] text-[var(--a-dim)]'>
                  自动注入人设提示词
                </span>
              </div>
              <div className='mt-1 space-y-1'>
                {AGENT_SKILLS.map((skill) => {
                  const isOn = skill.id === activeSkillId
                  return (
                    <button
                      key={skill.id}
                      type='button'
                      onClick={() => {
                        onSkillChange(skill.id)
                        setOpenPop(null)
                      }}
                      className={`flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-left transition ${
                        isOn
                          ? 'bg-[var(--a-active)] text-[var(--a-text)]'
                          : 'hover:bg-[var(--a-hover)]'
                      }`}
                    >
                      <span className='mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-lg bg-black/6 text-[var(--a-accent)] dark:bg-white/10'>
                        {skill.id === 'general' ? (
                          <Bot className='size-3.5' />
                        ) : (
                          <Sparkles className='size-3.5' />
                        )}
                      </span>
                      <span className='min-w-0 flex-1'>
                        <strong className='block text-xs font-semibold text-[var(--a-text)]'>
                          {skill.name}
                        </strong>
                        <em className='mt-0.5 block text-[11px] not-italic text-[var(--a-muted)]'>
                          {skill.description}
                        </em>
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          ) : null}
        </div>

        <span className='flex-1' />

        {/* Advanced Parameters Drawer Trigger */}
        <button
          type='button'
          className='ag-icon-pill'
          onClick={onOpenSettings}
          title='Agent 参数与系统提示词设置'
        >
          <SlidersHorizontal className='size-4' />
        </button>

        {/* Send / Stop Circle Button */}
        {isGenerating && onStop ? (
          <button
            type='button'
            className='ag-send-circle is-stop'
            onClick={onStop}
          >
            <Square className='size-3 fill-current' />
            <span>停止</span>
          </button>
        ) : (
          <button
            type='submit'
            className='ag-send-circle'
            disabled={!canSubmit}
            aria-label='发送'
          >
            <ArrowUp className='size-4' />
          </button>
        )}
      </div>
    </form>
  )
}
