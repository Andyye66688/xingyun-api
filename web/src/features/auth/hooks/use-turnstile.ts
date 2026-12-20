/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import i18next from 'i18next'
import { useCallback, useState } from 'react'
import { toast } from 'sonner'

import { useStatus } from '@/hooks/use-status'

/**
 * Hook for managing human verification (Cloudflare Turnstile or built-in SVG math captcha)
 */
export function useTurnstile() {
  const { status } = useStatus()
  const [turnstileToken, setTurnstileToken] = useState('')
  const [turnstileWidgetKey, setTurnstileWidgetKey] = useState(0)
  const clearToken = useCallback(() => setTurnstileToken(''), [])

  const isCloudflareTurnstile = Boolean(
    status?.turnstile_check ?? status?.data?.turnstile_check ?? false
  )
  const isBuiltinCaptcha = Boolean(
    status?.builtin_captcha ?? status?.data?.builtin_captcha ?? false
  )
  const isTurnstileEnabled = isCloudflareTurnstile || isBuiltinCaptcha
  const mode: 'turnstile' | 'builtin' = isCloudflareTurnstile
    ? 'turnstile'
    : 'builtin'
  const siteKey =
    status?.turnstile_site_key ?? status?.data?.turnstile_site_key ?? ''
  const turnstileReady = !isTurnstileEnabled
    ? true
    : isCloudflareTurnstile
      ? Boolean(siteKey && turnstileToken)
      : Boolean(turnstileToken)

  // Verification challenges are single-use even when the operation that follows fails.
  const consumeTurnstileToken = (): string | null => {
    if (!isTurnstileEnabled) return ''
    if (!turnstileReady) {
      toast.info(
        isCloudflareTurnstile
          ? i18next.t('Please wait a moment, human check is initializing...')
          : '请先完成人机验证码计算'
      )
      return null
    }
    const token = turnstileToken
    clearToken()
    setTurnstileWidgetKey((current) => current + 1)
    return token
  }

  return {
    isTurnstileEnabled,
    turnstileReady,
    turnstileWidgetKey,
    turnstileProps: {
      siteKey,
      mode,
      onVerify: setTurnstileToken,
      onExpire: clearToken,
    },
    consumeTurnstileToken,
  }
}
