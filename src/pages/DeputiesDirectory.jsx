import { MapPin, Phone } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { fetchConstituencies, getErrorMessage } from '../lib/data.js'
import { requireSupabase } from '../lib/supabase.js'

export default function DeputiesDirectory() {
  const [searchParams] = useSearchParams()
  const [deputies, setDeputies] = useState([])
  const [constituencies, setConstituencies] = useState([])
  const [constituencyId, setConstituencyId] = useState(searchParams.get('circonscription') ?? '')
  const [commission, setCommission] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function initialize() {
      try {
        const [locations, result] = await Promise.all([
          fetchConstituencies(),
          requireSupabase().from('deputies').select('id, slug, full_name, institutional_title, political_party, parliamentary_commission, bio, office_address, office_phone, photo_url, constituency_id, constituencies(name)').eq('is_active', true).order('full_name'),
        ])
        if (result.error) throw result.error
        if (active) { setConstituencies(locations); setDeputies(result.data ?? []) }
      } catch (loadError) {
        if (active) setError(getErrorMessage(loadError))
      } finally {
        if (active) setLoading(false)
      }
    }
    initialize()
    return () => { active = false }
  }, [])

  const commissions = useMemo(() => [...new Set(deputies.map((deputy) => deputy.parliamentary_commission).filter(Boolean))].sort(), [deputies])
  const filtered = deputies.filter((deputy) => (!constituencyId || deputy.constituency_id === constituencyId) && (!commission || deputy.parliamentary_commission === commission))

  return <section className="page-shell py-10 sm:py-14">
    <p className="text-xs font-bold uppercase tracking-widest text-sky">Représentation provinciale</p><h1 className="mt-2 text-3xl font-black text-navy">Annuaire des députés</h1><p className="mt-2 text-slate-600">Retrouvez les élus et les informations de leurs permanences locales.</p>
    <div className="mt-7 grid gap-3 sm:grid-cols-2">
      <label className="field-label">Circonscription<select className="field-control" value={constituencyId} onChange={(event) => setConstituencyId(event.target.value)}><option value="">Toutes les circonscriptions</option>{constituencies.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label className="field-label">Commission parlementaire<select className="field-control" value={commission} onChange={(event) => setCommission(event.target.value)}><option value="">Toutes les commissions</option>{commissions.map((item) => <option key={item}>{item}</option>)}</select></label>
    </div>
    {error && <p role="alert" className="mt-6 rounded-lg bg-red-50 p-4 text-sm text-red-800">{error}</p>}
    {loading && <p className="py-12 text-center text-slate-500">Chargement de l’annuaire…</p>}
    {!loading && !error && filtered.length === 0 && <p className="mt-6 rounded-xl border border-slate-200 bg-white p-6 text-slate-600">Aucune fiche active ne correspond à ces filtres.</p>}
    <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {filtered.map((deputy) => <article key={deputy.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
        <Link to={`/${deputy.slug}`} className="block hover:bg-slate-50">
        <div className="flex gap-4 p-5">
          {deputy.photo_url ? <img src={deputy.photo_url} alt="" className="h-20 w-20 rounded-xl object-cover" loading="lazy" /> : <div className="grid h-20 w-20 shrink-0 place-items-center rounded-xl bg-blue-50 text-2xl font-black text-sky">{deputy.full_name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('')}</div>}
          <div className="min-w-0"><h2 className="font-extrabold text-navy">{deputy.full_name}</h2>{deputy.institutional_title && <p className="mt-1 text-xs font-bold text-sky">{deputy.institutional_title}</p>}<p className="mt-1 text-sm text-slate-600">{deputy.political_party || 'Parti non renseigné'}</p><p className="mt-1 text-xs font-semibold text-sky">{deputy.parliamentary_commission || 'Commission non renseignée'}</p></div>
        </div>
        <div className="space-y-2 border-t border-slate-100 px-5 py-4 text-sm text-slate-600">
          <p><MapPin size={15} className="mr-1 inline text-sky" />{deputy.constituencies?.name ?? 'Circonscription non renseignée'}</p>
          <p>{deputy.office_address || 'Adresse de permanence non renseignée'}</p>
          {deputy.office_phone && <p><Phone size={15} className="mr-1 inline text-sky" />{deputy.office_phone}</p>}
          {deputy.bio && <p className="line-clamp-3 pt-1">{deputy.bio}</p>}
        </div>
        <span className="block border-t border-slate-100 px-5 py-3 text-sm font-bold text-sky">Voir le mini-site du député</span>
        </Link>
        <Link to={`/signaler?circonscription=${deputy.constituency_id}`} className="block border-t border-slate-100 px-5 py-3 text-sm font-bold text-navy hover:bg-blue-50">Soumettre une doléance à cet élu</Link>
      </article>)}
    </div>
  </section>
}
