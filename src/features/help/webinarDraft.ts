export const WEBINAR_DRAFT = {
  title: 'Kaip parduoti, kai nesate prie ekrano',
  slug: 'kaip-parduoti-kai-nesate-prie-ekrano',
  scheduled: '2026-12-17T19:00',
  duration: '60',
  type: 'live' as const,
  registration: 'email' as const,
  bullets: [
    'Viena sistema, kuri registruoja žmogų, parodo vebinarą ir priima mokėjimą',
    'Kodėl įrašytas vebinaras gali pardavinėti ir tada, kai jūs ne prie ekrano',
    'Ką paleisti pirmiausia, jei savo vebinaro dar neturite',
  ],
}

export function webinarDraftDescription() {
  return WEBINAR_DRAFT.bullets.map((bullet) => `• ${bullet}`).join('\n')
}

export function webinarDraftCreatePath() {
  const params = new URLSearchParams({
    title: WEBINAR_DRAFT.title,
    slug: WEBINAR_DRAFT.slug,
    scheduled: WEBINAR_DRAFT.scheduled,
    duration: WEBINAR_DRAFT.duration,
    type: WEBINAR_DRAFT.type,
    registration: WEBINAR_DRAFT.registration,
    description: webinarDraftDescription(),
  })
  return `/webinars/new?${params.toString()}`
}
