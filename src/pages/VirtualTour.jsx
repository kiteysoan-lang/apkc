import { Compass, ExternalLink, School } from 'lucide-react'
import { Link } from 'react-router-dom'

function getTourUrl(value) {
  if (!value) return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' ? url.href : null
  } catch {
    return null
  }
}

export default function VirtualTour() {
  const tourUrl = getTourUrl(import.meta.env.VITE_APKC_VIRTUAL_TOUR_URL)

  return (
    <section className="page-shell py-10 sm:py-14">
      <div className="mx-auto max-w-5xl">
        <p className="text-xs font-bold uppercase tracking-widest text-sky">Découvrir les lieux</p>
        <h1 className="mt-2 text-3xl font-black text-navy sm:text-4xl">Visite 360° de la nouvelle Assemblée provinciale</h1>
        <p className="mt-3 max-w-3xl leading-7 text-slate-600">Explorez les espaces de l’Assemblée provinciale du Kongo-Central grâce à la visite virtuelle.</p>

        {tourUrl ? (
          <div className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 shadow-sm">
            <iframe
              className="aspect-video w-full"
              src={tourUrl}
              title="Visite virtuelle 360° de la nouvelle Assemblée provinciale du Kongo-Central"
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              allow="fullscreen; accelerometer; gyroscope; magnetometer; xr-spatial-tracking"
              allowFullScreen
            />
          </div>
        ) : (
          <div className="mt-8 grid min-h-72 place-items-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <div className="max-w-lg">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-sky"><Compass size={28} /></span>
              <h2 className="mt-4 text-xl font-bold text-navy">Visite virtuelle en préparation</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">Le panorama 360° sera accessible ici dès que le lien officiel de la visite de la nouvelle Assemblée sera disponible.</p>
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {tourUrl && <a className="button-secondary" href={tourUrl} target="_blank" rel="noreferrer"><ExternalLink size={16} /> Ouvrir la visite dans un nouvel onglet</a>}
          <Link className="button-primary" to="/visiter"><School size={16} /> Organiser une visite sur place</Link>
        </div>
      </div>
    </section>
  )
}
