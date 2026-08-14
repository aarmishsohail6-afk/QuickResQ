import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Settings as SettingsIcon, UserCircle2, Building2, Phone,
  Users, Save, CheckCircle2,
} from 'lucide-react'
import Button from '../../components/shared/Button'
import { useResponderStore } from '../../store/responderStore'
import { useSettingsStore } from '../../store/settingsStore'

export default function ResponderSettings() {
  const navigate = useNavigate()
  const {
    responderId,
    responderName,
    emergencyServiceName,
    contactNumber,
    setResponderName,
    setEmergencyServiceName,
    setContactNumber,
  } = useResponderStore()

  const switchMode = useSettingsStore((s) => s.switchMode)

  const [name, setName] = useState(responderName)
  const [serviceName, setServiceName] = useState(emergencyServiceName)
  const [contact, setContact] = useState(contactNumber)
  const [savedFlash, setSavedFlash] = useState(false)

  const handleSave = () => {
    setResponderName(name.trim())
    setEmergencyServiceName(serviceName.trim())
    setContactNumber(contact.trim())

    setSavedFlash(true)
    setTimeout(() => setSavedFlash(false), 2500)
  }

  const handleSwitchToUser = () => {
    switchMode('citizen')
    navigate('/')
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 flex flex-col gap-5">
      <div
        className="rounded-2xl border px-5 py-4 flex flex-col lg:flex-row lg:items-center gap-4"
        style={{ backgroundColor: '#F3F8FF', borderColor: '#DCE7FA' }}
      >
        <div className="flex items-center gap-3 lg:pr-4 shrink-0">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: '#1E2A6E' }}>
            <SettingsIcon size={24} style={{ color: '#FFFFFF' }} />
          </div>
          <div>
            <h1 className="text-lg font-extrabold leading-tight" style={{ color: '#1E2A4A' }}>
              RESPONDER SETTINGS
            </h1>
            <p className="text-xs font-semibold leading-tight" style={{ color: '#2563EB' }}>
              Manage Your Responder Profile
            </p>
          </div>
        </div>
      </div>

      {/* Responder ID */}
      <div
        className="bg-white rounded-2xl border-2 px-5 py-4 flex items-center justify-between gap-3"
        style={{ borderColor: '#FFFFFF', boxShadow: '0 8px 24px rgba(0,0,0,0.12)' }}
      >
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wide" style={{ color: '#2563EB' }}>Your Responder ID</p>
          <p className="hidden sm:block text-sm text-brand-subtext mt-0.5">Assigned automatically — shown to dispatch</p>
          <p className="sm:hidden text-sm text-brand-subtext mt-0.5">Assigned automatically</p>
        </div>
        <span
          className="text-sm font-bold rounded-full px-3 py-1.5 shrink-0 whitespace-nowrap"
          style={{ backgroundColor: '#DCFCE7', color: '#16A34A' }}
        >
          {responderId || '—'}
        </span>
      </div>

      {/* Profile — Full Name, Emergency Service Name, Contact Number */}
      <div className="bg-white rounded-2xl px-6 py-5" style={{ boxShadow: '0 8px 28px rgba(0,0,0,0.13)' }}>
        <div className="mb-4">
          <div className="flex items-center gap-2.5 mb-0.5">
            <UserCircle2 size={20} style={{ color: '#2563EB' }} />
            <h2 className="text-base font-extrabold tracking-wide uppercase" style={{ color: '#1E2A4A' }}>
              Profile
            </h2>
          </div>
        </div>

        <div className="mb-4" style={{ borderTop: '1px solid #E2E8F0' }} />

        <div className="flex flex-col gap-4">
          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium text-brand-text mb-1.5">
              <UserCircle2 size={15} className="text-brand-subtext" />
              Full Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Ahmed Raza"
              className="w-full rounded-xl border border-brand-border px-4 py-2.5 text-sm text-brand-text focus:outline-none focus:ring-2 focus:ring-brand-secondary"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium text-brand-text mb-1.5">
              <Building2 size={15} className="text-brand-subtext" />
              Emergency Service Name
            </label>
            <input
              type="text"
              value={serviceName}
              onChange={(e) => setServiceName(e.target.value)}
              placeholder="e.g. Gulberg Fire Brigade"
              className="w-full rounded-xl border border-brand-border px-4 py-2.5 text-sm text-brand-text focus:outline-none focus:ring-2 focus:ring-brand-secondary"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium text-brand-text mb-1.5">
              <Phone size={15} className="text-brand-subtext" />
              Contact Number
            </label>
            <input
              type="tel"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="e.g. +92 300 1234567"
              className="w-full rounded-xl border border-brand-border px-4 py-2.5 text-sm text-brand-text focus:outline-none focus:ring-2 focus:ring-brand-secondary"
            />
          </div>
        </div>
      </div>

      <Button onClick={handleSave} variant="primary" className="w-full justify-center">
        {savedFlash ? (
          <span className="flex items-center gap-1.5"><CheckCircle2 size={16} /> Saved</span>
        ) : (
          <span className="flex items-center gap-1.5"><Save size={15} /> Save Changes</span>
        )}
      </Button>

      {/* Switch back to user side */}
      <div
        className="bg-white rounded-2xl border-2 px-5 py-4 flex items-center justify-between gap-4"
        style={{ borderColor: '#FFFFFF', boxShadow: '0 8px 24px rgba(0,0,0,0.12)' }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: '#DCE7FA' }}>
            <Users size={20} style={{ color: '#2563EB' }} />
          </div>
          <div className="min-w-0">
            <p className="font-bold text-sm" style={{ color: '#1E2A4A' }}>Switch to User Side</p>
            <p className="text-xs text-brand-subtext mt-0.5">Return to the citizen emergency app</p>
          </div>
        </div>
        <button
          onClick={handleSwitchToUser}
          className="shrink-0 text-xs font-semibold rounded-lg px-4 py-2.5 cursor-pointer transition-colors text-white"
          style={{ backgroundColor: '#1E2A6E' }}
        >
          Switch
        </button>
      </div>
    </div>
  )
}