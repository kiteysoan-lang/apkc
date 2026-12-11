import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { fetchConstituencies, getErrorMessage } from '../lib/data.js'
import { requireSupabase } from '../lib/supabase.js'

export default function Login() {
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [constituencyId, setConstituencyId] = useState('')
  const [constituencies, setConstituencies] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const navigate = useNavigate()

  async function authenticate(event) {
    event.preventDefault()
    setLoading(true)
    setError('')
    setNotice('')
    try {
      const client = requireSupabase()
      if (mode === 'signup') {
        const { data, error: signupError } = await client.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName.trim(), constituency_id: constituencyId } },
        })
        if (signupError) throw signupError
        if (!data.session) {
          setNotice('Compte créé. Consultez votre boîte e-mail pour confirmer votre adresse avant de vous connecter.')
        } else {
          navigate('/', { replace: true })
        }
      } else {
        const { data, error: authError } = await client.auth.signInWithPassword({ email, password })
        if (authError) throw authError
        const { data: profile, error: profileError } = await client.from('profiles').select('role, must_change_password').eq('id', data.user.id).single()
        if (profileError) throw profileError
        if (profile.must_change_password) {
          navigate('/changer-mot-de-passe', { replace: true })
        } else {
          navigate(profile.role === 'deputy' ? '/espace-depute' : ['admin', 'moderator'].includes(profile.role) ? '/admin' : '/', { replace: true })
        }
      }
    } catch (loginError) {
      setError(getErrorMessage(loginError))
    } finally {
      setLoading(false)
    }
  }

  async function toggleMode() {
    const nextMode = mode === 'login' ? 'signup' : 'login'
    setMode(nextMode)
    setError('')
    setNotice('')
    if (nextMode === 'signup' && constituencies.length === 0) {
      try { setConstituencies(await fetchConstituencies()) }
      catch (loadError) { setError(getErrorMessage(loadError)) }
    }
  }

  return <section className="page-shell max-w-md py-12 sm:py-16">
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <p className="text-xs font-bold uppercase tracking-widest text-sky">{mode === 'signup' ? 'Compte citoyen' : 'Espace sécurisé'}</p><h1 className="mt-2 text-2xl font-black text-navy">{mode === 'signup' ? 'Créer un compte citoyen' : 'Connexion'}</h1><p className="mt-2 text-sm text-slate-600">{mode === 'signup' ? 'Un compte citoyen permet notamment d’appuyer les doléances de votre circonscription.' : 'Connexion citoyenne ou accès aux comptes agents habilités.'}</p>
      {error && <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="mt-5 rounded-lg bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
      <form className="mt-6 space-y-4" onSubmit={authenticate}>
        {mode === 'signup' && <>
          <label className="field-label">Nom complet *<input className="field-control" autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} required maxLength="160" /></label>
          <label className="field-label">Votre circonscription *<select className="field-control" value={constituencyId} onChange={(event) => setConstituencyId(event.target.value)} required><option value="">Choisir</option>{constituencies.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}</select></label>
        </>}
        <label className="field-label">Adresse e-mail<input className="field-control" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
        <label className="field-label">Mot de passe<input className="field-control" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} required minLength={mode === 'signup' ? 8 : undefined} /></label>
        <button className="button-primary w-full justify-center" disabled={loading}>{loading ? 'Veuillez patienter…' : mode === 'signup' ? 'Créer mon compte citoyen' : 'Se connecter'}</button>
      </form>
      <button className="mt-4 w-full text-center text-sm font-semibold text-sky" onClick={toggleMode}>{mode === 'signup' ? 'Déjà un compte ? Se connecter' : 'Créer un compte citoyen'}</button>
      <p className="mt-4 text-center text-sm text-slate-500"><Link className="font-semibold text-sky" to="/">Retour au portail public</Link></p>
    </div>
  </section>
}
