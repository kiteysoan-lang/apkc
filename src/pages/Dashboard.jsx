import { Check, LogOut, Send, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AdminContentManager from '../components/AdminContentManager.jsx'
import DeputySiteManager from '../components/DeputySiteManager.jsx'
import { CATEGORIES, getErrorMessage, STATUSES } from '../lib/data.js'
import { requireSupabase } from '../lib/supabase.js'

const responseDefaults = { response_text: '', action_taken: '' }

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
  const navigate = useNavigate()

  async function loadDashboard(userId, role) {
    const client = requireSupabase()
    let query = client.from('grievances').select('id, tracking_code, title, description, status, category, sector_commune, citizen_name, citizen_phone, created_at, constituencies(name)').order('created_at', { ascending: false }).limit(100)
    if (deputyMode) {
      const { data: assignment, error: assignmentError } = await client.from('deputies').select('id, constituency_id').eq('profile_id', userId).eq('is_active', true).single()
      if (assignmentError) throw assignmentError
      setDeputyId(assignment.id)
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
  return <section className="page-shell py-10 sm:py-14">
    <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-widest text-sky">{deputyMode ? 'Espace parlementaire' : 'Administration du portail'}</p><h1 className="mt-2 text-3xl font-black text-navy">{deputyMode ? 'Doléances de votre circonscription' : 'Modération des signalements'}</h1><p className="mt-2 text-sm text-slate-600">Connecté en tant que {profile.full_name || user.email} · {profile.role}</p></div><button onClick={signOut} className="button-secondary"><LogOut size={16} /> Se déconnecter</button></div>
    {error && <p role="alert" className="mt-5 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
    {deputyMode && <section className="mt-7 rounded-xl border border-slate-200 bg-white p-5"><h2 className="font-bold text-navy">Signalements par catégorie</h2><div className="mt-4 space-y-3">{categoryCounts.filter((item) => item.count).map((item) => <div key={item.category} className="grid grid-cols-[minmax(120px,1fr)_2fr_2rem] items-center gap-3 text-sm"><span>{item.category}</span><span className="h-2 overflow-hidden rounded-full bg-slate-100"><span className="block h-full rounded-full bg-sky" style={{ width: `${(item.count / maxCount) * 100}%` }} /></span><span className="text-right font-bold">{item.count}</span></div>)}{categoryCounts.every((item) => !item.count) && <p className="text-sm text-slate-500">Pas encore de données à afficher.</p>}</div></section>}
    <div className="mt-7 space-y-4">
      {items.length === 0 && <p className="rounded-xl border border-slate-200 bg-white p-6 text-slate-600">{deputyMode ? 'Aucune doléance dans votre circonscription.' : 'La file de modération est vide.'}</p>}
      {items.map((item) => <article key={item.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2 text-xs"><span className="font-mono font-bold text-sky">{item.tracking_code}</span><span className="text-slate-400">·</span><span>{item.constituencies?.name} / {item.sector_commune}</span><span className="ml-auto rounded-full bg-slate-100 px-2.5 py-1 font-semibold">{STATUSES[item.status]}</span></div>
        <h2 className="mt-3 text-lg font-bold text-navy">{item.title}</h2><p className="mt-1 text-sm font-semibold text-slate-500">{item.category}</p><p className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-700">{item.description}</p>
        {(item.citizen_name || item.citizen_phone) && <p className="mt-3 text-xs text-slate-500">Contact fourni : {[item.citizen_name, item.citizen_phone].filter(Boolean).join(' · ')}</p>}
        {!deputyMode && item.status === 'pending_moderation' && <div className="mt-4 flex gap-2"><button disabled={busyId === item.id} onClick={() => changeStatus(item, 'published')} className="button-primary"><Check size={16} /> Publier</button><button disabled={busyId === item.id} onClick={() => changeStatus(item, 'rejected')} className="button-secondary text-red-700"><X size={16} /> Rejeter</button></div>}
        {deputyMode && item.status !== 'resolved' && <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
          <label className="field-label">Avancement<select className="field-control" disabled={busyId === item.id} value={item.status} onChange={(event) => changeStatus(item, event.target.value)}><option value={item.status}>{STATUSES[item.status]}</option>{['in_progress', 'addressed_in_plenary', 'resolved'].filter((status) => status !== item.status).map((status) => <option key={status} value={status}>{STATUSES[status]}</option>)}</select></label>
          <label className="field-label">Réponse officielle<textarea className="field-control min-h-20" value={responses[item.id]?.response_text ?? ''} onChange={(event) => setResponses((current) => ({ ...current, [item.id]: { ...(current[item.id] ?? responseDefaults), response_text: event.target.value } }))} placeholder="Décrivez les démarches entreprises…" /></label>
          <div className="flex flex-col gap-3 sm:flex-row"><label className="field-label flex-1">Action engagée<input className="field-control" value={responses[item.id]?.action_taken ?? ''} onChange={(event) => setResponses((current) => ({ ...current, [item.id]: { ...(current[item.id] ?? responseDefaults), action_taken: event.target.value } }))} placeholder="Ex. Descente sur terrain" /></label><button disabled={busyId === item.id} onClick={() => publishResponse(item)} className="button-primary self-end"><Send size={16} /> Publier la réponse</button></div>
        </div>}
      </article>)}
    </div>
    {deputyMode && deputyId && <DeputySiteManager deputyId={deputyId} />}
    {!deputyMode && profile.role === 'admin' && <AdminContentManager />}
  </section>
}
