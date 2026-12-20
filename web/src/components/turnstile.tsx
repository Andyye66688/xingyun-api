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
import { RefreshCw, ShieldCheck } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'

declare global {
  interface Window {
    turnstile?: {
      render: (element: HTMLElement, options: Record<string, unknown>) => string
      remove: (widgetId: string) => void
    }
  }
}

interface TurnstileProps {
  siteKey: string
  mode?: 'turnstile' | 'builtin'
  onVerify: (token: string) => void
  onExpire?: () => void
  className?: string
}

function BuiltinCaptchaWidget({
  onVerify,
  onExpire,
  className,
}: Pick<TurnstileProps, 'onVerify' | 'onExpire' | 'className'>) {
  const [challengeId, setChallengeId] = useState('')
  const [svgMarkup, setSvgMarkup] = useState('')
  const [answer, setAnswer] = useState('')
  const [loading, setLoading] = useState(false)

  const loadChallenge = useCallback(async () => {
    setLoading(true)
    setAnswer('')
    onExpire?.()
    try {
      const res = await api.get<{
        success: boolean
        data?: { id: string; svg: string }
      }>('/api/captcha', { skipAuthRefresh: true, skipErrorHandler: true })
      if (res.data?.success && res.data.data) {
        setChallengeId(res.data.data.id)
        setSvgMarkup(res.data.data.svg)
      }
    } catch {
      /* ignore transient fetch failure; user can click refresh */
    } finally {
      setLoading(false)
    }
  }, [onExpire])

  useEffect(() => {
    void loadChallenge()
  }, [loadChallenge])

  const handleAnswerChange = (nextValue: string) => {
    setAnswer(nextValue)
    const trimmed = nextValue.trim()
    if (challengeId && trimmed.length > 0) {
      onVerify(`builtin:${challengeId}:${trimmed}`)
    } else {
      onExpire?.()
    }
  }

  const svgSrc = svgMarkup
    ? `data:image/svg+xml;utf8,${encodeURIComponent(svgMarkup)}`
    : ''

  return (
    <div
      className={
        className ??
        'border-border/70 bg-muted/30 flex flex-col gap-2 rounded-lg border p-2.5'
      }
    >
      <div className='text-muted-foreground flex items-center gap-1.5 text-xs font-medium'>
        <ShieldCheck className='text-primary size-3.5' />
        <span>人机安全验证（请输入算式结果）</span>
      </div>
      <div className='flex items-center gap-2'>
        <button
          type='button'
          onClick={() => void loadChallenge()}
          title='点击刷新验证码'
          className='border-border/60 relative h-10 w-[136px] shrink-0 overflow-hidden rounded-md border bg-[#0f172a] transition-opacity hover:opacity-90'
        >
          {svgSrc ? (
            <img
              src={svgSrc}
              alt='人机算术验证码'
              className='h-full w-full object-contain'
            />
          ) : (
            <span className='text-xs text-zinc-400'>
              {loading ? '加载中...' : '点击刷新'}
            </span>
          )}
        </button>
        <Input
          value={answer}
          onChange={(e) => handleAnswerChange(e.target.value)}
          placeholder='输入答案'
          inputMode='numeric'
          autoComplete='off'
          className='h-10 min-w-0 flex-1 font-mono text-sm'
        />
        <Button
          type='button'
          variant='outline'
          size='icon'
          onClick={() => void loadChallenge()}
          disabled={loading}
          aria-label='刷新验证码'
          className='h-10 w-10 shrink-0'
        >
          <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
        </Button>
      </div>
    </div>
  )
}

export function Turnstile({
  siteKey,
  mode = 'turnstile',
  onVerify,
  onExpire,
  className,
}: TurnstileProps) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (mode === 'builtin' || !siteKey) return
    let widgetId: string | undefined
    let script: HTMLScriptElement | null = null
    const render = () => {
      if (!ref.current || !window.turnstile) return
      try {
        widgetId = window.turnstile.render(ref.current, {
          sitekey: siteKey,
          callback: (token: string) => onVerify(token),
          'error-callback': () => onExpire?.(),
          'expired-callback': () => onExpire?.(),
        })
      } catch {
        /* empty */
      }
    }

    if (window.turnstile) {
      render()
    } else {
      // A previous page may have started loading the script before navigation.
      script = document.querySelector<HTMLScriptElement>('#cf-turnstile')
      if (!script) {
        script = document.createElement('script')
        script.id = 'cf-turnstile'
        script.src =
          'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
        script.async = true
        script.defer = true
        document.head.appendChild(script)
      }
      script.addEventListener('load', render, { once: true })
    }
    return () => {
      script?.removeEventListener('load', render)
      if (widgetId) window.turnstile?.remove(widgetId)
    }
  }, [mode, siteKey, onVerify, onExpire])

  if (mode === 'builtin') {
    return (
      <BuiltinCaptchaWidget
        onVerify={onVerify}
        onExpire={onExpire}
        className={className}
      />
    )
  }

  if (!siteKey) {
    return (
      <Alert variant='destructive'>
        <AlertDescription>
          {t('Turnstile is enabled but site key is empty.')}
        </AlertDescription>
      </Alert>
    )
  }

  return <div ref={ref} className={className} />
}
