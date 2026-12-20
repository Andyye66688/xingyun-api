/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.
*/
import { useState } from 'react'
import {
  ArrowLeft,
  Film,
  FolderOpen,
  Image as ImageIcon,
  LayoutGrid,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Wand2,
  Workflow,
} from 'lucide-react'

import { CURATED_VIDEO_GALLERY } from '@/features/media-studio/curated'

import {
  CANVAS_CURATED_LIBRARY,
  CANVAS_PRESET_TEMPLATES,
} from './presets'
import type { CanvasPresetTemplate, CanvasProject } from './types'

const HUB_COLLAGE_IMAGES = [
  '/studio-assets/showcase/hf-wuxia.jpg',
  '/studio-assets/showcase/hf-hypercar.jpg',
  '/studio-assets/showcase/hf-perfume.jpg',
  '/studio-assets/showcase/hf-dragon.jpg',
  '/studio-assets/showcase/hf-char-sheet.jpg',
  '/studio-assets/showcase/hf-ancient-inn.jpg',
  '/studio-assets/showcase/mj-neon-hypercar.jpg',
  '/studio-assets/showcase/mj-xianxia-silver.jpg',
  '/studio-assets/showcase/hf-couture.jpg',
  '/studio-assets/showcase/hf-orbital.jpg',
  '/studio-assets/showcase/mj-moon-immortal.jpg',
  '/studio-assets/showcase/hf-xianxia-ink.jpg',
]

const HUB_CATEGORIES = [
  '全部',
  '国风仙侠',
  '赛博朋克',
  '商业大片',
  '电影运镜',
] as const

const HUB_HERO_CHIPS = [
  {
    label: '雪夜竹林女剑客 · 首尾帧成片',
    prompt:
      '雪夜苍翠竹林，一袭白衣国风女剑客凌空转身拔剑，剑气震落漫天竹叶与雪花，360° 环绕慢动作',
  },
  {
    label: '黑曜石高定香水 · 商业 TVC',
    prompt:
      '黑曜石菱形切割香水瓶矗立在液态水银波纹中，暗金微光勾勒玻璃质感，缓慢推镜 10s',
  },
  {
    label: '赛博雨夜街头 · 多机位分镜',
    prompt:
      '2099 年雨夜霓虹东京高架桥，哑光黑超跑疾驰溅起水花，青蓝洋红霓虹反光，低机位高速跟拍',
  },
]

interface CanvasHubViewProps {
  projects: CanvasProject[]
  activeProjectId: string
  onBackToEditor: () => void
  onExitStudio: () => void
  onSelectProject: (projectId: string) => void
  onDeleteProject: (projectId: string) => void
  onLoadPreset: (template: CanvasPresetTemplate) => void
  onCreateBlankWithIdea: (ideaPrompt: string, attachFile?: File | null) => void
  onInsertLibraryItem: (item: (typeof CANVAS_CURATED_LIBRARY)[number]) => void
}

export function CanvasHubView({
  projects,
  activeProjectId,
  onBackToEditor,
  onExitStudio,
  onSelectProject,
  onDeleteProject,
  onLoadPreset,
  onCreateBlankWithIdea,
  onInsertLibraryItem,
}: CanvasHubViewProps) {
  const [hubTab, setHubTab] = useState<'square' | 'projects' | 'assets'>('square')
  const [ideaPrompt, setIdeaPrompt] = useState('')
  const [attachFile, setAttachFile] = useState<File | null>(null)
  const [attachPreview, setAttachPreview] = useState('')
  const [category, setCategory] = useState<string>('全部')
  const [searchQ, setSearchQ] = useState('')

  const filteredGallery = CURATED_VIDEO_GALLERY.filter((item) => {
    const q = searchQ.trim().toLowerCase()
    if (category !== '全部') {
      const hay = `${item.title} ${item.cam} ${item.prompt}`.toLowerCase()
      if (
        category === '国风仙侠' &&
        !/(竹|剑|侠|古|仙|龙|水墨)/.test(hay)
      ) {
        return false
      }
      if (
        category === '赛博朋克' &&
        !/(赛博|霓虹|超跑|未来|机械|太空)/.test(hay)
      ) {
        return false
      }
      if (
        category === '商业大片' &&
        !/(香水|高定|腕表|棚拍|商业|汽车)/.test(hay)
      ) {
        return false
      }
    }
    if (
      q &&
      !`${item.title} ${item.cam} ${item.prompt}`.toLowerCase().includes(q)
    ) {
      return false
    }
    return true
  })

  return (
    <div className='xyqp-hub-root'>
      {/* Sticky Top Hub Bar */}
      <div className='sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-white/10 bg-[#0a0a0c]/90 px-5 py-3 backdrop-blur-xl'>
        <div className='flex items-center gap-2'>
          <button
            type='button'
            className='xyqp-tbtn'
            onClick={onBackToEditor}
          >
            <ArrowLeft className='size-3.5' />
            <span>返回自由画布</span>
          </button>
          <div className='inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 p-1'>
            <button
              type='button'
              onClick={() => setHubTab('square')}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                hubTab === 'square'
                  ? 'bg-white text-black'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <span className='inline-flex items-center gap-1.5'>
                <Sparkles className='size-3' />
                创作广场
              </span>
            </button>
            <button
              type='button'
              onClick={() => setHubTab('projects')}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                hubTab === 'projects'
                  ? 'bg-white text-black'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <span className='inline-flex items-center gap-1.5'>
                <LayoutGrid className='size-3' />
                我的画布 ({projects.length})
              </span>
            </button>
            <button
              type='button'
              onClick={() => setHubTab('assets')}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                hubTab === 'assets'
                  ? 'bg-white text-black'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <span className='inline-flex items-center gap-1.5'>
                <FolderOpen className='size-3' />
                精选资产库 ({CANVAS_CURATED_LIBRARY.length})
              </span>
            </button>
          </div>
        </div>

        <div className='flex items-center gap-2'>
          <button
            type='button'
            className='xyqp-tbtn solid'
            onClick={() => onCreateBlankWithIdea('', null)}
          >
            <Plus className='size-3.5' />
            <span>新建自由画布</span>
          </button>
          <button
            type='button'
            className='xyqp-tbtn'
            onClick={onExitStudio}
          >
            <span>返回导演台</span>
          </button>
        </div>
      </div>

      {hubTab === 'projects' && (
        <div className='mx-auto max-w-[1380px] px-6 py-8'>
          <div className='mb-6 flex items-center justify-between'>
            <div>
              <h2 className='text-xl font-bold text-white'>我的无限画布项目</h2>
              <p className='mt-1 text-xs text-zinc-400'>
                所有画布节点、连线与生成结果自动实时保存至本地工作区
              </p>
            </div>
            <button
              type='button'
              className='xyqp-tbtn solid'
              onClick={() => onCreateBlankWithIdea('', null)}
            >
              <Plus className='size-3.5' />
              <span>新建画布</span>
            </button>
          </div>

          <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-3'>
            {projects.map((p, idx) => {
              const previewImg =
                p.nodes.find((n) => n.output?.poster || n.output?.url)?.output
                  ?.poster ||
                p.nodes.find((n) => n.output?.url)?.output?.url ||
                HUB_COLLAGE_IMAGES[idx % HUB_COLLAGE_IMAGES.length]
              const isCurrent = p.id === activeProjectId
              return (
                <article
                  key={p.id}
                  className={`xyqp-hub-poster flex flex-col justify-between ${
                    isCurrent ? 'ring-2 ring-violet-400/70' : ''
                  }`}
                  onClick={() => onSelectProject(p.id)}
                >
                  <div className='relative aspect-[16/10] w-full overflow-hidden bg-zinc-950'>
                    <img
                      src={previewImg}
                      alt={p.title}
                      className='h-full w-full object-cover opacity-85'
                    />
                    <div className='absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent' />
                    <span className='absolute top-3 left-3 rounded-full border border-white/15 bg-black/60 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur'>
                      {p.nodes.length} 节点 · {p.edges.length} 连线
                    </span>
                    {isCurrent && (
                      <span className='absolute top-3 right-3 rounded-full bg-violet-500 px-2.5 py-0.5 text-[10.5px] font-bold text-white'>
                        当前项目
                      </span>
                    )}
                    <div className='absolute right-3 bottom-3 left-3'>
                      <div className='truncate text-sm font-bold text-white'>
                        {p.title}
                      </div>
                      <div className='mt-0.5 truncate text-xs text-zinc-300/80'>
                        {p.description || '自由无限画布工作流'}
                      </div>
                    </div>
                  </div>
                  <div className='flex items-center justify-between border-t border-white/10 bg-[#121215] px-4 py-2.5'>
                    <span className='text-[11px] text-zinc-500'>
                      {new Date(p.updatedAt).toLocaleString()}
                    </span>
                    <div className='flex items-center gap-2'>
                      <button
                        type='button'
                        className='rounded-full bg-white px-3 py-1 text-[11.5px] font-semibold text-black hover:bg-zinc-200'
                        onClick={(e) => {
                          e.stopPropagation()
                          onSelectProject(p.id)
                        }}
                      >
                        打开画布
                      </button>
                      {projects.length > 1 && (
                        <button
                          type='button'
                          aria-label={`删除项目 ${p.title}`}
                          className='rounded-full border border-rose-500/30 p-1.5 text-rose-400 hover:bg-rose-500/15'
                          onClick={(e) => {
                            e.stopPropagation()
                            onDeleteProject(p.id)
                          }}
                        >
                          <Trash2 className='size-3.5' />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      )}

      {hubTab === 'assets' && (
        <div className='mx-auto max-w-[1380px] px-6 py-8'>
          <div className='mb-6 flex items-center justify-between'>
            <div>
              <h2 className='text-xl font-bold text-white'>画布精选资产库</h2>
              <p className='mt-1 text-xs text-zinc-400'>
                一键将官方高质感静帧与样片素材导入当前自由画布作为参考图
              </p>
            </div>
          </div>

          <div className='grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4'>
            {CANVAS_CURATED_LIBRARY.map((item) => (
              <article
                key={item.id}
                className='xyqp-hub-poster flex flex-col justify-between'
                onClick={() => onInsertLibraryItem(item)}
              >
                <div className='relative aspect-[4/3] overflow-hidden bg-zinc-950'>
                  <img
                    src={item.poster || item.url}
                    alt={item.title}
                    className='h-full w-full object-cover'
                  />
                  <div className='absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent' />
                  <span className='absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-0.5 text-[10.5px] font-semibold text-white backdrop-blur'>
                    {item.type === 'video' ? (
                      <Film className='size-3 text-amber-300' />
                    ) : (
                      <ImageIcon className='size-3 text-violet-300' />
                    )}
                    {item.type === 'video' ? '参考样片' : '精选图片'}
                  </span>
                  <div className='absolute right-3 bottom-3 left-3'>
                    <div className='truncate text-xs font-bold text-white'>
                      {item.title}
                    </div>
                  </div>
                </div>
                <div className='flex items-center justify-between border-t border-white/10 bg-[#121215] px-3 py-2'>
                  <span className='truncate text-[11px] text-zinc-400'>
                    {item.prompt.slice(0, 24)}
                  </span>
                  <button
                    type='button'
                    className='shrink-0 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-black'
                  >
                    载入画布 →
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {hubTab === 'square' && (
        <>
          {/* 1. Cinema Drifting Collage Hero + Omnibox */}
          <section className='xyqp-hub-hero'>
            <div className='xyqp-hub-collage' aria-hidden='true'>
              {HUB_COLLAGE_IMAGES.map((src) => (
                <img key={src} src={src} alt='' loading='lazy' />
              ))}
            </div>
            <div className='xyqp-hub-mist' aria-hidden='true' />

            <div className='relative z-10 w-full max-w-[960px] text-center'>
              <div className='mb-3 font-mono text-[11px] font-semibold tracking-[0.28em] text-white/55'>
                INFINITE CANVAS · CREATION SQUARE
              </div>
              <h1 className='text-3xl font-bold tracking-tight text-white sm:text-5xl'>
                星云 <span className='text-[#d1fe17]'>无限画布</span> 创作广场
              </h1>
              <p className='mx-auto mt-3 max-w-xl text-sm leading-relaxed text-zinc-300/80'>
                输入一句创意或上传首帧参考图，立即开启三栏无限画布工作流；或直接套用下方电影级预设模板。
              </p>

              <div className='mx-auto mt-8 max-w-[840px] rounded-[26px] border border-white/15 bg-[#121215]/95 p-4 text-left shadow-2xl'>
                {attachPreview && (
                  <div className='mb-3 flex items-center gap-2'>
                    <span className='inline-flex items-center gap-2 rounded-xl border border-violet-400/40 bg-violet-500/15 px-2.5 py-1 text-xs text-violet-200'>
                      <img
                        src={attachPreview}
                        alt=''
                        className='size-6 rounded object-cover'
                      />
                      <span>{attachFile?.name}</span>
                      <button
                        type='button'
                        className='ml-1 text-zinc-400 hover:text-white'
                        onClick={() => {
                          if (attachPreview) URL.revokeObjectURL(attachPreview)
                          setAttachFile(null)
                          setAttachPreview('')
                        }}
                      >
                        ×
                      </button>
                    </span>
                  </div>
                )}

                <div className='flex items-start gap-3'>
                  <label
                    className='flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-2xl border border-dashed border-white/25 bg-[#18181c] text-zinc-400 transition hover:border-white/50 hover:text-white'
                    title='上传首帧参考图并进入画布'
                  >
                    <input
                      type='file'
                      accept='image/*'
                      className='hidden'
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (!file) return
                        if (attachPreview) URL.revokeObjectURL(attachPreview)
                        setAttachFile(file)
                        setAttachPreview(URL.createObjectURL(file))
                        e.currentTarget.value = ''
                      }}
                    />
                    <Plus className='size-5' />
                  </label>

                  <textarea
                    rows={2}
                    value={ideaPrompt}
                    onChange={(e) => setIdeaPrompt(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                        e.preventDefault()
                        onCreateBlankWithIdea(ideaPrompt, attachFile)
                      }
                    }}
                    placeholder='输入一句故事或广告创意，一键带入无限画布自动铺设「剧本 → 生图 → 视频」连线节点...'
                    className='min-h-[64px] w-full resize-none bg-transparent pt-1 text-sm text-white outline-none placeholder:text-zinc-500'
                  />
                </div>

                <div className='mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3'>
                  <div className='flex flex-wrap items-center gap-2 text-xs text-zinc-400'>
                    <span className='inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1'>
                      <Workflow className='size-3.5 text-[#d1fe17]' />
                      <span>节点拖拽 · 音色设定 · AI 导演</span>
                    </span>
                    <button
                      type='button'
                      className='inline-flex items-center gap-1 rounded-full border border-white/15 px-3 py-1 text-zinc-300 hover:border-white/35 hover:text-white'
                      onClick={() => {
                        const pick =
                          HUB_HERO_CHIPS[
                            Math.floor(Math.random() * HUB_HERO_CHIPS.length)
                          ]
                        setIdeaPrompt(pick.prompt)
                      }}
                    >
                      <Wand2 className='size-3' />
                      <span>随机灵感</span>
                    </button>
                  </div>

                  <button
                    type='button'
                    onClick={() => onCreateBlankWithIdea(ideaPrompt, attachFile)}
                    className='inline-flex h-10 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-black transition hover:bg-zinc-200'
                  >
                    <Sparkles className='size-4' />
                    <span>进入自由画布</span>
                  </button>
                </div>
              </div>

              <div className='mt-5 flex flex-wrap items-center justify-center gap-2'>
                {HUB_HERO_CHIPS.map((chip) => (
                  <button
                    key={chip.label}
                    type='button'
                    onClick={() => setIdeaPrompt(chip.prompt)}
                    className='rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-medium text-zinc-200 backdrop-blur transition hover:border-white/35 hover:bg-white/10'
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* 2. Featured 2-Column Wide Canvas Scenario Templates */}
          <section className='mx-auto max-w-[1440px] px-6 pt-12 pb-6'>
            <div className='mb-5 flex items-end justify-between gap-4'>
              <div className='flex items-center gap-2.5'>
                <Workflow className='size-5 text-[#d1fe17]' />
                <h2 className='text-lg font-bold text-white'>
                  精选场景画布模板 · 点击一键载入自由画布
                </h2>
              </div>
              <button
                type='button'
                className='xyqp-tbtn'
                onClick={() => onCreateBlankWithIdea('', null)}
              >
                <Plus className='size-3.5' />
                <span>空白自由画布</span>
              </button>
            </div>

            <div className='grid gap-4 md:grid-cols-2'>
              {CANVAS_PRESET_TEMPLATES.map((tpl) => (
                <article
                  key={tpl.id}
                  className='xyqp-hub-poster aspect-[2.15/1]'
                  onClick={() => onLoadPreset(tpl)}
                >
                  <img
                    src={tpl.cover}
                    alt={tpl.title}
                    className='h-full w-full object-cover'
                  />
                  <div className='absolute inset-0 flex flex-col justify-between bg-gradient-to-t from-black/90 via-black/35 to-black/25 p-5'>
                    <div className='flex items-center justify-between'>
                      <span className='rounded-full border border-white/15 bg-black/50 px-3 py-0.5 text-xs font-medium text-white backdrop-blur'>
                        {tpl.nodeCountLabel}
                      </span>
                      <span className='rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#d1fe17]'>
                        {tpl.badge}
                      </span>
                    </div>
                    <div className='flex items-end justify-between gap-4'>
                      <div className='min-w-0'>
                        <h3 className='truncate text-lg font-bold text-white'>
                          {tpl.title}
                        </h3>
                        <p className='mt-1 line-clamp-1 text-xs text-zinc-300/80'>
                          {tpl.description}
                        </p>
                      </div>
                      <span className='shrink-0 rounded-full bg-white px-4 py-1.5 text-xs font-bold text-black'>
                        载入 →
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* 3. Filterable Inspiration Showcase */}
          <section className='mx-auto max-w-[1440px] px-6 pt-8 pb-16'>
            <div className='mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-3'>
              <div className='flex items-center gap-6 overflow-x-auto'>
                {HUB_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type='button'
                    onClick={() => setCategory(cat)}
                    className={`relative pb-2 text-sm font-semibold whitespace-nowrap transition ${
                      category === cat
                        ? 'text-white after:absolute after:right-0 after:bottom-[-13px] after:left-0 after:h-0.5 after:bg-white'
                        : 'text-zinc-500 hover:text-zinc-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <div className='relative w-full sm:w-64'>
                <Search className='pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-zinc-500' />
                <input
                  type='text'
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder='搜索灵感场景...'
                  className='h-9 w-full rounded-full border border-white/15 bg-[#121215] pr-4 pl-10 text-xs text-white outline-none focus:border-white/35'
                />
              </div>
            </div>

            <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
              {filteredGallery.map((item) => (
                <article
                  key={item.title}
                  className='xyqp-hub-poster aspect-[4/3]'
                  onClick={() => onCreateBlankWithIdea(item.prompt, null)}
                >
                  <img
                    src={item.img}
                    alt={item.title}
                    className='h-full w-full object-cover'
                  />
                  <div className='absolute inset-0 flex flex-col justify-between bg-gradient-to-t from-black/90 via-black/25 to-black/25 p-4'>
                    <div>
                      <span className='rounded-full border border-white/15 bg-black/55 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur'>
                        {item.cam} · {item.dur}
                      </span>
                    </div>
                    <div className='flex items-end justify-between gap-2'>
                      <div className='min-w-0'>
                        <div className='truncate text-sm font-bold text-white'>
                          {item.title}
                        </div>
                        <div className='mt-0.5 truncate text-[11px] text-zinc-300/75'>
                          {item.prompt}
                        </div>
                      </div>
                      <span className='shrink-0 rounded-full bg-white px-3 py-1 text-[11px] font-bold text-black'>
                        ✦ 做同款
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  )
}
