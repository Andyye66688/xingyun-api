/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.
*/
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { StudioPromptBox } from '../components/prompt-mention-editor'
import {
  insertTokenIntoText,
  type StudioMentionAsset,
} from '../lib/prompt-mention'

const SAMPLE_ASSETS: StudioMentionAsset[] = [
  {
    id: 'a1',
    token: '@图1',
    label: 'girl-role.png',
    previewUrl: '/studio-assets/showcase/hf-xianxia-white.jpg',
    hint: '全能参考素材 1',
  },
  {
    id: 'a2',
    token: '@图2',
    label: 'demon-king.png',
    previewUrl: '/studio-assets/showcase/hf-wuxia.jpg',
    hint: '全能参考素材 2',
  },
]

function Harness({ initial = '' }: { initial?: string }) {
  const [value, setValue] = useState(initial)
  return (
    <StudioPromptBox
      value={value}
      onChange={setValue}
      assets={SAMPLE_ASSETS}
      onSubmit={vi.fn()}
      placeholder='输入镜头描述...'
      title='AI 视频导演脚本全屏编辑器'
    />
  )
}

describe('StudioPromptBox @ mention & expand editor', () => {
  it('inserts @图1 cleanly at cursor replacing @ query', () => {
    const res = insertTokenIntoText('白裙女修@：气质冷冽', '@图1', 5, 5, {
      start: 4,
      end: 5,
      query: '',
    })
    expect(res.nextText).toBe('白裙女修@图1 ：气质冷冽')
    expect(res.nextCursor).toBe(8)
  })

  it('opens @ mention listbox when typing @ right after Chinese characters and inserts selected asset', async () => {
    const user = userEvent.setup()
    render(<Harness />)

    const ta = screen.getByPlaceholderText('输入镜头描述...')
    await user.click(ta)
    await user.type(ta, '白裙女修@')

    const listbox = await screen.findByRole('listbox', {
      name: '选择要引用的资产图片',
    })
    expect(listbox).toBeInTheDocument()
    expect(listbox).toHaveClass('hf-mention-popover')
    expect(listbox).not.toHaveClass('hf-popover')
    expect(listbox).not.toHaveClass('is-modal')
    expect(screen.getByText('girl-role.png')).toBeInTheDocument()
    expect(screen.getByText('demon-king.png')).toBeInTheDocument()

    await user.click(screen.getByText('demon-king.png'))
    await waitFor(() => {
      expect((ta as HTMLTextAreaElement).value).toBe('白裙女修@图2 ')
    })

    // @图2 highlights cleanly in mirror backdrop while unattached @图3 warns
    const validMarks = document.querySelectorAll('.hf-pb-mark:not(.is-bad)')
    expect(validMarks.length).toBeGreaterThan(0)
    await user.type(ta, '@图3')
    await waitFor(() => {
      expect(document.querySelectorAll('.hf-pb-mark.is-bad').length).toBe(1)
    })
  })

  it('expands into a spacious fullscreen script dialog via 放大 button', async () => {
    const user = userEvent.setup()
    render(<Harness initial='角色锁定' />)

    await user.click(screen.getByRole('button', { name: '放大' }))
    await waitFor(() => {
      expect(screen.getByText('AI 视频导演脚本全屏编辑器')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /收起完成/ })).toBeInTheDocument()
    })

    const dialogContent = document.querySelector('[data-slot="dialog-content"]')
    expect(dialogContent).toHaveClass('sm:max-w-[min(1120px,94vw)]')

    await user.click(screen.getByRole('button', { name: /插入 @ 引用/ }))
    const modalListbox = await screen.findByRole('listbox', {
      name: '选择要引用的资产图片',
    })
    expect(modalListbox).toHaveClass('hf-mention-popover', 'is-modal')

    // Click quick-insert asset chip inside expanded modal
    const modalChip = screen.getAllByText('@图1')[0]
    await user.click(modalChip)

    await user.click(screen.getByRole('button', { name: /收起完成/ }))
    await waitFor(() => {
      expect(
        screen.queryByText('AI 视频导演脚本全屏编辑器')
      ).not.toBeInTheDocument()
      expect(
        (screen.getByPlaceholderText('输入镜头描述...') as HTMLTextAreaElement)
          .value
      ).toContain('@图1')
    })
  })
})
