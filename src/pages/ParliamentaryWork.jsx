import { ArrowDownToLine, ExternalLink, FileText } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getErrorMessage } from '../lib/data.js'
import { UPDATE_CATEGORIES } from '../lib/parliament.js'
import { requireSupabase } from '../lib/supabase.js'

export default function ParliamentaryWork() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const category = searchParams.get('categorie') ?? ''

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      setError('')
      try {
        let query = requireSupabase().from('parliamentary_updates')
          .select('id, title, summary, document_url, category, published_at')
          .order('published_at', { ascending: false })
        if (category) query = query.eq('category', category)
        const { data, error: queryError } = await query
        if (queryError) throw queryError
        if (active) setItems(data ?? [])
      } catch (loadError) {
        if (active) setError(getErrorMessage(loadError))
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [category])

  return (
    <section className="page-shell py-10 sm:py-14">
      <p className="text-xs font-bold uppercase tracking-widest text-sky">Transparence parlementaire</p>
      <h1 className="mt-2 text-3xl font-black text-navy">Travaux parlementaires</h1>
      <p className="mt-2 max-w-2xl text-slate-600">Ordres du jour, textes adoptés, rapports d’information et consultations citoyennes publiés par l’Assemblée provinciale.</p>

      <label className="mt-6 block max-w-lg field-label">Rubrique
        <select
          className="field-control"
          value={category}
          onChange={(event) => {
            if (event.target.value) setSearchParams({ categorie: event.target.value })
            else setSearchParams({})
          }}
        >
          <option value="">Tous les travaux</option>
          {UPDATE_CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </label>

      {error && <p role="alert" className="mt-6 rounded-lg bg-red-50 p-4 text-sm text-red-800">{error}</p>}
      {loading && <p className="py-12 text-center text-slate-500">Chargement des publications…</p>}
      {!loading && !error && items.length === 0 && (
        <div className="mt-7 rounded-xl border border-dashed border-slate-300 bg-white p-7 text-center">
          <FileText className="mx-auto text-slate-400" size={28} />
          <p className="mt-3 font-semibold text-navy">Aucune publication dans cette rubrique pour le moment.</p>
          <p className="mt-1 text-sm text-slate-500">Les nouveaux documents seront affichés ici après publication par l’administration.</p>
        </div>
      )}
      <div className="mt-7 grid gap-4 md:grid-cols-2">
        {items.map((item) => (
          <article key={item.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wider text-sky">{item.category}</p>
            <h2 className="mt-2 text-lg font-bold text-navy">{item.title}</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-600">{item.summary}</p>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <time className="text-xs text-slate-500" dateTime={item.published_at}>{new Date(item.published_at).toLocaleDateString('fr-FR')}</time>
              {item.document_url && (
                <a className="inline-flex items-center gap-2 text-sm font-bold text-sky hover:underline" href={item.document_url} target="_blank" rel="noreferrer">
                  Ouvrir le document <ArrowDownToLine size={15} />
                </a>
              )}
            </div>
          </article>
        ))}
      </div>
      <Link to="/" className="mt-8 inline-flex items-center gap-2 text-sm font-bold text-sky hover:underline"><ExternalLink size={15} /> Retour à l’accueil</Link>
    </section>
  )
}
