/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.
*/
import { CANVAS_PRESET_TEMPLATES } from './presets'
import type { CanvasProject } from './types'

const PROJECTS_STORAGE_KEY = 'newapi_video_infinite_canvas_projects_v1'
const ACTIVE_PROJECT_KEY = 'newapi_video_infinite_canvas_active_id_v1'

export function readCanvasProjects(): CanvasProject[] {
  if (typeof window === 'undefined') {
    return [CANVAS_PRESET_TEMPLATES[0].createProject()]
  }
  try {
    const raw = window.localStorage.getItem(PROJECTS_STORAGE_KEY)
    if (!raw) {
      const initial = [
        CANVAS_PRESET_TEMPLATES[0].createProject(),
        CANVAS_PRESET_TEMPLATES[1].createProject(),
      ]
      window.localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(initial))
      return initial
    }
    const parsed = JSON.parse(raw) as unknown
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as CanvasProject[]
    }
  } catch {
    // ignore storage errors
  }
  return [CANVAS_PRESET_TEMPLATES[0].createProject()]
}

export function writeCanvasProjects(projects: CanvasProject[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(
      PROJECTS_STORAGE_KEY,
      JSON.stringify(projects.slice(0, 20))
    )
  } catch {
    // ignore storage quota errors
  }
}

export function readActiveCanvasProjectId(): string | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage.getItem(ACTIVE_PROJECT_KEY)
  } catch {
    return null
  }
}

export function writeActiveCanvasProjectId(id: string): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(ACTIVE_PROJECT_KEY, id)
  } catch {
    // ignore
  }
}
