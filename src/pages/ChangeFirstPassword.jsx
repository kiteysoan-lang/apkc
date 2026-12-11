import { CheckCircle2, KeyRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getErrorMessage } from '../lib/data.js'
import { requireSupabase } from '../lib/supabase.js'

export default function ChangeFirstPassword() {
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [complete, setComplete] = useState(false)
  const [role, setRole] = useState('')
  const [error, setError] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    let active = true
    async function checkAccount() {
      try {
        const client = requireSupabase()
        const { data: sessionData, error: sessionError } = await client.auth.getSession()
        if (sessionError) throw sessionError
        const user = sessionData.session?.user
        if (!user) {
          navigate('/login', { replace: true })
          return
        }

        const { data: profile, error: profileError } = await client
          .from('profiles')
          .select('role, must_change_password')
          .eq('id', user.id)
          .single()
        if (profileError) throw profileError
        if (!active) return
        if (profile.role !== 'deputy' || !profile.must_change_password) {
          navigate(profile.role === 'deputy' ? '/espace-depute' : '/', { replace: true })
          return
        }
        setRole(profile.role)
      } catch (loadError) {
        if (active) setError(getErrorMessage(loadError))
      } finally {
        if (active) setLoading(false)
      }
    }
    checkAccount()
    return () => { active = false }
  }, [navigate])

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (password !== confirmation) {
      setError('Les deux mots de passe ne correspondent pas.')
      return
    }
    if (password.length < 12 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
      setError('Choisissez au moins 12 caractères avec une majuscule, une minuscule et un chiffre.')
      return
    }

    setSaving(true)
    try {
      const { error: changeError } = await requireSupabase().functions.invoke('change-first-password', {
        body: { password },
      })
      if (changeError) throw changeError
      window.dispatchEvent(new Event('apkc-password-changed'))
      setComplete(true)
    } catch (changeError) {
      setError(getErrorMessage(changeError))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <section className="page-shell py-16 text-center text-slate-500">Vérification du compte…</section>

  if (complete) {
    return <section className="page-shell max-w-lg py-12 sm:py-16">
      <div className="rounded-2xl border border-green-200 bg-white p-7 text-center shadow-sm">
        <CheckCircle2 className="mx-auto text-green-600" size={42} />
        <h1 className="mt-4 text-2xl font-black text-navy">Mot de passe mis à jour</h1>
        <p className="mt-2 text-sm text-slate-600">Votre compte est prêt à être utilisé.</p>
        <Link className="button-primary mt-5" to={role === 'deputy' ? '/espace-depute' : '/'}>Accéder à mon espace</Link>
      </div>
    </section>
  }

  return <section className="page-shell max-w-lg py-12 sm:py-16">
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <span className="grid h-12 w-12 place-items-center rounded-xl bg-blue-50 text-sky"><KeyRound size={23} /></span>
      <p className="mt-5 text-xs font-bold uppercase tracking-widest text-sky">Première connexion</p>
      <h1 className="mt-2 text-2xl font-black text-navy">Choisissez votre mot de passe</h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">Pour sécuriser votre compte député, remplacez le mot de passe temporaire avant de continuer.</p>
      {error && <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <form className="mt-6 space-y-4" onSubmit={submit}>
        <label className="field-label">Nouveau mot de passe
          <input className="field-control" type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={12} />
        </label>
        <p className="-mt-2 text-xs text-slate-500">Au moins 12 caractères, avec une majuscule, une minuscule et un chiffre.</p>
        <label className="field-label">Confirmer le nouveau mot de passe
          <input className="field-control" type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} required minLength={12} />
        </label>
        <button className="button-primary w-full justify-center" disabled={saving}>{saving ? 'Mise à jour…' : 'Enregistrer mon mot de passe'}</button>
      </form>
    </div>
  </section>
}
