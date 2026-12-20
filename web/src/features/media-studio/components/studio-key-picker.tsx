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
import { Key01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import { fetchStudioTokens, revealStudioTokenKey } from '../api'

interface StudioKeyPickerProps {
  apiKey: string
  onApiKeyChange: (nextKey: string) => void
}

export function StudioKeyPicker(props: StudioKeyPickerProps) {
  const { t } = useTranslation()
  const { onApiKeyChange } = props
  const [selectedTokenId, setSelectedTokenId] = useState<string>('')
  const [revealing, setRevealing] = useState(false)
  const [showKey, setShowKey] = useState(false)

  const { data: tokens = [], isLoading } = useQuery({
    queryKey: ['studio-tokens'],
    queryFn: fetchStudioTokens,
    staleTime: 60_000,
  })

  const activeTokenId = selectedTokenId || (tokens[0] ? String(tokens[0].id) : '')

  const { data: initialSecret, isFetching: isFetchingInitial } = useQuery({
    queryKey: ['studio-token-secret', activeTokenId],
    queryFn: () => revealStudioTokenKey(Number(activeTokenId)),
    enabled: Boolean(activeTokenId && !props.apiKey && !selectedTokenId),
    retry: false,
    staleTime: 60_000,
  })

  useEffect(() => {
    if (initialSecret && !props.apiKey) {
      onApiKeyChange(initialSecret)
    }
  }, [initialSecret, props.apiKey, onApiKeyChange])

  const handleSelectToken = async (tokenIdStr: string | null) => {
    if (!tokenIdStr) return
    setSelectedTokenId(tokenIdStr)
    const tokenId = Number(tokenIdStr)
    if (Number.isNaN(tokenId)) return
    try {
      setRevealing(true)
      const secret = await revealStudioTokenKey(tokenId)
      onApiKeyChange(secret)
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t('Failed to load API key')
      )
    } finally {
      setRevealing(false)
    }
  }

  const isBusy = revealing || isFetchingInitial
  let toggleIcon = showKey ? (
    <EyeOff className='size-3.5' />
  ) : (
    <Eye className='size-3.5' />
  )
  if (isBusy) {
    toggleIcon = <Loader2 className='size-3.5 animate-spin' />
  }

  return (
    <div className='border-border/60 bg-muted/25 space-y-2.5 rounded-xl border p-3.5'>
      <div className='flex items-center justify-between gap-2'>
        <Label className='flex items-center gap-1.5 text-xs font-semibold'>
          <HugeiconsIcon
            icon={Key01Icon}
            strokeWidth={1.8}
            className='text-primary size-3.5'
          />
          {t('API Key')}
        </Label>
        <Link
          to='/keys'
          className='text-primary text-[11px] font-medium hover:underline'
        >
          {t('Manage Keys')}
        </Link>
      </div>

      {tokens.length > 0 && (
        <Select
          value={activeTokenId}
          onValueChange={handleSelectToken}
          disabled={isLoading || isBusy}
        >
          <SelectTrigger className='bg-background h-8 text-xs'>
            <SelectValue placeholder={t('Select an API Key')} />
          </SelectTrigger>
          <SelectContent>
            {tokens.map((token) => (
              <SelectItem key={token.id} value={String(token.id)}>
                {token.name} ({token.key})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      <div className='flex items-center gap-1.5'>
        <Input
          type={showKey ? 'text' : 'password'}
          value={props.apiKey}
          onChange={(e) => onApiKeyChange(e.target.value)}
          placeholder='sk-...'
          className='bg-background h-8 font-mono text-xs'
        />
        <Button
          type='button'
          variant='outline'
          size='icon'
          className='size-8 shrink-0'
          onClick={() => setShowKey((prev) => !prev)}
          aria-label={showKey ? t('Hide API Key') : t('Show API Key')}
        >
          {toggleIcon}
        </Button>
      </div>
    </div>
  )
}
