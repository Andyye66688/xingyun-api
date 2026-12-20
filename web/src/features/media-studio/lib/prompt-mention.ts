/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.
*/

export interface StudioMentionAsset {
  id: string
  token: string
  label: string
  previewUrl: string
  hint?: string
}

export interface ActiveMentionMatch {
  start: number
  end: number
  query: string
}

export function detectMentionAtCursor(
  text: string,
  cursorPos: number
): ActiveMentionMatch | null {
  const before = text.slice(0, Math.max(0, cursorPos))
  const match = before.match(/@([^\s@]{0,16})$/)
  if (!match || match.index === undefined) return null
  return {
    start: match.index,
    end: cursorPos,
    query: match[1] || '',
  }
}

export function insertTokenIntoText(
  text: string,
  token: string,
  selectionStart: number | null | undefined,
  selectionEnd: number | null | undefined,
  activeMention?: ActiveMentionMatch | null
): { nextText: string; nextCursor: number } {
  const start =
    activeMention?.start ??
    (typeof selectionStart === 'number' ? selectionStart : text.length)
  const end =
    activeMention?.end ??
    (typeof selectionEnd === 'number' ? selectionEnd : text.length)

  const prefix = text.slice(0, start)
  const suffix = text.slice(end)
  const insertStr = `${token} `
  const nextText = `${prefix}${insertStr}${suffix}`
  return {
    nextText,
    nextCursor: prefix.length + insertStr.length,
  }
}
