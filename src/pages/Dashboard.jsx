import { Check, LogOut, Send, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AdminContentManager from '../components/AdminContentManager.jsx'
import DeputySiteManager from '../components/DeputySiteManager.jsx'
import { CATEGORIES, getErrorMessage, STATUSES } from '../lib/data.js'
import { requireSupabase } from '../lib/supabase.js'

const responseDefaults = { response_text: '', action_taken: '' }
const deputyStatusFilters = [
  ['all', 'Tous'],
  ['published', 'À traiter'],
  ['in_progress', 'En cours'],
  ['addressed_in_plenary', 'À l’ordre du jour'],
  ['resolved', 'Résolus'],
]
const grievanceStatusClasses = {
  published: 'border-amber-300 bg-amber-50 text-amber-900',
  in_progress: 'border-blue-200 bg-blue-50 text-blue-900',
  addressed_in_plenary: 'border-violet-200 bg-violet-50 text-violet-900',
  resolved: 'border-green-200 bg-green-50 text-green-900',
}

export default function Dashboard({ deputyMode = false }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [items, setItems] = useState([])
  const [categoryCounts, setCategoryCounts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')
  const [responses, setResponses] = useState({})
  const [deputyId, setDeputyId] = useState(null)
  const [constituencyName, setConstituencyName] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [expandedItemId, setExpandedItemId] = useState('')
  const navigate = useNavigate()

  async function loadDashboard(userId, role) {
    const client = requireSupabase()
    let query = client.from('grievances').select('id, tracking_code, title, description, status, category, sector_commune, citizen_name, citizen_phone, created_at, constituencies(name)').order('created_at', { ascending: false }).limit(100)
    if (deputyMode) {
      const { data: assignment, error: assignmentError } = await client.from('deputies').select('id, constituency_id, constituencies(name)').eq('profile_id', userId).eq('is_active', true).single()
      if (assignmentError) throw assignmentError
      setDeputyId(assignment.id)
      setConstituencyName(assignment.constituencies?.name ?? '')
      query = query.eq('constituency_id', assignment.constituency_id)
      query = query.neq('status', 'pending_moderation').neq('status', 'rejected')
    }
    else if (role === 'moderator') query = query.eq('status', 'pending_moderation')
    const { data, error: queryError } = await query
    if (queryError) throw queryError
    setItems(data ?? [])
    const counts = CATEGORIES.map((category) => ({ category, count: data?.filter((item) => item.category === category).length ?? 0 }))
    setCategoryCounts(counts)
  }

  useEffect(() => {
    let active = true
    async function initialize() {
      try {
        const client = requireSupabase()
        const { data: sessionData, error: sessionError } = await client.auth.getSession()
        if (sessionError) throw sessionError
        const currentUser = sessionData.session?.user
        if (!currentUser) { navigate('/login', { replace: true }); return }
        const { data: userProfile, error: profileError } = await client.from('profiles').select('*').eq('id', currentUser.id).single()
        if (profileError) throw profileError
        const roleAllowed = deputyMode ? userProfile.role === 'deputy' : ['admin', 'moderator'].includes(userProfile.role)
        if (!roleAllowed) { navigate(userProfile.role === 'deputy' ? '/espace-depute' : '/', { replace: true }); return }
        if (!active) return
        setUser(currentUser)
        setProfile(userProfile)
        await loadDashboard(currentUser.id, userProfile.role)
      } catch (loadError) {
        if (active) setError(getErrorMessage(loadError))
      } finally {
        if (active) setLoading(false)
      }
    }
    initialize()
    return () => { active = false }
  }, [deputyMode, navigate])

  async function changeStatus(item, nextStatus) {
    setBusyId(item.id)
    setError('')
    try {
      const { error: updateError } = await requireSupabase().rpc('update_grievance_status', { p_grievance_id: item.id, p_status: nextStatus })
      if (updateError) throw updateError
      await loadDashboard(user.id, profile.role)
    } catch (updateError) { setError(getErrorMessage(updateError)) }
    finally { setBusyId('') }
  }

  async function publishResponse(item) {
    const response = responses[item.id] ?? responseDefaults
    if (!response.response_text.trim()) { setError('Saisissez le texte de la réponse avant de la publier.'); return }
    setBusyId(item.id)
    setError('')
    try {
      const { error: insertError } = await requireSupabase().from('grievance_responses').insert({
        grievance_id: item.id,
        author_id: user.id,
        deputy_id: deputyId,
        response_text: response.response_text.trim(),
        action_taken: response.action_taken.trim() || null,
      })
      if (insertError) throw insertError
      setResponses((current) => ({ ...current, [item.id]: responseDefaults }))
    } catch (insertError) { setError(getErrorMessage(insertError)) }
    finally { setBusyId('') }
  }

  async function signOut() {
    const { error: signOutError } = await requireSupabase().auth.signOut()
    if (signOutError) { setError(getErrorMessage(signOutError)); return }
    navigate('/login')
  }

  if (loading) return <section className="page-shell py-16 text-center text-slate-500">Vérification des autorisations…</section>
  if (!user || !profile) return <section className="page-shell py-16"><p role="alert" className="rounded-lg bg-red-50 p-4 text-red-800">{error || 'Accès non autorisé.'}</p><Link className="mt-4 inline-block font-bold text-sky" to="/login">Retour à la connexion</Link></section>

  const maxCount = Math.max(1, ...categoryCounts.map((entry) => entry.count))
  const visibleItems = deputyMode && statusFilter !== 'all'
    ? items.filter((item) => item.status === statusFilter)
    : items
  const statusCounts = {
    published: items.filter((item) => item.status === 'published').length,
    in_progress: items.filter((item) => item.status === 'in_progress').length,
    addressed_in_plenary: items.filter((item) => item.status === 'addressed_in_plenary').length,
    resolved: items.filter((item) => item.status === 'resolved').length,
  }

  return <section className="page-shell py-8 sm:py-12">
    {deputyMode ? <>
      <header className="flex flex-wrap items-start justify-between gap-5 border-b-2 border-navy pb-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-sky">Espace parlementaire</p>
          <h1 className="mt-2 text-3xl font-black text-navy sm:text-4xl">Tableau de bord du député</h1>
          <p className="mt-2 text-sm text-slate-600">Suivi des doléances et des actions de votre circonscription.</p>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-slate-200 pt-3 text-sm">
            <p><span className="text-slate-500">Député :</span> <span className="font-semibold text-slate-800">{profile.full_name || user.email}</span></p>
            <p><span className="text-slate-500">Circonscription :</span> <span className="font-semibold text-slate-800">{constituencyName || 'Non renseignée'}</span></p>
          </div>
        </div>
        <button onClick={signOut} className="button-secondary"><LogOut size={16} /> Se déconnecter</button>
      </header>

      {error && <p role="alert" className="mt-5 border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}

      <section aria-label="Indicateurs parlementaires" className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'À traiter', value: statusCounts.published, note: 'Signalements publiés', marker: 'border-l-amber-500' },
          { label: 'En cours', value: statusCounts.in_progress, note: 'Actions engagées', marker: 'border-l-sky' },
          { label: 'À l’ordre du jour', value: statusCounts.addressed_in_plenary, note: 'Portés en séance', marker: 'border-l-violet-500' },
          { label: 'Résolus', value: statusCounts.resolved, note: 'Dossiers clôturés', marker: 'border-l-green-600' },
        ].map((metric) => <article key={metric.label} className={`border border-slate-200 border-l-4 ${metric.marker} bg-white px-4 py-4 sm:px-5`}>
          <p className="text-sm font-semibold text-slate-600">{metric.label}</p>
          <p className="mt-2 text-3xl font-black tabular-nums text-navy">{metric.value}</p>
          <p className="mt-1 text-xs text-slate-500">{metric.note}</p>
        </article>)}
      </section>

      <section className="mt-6 border border-slate-200 bg-white">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Analyse territoriale</p>
            <h2 className="mt-1 text-lg font-bold text-navy">Signalements par catégorie</h2>
          </div>
          <p className="text-sm text-slate-500">{items.length} dossier{items.length === 1 ? '' : 's'} dans la vue</p>
        </div>
        <div className="grid gap-x-10 gap-y-4 p-4 sm:grid-cols-2 sm:p-5">
          {categoryCounts.filter((entry) => entry.count > 0).map((entry) => <div key={entry.category} className="grid grid-cols-[minmax(0,1fr)_2.5rem] gap-x-3 gap-y-2 text-sm">
            <span className="truncate text-slate-700">{entry.category}</span>
            <span className="text-right font-bold tabular-nums text-navy">{entry.count}</span>
            <span className="col-span-2 h-1.5 bg-slate-100">
              <span className="block h-full bg-sky" style={{ width: `${(entry.count / maxCount) * 100}%` }} />
            </span>
          </div>)}
          {categoryCounts.every((entry) => !entry.count) && <p className="text-sm text-slate-500">Aucune donnée à afficher pour le moment.</p>}
        </div>
      </section>

      <section className="mt-8">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-300 pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Gestion des dossiers</p>
            <h2 className="mt-1 text-2xl font-bold text-navy">Doléances de la circonscription</h2>
          </div>
          <p className="text-sm text-slate-500">{visibleItems.length} résultat{visibleItems.length === 1 ? '' : 's'}</p>
        </div>
        <nav aria-label="Filtrer les doléances par état" className="mt-4 flex gap-1 overflow-x-auto border-b border-slate-200">
          {deputyStatusFilters.map(([value, label]) => <button
            key={value}
            type="button"
            aria-pressed={statusFilter === value}
            onClick={() => setStatusFilter(value)}
            className={`shrink-0 border-b-2 px-3 py-3 text-sm font-semibold ${statusFilter === value ? 'border-sky text-sky' : 'border-transparent text-slate-600 hover:text-navy'}`}
          >
            {label}{value !== 'all' && <span className="ml-2 text-xs tabular-nums">{statusCounts[value]}</span>}
          </button>)}
        </nav>
        <div className="mt-3 border border-slate-200 bg-white">
          {visibleItems.length === 0 && <p className="p-6 text-sm text-slate-600">Aucune doléance dans cette catégorie.</p>}
          {visibleItems.map((item) => <article key={item.id} className="border-b border-slate-200 px-4 py-5 last:border-0 sm:px-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
                  <span className="font-mono font-bold text-sky">{item.tracking_code}</span>
                  <span className="text-slate-400">·</span>
                  <span className="font-semibold text-slate-600">{item.category}</span>
                  <span className={`border px-2 py-1 font-semibold ${grievanceStatusClasses[item.status] || 'border-slate-300 bg-slate-50 text-slate-700'}`}>{STATUSES[item.status] || item.status}</span>
                </div>
                <h3 className="mt-2 text-lg font-bold text-navy">{item.title}</h3>
                <p className="mt-1 line-clamp-2 whitespace-pre-line text-sm leading-6 text-slate-600">{item.description}</p>
                <p className="mt-3 text-xs text-slate-500">{item.constituencies?.name} · {item.sector_commune || 'Secteur non précisé'} · {new Date(item.created_at).toLocaleDateString('fr-FR')}</p>
                {(item.citizen_name || item.citizen_phone) && <p className="mt-1 text-xs text-slate-500">Contact fourni : {[item.citizen_name, item.citizen_phone].filter(Boolean).join(' · ')}</p>}
              </div>
              {item.status !== 'resolved' && <button
                type="button"
                aria-expanded={expandedItemId === item.id}
                onClick={() => setExpandedItemId((current) => current === item.id ? '' : item.id)}
                className="button-secondary shrink-0 self-start"
              >
                {expandedItemId === item.id ? 'Fermer le dossier' : 'Gérer le dossier'}
              </button>}
            </div>
            {deputyMode && expandedItemId === item.id && item.status !== 'resolved' && <div className="mt-5 grid gap-4 border-t border-slate-200 pt-5 md:grid-cols-2">
              <label className="field-label">État d’avancement
                <select className="field-control" disabled={busyId === item.id} value={item.status} onChange={(event) => changeStatus(item, event.target.value)}>
                  <option value={item.status}>{STATUSES[item.status]}</option>
                  {['in_progress', 'addressed_in_plenary', 'resolved'].filter((status) => status !== item.status).map((status) => <option key={status} value={status}>{STATUSES[status]}</option>)}
                </select>
              </label>
              <label className="field-label">Action engagée
                <input className="field-control" value={responses[item.id]?.action_taken ?? ''} onChange={(event) => setResponses((current) => ({ ...current, [item.id]: { ...(current[item.id] ?? responseDefaults), action_taken: event.target.value } }))} placeholder="Ex. Descente sur le terrain" />
              </label>
              <label className="field-label md:col-span-2">Réponse officielle
                <textarea className="field-control min-h-24" value={responses[item.id]?.response_text ?? ''} onChange={(event) => setResponses((current) => ({ ...current, [item.id]: { ...(current[item.id] ?? responseDefaults), response_text: event.target.value } }))} placeholder="Décrivez les démarches entreprises…" />
              </label>
              <div className="flex justify-end md:col-span-2">
                <button type="button" disabled={busyId === item.id} onClick={() => publishResponse(item)} className="button-primary"><Send size={16} /> Publier la réponse</button>
              </div>
            </div>}
          </article>)}
        </div>
      </section>
    </> : <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-sky">Administration du portail</p>
          <h1 className="mt-2 text-3xl font-black text-navy">Modération des signalements</h1>
          <p className="mt-2 text-sm text-slate-600">Connecté en tant que {profile.full_name || user.email} · {profile.role}</p>
        </div>
        <button onClick={signOut} className="button-secondary"><LogOut size={16} /> Se déconnecter</button>
      </div>
      {error && <p role="alert" className="mt-5 border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
      <div className="mt-7 space-y-4">
        {items.length === 0 && <p className="border border-slate-200 bg-white p-6 text-slate-600">La file de modération est vide.</p>}
        {items.map((item) => <article key={item.id} className="border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center gap-2 text-xs"><span className="font-mono font-bold text-sky">{item.tracking_code}</span><span className="text-slate-400">·</span><span>{item.constituencies?.name} / {item.sector_commune}</span><span className="ml-auto border border-slate-200 bg-slate-50 px-2.5 py-1 font-semibold">{STATUSES[item.status]}</span></div>
          <h2 className="mt-3 text-lg font-bold text-navy">{item.title}</h2><p className="mt-1 text-sm font-semibold text-slate-500">{item.category}</p><p className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-700">{item.description}</p>
          {(item.citizen_name || item.citizen_phone) && <p className="mt-3 text-xs text-slate-500">Contact fourni : {[item.citizen_name, item.citizen_phone].filter(Boolean).join(' · ')}</p>}
          {item.status === 'pending_moderation' && <div className="mt-4 flex gap-2"><button disabled={busyId === item.id} onClick={() => changeStatus(item, 'published')} className="button-primary"><Check size={16} /> Publier</button><button disabled={busyId === item.id} onClick={() => changeStatus(item, 'rejected')} className="button-secondary text-red-700"><X size={16} /> Rejeter</button></div>}
        </article>)}
      </div>
    </>}
    {deputyMode && deputyId && <DeputySiteManager deputyId={deputyId} />}
    {!deputyMode && profile.role === 'admin' && <AdminContentManager />}
  </section>
}
