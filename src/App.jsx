import { Routes, Route, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import Header from './components/layout/Header'
import NavBar from './components/layout/NavBar'
import Home from './pages/Home'
import Chat from './pages/Chat'
import FirstAid from './pages/FirstAid'
import Pharmacy from './pages/Pharmacy'
import Disaster from './pages/Disaster'
import Demo from './pages/Demo'
import Settings from './pages/Settings'
import { useSettingsStore } from './store/settingsStore'

function PageWrapper({ children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  )
}

function App() {
  const hydrateEmergencyContactFromIndexedDB = useSettingsStore((s) => s.hydrateEmergencyContactFromIndexedDB)
  const accessibilityMode = useSettingsStore((s) => s.accessibilityMode)
  const location = useLocation()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  useEffect(() => {
    hydrateEmergencyContactFromIndexedDB()
  }, [hydrateEmergencyContactFromIndexedDB])

  useEffect(() => {
    document.documentElement.classList.toggle('accessibility-mode', accessibilityMode)
  }, [accessibilityMode])

  // Close the mobile drawer automatically whenever the route changes.
  useEffect(() => {
    setMobileNavOpen(false)
  }, [location.pathname])

  return (
    <div className="fixed inset-0 flex flex-col md:flex-row overflow-hidden">
      <NavBar mobileOpen={mobileNavOpen} onCloseMobile={() => setMobileNavOpen(false)} />
      <div className="flex-1 flex flex-col min-h-0">
        <Header onOpenMobileNav={() => setMobileNavOpen(true)} />
        <main className="flex-1 min-h-0 overflow-y-auto bg-[#e6f1ff]">
          <AnimatePresence mode="wait">
            <Routes location={location} key={location.pathname}>
              <Route path="/" element={<PageWrapper><Home /></PageWrapper>} />
              <Route path="/chat" element={<PageWrapper><Chat /></PageWrapper>} />
              <Route path="/firstaid" element={<PageWrapper><FirstAid /></PageWrapper>} />
              <Route path="/pharmacy" element={<PageWrapper><Pharmacy /></PageWrapper>} />
              <Route path="/disaster-mode" element={<PageWrapper><Disaster /></PageWrapper>} />
              <Route path="/demo" element={<PageWrapper><Demo /></PageWrapper>} />
              <Route path="/settings" element={<PageWrapper><Settings /></PageWrapper>} />
            </Routes>
          </AnimatePresence>
        </main>
      </div>
    </div>
  )
}

export default App