import { Download, X } from 'lucide-react'
import { useEffect, useState } from 'react'

export default function InstallAppButton({ onInstall }) {
  const [installPrompt, setInstallPrompt] = useState(null)
  const [showHelp, setShowHelp] = useState(false)
  const [installed, setInstalled] = useState(false)
  const isIOS = /iphone|ipad|ipod/i.test(window.navigator.userAgent)
    || (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1)

  useEffect(() => {
    function handleInstallPrompt(event) {
      event.preventDefault()
      setInstallPrompt(event)
    }

    function handleInstalled() {
      setInstalled(true)
      setInstallPrompt(null)
      setShowHelp(false)
    }

    setInstalled(
      window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true,
    )
    window.addEventListener('beforeinstallprompt', handleInstallPrompt)
    window.addEventListener('appinstalled', handleInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', handleInstallPrompt)
      window.removeEventListener('appinstalled', handleInstalled)
    }
  }, [])

  async function installApp() {
    onInstall?.()
    if (isIOS) {
      setShowHelp(true)
      return
    }
    if (!installPrompt) {
      setShowHelp(true)
      return
    }
    try {
      await installPrompt.prompt()
      await installPrompt.userChoice
      setInstallPrompt(null)
    } catch (error) {
      console.error('Impossible de lancer l’installation de l’application.', error)
      setShowHelp(true)
    }
  }

  if (installed) return null

  return <>
    <button type="button" onClick={installApp} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
      <Download size={16} /> Installer l’application
    </button>
    {showHelp && <div className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/50 p-4" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) setShowHelp(false)
    }}>
      <section role="dialog" aria-modal="true" aria-labelledby="install-help-title" className="w-full max-w-md border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-sky">APKC sur votre appareil</p>
            <h2 id="install-help-title" className="mt-2 text-xl font-black text-navy">Installer l’application</h2>
          </div>
          <button type="button" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Fermer" onClick={() => setShowHelp(false)}><X size={18} /></button>
        </div>
        {isIOS ? <div className="mt-4">
          <p className="text-sm leading-6 text-slate-600">Sur iPhone et iPad, iOS ne permet pas à un site de lancer directement l’installation. Ajoutez APKC depuis Safari :</p>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-slate-700">
            <li>Ouvrez cette page dans <strong>Safari</strong>.</li>
            <li>Touchez <strong>Partager</strong> dans la barre du navigateur.</li>
            <li>Faites défiler les options, puis touchez <strong>Sur l’écran d’accueil</strong> et confirmez avec <strong>Ajouter</strong>.</li>
          </ol>
        </div> : <p className="mt-4 text-sm leading-6 text-slate-600">Dans le menu de votre navigateur, choisissez <strong>« Installer l’application »</strong> ou <strong>« Ajouter à l’écran d’accueil »</strong>. Cette option dépend du navigateur et de l’appareil.</p>}
        <button type="button" onClick={() => setShowHelp(false)} className="button-primary mt-5">Compris</button>
      </section>
    </div>}
  </>
}
