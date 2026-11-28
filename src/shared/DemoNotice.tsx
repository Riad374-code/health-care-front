import { CircleAlert, FlaskConical } from 'lucide-react'
import { Link } from 'react-router'

export function DemoNotice() {
  return (
    <span className="demo-notice">
      <FlaskConical size={14} aria-hidden="true" />
      Demo — yalnız sintetik məlumatlar
    </span>
  )
}

type NotFoundProps = {
  message?: string
  backTo?: string
  backLabel?: string
}

export function NotFound({
  message = 'Açmaq istədiyiniz demo səhifəsi mövcud deyil.',
  backTo = '/',
  backLabel = 'Demo seçiminə qayıt',
}: NotFoundProps) {
  return (
    <section className="route-error" aria-labelledby="route-error-title">
      <CircleAlert size={32} aria-hidden="true" />
      <h1 id="route-error-title">Səhifə tapılmadı</h1>
      <p>{message}</p>
      <Link className="button button-primary" to={backTo}>{backLabel}</Link>
    </section>
  )
}
