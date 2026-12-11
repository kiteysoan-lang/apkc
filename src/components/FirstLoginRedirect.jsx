import { useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'

export default function FirstLoginRedirect({ children }) {
  const [status, setStatus] = useState('checking')
  const location = useLocation()

  useEffect(() => {
    let active = true
    let currentUserId = null
    let subscription

    async function checkSession(supabase, session) {
      currentUserId = session?.user.id ?? null
      if (!currentUserId) {
        if (active) setStatus('clear')
        return
      }

      const userId = currentUserId
      const { data, error } = await supabase
        .from('profiles')
        .select('must_change_password')
        .eq('id', userId)
        .maybeSingle()
      if (!active || currentUserId !== userId) return
      if (error) {
        console.error('Impossible de vérifier le mot de passe initial du compte.', error)
        setStatus('error')
        return
      }
      setStatus(data?.must_change_password ? 'required' : 'clear')
    }

    import('../lib/supabase.js').then(({ supabase }) => {
      if (!active) return
      if (!supabase) {
        setStatus('clear')
        return
      }

      const { data } = supabase.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_OUT') {
          currentUserId = null
          setStatus('clear')
        } else if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN') {
          setStatus('checking')
          window.setTimeout(() => {
            checkSession(supabase, session).catch((error) => {
              console.error('Impossible de vérifier le mot de passe initial du compte.', error)
              if (active) setStatus('error')
            })
          }, 0)
        }
      })
      subscription = data.subscription

      supabase.auth.getSession().then(({ data: sessionData, error }) => {
        if (error) {
          console.error('Impossible de lire la session pour vérifier le mot de passe initial.', error)
          if (active) setStatus('error')
          return
        }
        return checkSession(supabase, sessionData.session)
      }).catch((error) => {
        console.error('Impossible de lire la session pour vérifier le mot de passe initial.', error)
        if (active) setStatus('error')
      })
    }).catch((error) => {
      console.error('Impossible de charger le module de connexion.', error)
      if (active) setStatus('error')
    })

    function handlePasswordChanged() {
      setStatus('clear')
    }
    window.addEventListener('apkc-password-changed', handlePasswordChanged)

    return () => {
      active = false
      subscription?.unsubscribe()
      window.removeEventListener('apkc-password-changed', handlePasswordChanged)
    }
  }, [])

  if (status === 'checking') {
    return <div className="page-shell py-16 text-center text-sm text-slate-500" role="status">Vérification de la connexion…</div>
  }
  if (status === 'error') {
    return <div className="page-shell py-16"><p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-800">Impossible de vérifier l’état du compte. Actualisez la page ou réessayez plus tard.</p></div>
  }
  if (status === 'required' && location.pathname !== '/changer-mot-de-passe') {
    return <Navigate to="/changer-mot-de-passe" replace />
  }
  return children
}
