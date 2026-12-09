import { ThumbsUp } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { fetchConstituencies, getErrorMessage, CATEGORIES, STATUSES } from '../lib/data.js'
import { requireSupabase } from '../lib/supabase.js'

export default function Grievances() {
  const [items, setItems] = useState([])
  const [constituencies, setConstituencies] = useState([])
  const [constituencyId, setConstituencyId] = useState('')
  const [category, setCategory] = useState('')
  const [loading, setLoading] = useState(true)
  const [workingId, setWorkingId] = useState('')
  const [error, setError] = useState('')

  async function load() {
    const client = requireSupabase()
    const { data, error: queryError } = await client.from('grievances')
      .select('id, title, description, category, status, upvotes_count, created_at, constituencies(id, name)')
      .eq('is_public', true).order('created_at', { ascending: false }).limit(100)
    if (queryError) throw queryError
    setItems(data ?? [])
  }

  useEffect(() => {
    let active = true
    async function initialize() {
      try {
        const [locations] = await Promise.all([fetchConstituencies()])
        if (active) setConstituencies(locations)
        await load()
      } catch (loadError) {
        if (active) setError(getErrorMessage(loadError))
      } finally {
        if (active) setLoading(false)
      }
    }
    initialize()
    return () => { active = false }
  }, [])

  async function upvote(id) {
    setWorkingId(id)
    setError('')
    try {
      const { data: sessionData, error: authError } = await requireSupabase().auth.getSession()
      if (authError) throw authError
      if (!sessionData.session) throw new Error('Connectez-vous pour confirmer ce signalement. Chaque compte ne peut voter qu’une fois.')
      const { error: voteError } = await requireSupabase().from('grievance_votes').insert({ grievance_id: id })
      if (voteError) throw voteError
      await load()
    } catch (voteError) {
      setError(getErrorMessage(voteError))
    } finally {
      setWorkingId('')
    }
  }

  const filtered = useMemo(() => items.filter((item) =>
    (!constituencyId || item.constituencies?.id === constituencyId)
    && (!category || item.category === category)), [items, constituencyId, category, constituencies])

  return <section className="page-shell py-10 sm:py-14">
    <p className="text-xs font-bold uppercase tracking-widest text-sky">Transparence et participation</p><h1 className="mt-2 text-3xl font-black text-navy">Mur citoyen</h1><p className="mt-2 text-slate-600">Les signalements ci-dessous ont été validés par la modération. Appuyez ceux qui reflètent aussi votre réalité.</p>
    <div className="mt-6 grid gap-3 sm:grid-cols-2">
      <label className="field-label">Circonscription<select className="field-control" value={constituencyId} onChange={(event) => setConstituencyId(event.target.value)}><option value="">Toutes</option>{constituencies.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}</select></label>
      <label className="field-label">Catégorie<select className="field-control" value={category} onChange={(event) => setCategory(event.target.value)}><option value="">Toutes</option>{CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select></label>
    </div>
    {error && <p role="alert" className="mt-5 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
    {loading && <p className="py-12 text-center text-slate-500">Chargement des doléances…</p>}
    {!loading && !error && filtered.length === 0 && <p className="mt-6 rounded-xl border border-slate-200 bg-white p-6 text-slate-600">Aucune doléance publique ne correspond à ces filtres.</p>}
    <div className="mt-6 grid gap-4 md:grid-cols-2">
      {filtered.map((item) => <article key={item.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2 text-xs"><span className="font-bold text-sky">{item.constituencies?.name ?? 'Kongo-Central'}</span><span className="text-slate-400">·</span><span className="text-slate-500">{item.category}</span><span className="ml-auto rounded-full bg-blue-50 px-2.5 py-1 font-semibold text-navy">{STATUSES[item.status] ?? item.status}</span></div>
        <h2 className="mt-3 text-lg font-bold text-navy">{item.title}</h2><p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-600">{item.description}</p>
        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4"><span className="text-xs text-slate-500">{new Date(item.created_at).toLocaleDateString('fr-FR')}</span><button className="inline-flex items-center gap-2 rounded-lg border border-sky px-3 py-2 text-sm font-bold text-sky hover:bg-blue-50 disabled:opacity-50" onClick={() => upvote(item.id)} disabled={workingId === item.id}><ThumbsUp size={16} /> J’appuie ({item.upvotes_count})</button></div>
      </article>)}
    </div>
  </section>
}
