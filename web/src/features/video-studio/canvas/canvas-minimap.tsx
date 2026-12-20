/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.
*/
import { useRef } from 'react'

import { getCardEstimatedHeight, getCardWidth } from './presets'
import type { CanvasNode } from './types'

interface CanvasMinimapProps {
  nodes: CanvasNode[]
  selectedNodeIds: Set<string>
  panX: number
  panY: number
  zoom: number
  stageWidth: number
  stageHeight: number
  onJumpTo: (nextPanX: number, nextPanY: number) => void
}

const MM_W = 180
const MM_H = 104

export function CanvasMinimap({
  nodes,
  selectedNodeIds,
  panX,
  panY,
  zoom,
  stageWidth,
  stageHeight,
  onJumpTo,
}: CanvasMinimapProps) {
  const boxRef = useRef<HTMLDivElement | null>(null)

  let minX = -100
  let minY = -80
  let maxX = 1400
  let maxY = 820
  for (const n of nodes) {
    const w = getCardWidth(n)
    const h = getCardEstimatedHeight(n)
    minX = Math.min(minX, n.x - 100)
    minY = Math.min(minY, n.y - 100)
    maxX = Math.max(maxX, n.x + w + 100)
    maxY = Math.max(maxY, n.y + h + 80)
  }

  const spanX = Math.max(400, maxX - minX)
  const spanY = Math.max(300, maxY - minY)
  const scale = Math.min(MM_W / spanX, MM_H / spanY)
  const ox = (MM_W - spanX * scale) / 2
  const oy = (MM_H - spanY * scale) / 2

  const vx = ox + (-panX / zoom - minX) * scale
  const vy = oy + (-panY / zoom - minY) * scale
  const vw = Math.max(12, (Math.max(400, stageWidth) / zoom) * scale)
  const vh = Math.max(10, (Math.max(300, stageHeight) / zoom) * scale)

  const colorMap: Record<string, string> = {
    text: '#10b981',
    image: '#a78bfa',
    video: '#f97316',
    audio: '#38bdf8',
    group: '#71717a',
  }

  const jumpAt = (clientX: number, clientY: number) => {
    const el = boxRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const cx = (clientX - rect.left - ox) / scale + minX
    const cy = (clientY - rect.top - oy) / scale + minY
    onJumpTo(
      Math.round(Math.max(400, stageWidth) / 2 - cx * zoom),
      Math.round(Math.max(300, stageHeight) / 2 - cy * zoom)
    )
  }

  return (
    <div
      ref={boxRef}
      className='xyqp-minimap'
      aria-label='画布小地图'
      style={{
        width: MM_W,
        height: MM_H,
        background: 'var(--p-surface)',
        border: '1px solid var(--p-border-hi)',
        borderRadius: 10,
        position: 'relative',
        overflow: 'hidden',
        cursor: 'pointer',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
      }}
      onMouseDown={(e) => {
        e.stopPropagation()
        jumpAt(e.clientX, e.clientY)
        const onMove = (me: MouseEvent) => jumpAt(me.clientX, me.clientY)
        const onUp = () => {
          window.removeEventListener('mousemove', onMove)
          window.removeEventListener('mouseup', onUp)
        }
        window.addEventListener('mousemove', onMove)
        window.addEventListener('mouseup', onUp)
      }}
      title='点击或拖动小地图快速定位画布视野'
    >
      {nodes.map((n) => {
        const w = getCardWidth(n)
        const h = getCardEstimatedHeight(n)
        const selected = selectedNodeIds.has(n.id)
        return (
          <div
            key={n.id}
            style={{
              position: 'absolute',
              left: ox + (n.x - minX) * scale,
              top: oy + (n.y - minY) * scale,
              width: Math.max(8, w * scale),
              height: Math.max(6, h * scale),
              borderRadius: 2,
              background: selected
                ? '#d1fe17'
                : colorMap[n.type] || '#a78bfa',
              opacity: n.type === 'group' ? 0.22 : 0.88,
            }}
          />
        )
      })}
      <div
        style={{
          position: 'absolute',
          left: vx,
          top: vy,
          width: vw,
          height: vh,
          border: '1px solid #d1fe17',
          background: 'rgba(209, 254, 23, 0.1)',
          borderRadius: 2,
          pointerEvents: 'none',
        }}
      />
    </div>
  )
}
