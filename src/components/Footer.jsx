import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer className="mt-16 bg-navy text-white">
      <div className="page-shell grid gap-5 py-8 text-center text-sm md:grid-cols-[1fr_auto_1fr] md:items-center md:text-left">
        <div>
          <p className="font-bold">Assemblée provinciale du Kongo-Central</p>
          <p className="mt-1 text-blue-100">Un portail au service des citoyens et de la transparence publique.</p>
        </div>
        <img
          src="/logo_apkc.webp"
          alt="Logo de l’Assemblée provinciale du Kongo-Central"
          className="mx-auto h-16 w-28 object-contain"
          loading="lazy"
        />
        <nav aria-label="Liens de pied de page" className="flex flex-wrap justify-center gap-4 text-blue-100 md:justify-end">
          <Link to="/elus">Présidence et députés</Link>
          <Link to="/presse">Espace Presse</Link>
          <Link to="/pleniere">Assister à une plénière</Link>
          <Link to="/travaux">Travaux parlementaires</Link>
          <Link to="/suivi">Suivi</Link>
          <Link to="/login">Connexion</Link>
        </nav>
      </div>
    </footer>
  )
}
