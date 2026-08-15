import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Send,
  Bot,
  Trash2,
  Plus,
  Flame,
  HeartPulse,
  Pill,
  Phone,
  ListFilter,
  Sparkles,
  MessageSquarePlus,
  MoreVertical,
  X,
} from 'lucide-react'
import SituationReportCard from '../components/chat/SituationReportCard'
import { useBookingStore } from '../store/bookingStore'
import { getRankedServices } from '../utils/getRankedServices'
import robotAvatar from '../assets/robot-avatar.png'
import ConfirmDeleteModal from '../components/chat/ConfirmDeleteModal'
import FirstAidSuggestionCard from '../components/chat/FirstAidSuggestionCard'
import { matchFirstAidGuide } from '../utils/matchFirstAidGuide'

const INITIAL_MESSAGE = {
  role: 'model',
  text: "Hello! I'm your emergency assistant. \n\nTell me what happened, and I'll help determine the best assistance for you.",
  timestamp: Date.now(),
}

const hoverBorderProps = (baseColor = '#E5E7EB') => ({
  onMouseEnter: (e) => {
    e.currentTarget.style.borderColor = '#2563EB'
    e.currentTarget.style.boxShadow = 'inset 0 0 0 1px #2563EB, 0 2px 10px rgba(37,99,235,0.15)'
  },
  onMouseLeave: (e) => {
    e.currentTarget.style.borderColor = baseColor
    e.currentTarget.style.boxShadow = ''
  },
})

function formatMessageTime(timestamp) {
  return new Date(timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

const suggestionChips = [
  { label: 'What should I do in case of a fire?', icon: Flame },
  { label: 'How do I perform CPR?', icon: HeartPulse },
  { label: 'Find nearest pharmacy', icon: Pill },
  { label: 'Emergency numbers in Pakistan', icon: Phone },
]

function makeSessionTitle(firstUserMessage) {
  if (!firstUserMessage) return 'New conversation'
  const text = firstUserMessage.trim()
  return text.length > 32 ? text.slice(0, 32) + '…' : text
}

function formatRelativeTime(timestamp) {
  const diffMs = Date.now() - timestamp
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMins < 1) return 'Just now'
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  if (diffDays === 1) return 'Yesterday'
  return `${diffDays} days ago`
}
const HOVERABLE_BLOCK_CLASS =
  'cursor-pointer transition-all duration-150 hover:border-[#2563EB] hover:shadow-[inset_0_0_0_1px_#2563EB,0_2px_10px_rgba(37,99,235,0.15)]'

  // Above `export default function Chat() {`, add:
function isReportComplete(report) {
  if (!report) return false
  return (
    report.consciousness !== 'unknown' &&
    report.breathing !== 'unknown' &&
    report.bleeding !== 'unknown' &&
    report.location !== 'unknown' &&
    report.location !== 'not provided' &&
    report.peopleAffected !== 'unknown' &&
    report.situationType &&
    report.situationType !== 'unknown'
  )
}
export default function Chat() {
  const navigate = useNavigate()
const { userCoords } = useBookingStore()
  const [messages, setMessages] = useState([INITIAL_MESSAGE])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const [report, setReport] = useState(null)
  const [isInputFocused, setIsInputFocused] = useState(false)
  const [currentSessionId, setCurrentSessionId] = useState(null)
  const [chatHistory, setChatHistory] = useState([])
  const [firstAidGuide, setFirstAidGuide] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null) // null | 'clearChat' | { sessionId }
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false)
  const scrollRef = useRef(null)

  // Load saved chat history list from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem('quickresq-chat-history')
      if (saved) setChatHistory(JSON.parse(saved))
    } catch {
      // ignore corrupt storage
    }
  }, [])

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isLoading, report])

  // Creates a new history entry if none exists yet for this conversation,
  // or updates the existing one in place — called after every message exchange.
  const upsertCurrentSessionToHistory = (updatedMessages, updatedReport, sessionIdOverride) => {
    const firstUserMsg = updatedMessages.find((m) => m.role === 'user')
    if (!firstUserMsg) return null // nothing to save if user hasn't sent anything yet

    const idToUse = sessionIdOverride ?? currentSessionId ?? Date.now()

    setChatHistory((prev) => {
      const existingIndex = prev.findIndex((s) => s.id === idToUse)
      const session = {
        id: idToUse,
        title: makeSessionTitle(firstUserMsg.text),
        timestamp: Date.now(),
        messages: updatedMessages,
        report: updatedReport,
      }

      let updated
      if (existingIndex >= 0) {
        updated = [...prev]
        updated[existingIndex] = session
        updated.unshift(updated.splice(existingIndex, 1)[0])
      } else {
        updated = [session, ...prev].slice(0, 20) // cap at 20 saved chats
      }

      localStorage.setItem('quickresq-chat-history', JSON.stringify(updated))
      return updated
    })

    return idToUse
  }

  const deleteSession = (id) => {
    setChatHistory((prev) => {
      const updated = prev.filter((s) => s.id !== id)
      localStorage.setItem('quickresq-chat-history', JSON.stringify(updated))
      return updated
    })
  }

  const confirmDelete = () => {
    if (deleteTarget === 'clearChat') {
      clearChat()
    } else if (deleteTarget?.sessionId) {
      deleteSession(deleteTarget.sessionId)
      if (currentSessionId === deleteTarget.sessionId) {
        setMessages([{ ...INITIAL_MESSAGE, timestamp: Date.now() }])
        setReport(null)
        setCurrentSessionId(null)
      }
    }
    setDeleteTarget(null)
  }

  const startNewChat = () => {
    setMessages([{ ...INITIAL_MESSAGE, timestamp: Date.now() }])
    setReport(null)
    setFirstAidGuide(null)
    setError(null)
    setInput('')
    setIsLoading(false)
    setCurrentSessionId(null)
    setMobileHistoryOpen(false)
  }

  const loadSession = (session) => {
    setMessages(session.messages)
    setReport(session.report || null)
    setError(null)
    setInput('')
    setCurrentSessionId(session.id)
    setMobileHistoryOpen(false)
  }

  const clearChat = () => {
    if (currentSessionId !== null) {
      deleteSession(currentSessionId)
    }
    setMessages([{ ...INITIAL_MESSAGE, timestamp: Date.now() }])
    setReport(null)
    setFirstAidGuide(null)
    setError(null)
    setInput('')
    setIsLoading(false)
    setCurrentSessionId(null)
  }

  const sendMessage = async (overrideText) => {
    const trimmed = (overrideText ?? input).trim()
    if (!trimmed || isLoading) return

    const userMessage = { role: 'user', text: trimmed, timestamp: Date.now() }
    const updatedMessages = [...messages, userMessage]
    setMessages(updatedMessages)
    setInput('')
    setIsLoading(true)
    setError(null)

    const history = messages
      .slice(1)
      .map((m) => ({
        role: m.role === 'model' ? 'assistant' : 'user',
        content: m.text,
      }))

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmed, history }),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Something went wrong.')
      }

      const modelMessage = { role: 'model', text: data.reply, timestamp: Date.now() }
      const finalMessages = [...updatedMessages, modelMessage]
      setMessages(finalMessages)

      const incomingReport = data.report
const finalReport = incomingReport && isReportComplete(incomingReport) ? incomingReport : report
if (incomingReport && isReportComplete(incomingReport)) {
  setReport(incomingReport)
}

      const combinedText = `${trimmed} ${data.reply} ${data.report?.situationType || ''}`
      const matchedGuide = matchFirstAidGuide(combinedText)
      if (matchedGuide) {
        setFirstAidGuide(matchedGuide)
      }

      const newId = upsertCurrentSessionToHistory(finalMessages, finalReport, currentSessionId)
      if (!currentSessionId) {
        setCurrentSessionId(newId)
      }
    } catch (err) {
      setError('Could not reach the assistant. Please check your connection and try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  // NOTE: now forwards the full AI-generated report (not just service
  // labels) so the responder side can display the same situation report
  // that was shown to the citizen in chat. See requestStore.createRequest
  // and ResponderDashboard for the receiving end of this data.
  const handleBookRecommended = (report) => {
  // Map AI service names → Home button labels
  const serviceToLabel = {
    'Ambulance': 'Ambulance',
    'Police Team': 'Police',
    'Fire Brigade': 'Fire',
  }
  const labels = report.recommendedServices
    .map((s) => serviceToLabel[s])
    .filter(Boolean)
  navigate('/', { state: { preselect: labels, aiReport: report } })
}

  const isFreshChat = messages.length === 1

  return (
<div className="w-full flex flex-col" style={{ backgroundColor: '#D1E5FF', height: '100vh', overflow: 'hidden' }}>      <div className="px-4 pt-3 sm:pt-6">
        <div
          className="rounded-2xl border px-5 py-4 flex flex-col lg:flex-row lg:items-center gap-4"
          style={{ backgroundColor: '#F3F8FF', borderColor: '#DCE7FA' }}
        >
          <div className="flex items-center gap-3 lg:pr-4 shrink-0 min-w-0">
            <div
              className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: '#1E2A6E' }}
            >
              <Bot size={24} style={{ color: '#FFFFFF' }} />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg font-extrabold leading-tight" style={{ color: '#1E2A4A' }}>
                EMERGENCY ASSISTANT
              </h1>
              <p className="text-xs font-semibold leading-tight" style={{ color: '#2563EB' }}>
                Ask Anything. I'm Here To Help.
              </p>
            </div>
          </div>

          {/* Desktop/tablet: AI Powered + Clear Chat info blocks */}
          <div className="hidden sm:flex items-center gap-3 shrink-0 ml-auto">
            <div
              className="flex items-center gap-2.5 bg-white rounded-xl px-4 py-3"
              style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.12)' }}
            >
              <Sparkles size={20} style={{ color: '#16A34A' }} />
              <div>
                <p className="text-sm font-bold leading-tight" style={{ color: '#16A34A' }}>
                  AI Powered
                </p>
                <p className="text-xs text-brand-subtext leading-tight">Situation Analysis</p>
              </div>
            </div>

            <button
              onClick={() => setDeleteTarget('clearChat')}
              className="flex items-center gap-2 bg-white rounded-xl px-4 py-3 cursor-pointer transition-shadow hover:shadow-md"
              style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.12)' }}
            >
              <Trash2 size={18} style={{ color: '#EA580C' }} />
              <div className="text-left">
                <p className="text-sm font-bold leading-tight" style={{ color: '#EA580C' }}>
                  Clear Chat
                </p>
                <p className="text-xs text-brand-subtext leading-tight">Start fresh</p>
              </div>
            </button>
          </div>

          
        </div>
      </div>

      {/* Middle: sidebar + chat body, both scroll independently */}
      <div className="flex flex-1 min-h-0 px-4 pt-3 pb-3 sm:pt-4 sm:pb-6 gap-4">
        {/* Sidebar: Chat History list + New Chat — desktop/tablet only */}
        <aside
          className="hidden lg:flex lg:flex-col lg:w-72 bg-white rounded-2xl shrink-0 overflow-hidden"
          style={{ boxShadow: '0 8px 28px rgba(0,0,0,0.13)' }}
        >
          <div className="flex items-center justify-between px-4 py-3.5" style={{ borderBottom: '1px solid #F1F5F9' }}>
            <h2 className="font-bold text-sm" style={{ color: '#1E2A4A' }}>Chat History</h2>
            <ListFilter size={16} className="text-brand-subtext" />
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-3 flex flex-col gap-2">
            {chatHistory.length === 0 && (
              <p className="text-xs text-brand-subtext text-center py-6 px-2">
                Your past conversations will appear here.
              </p>
            )}
            {chatHistory.map((session) => (
              <div
                key={session.id}
                className="group relative rounded-xl border cursor-pointer transition-all duration-150"
                style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.08)', borderColor: '#E5E7EB' }}
                {...hoverBorderProps()}
              >
                <button
                  onClick={() => loadSession(session)}
                  className="w-full text-left px-3 py-2.5 pr-9 cursor-pointer"
                >
                  <p className="text-sm font-semibold truncate" style={{ color: '#1E2A4A' }}>
                    {session.title}
                  </p>
                  <p className="text-xs text-brand-subtext mt-0.5">
                    {formatRelativeTime(session.timestamp)}
                  </p>
                </button>

                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    setDeleteTarget({ sessionId: session.id })
                  }}
                  aria-label="Delete conversation"
                  className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity w-6 h-6 rounded-md flex items-center justify-center text-brand-subtext hover:text-brand-danger hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>

          <div className="p-3" style={{ borderTop: '1px solid #F1F5F9' }}>
            <button
              onClick={startNewChat}
              className="w-full flex items-center justify-center gap-2 rounded-xl border-2 py-2.5 text-sm font-semibold transition-colors cursor-pointer hover:bg-brand-surface"
              style={{ borderColor: '#1F5EFF', color: '#1F5EFF' }}
            >
              <Plus size={16} />
              New Chat
            </button>
          </div>
        </aside>

        {/* Main chat panel body */}
        <div
          className="relative flex-1 flex flex-col min-w-0 min-h-0 bg-white rounded-2xl overflow-hidden"
          style={{ boxShadow: '0 8px 28px rgba(0,0,0,0.13)' }}
        >
          {/* Mobile: New Chat + History icon buttons, floating top-right of the chat card */}
          <div className="flex sm:hidden items-center gap-2 absolute top-3 right-3 z-10">
            <button
              onClick={startNewChat}
              aria-label="Start a new chat"
              className="w-9 h-9 rounded-xl bg-white border flex items-center justify-center cursor-pointer transition-shadow hover:shadow-md"
              style={{ borderColor: '#E5E7EB', boxShadow: '0 2px 8px rgba(0,0,0,0.12)' }}
            >
              <MessageSquarePlus size={18} style={{ color: '#2563EB' }} />
            </button>
            <button
              onClick={() => setMobileHistoryOpen(true)}
              aria-label="Open chat history"
              className="w-9 h-9 rounded-xl bg-white border flex items-center justify-center cursor-pointer transition-shadow hover:shadow-md"
              style={{ borderColor: '#E5E7EB', boxShadow: '0 2px 8px rgba(0,0,0,0.12)' }}
            >
              <MoreVertical size={18} style={{ color: '#1E2A4A' }} />
            </button>
          </div>

<div className="flex-1 overflow-y-auto chat-scroll px-4 py-4 flex flex-col gap-3">
              {isFreshChat ? (
             <div
  style={{
    width: '100%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    textAlign: 'center',
    flex: 1,
    gap: '0.875rem',        // up from 0.625rem
    padding: '0 1rem',
  }}
>
  <div
    style={{
      width: 104,            // up from 88, was 120
      height: 104,
      borderRadius: '9999px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'transparent',
      border: '2px solid #C7D8FF',
      flexShrink: 0,
      overflow: 'hidden',
    }}
  >
    <img src={robotAvatar} alt="AI Assistant" style={{ width: '115%', height: '115%', objectFit: 'contain' }} />
  </div>

  <div style={{ width: '100%', maxWidth: 420, margin: '0 auto' }}>
    <h2 style={{ fontSize: '1.175rem', fontWeight: 700 }}>
      Welcome to <span style={{ color: '#EA580C' }}>QuickResQ</span>{' '}
      <span style={{ color: '#1E2A4A' }}>AI Assistant!</span> 👋
    </h2>
    <p style={{ fontSize: '0.85rem', color: '#6B7280', marginTop: '0.4375rem', lineHeight: 1.55 }}>
      I'm your AI assistant. You can ask me about first-aid, emergency steps, nearby services, medicines, or any safety related questions.
    </p>
  </div>

  <div
    style={{
      width: '100%',
      maxWidth: 420,
      margin: '0 auto',
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: '0.5625rem',
    }}
  >
    {suggestionChips.map(({ label, icon: Icon }) => (
      <button
  key={label}
  onClick={() => sendMessage(label)}
  className="border cursor-pointer transition-all duration-150"
  style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.6875rem',
          textAlign: 'left',
          borderRadius: '0.875rem',
          padding: '1.0625rem 0.6875rem',  // up from 0.875rem 0.625rem
          minHeight: '4.5rem',              // up from 4rem
          whiteSpace: 'normal',
            backgroundColor: '#FFFFFF',
  borderColor: '#E5E7EB', boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}
  {...hoverBorderProps()}
      >
        <Icon size={22} style={{ color: '#1F5EFF', flexShrink: 0 }} />
        <span style={{ fontSize: '0.86rem', fontWeight: 600, color: '#1E293B', lineHeight: 1.32 }}>
          {label}
        </span>
      </button>
    ))}
  </div>
</div>
            ) : (
              <>
                {messages.map((msg, i) => (
                  <div key={i} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`animate-bubble-in max-w-[80%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap ${
                        msg.role === 'user' ? 'text-white rounded-br-sm' : 'text-brand-text rounded-bl-sm'
                      }`}
                      style={
                        msg.role === 'user'
                          ? { backgroundColor: '#1F5EFF' }
                          : { backgroundColor: '#F3F8FF', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }
                      }
                    >
                      {msg.text}
                    </div>
                    {msg.timestamp && (
                      <span className="text-[11px] text-brand-subtext mt-1 px-1">
                        {formatMessageTime(msg.timestamp)}
                      </span>
                    )}
                  </div>
                ))}

                {isLoading && (
                  <div className="flex justify-start">
                    <div
                      className="rounded-2xl rounded-bl-sm px-4 py-3 flex gap-1.5"
                      style={{ backgroundColor: '#F3F8FF', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}
                    >
                      <span className="w-2 h-2 rounded-full bg-brand-subtext animate-bounce [animation-delay:-0.3s]" />
                      <span className="w-2 h-2 rounded-full bg-brand-subtext animate-bounce [animation-delay:-0.15s]" />
                      <span className="w-2 h-2 rounded-full bg-brand-subtext animate-bounce" />
                    </div>
                  </div>
                )}

                {error && (
                  <div
                    className="flex items-start gap-2.5 rounded-xl px-4 py-3"
                    style={{ backgroundColor: '#FEF3C7', border: '1px solid #F59E0B' }}
                  >
                    <p className="text-sm leading-snug text-center w-full" style={{ color: '#7C4A03' }}>
                      {error}
                    </p>
                  </div>
                )}

                {report && (
                  <SituationReportCard report={report} onBookRecommended={handleBookRecommended} />
                )}
                {firstAidGuide && (
                  <FirstAidSuggestionCard guide={firstAidGuide} />
                )}
              </>
            )}

            <div ref={scrollRef} />
          </div>

          {/* Input bar — now lives inside the chat card */}
          <div className="px-4 py-3" style={{ borderTop: '1px solid #F1F5F9' }}>
            <div
              className="flex items-center gap-2 rounded-2xl px-3 py-2 transition-colors"
              style={{
                border: `1px solid ${isInputFocused ? '#1F5EFF' : '#CBD5E1'}`,
              }}
            >
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                onFocus={() => setIsInputFocused(true)}
                onBlur={() => setIsInputFocused(false)}
                placeholder="Type your message..."
                rows={1}
                className="flex-1 resize-none bg-transparent text-sm text-brand-text focus:outline-none max-h-32 py-1"
              />
              <button
                onClick={() => sendMessage()}
                disabled={!input.trim() || isLoading}
                aria-label="Send message"
                className="shrink-0 w-9 h-9 rounded-full text-white flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                style={{ backgroundColor: '#1F5EFF' }}
              >
                <Send size={16} />
              </button>
            </div>
            <p className="text-[11px] text-center text-brand-subtext mt-2">
              AI can make mistakes. Please verify important information.
            </p>
          </div>
        </div>
      </div>

      {/* Mobile chat-history bottom sheet — triggered by the ⋮ icon in the header */}
      <div
        onClick={() => setMobileHistoryOpen(false)}
        aria-hidden={!mobileHistoryOpen}
        className={
          'fixed inset-0 z-40 bg-black/50 transition-opacity duration-300 sm:hidden ' +
          (mobileHistoryOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none')
        }
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Chat history"
        className={
          'fixed left-0 right-0 bottom-0 z-50 sm:hidden bg-white rounded-t-2xl shadow-2xl flex flex-col transition-transform duration-300 ease-out ' +
          (mobileHistoryOpen ? 'translate-y-0' : 'translate-y-full')
        }
        style={{ maxHeight: '72vh' }}
      >
        <div className="flex items-center justify-between px-4 py-3.5" style={{ borderBottom: '1px solid #F1F5F9' }}>
          <h2 className="font-bold text-sm" style={{ color: '#1E2A4A' }}>Chat History</h2>
          <button
            onClick={() => setMobileHistoryOpen(false)}
            aria-label="Close chat history"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-brand-subtext hover:bg-brand-surface cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-3 flex flex-col gap-2">
          {chatHistory.length === 0 && (
            <p className="text-xs text-brand-subtext text-center py-6 px-2">
              Your past conversations will appear here.
            </p>
          )}
          {chatHistory.map((session) => (
            <div
              key={session.id}
              className="group relative rounded-xl border"
              style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.08)', borderColor: '#E5E7EB' }}
            >
              <button
                onClick={() => loadSession(session)}
                className="w-full text-left px-3 py-3 pr-9 cursor-pointer"
              >
                <p className="text-sm font-semibold truncate" style={{ color: '#1E2A4A' }}>
                  {session.title}
                </p>
                <p className="text-xs text-brand-subtext mt-0.5">
                  {formatRelativeTime(session.timestamp)}
                </p>
              </button>

              <button
                onClick={(e) => {
                  e.stopPropagation()
                  setDeleteTarget({ sessionId: session.id })
                }}
                aria-label="Delete conversation"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md flex items-center justify-center text-brand-subtext hover:text-brand-danger hover:bg-red-50 cursor-pointer"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>

        <div className="p-3" style={{ borderTop: '1px solid #F1F5F9' }}>
          <button
            onClick={startNewChat}
            className="w-full flex items-center justify-center gap-2 rounded-xl border-2 py-2.5 text-sm font-semibold transition-colors cursor-pointer hover:bg-brand-surface"
            style={{ borderColor: '#1F5EFF', color: '#1F5EFF' }}
          >
            <Plus size={16} />
            New Chat
          </button>
        </div>
      </div>

      <ConfirmDeleteModal
        open={deleteTarget !== null}
        title={deleteTarget === 'clearChat' ? 'Clear this chat?' : 'Delete this conversation?'}
        message={
          deleteTarget === 'clearChat'
            ? 'This will clear the current conversation and remove it from your chat history. This cannot be undone.'
            : 'This conversation will be permanently removed from your chat history. This cannot be undone.'
        }
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}