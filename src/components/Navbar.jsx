import { LogOut, Menu, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import InstallAppButton from './InstallAppButton.jsx'

const links = [
  ['/elus', 'Nos Députés'],
  ['/travaux', 'Travaux Parlementaires'],
  ['/#decouvrir', 'Connaître l’Assemblée'],
  ['/visite-360', 'Découvrir les lieux'],
]

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const [session, setSession] = useState(null)
  const [role, setRole] = useState('')
  const [signingOut, setSigningOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    let active = true
    let currentUserId = null
    let subscription

    import('../lib/supabase.js').then(({ supabase }) => {
      if (!active || !supabase) return

      async function loadRole(userId) {
        const { data, error } = await supabase.from('profiles').select('role').eq('id', userId).maybeSingle()
        if (error) {
          console.error('Impossible de charger le rôle du compte connecté.', error)
          return
        }
        if (active && currentUserId === userId) setRole(data?.role ?? '')
      }

      const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
        currentUserId = nextSession?.user.id ?? null
        if (!active) return
        setSession(nextSession)
        setRole('')
        if (currentUserId) {
          const userId = currentUserId
          window.setTimeout(() => {
            loadRole(userId).catch((error) => console.error('Impossible de charger le rôle du compte connecté.', error))
          }, 0)
        }
      })
      subscription = data.subscription

      supabase.auth.getSession().then(({ data: sessionData, error }) => {
        if (error) {
          console.error('Impossible de vérifier la session de connexion.', error)
          return
        }
        if (!active) return
        currentUserId = sessionData.session?.user.id ?? null
        setSession(sessionData.session)
        if (currentUserId) {
          loadRole(currentUserId).catch((error) => console.error('Impossible de charger le rôle du compte connecté.', error))
        }
      }).catch((error) => console.error('Impossible de vérifier la session de connexion.', error))
    }).catch((error) => console.error('Impossible de charger le module de connexion.', error))

    return () => {
      active = false
      subscription?.unsubscribe()
    }
  }, [])

  const linkClass = ({ isActive }) =>
    `block whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold xl:px-2 xl:text-xs ${isActive ? 'bg-blue-50 text-sky' : 'text-slate-700 hover:bg-slate-50'}`
  const accountPath = role === 'deputy' ? '/espace-depute' : ['admin', 'moderator'].includes(role) ? '/admin' : '/doleances'

  async function signOut() {
    setSigningOut(true)
    setLogoutError('')
    try {
      const { supabase } = await import('../lib/supabase.js')
      if (!supabase) throw new Error('La connexion au portail est indisponible.')
      const { error } = await supabase.auth.signOut()
      if (error) throw error
      setOpen(false)
      navigate('/', { replace: true })
    } catch (error) {
      setLogoutError(error?.message || 'La déconnexion a échoué. Veuillez réessayer.')
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur">
      <div className="page-shell flex min-h-16 items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-3" aria-label="Accueil, Assemblée provinciale du Kongo-Central">
          <span className="grid h-11 w-[4.5rem] shrink-0 place-items-center rounded-lg bg-navy px-1.5">
            <img src="/logo_apkc.webp" alt="" className="max-h-9 w-full object-contain" />
          </span>
          <span className="leading-tight">
            <span className="block text-sm font-extrabold text-navy">Assemblée provinciale</span>
            <span className="block text-xs text-slate-500">Kongo-Central · RDC</span>
          </span>
        </Link>
        <button className="rounded-lg p-2 text-navy xl:hidden" onClick={() => setOpen(!open)} aria-label={open ? 'Fermer le menu' : 'Ouvrir le menu'}>
          {open ? <X size={21} /> : <Menu size={21} />}
        </button>
        <nav className={`${open ? 'absolute left-0 right-0 top-16 z-20 border-b bg-white px-4 pb-4 shadow xl:static xl:flex xl:border-0 xl:p-0 xl:shadow-none' : 'hidden xl:flex'} items-center gap-1 xl:flex-nowrap xl:justify-end`}>
          {links.map(([to, label]) => <NavLink key={to} to={to} end={to === '/#decouvrir'} className={linkClass} onClick={() => setOpen(false)}>{label}</NavLink>)}
          <InstallAppButton onInstall={() => setOpen(false)} />
          {session
            ? <>
              <Link to={accountPath} onClick={() => setOpen(false)} className="rounded-lg px-3 py-2 text-sm font-bold text-navy hover:bg-slate-50">Mon espace</Link>
              <button type="button" onClick={signOut} disabled={signingOut} className="flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60">
                <LogOut size={16} />{signingOut ? 'Déconnexion…' : 'Déconnexion'}
              </button>
            </>
            : <Link to="/login" onClick={() => setOpen(false)} className="px-3 py-2 text-sm font-semibold text-slate-600">Connexion</Link>}
        </nav>
      </div>
      {logoutError && <p role="alert" className="absolute right-4 top-full z-30 mt-2 max-w-sm rounded-lg border border-red-200 bg-white p-3 text-sm text-red-800 shadow-lg">{logoutError}</p>}
      <div className="h-1 bg-gradient-to-r from-accent via-gold to-sky" />
    </header>
  )
}
