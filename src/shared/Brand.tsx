import { HeartPulse } from 'lucide-react'

type BrandProps = {
  light?: boolean
  compact?: boolean
}

export function Brand({ light = false, compact = false }: BrandProps) {
  return (
    <span className={['brand', light && 'brand-light', compact && 'brand-compact'].filter(Boolean).join(' ')}>
      <span className="brand-mark" aria-hidden="true">
        <HeartPulse size={21} strokeWidth={2.2} />
      </span>
      <span className="brand-wordmark">Care<span>Loop</span></span>
    </span>
  )
}
