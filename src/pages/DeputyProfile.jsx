import { ArrowLeft, ArrowUpRight, ExternalLink, MapPin, Phone } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getErrorMessage } from '../lib/data.js'
import { requireSupabase } from '../lib/supabase.js'
import { extractYouTubeVideoId } from '../lib/youtube.js'

const socialLinks = [
  ['website', 'Site officiel'],
  ['facebook', 'Facebook'],
  ['x', 'X'],
  ['instagram', 'Instagram'],
  ['youtube', 'YouTube'],
  ['linkedin', 'LinkedIn'],
]

function safeUrl(value) {
  if (!value) return null
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null
  } catch {
    return null
  }
}

export default function DeputyProfile() {
  const { deputyId, deputySlug } = useParams()
  const routeValue = deputySlug ?? deputyId
  const [deputy, setDeputy] = useState(null)
  const [publications, setPublications] = useState([])
  const [videos, setVideos] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const client = requireSupabase()
        const deputyQuery = client
          .from('deputies')
          .select('id, slug, full_name, institutional_title, constituency_id, political_party, parliamentary_commission, bio, office_address, office_phone, photo_url, social_links, constituencies(name)')
          .eq('is_active', true)
          .eq(deputySlug ? 'slug' : 'id', routeValue)
          .maybeSingle()
        const deputyResult = await deputyQuery
        if (deputyResult.error) throw deputyResult.error
        let publicationResult = { data: [], error: null }
        let videoResult = { data: [], error: null }
        if (deputyResult.data) {
          [publicationResult, videoResult] = await Promise.all([
            client.from('deputy_publications').select('id, category, title, content, image_url, source_url, published_at').eq('deputy_id', deputyResult.data.id).eq('is_published', true).order('published_at', { ascending: false }).limit(50),
            client.from('deputy_videos').select('id, title, youtube_url, slot').eq('deputy_id', deputyResult.data.id).order('slot'),
          ])
        }
        if (publicationResult.error) throw publicationResult.error
        if (videoResult.error) throw videoResult.error
        if (active) {
          setDeputy(deputyResult.data)
          setPublications(publicationResult.data ?? [])
          setVideos(videoResult.data ?? [])
        }
      } catch (loadError) {
        if (active) setError(getErrorMessage(loadError))
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [deputyId, deputySlug, routeValue])

  if (loading) return <section className="page-shell py-16 text-center text-slate-500">Chargement de la fiche du député…</section>
  if (error || !deputy) {
    return <section className="page-shell py-14">
      <p role={error ? 'alert' : 'status'} className="rounded-lg bg-amber-50 p-4 text-amber-900">{error || 'Cette fiche de député est introuvable ou inactive.'}</p>
      <Link to="/elus" className="mt-5 inline-flex items-center gap-2 font-bold text-sky"><ArrowLeft size={16} /> Retour à l’annuaire</Link>
    </section>
  }

  return (
    <>
      <section className="relative isolate overflow-hidden bg-navy text-white">
        <img
          src="/apkc-cover.jpeg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-navy/95 via-navy/80 to-navy/65" aria-hidden="true" />
        <div className="page-shell relative z-10 grid min-h-[22rem] gap-6 py-10 sm:grid-cols-[auto_1fr] sm:items-center sm:py-14">
          {deputy.photo_url
            ? <img src={deputy.photo_url} alt="" className="h-32 w-32 rounded-2xl border border-white/20 object-cover sm:h-40 sm:w-40" />
            : <div className="grid h-32 w-32 place-items-center rounded-2xl bg-white/10 text-4xl font-black text-white sm:h-40 sm:w-40">{deputy.full_name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('')}</div>}
          <div>
            <Link to="/elus" className="inline-flex items-center gap-2 text-sm text-blue-100 hover:text-white"><ArrowLeft size={15} /> Annuaire des députés</Link>
            {deputy.institutional_title && <p className="mt-4 text-xs font-bold uppercase tracking-widest text-yellow-300">{deputy.institutional_title}</p>}
            <h1 className="mt-2 text-3xl font-black sm:text-4xl">{deputy.full_name}</h1>
            <p className="mt-2 text-blue-100">{deputy.constituencies?.name} · {deputy.political_party || 'Parti non renseigné'}</p>
            <div className="mt-4 flex flex-wrap gap-4 text-sm text-blue-100">
              {deputy.office_address && <span><MapPin size={15} className="mr-1 inline" />{deputy.office_address}</span>}
              {deputy.office_phone && <a href={`tel:${deputy.office_phone}`}><Phone size={15} className="mr-1 inline" />{deputy.office_phone}</a>}
            </div>
          </div>
        </div>
      </section>

      <section className="page-shell grid gap-8 py-10 lg:grid-cols-[minmax(0,2fr)_minmax(240px,1fr)]">
        <div>
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-7">
            <p className="text-xs font-bold uppercase tracking-wider text-sky">Parcours</p>
            <h2 className="mt-2 text-2xl font-extrabold text-navy">Biographie</h2>
            <p className="mt-4 whitespace-pre-line text-sm leading-7 text-slate-700">{deputy.bio || 'La biographie de cet élu sera publiée prochainement.'}</p>
            {deputy.parliamentary_commission && <p className="mt-5 text-sm text-slate-600"><strong>Commission parlementaire :</strong> {deputy.parliamentary_commission}</p>}
          </section>

          <section className="mt-8">
            <div className="mb-4"><p className="text-xs font-bold uppercase tracking-wider text-sky">Activité parlementaire et locale</p><h2 className="mt-1 text-2xl font-extrabold text-navy">Réalisations et interventions</h2></div>
            {publications.length === 0 && <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">Aucune réalisation ou intervention publiée pour le moment.</p>}
            <div className="space-y-4">
              {publications.map((publication) => (
                <article key={publication.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                  {publication.image_url && <img src={publication.image_url} alt="" className="max-h-80 w-full object-cover" loading="lazy" />}
                  <div className="p-5">
                    <p className="text-xs font-bold uppercase tracking-wider text-sky">{publication.category === 'achievement' ? 'Réalisation' : publication.category === 'intervention' ? 'Intervention' : 'Actualité'} · {new Date(publication.published_at).toLocaleDateString('fr-FR')}</p>
                    <h3 className="mt-2 text-lg font-bold text-navy">{publication.title}</h3>
                    <p className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-700">{publication.content}</p>
                    {safeUrl(publication.source_url) && <a className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-sky hover:underline" href={safeUrl(publication.source_url)} target="_blank" rel="noreferrer">En savoir plus <ExternalLink size={15} /></a>}
                  </div>
                </article>
              ))}
            </div>
          </section>

          {videos.length > 0 && <section className="mt-8">
            <div className="mb-4"><p className="text-xs font-bold uppercase tracking-wider text-sky">Interventions en vidéo</p><h2 className="mt-1 text-2xl font-extrabold text-navy">Vidéos du député</h2></div>
            <div className="grid gap-4 md:grid-cols-2">
              {videos.map((video) => {
                const videoId = extractYouTubeVideoId(video.youtube_url)
                return videoId ? <article key={video.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                  <div className="aspect-video bg-slate-100">
                    <iframe
                      className="h-full w-full"
                      src={`https://www.youtube-nocookie.com/embed/${videoId}`}
                      title={video.title}
                      loading="lazy"
                      referrerPolicy="strict-origin-when-cross-origin"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                    />
                  </div>
                  <h3 className="p-4 font-bold text-navy">{video.title}</h3>
                </article> : null
              })}
            </div>
          </section>}
        </div>

        <aside>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-bold text-navy">Pages officielles</h2>
            <div className="mt-3 space-y-2">
              {socialLinks.map(([key, label]) => {
                const url = safeUrl(deputy.social_links?.[key])
                return url ? <a key={key} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-blue-50 hover:text-sky" href={url} target="_blank" rel="noreferrer">{label}<ArrowUpRight size={15} /></a> : null
              })}
              {!socialLinks.some(([key]) => safeUrl(deputy.social_links?.[key])) && <p className="text-sm text-slate-500">Aucune page officielle renseignée.</p>}
            </div>
          </div>
          <Link to={`/signaler?circonscription=${deputy.constituency_id}`} className="button-primary mt-4 w-full justify-center">Soumettre une doléance</Link>
        </aside>
      </section>
    </>
  )
}
