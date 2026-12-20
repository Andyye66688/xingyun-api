import { useMemo, useState } from 'react'
import { inferModelVendor, resolveAgentModelLogo, VENDOR_META, type VendorId } from '../lib/agent-meta'

type AgentModelLogoProps = {
  modelId?: string
  vendor?: VendorId
  size?: 'xs' | 'sm' | 'md'
}

const SIZE_CLASSES: Record<NonNullable<AgentModelLogoProps['size']>, { box: string; img: string }> = {
  xs: {
    box: 'size-4 rounded-[5px]',
    img: 'size-3',
  },
  sm: {
    box: 'size-6 rounded-lg',
    img: 'size-4',
  },
  md: {
    box: 'size-7 rounded-lg',
    img: 'size-[18px]',
  },
}

export function AgentModelLogo({
  modelId,
  vendor,
  size = 'md',
}: AgentModelLogoProps) {
  const [imgFailed, setImgFailed] = useState(false)
  const resolved = vendor
    ? {
        src: VENDOR_META[vendor].logo,
        mono: VENDOR_META[vendor].mono,
        alt: VENDOR_META[vendor].label,
      }
    : resolveAgentModelLogo(modelId || '')
  const dims = SIZE_CLASSES[size]
  const fallbackVendor = useMemo(
    () => vendor || inferModelVendor(modelId || ''),
    [vendor, modelId]
  )
  const fallbackBadge = VENDOR_META[fallbackVendor].badge

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center border border-black/6 bg-black/[0.035] dark:border-white/10 dark:bg-white/[0.07] ${dims.box}`}
    >
      {imgFailed ? (
        <span
          className='font-semibold text-[var(--v-muted,#8b8b8b)]'
          style={{ fontSize: size === 'xs' ? 7 : size === 'sm' ? 8 : 9 }}
        >
          {fallbackBadge}
        </span>
      ) : (
        <img
          src={resolved.src}
          alt={resolved.alt}
          onError={() => setImgFailed(true)}
          className={`object-contain ${dims.img} ${resolved.mono ? 'dark:invert' : ''}`}
        />
      )}
    </span>
  )
}
