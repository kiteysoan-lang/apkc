import { CheckCircle2, ChevronLeft, ChevronRight, UploadCloud } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSearchParams } from 'react-router-dom'
import { fetchConstituencies, getErrorMessage, CATEGORIES } from '../lib/data.js'
import { compressImage } from '../lib/image.js'
import { requireSupabase } from '../lib/supabase.js'

const initialForm = { constituency_id: '', sector_commune: '', category: '', title: '', description: '', citizen_name: '', citizen_phone: '' }

export default function SubmitGrievance() {
  const [searchParams] = useSearchParams()
  const [form, setForm] = useState(initialForm)
  const [constituencies, setConstituencies] = useState([])
  const [step, setStep] = useState(1)
  const [photo, setPhoto] = useState(null)
  const [trackingCode, setTrackingCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetchConstituencies().then(setConstituencies).catch((loadError) => setError(getErrorMessage(loadError)))
  }, [])

  useEffect(() => {
    const constituency = searchParams.get('circonscription')
    if (constituency) setForm((current) => ({ ...current, constituency_id: constituency }))
  }, [searchParams])

  const selectedConstituency = constituencies.find((item) => item.id === form.constituency_id)
  const change = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }))

  async function submit(event) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const client = requireSupabase()
      const { data, error: submitError } = await client.rpc('submit_grievance', {
        p_constituency_id: form.constituency_id,
        p_sector_commune: form.sector_commune,
        p_category: form.category,
        p_title: form.title.trim(),
        p_description: form.description.trim(),
        p_citizen_name: form.citizen_name.trim() || null,
        p_citizen_phone: form.citizen_phone.trim() || null,
      })
      if (submitError) throw submitError

      const result = Array.isArray(data) ? data[0] : data
      if (!result?.tracking_code || !result?.id) throw new Error('Le serveur n’a pas retourné de code de suivi.')
      if (photo) {
        const compressed = await compressImage(photo)
        const objectPath = `${result.id}/${crypto.randomUUID()}.jpg`
        const { error: uploadError } = await client.storage.from('grievance-evidence').upload(objectPath, compressed, { contentType: 'image/jpeg', upsert: false })
        if (uploadError) throw new Error(`Signalement enregistré (${result.tracking_code}), mais l’envoi de la photo a échoué : ${uploadError.message}`)
        const { error: attachError } = await client.rpc('attach_grievance_image', { p_tracking_code: result.tracking_code, p_path: objectPath })
        if (attachError) throw new Error(`Signalement enregistré (${result.tracking_code}), mais la photo n’a pas pu être associée : ${attachError.message}`)
      }
      setTrackingCode(result.tracking_code)
    } catch (submitError) {
      setError(getErrorMessage(submitError))
    } finally {
      setLoading(false)
    }
  }

  if (trackingCode) {
    return <section className="page-shell max-w-2xl py-14"><div className="rounded-2xl border border-green-200 bg-white p-7 text-center shadow-sm">
      <CheckCircle2 className="mx-auto text-green-600" size={42} /><h1 className="mt-4 text-2xl font-black text-navy">Signalement transmis</h1>
      <p className="mt-2 text-slate-600">Votre signalement sera examiné par l’équipe de modération. Conservez ce code pour consulter son évolution.</p>
      <p className="my-5 rounded-xl bg-slate-50 p-4 font-mono text-2xl font-bold tracking-widest text-navy">{trackingCode}</p>
      <Link to={`/suivi?code=${encodeURIComponent(trackingCode)}`} className="font-bold text-sky">Suivre mon signalement</Link>
    </div></section>
  }

  const canContinue = step === 1 ? Boolean(form.constituency_id && form.sector_commune) : Boolean(form.category && form.title.trim().length >= 5 && form.description.trim().length >= 15)

  return <section className="page-shell max-w-3xl py-10 sm:py-14">
    <div className="mb-7"><p className="text-xs font-bold uppercase tracking-widest text-sky">Guichet citoyen</p><h1 className="mt-2 text-3xl font-black text-navy">Signaler une réalité de votre milieu</h1><p className="mt-2 text-slate-600">Les champs marqués d’un astérisque sont obligatoires. Votre signalement sera soumis à modération.</p></div>
    <div className="mb-6 flex items-center gap-2 text-sm">{['Localisation', 'Doléance', 'Coordonnées'].map((label, index) => <div key={label} className={`flex-1 border-b-2 pb-2 ${step >= index + 1 ? 'border-sky font-bold text-navy' : 'border-slate-200 text-slate-400'}`}><span className="mr-2">{index + 1}.</span>{label}</div>)}</div>
    <form onSubmit={submit} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
      {error && <div role="alert" className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</div>}
      {step === 1 && <div className="grid gap-5 sm:grid-cols-2">
        <label className="field-label">Ville ou territoire *<select className="field-control" name="constituency_id" value={form.constituency_id} onChange={(event) => setForm((current) => ({ ...current, constituency_id: event.target.value, sector_commune: '' }))} required><option value="">Choisir une circonscription</option>{constituencies.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.type})</option>)}</select></label>
        <label className="field-label">Commune ou secteur *{(selectedConstituency?.sectors_communes ?? []).length > 0 ? <select className="field-control" name="sector_commune" value={form.sector_commune} onChange={change} required disabled={!selectedConstituency}><option value="">Choisir</option>{selectedConstituency.sectors_communes.map((name) => <option key={name}>{name}</option>)}<option value="Autre">Autre (préciser dans la description)</option></select> : <input className="field-control" name="sector_commune" value={form.sector_commune} onChange={change} required disabled={!selectedConstituency} maxLength="120" placeholder="Saisir votre commune ou secteur" />}</label>
      </div>}
      {step === 2 && <div className="space-y-5">
        <label className="field-label">Catégorie *<select className="field-control" name="category" value={form.category} onChange={change} required><option value="">Choisir une catégorie</option>{CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label className="field-label">Titre du signalement *<input className="field-control" name="title" value={form.title} onChange={change} minLength="5" maxLength="120" required placeholder="Ex. Route impraticable vers le marché" /></label>
        <label className="field-label">Description précise *<textarea className="field-control min-h-32" name="description" value={form.description} onChange={change} minLength="15" maxLength="3000" required placeholder="Décrivez le problème, son emplacement et ses conséquences." /></label>
        <label className="field-label">Photo justificative (facultatif)<span className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-slate-300 p-4 text-sm font-medium text-slate-600"><UploadCloud size={18} />{photo ? photo.name : 'Choisir une photo (12 Mo maximum)'}<input className="sr-only" type="file" accept="image/*" onChange={(event) => setPhoto(event.target.files?.[0] ?? null)} /></span><span className="text-xs font-normal text-slate-500">La photo sera compressée sur votre appareil avant envoi.</span></label>
      </div>}
      {step === 3 && <div className="space-y-5">
        <p className="rounded-lg bg-blue-50 p-3 text-sm text-blue-900">Ces coordonnées sont facultatives. Elles permettent à l’administration de vous recontacter pour le suivi.</p>
        <label className="field-label">Nom (facultatif)<input className="field-control" name="citizen_name" value={form.citizen_name} onChange={change} maxLength="120" autoComplete="name" /></label>
        <label className="field-label">Téléphone (facultatif)<input className="field-control" type="tel" name="citizen_phone" value={form.citizen_phone} onChange={change} maxLength="30" autoComplete="tel" placeholder="+243..." /></label>
        <div className="rounded-lg bg-slate-50 p-4 text-sm"><strong>{form.title}</strong><p className="mt-1 text-slate-600">{selectedConstituency?.name} · {form.sector_commune} · {form.category}</p></div>
      </div>}
      <div className="mt-7 flex justify-between gap-3">
        {step > 1 ? <button type="button" className="button-secondary" onClick={() => setStep(step - 1)}><ChevronLeft size={17} /> Retour</button> : <span />}
        {step < 3 ? <button type="button" className="button-primary" disabled={!canContinue} onClick={() => { setError(''); setStep(step + 1) }}>Continuer <ChevronRight size={17} /></button> : <button className="button-primary" disabled={loading}>{loading ? 'Envoi en cours…' : 'Transmettre le signalement'}</button>}
      </div>
    </form>
  </section>
}
