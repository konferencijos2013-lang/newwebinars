import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams, useSearchParams } from 'react-router'
import { Calendar, Check, Clock, Lock, MessageCircle, Play } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Label } from '@/components/ui/Label'
import { Card, CardTitle, CardDescription } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { supabase } from '@/lib/supabase'
import { currentLocale, localizedPath } from '@/i18n/localePath'
import {
  fetchWebinarByHostname,
  fetchWebinarBySlug,
  getTelegramRegistrationIntentStatus,
  registerForWebinar,
  registrationFailureMessage,
  startTelegramWebinarRegistration,
  startWebinarTicketCheckout,
} from '@/features/webinars/api/public'
import type { Webinar } from '@/shared/database.types'
import { trackAnalyticsEvent } from '@/features/analytics/dataLayer'

export function PublicWebinarPage() {
  const { t } = useTranslation('public')
  const { slug } = useParams<{ slug: string }>()
  const [searchParams] = useSearchParams()
  const [webinar, setWebinar] = useState<Webinar | null>(null)
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading')
  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [password, setPassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [registrationToken, setRegistrationToken] = useState<string | null>(
    null,
  )
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null)
  const [intentId, setIntentId] = useState<string | null>(null)
  const [registrationError, setRegistrationError] = useState<string | null>(
    null,
  )

  useEffect(() => {
    if (!slug) return
    let isActive = true

    const isPlatformHost =
      /^(?:www\.)?newwebinars\.com(?::\d+)?$/i.test(window.location.host) ||
      /^(?:localhost|127\.0\.0\.1)(?::\d+)?$/i.test(window.location.host)
    const request = isPlatformHost
      ? fetchWebinarBySlug(slug)
      : fetchWebinarByHostname(window.location.hostname, slug)

    request
      .then((w) => {
        if (!isActive) return
        setWebinar(w)
        setStatus('ready')
      })
      .catch(() => {
        if (!isActive) return
        setStatus('error')
      })

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!isActive) return
      setIsLoggedIn(!!session?.user)
    })

    return () => {
      isActive = false
    }
  }, [slug])

  useEffect(() => {
    if (!intentId) return
    const interval = window.setInterval(async () => {
      try {
        const state = await getTelegramRegistrationIntentStatus(intentId)
        if (state?.status === 'completed' && state.registration_access_token) {
          setRegistrationToken(state.registration_access_token)
          setIntentId(null)
          trackAnalyticsEvent('webinar_registration', {
            registration_method: 'telegram',
            registration_source: 'public_webinar',
          })
        } else if (state?.status === 'expired') {
          setIntentId(null)
          setRegistrationError(t('telegramExpired'))
        }
      } catch {
        // A temporary network failure must not cancel a still-valid intent.
      }
    }, 2000)
    return () => window.clearInterval(interval)
  }, [intentId, t])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!webinar) return
    if (
      webinar.access_mode === 'password_protected' &&
      password.trim().length < 4
    ) {
      setRegistrationError('Įveskite slaptažodį.')
      return
    }
    setIsSubmitting(true)
    setRegistrationError(null)

    try {
      const reg = await registerForWebinar({
        webinar_id: webinar.id,
        email: email.trim(),
        full_name: fullName.trim() || null,
        referral_code: searchParams.get('ref') ?? undefined,
        referrer_url:
          typeof window !== 'undefined' ? window.location.href : null,
        password: password.trim() || null,
      })
      trackAnalyticsEvent('webinar_registration', {
        registration_method: 'email',
        registration_source: 'public_webinar',
      })
      trackAnalyticsEvent('generate_lead', {
        lead_type: 'webinar_registration',
      })
      if (reg.payment_required && !reg.paid_at) {
        await startWebinarTicketCheckout(reg.access_token)
        return
      }
      setRegistrationToken(reg.access_token)
    } catch (err) {
      console.error(err)
      setRegistrationError(registrationFailureMessage(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleTelegramRegistration() {
    if (!webinar) return
    if (
      webinar.access_mode === 'password_protected' &&
      password.trim().length < 4
    ) {
      setRegistrationError('Įveskite slaptažodį.')
      return
    }
    setIsSubmitting(true)
    setRegistrationError(null)
    try {
      const intent = await startTelegramWebinarRegistration({
        webinar_id: webinar.id,
        full_name: fullName.trim() || null,
        referral_code: searchParams.get('ref') ?? undefined,
        referrer_url: window.location.href,
        password: password.trim() || null,
      })
      setIntentId(intent.intent_id)
      window.open(intent.connect_url, '_blank', 'noopener,noreferrer')
    } catch (err) {
      console.error(err)
      setRegistrationError(
        err instanceof Error && err.message.includes('ACCESS_')
          ? registrationFailureMessage(err)
          : t('telegramStartFailed'),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  if (status === 'loading') {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner className="h-8 w-8" />
      </div>
    )
  }

  if (status === 'error' || !webinar) {
    return (
      <div className="mx-auto max-w-2xl py-16 text-center">
        <h1 className="text-2xl font-bold">{t('errorNotFound')}</h1>
      </div>
    )
  }

  if (registrationToken) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center">
        <Card>
          <CardTitle>{t('registeredTitle')}</CardTitle>
          <CardDescription className="mt-2">
            {t('registeredDescription')}
          </CardDescription>
          <Button
            className="mt-6"
            onClick={() =>
              (window.location.href = localizedPath(
                `/${webinar.slug}/waiting-room?token=${registrationToken}`,
              ))
            }
          >
            {t('enterWaitingRoom')}
          </Button>
        </Card>
      </div>
    )
  }

  const bullets = webinar.description
    ? descriptionBullets(webinar.description)
    : null

  return (
    <div className="relative min-h-svh px-4 py-8 sm:px-6">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_15%_10%,color-mix(in_srgb,var(--color-primary)_16%,transparent),transparent_42%),radial-gradient(circle_at_90%_80%,rgba(34,211,238,0.12),transparent_36%)]" />
      <div className="mx-auto w-full max-w-6xl">
        <Link
          to={localizedPath('/')}
          className="inline-flex items-center gap-2 text-sm font-semibold"
        >
          <span className="bg-primary text-primary-foreground flex h-8 w-8 items-center justify-center rounded-lg">
            <Play className="h-3.5 w-3.5 fill-current" />
          </span>
          NewWebinars
        </Link>

        <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="pt-2">
            <h1 className="max-w-xl text-4xl font-bold tracking-[-0.04em] sm:text-5xl">
              {webinar.title}
            </h1>
            {bullets ? (
              <ul className="mt-8 space-y-3">
                {bullets.map((bullet) => (
                  <li key={bullet} className="flex items-start gap-3 text-base leading-7">
                    <span className="bg-primary/10 text-primary mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                    {bullet}
                  </li>
                ))}
              </ul>
            ) : webinar.description ? (
              <p className="text-muted-foreground mt-6 max-w-xl text-lg leading-8 whitespace-pre-line">
                {webinar.description}
              </p>
            ) : null}
            <div className="mt-8 flex flex-wrap gap-3 text-sm">
              <span className="bg-card inline-flex items-center gap-2 rounded-full border px-3 py-1.5">
                <Calendar className="text-primary h-4 w-4" />
                {webinar.scheduled_at
                  ? formatWebinarWhen(webinar.scheduled_at)
                  : t('scheduleOnDemand')}
              </span>
              {webinar.duration_minutes ? (
                <span className="bg-card inline-flex items-center gap-2 rounded-full border px-3 py-1.5">
                  <Clock className="text-primary h-4 w-4" />
                  {webinar.duration_minutes} {t('durationMinutes')}
                </span>
              ) : null}
              {webinar.access_mode !== 'public' ? (
                <span className="bg-card inline-flex items-center gap-2 rounded-full border px-3 py-1.5">
                  <Lock className="text-primary h-4 w-4" />
                  {webinar.access_mode === 'password_protected'
                    ? t('roomPassword', 'Slaptažodis')
                    : webinar.access_mode === 'paid_access'
                      ? t('paidAccess')
                      : t('invitedOnly')}
                </span>
              ) : null}
            </div>
          </div>

          <Card className="rounded-3xl p-6 shadow-[0_24px_70px_-36px_rgba(53,43,124,0.55)] sm:p-8">
            {isLoggedIn ? (
              <div className="bg-muted mb-5 rounded-xl px-3 py-3 text-sm">
                <p className="font-medium">{t('hostPreviewTitle')}</p>
                <button
                  type="button"
                  className="text-primary mt-1 font-medium"
                  onClick={() =>
                    (window.location.href = localizedPath(
                      `/${webinar.slug}/room?preview=1`,
                    ))
                  }
                >
                  {t('openRoomPreview')}
                </button>
              </div>
            ) : null}
            <CardTitle>{t('register')}</CardTitle>
            <CardDescription className="mt-2">
              {t('registerDescription')}
            </CardDescription>
            <div className="mt-6 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="fullName">{t('fullName')}</Label>
                <Input
                  id="fullName"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              {webinar.access_mode === 'password_protected' && (
                <div className="space-y-2">
                  <Label htmlFor="roomPassword">{t('roomPassword', 'Slaptažodis')}</Label>
                  <Input
                    id="roomPassword"
                    type="password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                </div>
              )}
              {webinar.access_mode === 'paid_access' && webinar.price_cents ? (
                <p className="text-muted-foreground text-sm">
                  {t('paidAccess')}:{' '}
                  {(webinar.price_cents / 100).toLocaleString(
                    dateLocale(currentLocale()),
                    { style: 'currency', currency: 'EUR' },
                  )}
                </p>
              ) : null}
              {webinar.access_mode === 'invited_only' ? (
                <p className="text-muted-foreground text-sm">{t('invitedOnly')}</p>
              ) : null}
              {(webinar.registration_method === 'email' ||
                webinar.registration_method === 'both') && (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="email">{t('email')}</Label>
                    <Input
                      id="email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                  <Button type="submit" isLoading={isSubmitting} className="w-full">
                    {isSubmitting ? t('registering') : t('registerByEmail')}
                  </Button>
                </form>
              )}
              {webinar.registration_method === 'both' && (
                <div className="text-muted-foreground flex items-center gap-3 text-xs">
                  <span className="bg-border h-px flex-1" />
                  {t('or')}
                  <span className="bg-border h-px flex-1" />
                </div>
              )}
              {(webinar.registration_method === 'telegram' ||
                webinar.registration_method === 'both') && (
                <Button
                  type="button"
                  disabled={isSubmitting}
                  className="w-full bg-[#229ED9] text-white hover:bg-[#1d8fc4]"
                  onClick={handleTelegramRegistration}
                >
                  <MessageCircle className="mr-2 h-4 w-4" />
                  {t('registerViaTelegram')}
                </Button>
              )}
              {intentId && (
                <p className="text-center text-sm text-sky-700">
                  {t('telegramPending')}
                </p>
              )}
              {registrationError && (
                <p className="text-center text-sm text-red-600">
                  {registrationError}
                </p>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}

function descriptionBullets(text: string) {
  const lines = text
    .split(/\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  if (lines.length > 1 && lines.every((line) => /^[-•*]\s+/.test(line))) {
    return lines.map((line) => line.replace(/^[-•*]\s*/, ''))
  }
  const inline = text
    .split(/\s*•\s*/)
    .map((part) => part.trim())
    .filter(Boolean)
  return inline.length > 1 ? inline : null
}

function dateLocale(locale: string) {
  if (locale === 'lt') return 'lt-LT'
  if (locale === 'ru') return 'ru-RU'
  return 'en-GB'
}

function formatWebinarWhen(iso: string) {
  return new Date(iso).toLocaleString(dateLocale(currentLocale()), {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
