/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.
*/
import { Upload, User, X } from 'lucide-react'
import { toast } from 'sonner'

import { CANVAS_VOICE_PRESETS, getOrCreateVoiceProfile } from './presets'
import type { CanvasNode, CanvasVoiceProfile } from './types'

interface CharacterVoiceDrawerProps {
  node: CanvasNode
  canvasAudioNodes: CanvasNode[]
  onClose: () => void
  onUpdateNode: (
    patch: Partial<CanvasNode>,
    configPatch?: Partial<CanvasNode['config']>
  ) => void
}

export function CharacterVoiceDrawer({
  node,
  canvasAudioNodes,
  onClose,
  onUpdateNode,
}: CharacterVoiceDrawerProps) {
  const vp = getOrCreateVoiceProfile(node)

  const patchVoice = (patch: Partial<CanvasVoiceProfile>) => {
    onUpdateNode({}, { voiceProfile: { ...vp, ...patch } })
  }

  return (
    <div
      className='xyqp-char-drawer'
      data-no-drag='1'
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div className='mb-2.5 flex items-center justify-between'>
        <strong className='inline-flex items-center gap-1.5 text-[13px]'>
          <User className='size-3.5 text-violet-400' />
          <span>角色设定与音色</span>
        </strong>
        <button
          type='button'
          className='xyqp-ct-btn h-6 px-1.5'
          onClick={onClose}
          title='关闭音色设置'
        >
          <X className='size-3.5' />
        </button>
      </div>

      <div className='xyqp-cd-field'>
        <label>角色名称</label>
        <input
          className='xyqp-cd-inp'
          value={node.title}
          placeholder='输入角色名字，如 林墨'
          onChange={(e) => {
            const val = e.target.value
            onUpdateNode(
              { title: val },
              { voiceProfile: { ...vp, roleName: val } }
            )
          }}
        />
      </div>

      <div className='xyqp-cd-field'>
        <label>形象名称</label>
        <input
          className='xyqp-cd-inp'
          value={vp.lookName || '基础形象'}
          placeholder='基础形象 / 战袍形态'
          onChange={(e) => patchVoice({ lookName: e.target.value })}
        />
      </div>

      <div className='xyqp-cd-field'>
        <label>形象音色</label>
        <div
          className={`xyqp-cd-box ${vp.voiceMode !== 'audio' ? 'active' : ''}`}
        >
          <textarea
            className='xyqp-cd-ta'
            value={vp.voiceDesc || ''}
            placeholder='请输入音色描述（例如：清冷克制的青年女声，语速沉稳）'
            onChange={(e) =>
              patchVoice({ voiceMode: 'text', voiceDesc: e.target.value })
            }
          />
          <div className='my-1.5 flex flex-wrap gap-1'>
            {CANVAS_VOICE_PRESETS.slice(0, 5).map(([pid, plbl, pdesc]) => (
              <button
                key={pid}
                type='button'
                className='xyqp-cd-chip'
                onClick={() =>
                  patchVoice({
                    voiceMode: 'text',
                    voicePreset: pid,
                    voiceDesc: pdesc,
                  })
                }
              >
                {plbl}
              </button>
            ))}
          </div>
          <button
            type='button'
            className={`xyqp-cd-radio ${vp.voiceMode !== 'audio' ? 'active' : ''}`}
            onClick={() => patchVoice({ voiceMode: 'text' })}
          >
            <span className='dot' />
            <span>文本音色</span>
          </button>
        </div>
      </div>

      <div className={`xyqp-cd-box ${vp.voiceMode === 'audio' ? 'active' : ''}`}>
        <div className='mb-2 grid grid-cols-1 gap-1.5'>
          <label className='xyqp-cd-act-btn cursor-pointer'>
            <input
              type='file'
              accept='audio/*'
              className='hidden'
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (!file) return
                const reader = new FileReader()
                reader.addEventListener('load', () => {
                  const dataUrl = String(reader.result || '')
                  if (!dataUrl) return
                  patchVoice({
                    voiceMode: 'audio',
                    audioUrl: dataUrl,
                    audioName: file.name,
                    audioSourceNodeId: '',
                  })
                  toast.success(`已为角色绑定音频：${file.name}`)
                })
                reader.readAsDataURL(file)
                e.currentTarget.value = ''
              }}
            />
            <Upload className='size-3.5' />
            <span>上传角色音频（MP3 / WAV）</span>
          </label>
        </div>

        {vp.audioUrl && (
          <div className='mb-2 rounded-lg border border-white/10 bg-black/40 p-1.5'>
            <div className='mb-1 flex items-center justify-between text-[11px]'>
              <span className='max-w-[175px] truncate font-semibold text-[#d1fe17]'>
                🎵 {vp.audioName || '已绑定音频'}
              </span>
              <button
                type='button'
                className='text-[11px] opacity-65 hover:opacity-100'
                onClick={() =>
                  patchVoice({
                    audioUrl: '',
                    audioName: '',
                    audioSourceNodeId: '',
                    voiceMode: 'text',
                  })
                }
              >
                移除
              </button>
            </div>
            <audio src={vp.audioUrl} controls className='h-7 w-full' />
          </div>
        )}

        <div className='flex items-center justify-between gap-2'>
          <button
            type='button'
            className={`xyqp-cd-radio ${vp.voiceMode === 'audio' ? 'active' : ''}`}
            onClick={() => patchVoice({ voiceMode: 'audio' })}
          >
            <span className='dot' />
            <span>音频音色</span>
          </button>
          {canvasAudioNodes.length > 0 ? (
            <select
              className='xyqp-cd-bind-sel'
              value={vp.audioSourceNodeId || ''}
              onChange={(e) => {
                const picked = canvasAudioNodes.find(
                  (an) => an.id === e.target.value
                )
                if (!picked?.output?.url) return
                patchVoice({
                  voiceMode: 'audio',
                  audioUrl: picked.output.url,
                  audioName: picked.output.filename || picked.title,
                  audioSourceNodeId: picked.id,
                })
                toast.success(`已绑定画布音频「${picked.title}」`)
              }}
            >
              <option value=''>绑定已有音频 ▾</option>
              {canvasAudioNodes.map((an) => (
                <option key={an.id} value={an.id}>
                  {an.config.tag || an.title}
                </option>
              ))}
            </select>
          ) : (
            <span className='text-[11px] opacity-55'>可连入音频节点</span>
          )}
        </div>
      </div>
    </div>
  )
}
