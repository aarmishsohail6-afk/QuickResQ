import { Routes, Route } from 'react-router-dom'
import Home from './pages/Home'
import Chat from './pages/Chat'
import FirstAid from './pages/FirstAid'
import Pharmacy from './pages/Pharmacy'
import Disaster from './pages/Disaster'
import Demo from './pages/Demo'
import Settings from './pages/Settings'

function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/chat" element={<Chat />} />
      <Route path="/firstaid" element={<FirstAid />} />
      <Route path="/pharmacy" element={<Pharmacy />} />
      <Route path="/disaster-mode" element={<Disaster />} />
      <Route path="/demo" element={<Demo />} />
      <Route path="/settings" element={<Settings />} />
    </Routes>
  )
}

export default App