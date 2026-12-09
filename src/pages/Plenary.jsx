import { CalendarDays, CheckCircle2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getErrorMessage } from '../lib/data.js'
import { requireSupabase } from '../lib/supabase.js'

const initialForm = {
  full_name: '',
  organization: '',
  email: '',
  phone: '',
  requested_date: '',
  attendee_count: '1',
  purpose: '',
}

export default function Plenary() {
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
      const { error: submitError } = await requireSupabase().from('plenary_registrations').insert({
        full_name: form.full_name.trim(),
        organization: form.organization.trim() || null,
        email: form.email.trim() || null,
        phone: form.phone.trim() || null,
        requested_date: form.requested_date || null,
        attendee_count: Number(form.attendee_count),
        purpose: form.purpose.trim() || null,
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
          <h1 className="mt-4 text-2xl font-black text-navy">Demande d’inscription transmise</h1>
          <p className="mt-2 text-slate-600">Votre demande doit être confirmée par le secrétariat. Attendez la confirmation avant de vous déplacer.</p>
          <Link to="/" className="mt-5 inline-block font-bold text-sky">Retour à l’accueil</Link>
        </div>
      </section>
    )
  }

  return (
    <section className="page-shell max-w-4xl py-10 sm:py-14">
      <p className="text-xs font-bold uppercase tracking-widest text-sky">Informations pratiques</p>
      <h1 className="mt-2 text-3xl font-black text-navy">Assister à une séance plénière</h1>
      <p className="mt-2 max-w-3xl leading-6 text-slate-600">Les séances publiques permettent de suivre les travaux de l’Assemblée provinciale. La présence est soumise aux places disponibles, aux consignes de sécurité et aux modalités fixées par le Secrétariat.</p>

      <div className="mt-7 grid gap-4 md:grid-cols-3">
        {[
          ['Inscription préalable', 'Transmettez les informations des visiteurs au moyen du formulaire ci-dessous. Une demande ne vaut pas confirmation de présence.'],
          ['Confirmation obligatoire', 'Attendez le retour du Secrétariat qui précisera la date, l’heure, l’accès et le nombre de places accordées.'],
          ['Le jour de la séance', 'Présentez-vous à l’heure indiquée, munissez-vous d’une pièce d’identité et respectez les consignes communiquées par les agents.'],
        ].map(([title, description], index) => (
          <article key={title} className="rounded-xl border border-slate-200 bg-white p-5">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-blue-50 text-sm font-black text-sky">{index + 1}</span>
            <h2 className="mt-3 font-bold text-navy">{title}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
          </article>
        ))}
      </div>

      <div className="mt-5 rounded-lg bg-amber-50 p-4 text-sm leading-6 text-amber-950">
        <strong>À savoir :</strong> les conditions, horaires et places disponibles peuvent varier selon la séance. Les indications définitives seront communiquées par le Secrétariat; n’envoyez pas de documents d’identité dans ce formulaire.
      </div>

      <form onSubmit={submit} className="mt-8 space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <div>
          <h2 className="text-xl font-extrabold text-navy">Inscription en ligne</h2>
          <p className="mt-1 text-sm text-slate-500">Un formulaire par groupe. Les informations sont transmises au Secrétariat pour traitement.</p>
        </div>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="field-label">Nom du visiteur ou responsable du groupe *
            <input className="field-control" name="full_name" value={form.full_name} onChange={updateField} required maxLength="160" autoComplete="name" />
          </label>
          <label className="field-label">Organisation (facultatif)
            <input className="field-control" name="organization" value={form.organization} onChange={updateField} maxLength="200" autoComplete="organization" />
          </label>
          <label className="field-label">Courriel
            <input className="field-control" type="email" name="email" value={form.email} onChange={updateField} maxLength="254" autoComplete="email" />
          </label>
          <label className="field-label">Téléphone *
            <input className="field-control" type="tel" name="phone" value={form.phone} onChange={updateField} maxLength="30" autoComplete="tel" placeholder="+243…" required={!form.email} />
          </label>
          <label className="field-label">Date souhaitée (facultatif)
            <input className="field-control" type="date" name="requested_date" value={form.requested_date} onChange={updateField} min={minDate} />
          </label>
          <label className="field-label">Nombre de visiteurs *
            <input className="field-control" type="number" name="attendee_count" value={form.attendee_count} onChange={updateField} min="1" max="100" step="1" required />
          </label>
          <label className="field-label sm:col-span-2">Objet ou précisions (facultatif)
            <textarea className="field-control min-h-24" name="purpose" value={form.purpose} onChange={updateField} maxLength="1000" placeholder="Indiquez le motif de votre présence ou les besoins du groupe." />
          </label>
        </div>
        <button className="button-primary" disabled={loading}><CalendarDays size={17} />{loading ? 'Envoi en cours…' : 'Envoyer ma demande'}</button>
      </form>
    </section>
  )
}
