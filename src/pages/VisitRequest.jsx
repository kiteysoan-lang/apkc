import { ArrowLeft, CheckCircle2, School } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getErrorMessage } from '../lib/data.js'
import { requireSupabase } from '../lib/supabase.js'

const initialForm = {
  school_name: '',
  contact_name: '',
  contact_phone: '',
  contact_email: '',
  student_count: '',
  student_level: '',
  preferred_date: '',
  message: '',
}

export default function VisitRequest() {
  const [form, setForm] = useState(initialForm)
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const today = new Date()
  const minDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function submit(event) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const { error: submitError } = await requireSupabase().from('visit_requests').insert({
        school_name: form.school_name.trim(),
        contact_name: form.contact_name.trim(),
        contact_phone: form.contact_phone.trim(),
        contact_email: form.contact_email.trim() || null,
        student_count: Number(form.student_count),
        student_level: form.student_level.trim(),
        preferred_date: form.preferred_date || null,
        message: form.message.trim() || null,
      })
      if (submitError) throw submitError
      setSubmitted(true)
    } catch (submitError) {
      setError(getErrorMessage(submitError))
    } finally {
      setLoading(false)
    }
  }

  if (submitted) {
    return (
      <section className="page-shell max-w-2xl py-14">
        <div className="rounded-2xl border border-green-200 bg-white p-7 text-center shadow-sm">
          <CheckCircle2 className="mx-auto text-green-600" size={42} />
          <h1 className="mt-4 text-2xl font-black text-navy">Demande de visite transmise</h1>
          <p className="mt-2 text-slate-600">Le secrétariat de l’Assemblée pourra contacter la personne référente aux coordonnées fournies pour organiser la visite.</p>
          <Link to="/" className="mt-5 inline-flex items-center gap-2 font-bold text-sky"><ArrowLeft size={16} /> Retour à l’accueil</Link>
        </div>
      </section>
    )
  }

  return (
    <section className="page-shell max-w-3xl py-10 sm:py-14">
      <div className="mb-7">
        <p className="text-xs font-bold uppercase tracking-widest text-sky">Informations pratiques</p>
        <h1 className="mt-2 text-3xl font-black text-navy">Visiter l’Assemblée provinciale</h1>
        <p className="mt-2 leading-6 text-slate-600">Les écoles et groupes scolaires sont invités à transmettre leur demande par ce portail. Le formulaire est rempli par un adulte référent; ne renseignez pas les noms des élèves.</p>
      </div>
      <form onSubmit={submit} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="field-label sm:col-span-2">Nom de l’établissement scolaire ou du groupe *
            <input className="field-control" name="school_name" value={form.school_name} onChange={updateField} required minLength="2" maxLength="200" autoComplete="organization" />
          </label>
          <label className="field-label">Nom de la personne référente *
            <input className="field-control" name="contact_name" value={form.contact_name} onChange={updateField} required maxLength="160" autoComplete="name" />
          </label>
          <label className="field-label">Téléphone de la personne référente *
            <input className="field-control" type="tel" name="contact_phone" value={form.contact_phone} onChange={updateField} required maxLength="30" autoComplete="tel" placeholder="+243…" />
          </label>
          <label className="field-label">Courriel (facultatif)
            <input className="field-control" type="email" name="contact_email" value={form.contact_email} onChange={updateField} maxLength="254" autoComplete="email" />
          </label>
          <label className="field-label">Nombre d’élèves *
            <input className="field-control" type="number" name="student_count" value={form.student_count} onChange={updateField} required min="1" max="300" step="1" />
          </label>
          <label className="field-label">Niveau ou classe *
            <input className="field-control" name="student_level" value={form.student_level} onChange={updateField} required maxLength="120" placeholder="Ex. cycle secondaire" />
          </label>
          <label className="field-label">Date souhaitée (facultatif)
            <input className="field-control" type="date" name="preferred_date" value={form.preferred_date} onChange={updateField} min={minDate} />
          </label>
          <label className="field-label sm:col-span-2">Précisions utiles (facultatif)
            <textarea className="field-control min-h-28" name="message" value={form.message} onChange={updateField} maxLength="1500" placeholder="Disponibilités, objectifs pédagogiques ou besoins d’accessibilité." />
          </label>
        </div>
        <p className="rounded-lg bg-blue-50 p-3 text-sm leading-6 text-blue-900"><School className="mr-2 inline" size={17} />Cette demande est une prise de contact. La visite sera organisée après confirmation par le secrétariat.</p>
        <button className="button-primary" disabled={loading}>{loading ? 'Envoi en cours…' : 'Transmettre la demande'}</button>
      </form>
    </section>
  )
}
