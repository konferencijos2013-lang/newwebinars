import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ArrowRight, CircleHelp } from 'lucide-react'
import { Card, CardDescription, CardTitle } from '@/components/ui/Card'
import {
  WEBINAR_DRAFT,
  webinarDraftCreatePath,
  webinarDraftDescription,
} from '@/features/help/webinarDraft'

export function HelpPage() {
  const { t } = useTranslation('common')
  const steps = t('help.steps', { returnObjects: true }) as string[]
  const evergreen = t('help.evergreen', { returnObjects: true }) as string[]

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 flex items-start gap-3">
        <span className="bg-primary/10 text-primary mt-1 flex h-10 w-10 items-center justify-center rounded-full">
          <CircleHelp className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-foreground text-2xl font-bold tracking-tight">
            {t('help.title')}
          </h1>
          <p className="text-muted-foreground mt-2 text-sm leading-6">
            {t('help.intro')}
          </p>
        </div>
      </div>

      <Card>
        <CardTitle>{t('help.copyTitle')}</CardTitle>
        <CardDescription className="mt-1">{t('help.copyHint')}</CardDescription>
        <div className="mt-5 space-y-4 text-sm">
          <div>
            <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
              {t('help.headlineLabel')}
            </p>
            <p className="mt-1 text-base font-semibold">{WEBINAR_DRAFT.title}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
              {t('help.bulletsLabel')}
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {WEBINAR_DRAFT.bullets.map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
              {t('help.dateLabel')}
            </p>
            <p className="mt-1">2026-12-17, 19:00</p>
          </div>
          <pre className="bg-muted overflow-x-auto rounded-md p-3 text-xs whitespace-pre-wrap">
            {webinarDraftDescription()}
          </pre>
        </div>
        <Link
          to={webinarDraftCreatePath()}
          className="bg-primary text-primary-foreground mt-6 inline-flex h-10 items-center gap-2 rounded-md px-4 text-sm font-medium"
        >
          {t('help.createButton')}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </Card>

      <section className="mt-8">
        <h2 className="text-lg font-semibold">{t('help.stepsTitle')}</h2>
        <ol className="mt-4 space-y-3">
          {steps.map((step, index) => (
            <li key={step} className="flex gap-3 text-sm leading-6">
              <span className="bg-primary/10 text-primary flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
                {index + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-semibold">{t('help.evergreenTitle')}</h2>
        <ol className="mt-4 space-y-3">
          {evergreen.map((step, index) => (
            <li key={step} className="flex gap-3 text-sm leading-6">
              <span className="bg-primary/10 text-primary flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
                {index + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
