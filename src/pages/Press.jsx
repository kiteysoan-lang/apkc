import { ArrowDownToLine, Newspaper } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getErrorMessage } from '../lib/data.js'
import { requireSupabase } from '../lib/supabase.js'

export default function Press() {
  const [updates, setUpdates] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const { data, error: queryError } = await requireSupabase()
          .from('parliamentary_updates')
          .select('id, title, summary, category, document_url, published_at')
          .order('published_at', { ascending: false })
          .limit(50)
        if (queryError) throw queryError
        if (active) setUpdates(data ?? [])
      } catch (loadError) {
        if (active) setError(getErrorMessage(loadError))
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [])

  return (
    <section className="page-shell py-10 sm:py-14">
      <p className="text-xs font-bold uppercase tracking-widest text-sky">Espace Presse</p>
      <h1 className="mt-2 text-3xl font-black text-navy">Actualités de l’Assemblée provinciale</h1>
      <p className="mt-2 max-w-2xl leading-6 text-slate-600">Communiqués, séances, édits et publications officielles de l’Assemblée provinciale du Kongo-Central.</p>
      {error && <p role="alert" className="mt-6 rounded-lg bg-red-50 p-4 text-sm text-red-800">{error}</p>}
      {loading && <p className="py-12 text-center text-slate-500">Chargement des actualités…</p>}
      {!loading && !error && updates.length === 0 && (
        <div className="mt-7 rounded-xl border border-dashed border-slate-300 bg-white p-7 text-center">
          <Newspaper className="mx-auto text-slate-400" size={28} />
          <p className="mt-3 font-semibold text-navy">Aucune actualité publiée pour le moment.</p>
        </div>
      )}
      <div className="mt-7 grid gap-4 md:grid-cols-2">
        {updates.map((item) => (
          <article key={item.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wider text-sky">{item.category}</p>
            <h2 className="mt-2 text-lg font-bold text-navy">{item.title}</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-600">{item.summary}</p>
            <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <time className="text-xs text-slate-500" dateTime={item.published_at}>{new Date(item.published_at).toLocaleDateString('fr-FR')}</time>
              {item.document_url && <a className="inline-flex items-center gap-2 text-sm font-bold text-sky hover:underline" href={item.document_url} target="_blank" rel="noreferrer">Ouvrir le document <ArrowDownToLine size={15} /></a>}
            </div>
          </article>
        ))}
      </div>
      <Link to="/" className="mt-8 inline-block text-sm font-bold text-sky hover:underline">Retour à l’accueil</Link>
    </section>
  )
}
