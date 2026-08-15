import { useState, useRef, useCallback, useEffect } from 'react'
import { NavLink } from 'react-router-dom'
import {
   Home,
   MessageCircle,
   HeartPulse,
   Pill,
   CloudRain,
   Settings,
  Radio,
   PanelLeftClose,
   PanelLeftOpen,
   X,
   Inbox as InboxIcon,
 } from 'lucide-react'
import { useSettingsStore } from '../../store/settingsStore'
import { useResponderStore } from '../../store/responderStore'
import { useChatStore } from '../../store/chatStore'

const CITIZEN_LINKS = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/chat', label: 'Chat', icon: MessageCircle },
  { to: '/firstaid', label: 'First-Aid', icon: HeartPulse },
  { to: '/pharmacy', label: 'Pharmacy', icon: Pill },
  { to: '/disaster-mode', label: 'Disaster', icon: CloudRain },
  { to: '/inbox', label: 'Inbox', icon: InboxIcon },
  { to: '/settings', label: 'Settings', icon: Settings },
  
]

const RESPONDER_LINKS = [
  { to: '/demo', label: 'Requests', icon: Radio },
  { to: '/responder-settings', label: 'Settings', icon: Settings },
]

const MIN_WIDTH = 200
const MAX_WIDTH = 360
const COLLAPSED_WIDTH = 64

// Shared link list + user block — used by both the desktop sidebar and the
// mobile drawer so they stay visually identical.
function NavLinks({ collapsed, onLinkClick, links, badgeCounts }) {
  return (
    <div className="flex flex-col gap-1.5 p-3">
      {links.map((link) => {
        const Icon = link.icon
        const badgeCount = badgeCounts?.[link.to] || 0
        return (
          <NavLink
            key={link.to}
            to={link.to}
            onClick={onLinkClick}
            title={collapsed ? link.label : undefined}
            className={({ isActive }) =>
              'relative flex items-center gap-3 px-3 py-3 rounded-lg text-base font-medium ' +
              (collapsed ? 'justify-center ' : '') +
              (isActive
                ? 'bg-white/10 text-brand-primary'
                : 'text-white/70 hover:bg-white/10 hover:text-white')
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span className="absolute left-0 top-0 -translate-x-1/2 w-1 h-full rounded-full bg-brand-primary" />
                )}
                <span className="relative shrink-0">
                  <Icon size={22} />
                  {collapsed && badgeCount > 0 && (
                    <span
                      className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center text-[9px] font-bold leading-none"
                      style={{ backgroundColor: '#DC2626', color: '#FFFFFF' }}
                    >
                      {badgeCount > 9 ? '9+' : badgeCount}
                    </span>
                  )}
                </span>
                {!collapsed && (
                  <span className="flex-1 flex items-center justify-between">
                    {link.label}
                    {badgeCount > 0 && (
                      <span
                        className="min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center text-[10px] font-bold leading-none"
                        style={{ backgroundColor: '#DC2626', color: '#FFFFFF' }}
                      >
                        {badgeCount > 99 ? '99+' : badgeCount}
                      </span>
                    )}
                  </span>
                )}
              </>
            )}
          </NavLink>
        )
      })}
    </div>
  )
}

function UserBlock({ collapsed, userName, initial }) {
  return (
    <div
      className={
        'flex items-center gap-3 px-3 py-4 border-t border-white/10 ' +
        (collapsed ? 'justify-center' : '')
      }
    >
      <div
        className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 font-bold text-sm"
        style={{ backgroundColor: '#2563EB', color: '#FFFFFF' }}
      >
        {initial}
      </div>
      {!collapsed && (
        <span className="text-sm font-medium text-white truncate">
          {userName}
        </span>
      )}
    </div>
  )
}

export default function NavBar({ mobileOpen = false, onCloseMobile = () => {} }) {
  const [collapsed, setCollapsed] = useState(false)
  const [width, setWidth] = useState(288)
  const [logoHovered, setLogoHovered] = useState(false)
  const isResizing = useRef(false)
  const userName = useSettingsStore((s) => s.userName)
  const userId = useSettingsStore((s) => s.userId)
  const responderMode = useSettingsStore((s) => s.responderMode)
 const responderName = useResponderStore((s) => s.responderName)

  // Total unread messages across all of this citizen's responder
  // conversations, shown as a badge on the Inbox nav item — same source of
  // truth chatStore already tracks (userUnreadCount), no duplicate state.
  const conversations = useChatStore((s) => s.conversations)
  const inboxUnreadCount = Object.values(conversations).reduce((sum, c) => {
    if (c.userId !== userId) return sum
    return sum + (c.userUnreadCount || 0)
  }, 0)
  const badgeCounts = { '/inbox': inboxUnreadCount }

  const startResize = useCallback(
    (e) => {
      if (collapsed) return
      isResizing.current = true
      e.preventDefault()
    },
    [collapsed]
  )

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!isResizing.current) return
      const newWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, e.clientX))
      setWidth(newWidth)
    }
    const stopResize = () => {
      isResizing.current = false
    }
    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', stopResize)
    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', stopResize)
    }
  }, [])

  // Close the mobile drawer automatically if the viewport grows past the
  // md breakpoint while it's open (e.g. rotating a tablet to landscape).
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) onCloseMobile()
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [onCloseMobile])

  const sidebarWidth = collapsed ? COLLAPSED_WIDTH : width
  const displayName = responderMode ? (responderName || 'Responder') : userName
  const initial = (displayName || 'G').trim().charAt(0).toUpperCase()
  const links = responderMode ? RESPONDER_LINKS : CITIZEN_LINKS

  return (
    <>
      {/* Mobile drawer backdrop — z-[2000] so it always sits above the Leaflet
          map (Leaflet's own controls default to z-index: 1000, which would
          otherwise render on top of a lower-z-index nav). */}
      <div
        onClick={onCloseMobile}
        aria-hidden={!mobileOpen}
        className={
          'fixed inset-0 z-[2000] bg-black/50 transition-opacity duration-300 md:hidden ' +
          (mobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none')
        }
      />

      {/* Mobile drawer — same navy sidebar styling as desktop, 70% viewport width */}
      <nav
        role="dialog"
        aria-modal="true"
        aria-label="Navigation menu"
        className={
          'fixed top-0 left-0 z-[2001] h-full flex flex-col bg-navy-deep shadow-2xl transition-transform duration-300 ease-out md:hidden ' +
          (mobileOpen ? 'translate-x-0' : '-translate-x-full')
        }
        style={{ width: '70vw', maxWidth: '320px' }}
      >
        <div className="flex items-center justify-between px-4 h-20 border-b border-white/10 shrink-0">
          <span className="font-black text-2xl leading-none select-none tracking-tight">
            <span className="text-brand-primary">Quick</span>
            <span className="text-white">Res</span>
            <span className="text-brand-primary">Q</span>
          </span>
          <button
            onClick={onCloseMobile}
            className="text-white/70 hover:text-white p-1.5 rounded-lg hover:bg-white/10 shrink-0 cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
<NavLinks collapsed={false} onLinkClick={onCloseMobile} links={links} badgeCounts={badgeCounts} />        </div>

        <UserBlock collapsed={false} userName={displayName} initial={initial} />
      </nav>

      {/* Desktop sidebar — unchanged */}
      <nav
        style={{ width: sidebarWidth }}
        className="hidden md:flex md:flex-col md:shrink-0 md:relative bg-navy-deep"
      >
        {/* Header: logo + toggle */}
        <div className="flex items-center px-3 h-20 border-b border-white/10">
          {collapsed ? (
            <button
              onClick={() => setCollapsed(false)}
              onMouseEnter={() => setLogoHovered(true)}
              onMouseLeave={() => setLogoHovered(false)}
              className="w-11 h-11 flex items-center justify-center rounded-lg hover:bg-white/10 transition-colors mx-auto"
              aria-label="Expand sidebar"
            >
              {logoHovered ? (
                <PanelLeftOpen size={22} className="text-white" />
              ) : (
                <span className="text-brand-primary font-black text-2xl leading-none select-none">
                  Q
                </span>
              )}
            </button>
          ) : (
            <div className="flex items-center justify-between w-full">
              <span className="font-black text-2xl leading-none select-none tracking-tight">
                <span className="text-brand-primary">Quick</span>
                <span className="text-white">Res</span>
                <span className="text-brand-primary">Q</span>
              </span>
              <button
                onClick={() => {
                  setLogoHovered(false)
                  setCollapsed(true)
                }}
                className="text-white/70 hover:text-white p-1.5 rounded-lg hover:bg-white/10 shrink-0"
                aria-label="Collapse sidebar"
              >
                <PanelLeftClose size={20} />
              </button>
            </div>
          )}
        </div>

<NavLinks collapsed={collapsed} links={links} badgeCounts={badgeCounts} />        {/* Spacer pushes the user block to the bottom */}
        <div className="flex-1" />

<UserBlock collapsed={collapsed} userName={displayName} initial={initial} />
        {!collapsed && (
          <div
            onMouseDown={startResize}
            className="absolute top-0 right-0 h-full w-1 cursor-col-resize hover:bg-brand-primary/50 active:bg-brand-primary transition-colors"
          />
        )}
      </nav>
    </>
  )
}