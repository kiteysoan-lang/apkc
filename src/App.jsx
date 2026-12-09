import { Route, Routes } from 'react-router-dom'
import Footer from './components/Footer.jsx'
import Navbar from './components/Navbar.jsx'
import Dashboard from './pages/Dashboard.jsx'
import DeputiesDirectory from './pages/DeputiesDirectory.jsx'
import Home from './pages/Home.jsx'
import Login from './pages/Login.jsx'
import ParliamentaryWork from './pages/ParliamentaryWork.jsx'
import SubmitGrievance from './pages/SubmitGrievance.jsx'
import Grievances from './pages/Grievances.jsx'
import Tracking from './pages/Tracking.jsx'
import VisitRequest from './pages/VisitRequest.jsx'

export default function App() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/elus" element={<DeputiesDirectory />} />
          <Route path="/signaler" element={<SubmitGrievance />} />
          <Route path="/doleances" element={<Grievances />} />
          <Route path="/suivi" element={<Tracking />} />
          <Route path="/travaux" element={<ParliamentaryWork />} />
          <Route path="/visiter" element={<VisitRequest />} />
          <Route path="/login" element={<Login />} />
          <Route path="/admin" element={<Dashboard />} />
          <Route path="/espace-depute" element={<Dashboard deputyMode />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
      <Footer />
    </div>
  )
}
