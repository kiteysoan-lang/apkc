import { Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { getErrorMessage, STATUSES } from '../lib/data.js'
import { requireSupabase } from '../lib/supabase.js'

export default function Tracking() {
  const [searchParams] = useSearchParams()
  const [code, setCode] = useState(searchParams.get('code') ?? '')
  const [record, setRecord] = useState(null)
  const [searched, setSearched] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function search(event) {
    event?.preventDefault()
    setLoading(true)
    setError('')
    setRecord(null)
    setSearched(true)
    try {
      const { data, error: queryError } = await requireSupabase().rpc('lookup_grievance', { p_tracking_code: code.trim().toUpperCase() })
      if (queryError) throw queryError
      setRecord(data)
    } catch (searchError) {
      setError(getErrorMessage(searchError))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (searchParams.get('code')) search()
  }, [])

  return <section className="page-shell max-w-3xl py-10 sm:py-14">
    <p className="text-xs font-bold uppercase tracking-widest text-sky">Suivi citoyen</p><h1 className="mt-2 text-3xl font-black text-navy">Où en est mon signalement ?</h1><p className="mt-2 text-slate-600">Saisissez le code qui vous a été remis lors de l’envoi. Le code donne accès uniquement à l’historique de ce signalement.</p>
    <form onSubmit={search} className="mt-6 flex gap-2"><input className="field-control font-mono uppercase" aria-label="Code de suivi" value={code} onChange={(event) => setCode(event.target.value)} placeholder="KC-2026-A1B2C3D4E5F60789ABCDEF" required /><button disabled={loading} className="button-primary shrink-0"><Search size={17} />{loading ? 'Recherche…' : 'Rechercher'}</button></form>
    {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {searched && !record && !error && !loading && <p className="mt-5 rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Aucun signalement ne correspond à ce code.</p>}
    {record && <article className="mt-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-mono text-sm font-bold text-sky">{record.tracking_code}</p><h2 className="mt-1 text-xl font-black text-navy">{record.title}</h2></div><span className="rounded-full bg-blue-50 px-3 py-1.5 text-sm font-bold text-navy">{STATUSES[record.status] ?? record.status}</span></div>
      <p className="mt-2 text-sm text-slate-500">{record.constituency} · {record.sector_commune} · {record.category}</p><p className="mt-4 whitespace-pre-line text-sm leading-6 text-slate-700">{record.description}</p>
      <h3 className="mt-7 border-b border-slate-100 pb-2 font-bold text-navy">Historique et réponses officielles</h3>
      <div className="mt-4 space-y-4">{(record.responses ?? []).length === 0 ? <p className="text-sm text-slate-500">Aucune réponse officielle publiée pour le moment.</p> : record.responses.map((response) => <div key={response.id} className="border-l-2 border-sky pl-4"><p className="text-sm font-bold text-navy">{response.action_taken || 'Mise à jour officielle'}</p><p className="mt-1 text-sm text-slate-600">{response.response_text}</p><p className="mt-1 text-xs text-slate-400">{new Date(response.created_at).toLocaleString('fr-FR')}</p></div>)}</div>
    </article>}
  </section>
}
