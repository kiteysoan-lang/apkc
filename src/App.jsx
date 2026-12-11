import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import Footer from './components/Footer.jsx'
import FirstLoginRedirect from './components/FirstLoginRedirect.jsx'
import Navbar from './components/Navbar.jsx'

const Dashboard = lazy(() => import('./pages/Dashboard.jsx'))
const ChangeFirstPassword = lazy(() => import('./pages/ChangeFirstPassword.jsx'))
const DeputiesDirectory = lazy(() => import('./pages/DeputiesDirectory.jsx'))
const DeputyProfile = lazy(() => import('./pages/DeputyProfile.jsx'))
const Grievances = lazy(() => import('./pages/Grievances.jsx'))
const Home = lazy(() => import('./pages/Home.jsx'))
const Login = lazy(() => import('./pages/Login.jsx'))
const ParliamentaryWork = lazy(() => import('./pages/ParliamentaryWork.jsx'))
const Plenary = lazy(() => import('./pages/Plenary.jsx'))
const Press = lazy(() => import('./pages/Press.jsx'))
const SubmitGrievance = lazy(() => import('./pages/SubmitGrievance.jsx'))
const Tracking = lazy(() => import('./pages/Tracking.jsx'))
const VisitRequest = lazy(() => import('./pages/VisitRequest.jsx'))
const VirtualTour = lazy(() => import('./pages/VirtualTour.jsx'))

export default function App() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        <FirstLoginRedirect>
          <Suspense fallback={<div className="page-shell py-16 text-center text-sm text-slate-500">Chargement de la page…</div>}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/elus" element={<DeputiesDirectory />} />
              <Route path="/elus/:deputyId" element={<DeputyProfile />} />
              <Route path="/signaler" element={<SubmitGrievance />} />
              <Route path="/doleances" element={<Grievances />} />
              <Route path="/suivi" element={<Tracking />} />
              <Route path="/travaux" element={<ParliamentaryWork />} />
              <Route path="/presse" element={<Press />} />
              <Route path="/pleniere" element={<Plenary />} />
              <Route path="/visiter" element={<VisitRequest />} />
              <Route path="/visite-360" element={<VirtualTour />} />
              <Route path="/login" element={<Login />} />
              <Route path="/changer-mot-de-passe" element={<ChangeFirstPassword />} />
              <Route path="/admin" element={<Dashboard />} />
              <Route path="/espace-depute" element={<Dashboard deputyMode />} />
              <Route path="/:deputySlug" element={<DeputyProfile />} />
              <Route path="*" element={<Home />} />
            </Routes>
          </Suspense>
        </FirstLoginRedirect>
      </main>
      <Footer />
    </div>
  )
}
