import {
  ArrowRight, BookOpen, Building2, CalendarDays, FileCheck2, Landmark,
  MapPin, MessageSquareText, ScrollText, ShieldCheck, Users,
  BriefcaseBusiness, CalendarCheck, School,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import AssemblyVideos from '../components/AssemblyVideos.jsx'
import { PARLIAMENTARY_WORK } from '../lib/parliament.js'
import { fetchConstituencies, getErrorMessage } from '../lib/data.js'
import { requireSupabase } from '../lib/supabase.js'

const bureauPositionOrder = [
  'Président',
  'Vice-président',
  'Rapporteur',
  'Rapporteur adjoint',
  'Questeur',
]

const discoveryCards = [
  {
    id: 'role-pouvoirs',
    icon: Landmark,
    title: 'Rôle et pouvoirs',
    description: 'L’Assemblée représente les habitants de la province, délibère sur les matières provinciales, vote les édits et exerce le contrôle parlementaire, conformément aux textes en vigueur.',
  },
  {
    id: 'histoire',
    icon: BookOpen,
    title: 'Histoire',
    description: 'Retrouvez les grandes étapes de la vie parlementaire et les repères historiques de l’Assemblée provinciale du Kongo-Central.',
  },
  {
    id: 'patrimoine',
    icon: Building2,
    title: 'Patrimoine',
    description: 'Découvrez le siège, les archives et les symboles qui témoignent de la vie institutionnelle de la province.',
  },
]

const practicalLinks = [
  {
    icon: BriefcaseBusiness,
    title: 'Espace Presse',
    description: 'Consultez les communiqués et les informations publiées par l’Assemblée.',
    to: '/presse',
    action: 'Voir les actualités',
  },
  {
    icon: CalendarCheck,
    title: 'Assister à une plénière',
    description: 'Retrouvez les séances et informations relatives aux travaux en plénière.',
    to: '/pleniere',
    action: 'Consulter les modalités et s’inscrire',
  },
  {
    icon: School,
    title: 'Visiter l’Assemblée',
    description: 'Les écoles et groupes scolaires peuvent transmettre une demande de visite via ce portail.',
    to: '/visiter',
    action: 'Demander une visite scolaire',
  },
]

export default function Home() {
  const location = useLocation()
  const [stats, setStats] = useState(null)
  const [recent, setRecent] = useState([])
  const [latestUpdates, setLatestUpdates] = useState([])
  const [leaders, setLeaders] = useState([])
  const [deputyCount, setDeputyCount] = useState(0)
  const [constituencies, setConstituencies] = useState([])
  const [selectedConstituency, setSelectedConstituency] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const client = requireSupabase()
        const [totals, latestGrievances, locations, leadership, deputies, updates] = await Promise.all([
          client.rpc('public_portal_stats'),
          client.from('grievances').select('id, title, category, status, created_at, constituencies(name)').eq('is_public', true).order('created_at', { ascending: false }).limit(3),
          fetchConstituencies(),
          client.from('deputies').select('id, full_name, institutional_title, photo_url, constituency_id, constituencies(name)').eq('is_active', true).in('institutional_title', bureauPositionOrder),
          client.from('deputies').select('id', { count: 'exact', head: true }).eq('is_active', true),
          client.from('parliamentary_updates').select('id, title, summary, category, published_at').order('published_at', { ascending: false }).limit(3),
        ])
        for (const result of [totals, latestGrievances, leadership, deputies, updates]) {
          if (result.error) throw result.error
        }
        if (active) {
          setStats([totals.data?.grievances_total ?? 0, totals.data?.grievances_handled ?? 0, totals.data?.updates_total ?? 0])
          setRecent(latestGrievances.data ?? [])
          setConstituencies(locations)
          setLeaders((leadership.data ?? []).sort(
            (left, right) => bureauPositionOrder.indexOf(left.institutional_title) - bureauPositionOrder.indexOf(right.institutional_title),
          ))
          setDeputyCount(deputies.count ?? 0)
          setLatestUpdates(updates.data ?? [])
        }
      } catch (loadError) {
        if (active) setError(getErrorMessage(loadError))
      }
    }
    load()
    return () => { active = false }
  }, [])

  useEffect(() => {
    const targetId = location.hash.slice(1)
    if (!targetId) return
    window.requestAnimationFrame(() => document.getElementById(targetId)?.scrollIntoView())
  }, [location.hash])

  const statCards = [
    [MessageSquareText, stats?.[0], 'Doléances reçues'],
    [ShieldCheck, stats?.[1], 'Prises en charge'],
    [ScrollText, stats?.[2], 'Textes et actualités publiés'],
  ]

  return (
    <>
      <section className="relative overflow-hidden bg-navy text-white">
        <div className="absolute inset-0 opacity-10" aria-hidden="true">
          <div className="absolute -right-24 -top-32 h-96 w-96 rounded-full border-[40px] border-white" />
          <div className="absolute -bottom-48 right-1/3 h-96 w-96 rounded-full border-[1px] border-white" />
        </div>
        <img
          src="/logo_apkc.webp"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute right-[12%] top-1/2 z-0 hidden w-[30rem] -translate-y-1/2 object-contain opacity-[0.12] mix-blend-screen lg:block"
        />
        <div className="page-shell relative z-10 grid gap-8 py-14 md:grid-cols-[1.2fr_0.8fr] md:items-center md:py-20">
          <div>
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-yellow-300">Institution provinciale · Kongo-Central · RDC</p>
            <h1 className="max-w-2xl text-3xl font-black leading-tight sm:text-5xl">Assemblée provinciale du Kongo-Central</h1>
            <p className="mt-5 max-w-xl text-lg leading-7 text-blue-100">La représentation, la délibération et le contrôle démocratique au service de la province.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/elus" className="rounded-lg bg-gold px-5 py-3 font-bold text-navy hover:bg-yellow-300">Présidence et députés <ArrowRight className="ml-1 inline" size={17} /></Link>
              <a href="#travaux" className="rounded-lg border border-white/30 px-5 py-3 font-semibold hover:bg-white/10">Découvrir les travaux</a>
            </div>
          </div>
          <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-sm">
            <div className="flex items-start gap-3">
              <MapPin className="mt-1 shrink-0 text-yellow-300" />
              <div><h2 className="font-bold">L’Assemblée au plus près des territoires</h2><p className="mt-1 text-sm leading-6 text-blue-100">Choisissez votre circonscription pour accéder à vos représentants et aux démarches citoyennes.</p></div>
            </div>
            <label className="mt-4 block text-xs font-semibold text-blue-100">Ville ou territoire
              <select className="mt-1 w-full rounded-lg border border-white/20 bg-white px-3 py-2.5 text-sm text-navy" value={selectedConstituency} onChange={(event) => setSelectedConstituency(event.target.value)}>
                <option value="">Toutes les circonscriptions</option>{constituencies.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}
              </select>
            </label>
            <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
              <Link className="rounded-lg bg-white/10 p-3 hover:bg-white/20" to={selectedConstituency ? `/elus?circonscription=${selectedConstituency}` : '/elus'}>Trouver mes élus <ArrowRight className="float-right" size={16} /></Link>
              <Link className="rounded-lg bg-white/10 p-3 hover:bg-white/20" to={selectedConstituency ? `/signaler?circonscription=${selectedConstituency}` : '/signaler'}>Saisir l’Assemblée <ArrowRight className="float-right" size={16} /></Link>
            </div>
          </div>
        </div>
      </section>

      <section className="page-shell -mt-5 grid gap-3 sm:grid-cols-3">
        {statCards.map(([Icon, count, label]) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <Icon className="text-sky" size={21} />
            <p className="mt-3 text-2xl font-black text-navy">{count === undefined ? '—' : count.toLocaleString('fr-FR')}</p>
            <p className="text-sm text-slate-500">{label}</p>
          </div>
        ))}
      </section>

      {error && <div className="page-shell mt-5"><p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{error}</p></div>}

      <AssemblyVideos />

      <section className="page-shell py-14 sm:py-16" id="presidence">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-sky">Vos représentants</p>
            <h2 className="mt-1 text-2xl font-extrabold text-navy sm:text-3xl">La Présidence et les Députés</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Découvrez les membres du Bureau de l’Assemblée et les députés provinciaux élus dans les 12 circonscriptions.</p>
          </div>
          <Link to="/elus" className="text-sm font-bold text-sky">Tout l’annuaire <ArrowRight className="ml-1 inline" size={16} /></Link>
        </div>
        {leaders.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {leaders.map((leader) => (
              <article key={leader.id} className="flex gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                {leader.photo_url
                  ? <img src={leader.photo_url} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" loading="lazy" />
                  : <div className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-blue-50 text-lg font-black text-sky"><Users size={24} /></div>}
                <div><p className="text-xs font-bold uppercase tracking-wider text-sky">{leader.institutional_title}</p><h3 className="mt-1 font-extrabold text-navy">{leader.full_name}</h3><p className="mt-1 text-sm text-slate-500">{leader.constituencies?.name}</p></div>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">
            La composition officielle de la Présidence sera affichée ici. Consultez l’annuaire pour découvrir les fiches des députés provinciaux.
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-blue-50 px-5 py-4">
          <p className="text-sm text-navy"><strong>{deputyCount || '—'}</strong> députés et élus répertoriés dans l’annuaire</p>
          <Link to="/elus" className="text-sm font-bold text-sky">Rechercher un député <ArrowRight className="ml-1 inline" size={15} /></Link>
        </div>
      </section>

      <section className="bg-white py-14 sm:py-16" id="decouvrir">
        <div className="page-shell">
          <div className="mb-7">
            <p className="text-xs font-bold uppercase tracking-wider text-sky">Institution provinciale</p>
            <h2 className="mt-1 text-2xl font-extrabold text-navy sm:text-3xl">Découvrir l’Assemblée provinciale</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Comprendre son rôle, son histoire et le patrimoine institutionnel du Kongo-Central.</p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {discoveryCards.map(({ id, icon: Icon, title, description }) => (
              <article key={id} id={id} className="rounded-xl border border-slate-200 bg-paper p-5">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-blue-50 text-sky"><Icon size={22} /></span>
                <h3 className="mt-4 text-lg font-bold text-navy">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="page-shell py-14 sm:py-16" id="travaux">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-sky">Activité parlementaire</p>
            <h2 className="mt-1 text-2xl font-extrabold text-navy sm:text-3xl">Travaux parlementaires</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Suivez l’ordre du jour, les textes adoptés, les rapports et les consultations citoyennes.</p>
          </div>
          <Link to="/travaux" className="text-sm font-bold text-sky">Tous les travaux <ArrowRight className="ml-1 inline" size={16} /></Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {PARLIAMENTARY_WORK.map((work, index) => {
            const icons = [CalendarDays, FileCheck2, ScrollText, MessageSquareText]
            const Icon = icons[index]
            return (
              <Link key={work.category} to={`/travaux?categorie=${encodeURIComponent(work.category)}`} className="group rounded-xl border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:border-sky/40 hover:shadow-md">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-blue-50 text-sky"><Icon size={22} /></span>
                <h3 className="mt-4 font-bold text-navy">{work.category}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{work.description}</p>
                <span className="mt-4 inline-flex items-center text-sm font-bold text-sky">{work.label}<ArrowRight className="ml-1 transition group-hover:translate-x-1" size={15} /></span>
              </Link>
            )
          })}
        </div>
        {latestUpdates.length > 0 && (
          <div className="mt-8">
            <h3 className="mb-3 font-bold text-navy">Dernières publications</h3>
            <div className="grid gap-3 md:grid-cols-3">
              {latestUpdates.map((item) => (
                <article key={item.id} className="rounded-xl border border-slate-200 bg-white p-4">
                  <p className="text-xs font-bold text-sky">{item.category}</p>
                  <h4 className="mt-2 font-semibold text-navy">{item.title}</h4>
                  <p className="mt-2 line-clamp-2 text-sm text-slate-600">{item.summary}</p>
                  <p className="mt-3 text-xs text-slate-500">{new Date(item.published_at).toLocaleDateString('fr-FR')}</p>
                </article>
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="bg-blue-50 py-12">
        <div className="page-shell grid gap-5 md:grid-cols-[1fr_auto] md:items-center">
          <div><p className="text-xs font-bold uppercase tracking-wider text-sky">Dialogue avec les citoyens</p><h2 className="mt-1 text-2xl font-extrabold text-navy">Les réalités de votre milieu ont leur place à l’Assemblée.</h2><p className="mt-2 text-sm text-slate-600">Soumettez une doléance et suivez son traitement auprès de vos représentants.</p></div>
          <div className="flex flex-wrap gap-3"><Link to="/signaler" className="rounded-lg bg-sky px-4 py-3 text-sm font-bold text-white hover:bg-blue-700">Saisir l’Assemblée</Link><Link to="/doleances" className="rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-navy hover:bg-slate-50">Mur citoyen</Link></div>
        </div>
      </section>

      <section className="page-shell py-14">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div><p className="text-xs font-bold uppercase tracking-wider text-sky">Dans les territoires</p><h2 className="mt-1 text-2xl font-extrabold text-navy">Dernières doléances publiques</h2></div>
          <Link to="/doleances" className="hidden text-sm font-bold text-sky sm:block">Voir toutes <ArrowRight className="ml-1 inline" size={16} /></Link>
        </div>
        {!error && recent.length === 0 && <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">Aucun signalement public pour le moment. Les signalements sont visibles après modération.</p>}
        <div className="grid gap-4 md:grid-cols-3">
          {recent.map((item) => (
            <article key={item.id} className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-bold text-sky">{item.constituencies?.name ?? 'Kongo-Central'} · {item.category}</p>
              <h3 className="mt-2 font-bold text-navy">{item.title}</h3>
              <p className="mt-3 text-xs text-slate-500">{new Date(item.created_at).toLocaleDateString('fr-FR')}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="bg-white py-14 sm:py-16" id="informations-pratiques">
        <div className="page-shell">
          <div className="mb-7">
            <p className="text-xs font-bold uppercase tracking-wider text-sky">Préparer votre démarche</p>
            <h2 className="mt-1 text-2xl font-extrabold text-navy sm:text-3xl">Informations pratiques</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Retrouvez les ressources utiles pour les médias, les visiteurs et les établissements scolaires.</p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {practicalLinks.map(({ icon: Icon, title, description, to, action }) => (
              <article key={title} className="flex flex-col rounded-xl border border-slate-200 bg-paper p-5">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-blue-50 text-sky"><Icon size={22} /></span>
                <h3 className="mt-4 text-lg font-bold text-navy">{title}</h3>
                <p className="mt-2 flex-1 text-sm leading-6 text-slate-600">{description}</p>
                <Link to={to} className="mt-5 inline-flex items-center gap-1 text-sm font-bold text-sky hover:underline">{action}<ArrowRight size={15} /></Link>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
