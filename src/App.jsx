import { Routes, Route, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import Header from './components/layout/Header'
import NavBar from './components/layout/NavBar'
import ResponderHeader from './components/Responder/ResponderHeader'
import ResponderNavBar from './components/Responder/ResponderNavBar'
import Home from './pages/Home'
import Chat from './pages/Chat'
import Inbox from './pages/Inbox'
import FirstAid from './pages/FirstAid'
import Pharmacy from './pages/Pharmacy'
import Disaster from './pages/Disaster'
import Demo from './pages/Demo'
import Settings from './pages/Settings'
import ResponderDashboard from './pages/Responder/ResponderDashboard'
import ResponderInbox from './pages/Responder/ResponderInbox'
import ResponderSettings from './pages/Responder/ResponderSettings'
import SplashScreen from './components/SplashScreen'
import Onboarding from './components/Onboarding'
import { useSettingsStore } from './store/settingsStore'
import { useResponderStore } from './store/responderStore'
import ResponderChatPage from './pages/ResponderChatPage'
import ReporterChatPage from './pages/ReporterChatPage'

const ONBOARDING_DONE_KEY = 'qr-onboarding-done'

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
  const appMode = useSettingsStore((s) => s.appMode)
  const showModeSplash = useSettingsStore((s) => s.showModeSplash)
  const completeModeSplash = useSettingsStore((s) => s.completeModeSplash)
  const ensureResponderId = useResponderStore((s) => s.ensureResponderId)

  const location = useLocation()
  const navigate = useNavigate()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  // ── Initial app-load splash + first-run onboarding ──────────────────────
  // Runs once per full page load, independent of which route the user
  // lands on directly (e.g. a bookmark to /firstaid still splashes first).
  const [showInitialSplash, setShowInitialSplash] = useState(true)
  const [showOnboarding, setShowOnboarding] = useState(false)

  const handleInitialSplashComplete = () => {
    setShowInitialSplash(false)
    const onboardingDone = typeof window !== 'undefined' && localStorage.getItem(ONBOARDING_DONE_KEY)
    if (!onboardingDone) {
      setShowOnboarding(true)
    }
  }

  const handleOnboardingComplete = () => {
    setShowOnboarding(false)
  }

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

  // Responder ID is generated once, the first time responder mode is ever entered.
  useEffect(() => {
    if (appMode === 'responder') ensureResponderId()
  }, [appMode, ensureResponderId])

  // Safety net: if the current path doesn't belong to the active mode
  // (e.g. mode was switched from a bookmark/back-button), bounce to that
  // mode's home route instead of rendering a blank page.
  //
  // IMPORTANT — these two are intentionally counter-intuitive:
  //   '/responder-chat' is a CITIZEN-side route: the citizen chats WITH a
  //     responder, even though the path starts with the word "responder".
  //   '/reporter-chat' is a RESPONDER-side route: the responder chats WITH
  //     the reporter (citizen), even though the path doesn't start with
  //     "/responder" at all.
  // Both must be special-cased below, or one side gets bounced away from
  // its own chat page the instant it navigates there.
  useEffect(() => {
    const isResponderModeRoute =
      (location.pathname.startsWith('/responder') && !location.pathname.startsWith('/responder-chat')) ||
      location.pathname.startsWith('/reporter-chat')

    if (appMode === 'responder' && !isResponderModeRoute) {
      navigate('/responder', { replace: true })
    } else if (appMode === 'citizen' && isResponderModeRoute) {
      navigate('/', { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appMode, location.pathname])

  // Initial splash takes over the whole screen — nothing else mounts yet.
  if (showInitialSplash) {
    return <SplashScreen onComplete={handleInitialSplashComplete} />
  }

  // First-run onboarding gate — shown once, before the app itself.
  if (showOnboarding) {
    return <Onboarding onComplete={handleOnboardingComplete} />
  }

  if (appMode === 'responder') {
    return (
      <>
        {showModeSplash && <SplashScreen onComplete={completeModeSplash} />}
        <div className="fixed inset-0 flex flex-col md:flex-row overflow-hidden">
          <ResponderNavBar mobileOpen={mobileNavOpen} onCloseMobile={() => setMobileNavOpen(false)} />
          <div className="flex-1 flex flex-col min-h-0">
            <ResponderHeader onOpenMobileNav={() => setMobileNavOpen(true)} />
            <main className="flex-1 min-h-0 overflow-y-auto bg-[#e6f1ff]">
              <AnimatePresence mode="wait">
                <Routes location={location} key={location.pathname}>
                  <Route path="/responder" element={<PageWrapper><ResponderDashboard /></PageWrapper>} />
                  <Route path="/responder-inbox" element={<PageWrapper><ResponderInbox /></PageWrapper>} />
                  <Route path="/responder/settings" element={<PageWrapper><ResponderSettings /></PageWrapper>} />
                  <Route path="/reporter-chat/:conversationId" element={<PageWrapper><ReporterChatPage /></PageWrapper>} />
                  <Route path="*" element={<PageWrapper><ResponderDashboard /></PageWrapper>} />
                </Routes>
              </AnimatePresence>
            </main>
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      {showModeSplash && <SplashScreen onComplete={completeModeSplash} />}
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
                <Route path="/inbox" element={<PageWrapper><Inbox /></PageWrapper>} />
                <Route path="/settings" element={<PageWrapper><Settings /></PageWrapper>} />
                <Route path="/responder-chat/:conversationId" element={<PageWrapper><ResponderChatPage /></PageWrapper>} />
                <Route path="*" element={<PageWrapper><Home /></PageWrapper>} />
              </Routes>
            </AnimatePresence>
          </main>
        </div>
      </div>
    </>
  )
}

export default App
