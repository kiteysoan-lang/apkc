import { Menu, X } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'

const links = [
  ['/elus', 'Vos élus'],
  ['/travaux', 'Travaux'],
  ['/presse', 'Presse'],
  ['/pleniere', 'Plénière'],
  ['/doleances', 'Doléances'],
  ['/suivi', 'Suivre un signalement'],
]

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const linkClass = ({ isActive }) =>
    `block rounded-lg px-3 py-2 text-sm font-semibold ${isActive ? 'bg-blue-50 text-sky' : 'text-slate-700 hover:bg-slate-50'}`

  return (
    <header className="border-b border-slate-200 bg-white">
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
        <button className="rounded-lg p-2 text-navy md:hidden" onClick={() => setOpen(!open)} aria-label={open ? 'Fermer le menu' : 'Ouvrir le menu'}>
          {open ? <X size={21} /> : <Menu size={21} />}
        </button>
        <nav className={`${open ? 'absolute left-0 right-0 top-16 z-20 border-b bg-white px-4 pb-4 shadow md:static md:flex md:border-0 md:p-0 md:shadow-none' : 'hidden md:flex'} items-center gap-1`}>
          {links.map(([to, label]) => <NavLink key={to} to={to} className={linkClass} onClick={() => setOpen(false)}>{label}</NavLink>)}
          <Link to="/signaler" onClick={() => setOpen(false)} className="ml-1 rounded-lg bg-sky px-4 py-2.5 text-center text-sm font-bold text-white hover:bg-blue-700">Faire un signalement</Link>
          <Link to="/login" onClick={() => setOpen(false)} className="px-3 py-2 text-sm font-semibold text-slate-600">Connexion</Link>
        </nav>
      </div>
      <div className="h-1 bg-gradient-to-r from-accent via-gold to-sky" />
    </header>
  )
}
