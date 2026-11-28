import mark from '../assets/careloop-mark.png'

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className={compact ? 'brand brand-compact' : 'brand'}>
      <img className="brand-mark" src={mark} alt="" width={40} height={40} />
      <span className="brand-wordmark">CareLoop</span>
    </span>
  )
}
