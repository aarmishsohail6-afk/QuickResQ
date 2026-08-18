import { useState, useEffect, useRef, useCallback } from 'react'
import { NavLink } from 'react-router-dom'
import { LayoutDashboard, Settings, PanelLeftClose, PanelLeftOpen, X, Inbox as InboxIcon } from 'lucide-react'
import { useResponderStore } from '../../store/responderStore'
import { useChatStore } from '../../store/chatStore'
import mockServices from '../../data/mockServices.json'

function normalizePhone(p) {
  return (p || '').replace(/[\s-]/g, '')
}

const links = [
  { to: '/responder', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/responder-inbox', label: 'Inbox', icon: InboxIcon },
  { to: '/responder/settings', label: 'Settings', icon: Settings },
]

const MIN_WIDTH = 200
const MAX_WIDTH = 360
const COLLAPSED_WIDTH = 64

// Shared brand wordmark — keep in sync with the citizen header's "QuickResQ" styling
function BrandWordmark({ className = '' }) {
  return (
    <span className={'font-black text-2xl leading-none select-none tracking-tight ' + className}>
      <span className="text-brand-primary">Quick</span>
      <span className="text-white">Res</span>
      <span className="text-brand-primary">Q</span>
    </span>
  )
}
function NavLinks({ collapsed, onLinkClick, badgeCounts }) {
  return (
    <div className="flex flex-col gap-1.5 p-3">
      {links.map((link) => {
        const Icon = link.icon
        const badgeCount = badgeCounts?.[link.to] || 0
        return (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.end}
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

function ResponderBlock({ collapsed, responderName, responderId }) {
  const initial = (responderName || 'R').trim().charAt(0).toUpperCase()
  return (
    <div
      className={
        'flex items-center gap-3 px-3 py-4 border-t border-white/10 ' +
        (collapsed ? 'justify-center' : '')
      }
    >
      <div
        className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 font-bold text-sm"
        style={{ backgroundColor: '#16A34A', color: '#FFFFFF' }}
      >
        {initial}
      </div>
      {!collapsed && (
        <div className="min-w-0">
          <p className="text-sm font-medium text-white truncate">{responderName || 'Responder'}</p>
          <p className="text-[11px] text-white/50 truncate">{responderId || '—'}</p>
        </div>
      )}
    </div>
  )
}

export default function ResponderNavBar({ mobileOpen = false, onCloseMobile = () => {} }) {
  const [collapsed, setCollapsed] = useState(false)
  const [width, setWidth] = useState(288)
  const [logoHovered, setLogoHovered] = useState(false)
  const isResizing = useRef(false)
  const responderName = useResponderStore((s) => s.responderName)
  const responderId = useResponderStore((s) => s.responderId)
  const contactNumber = useResponderStore((s) => s.contactNumber)

  // Total unread messages across all of this responder's citizen
  // conversations, shown as a badge on the Inbox nav item.
  const myService = mockServices.find((s) => normalizePhone(s.phone) === normalizePhone(contactNumber))
  const myResponderId = myService?.id || null
  const conversations = useChatStore((s) => s.conversations)
  const inboxUnreadCount = Object.values(conversations).reduce((sum, c) => {
    if (!myResponderId || c.responderId !== myResponderId) return sum
    return sum + (c.responderUnreadCount || 0)
  }, 0)
  const badgeCounts = { '/responder-inbox': inboxUnreadCount }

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

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) onCloseMobile()
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [onCloseMobile])

  const sidebarWidth = collapsed ? COLLAPSED_WIDTH : width

  return (
    <>
      <div
        onClick={onCloseMobile}
        aria-hidden={!mobileOpen}
        className={
          'fixed inset-0 z-[2000] bg-black/50 transition-opacity duration-300 md:hidden ' +
          (mobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none')
        }
      />

      <nav
        role="dialog"
        aria-modal="true"
        aria-label="Responder navigation menu"
        className={
          'fixed top-0 left-0 z-[2001] h-full flex flex-col bg-navy-deep shadow-2xl transition-transform duration-300 ease-out md:hidden ' +
          (mobileOpen ? 'translate-x-0' : '-translate-x-full')
        }
        style={{ width: '70vw', maxWidth: '320px' }}
      >
        <div className="flex items-center justify-between px-4 h-20 border-b border-white/10 shrink-0">
          <BrandWordmark />
          <button
            onClick={onCloseMobile}
            className="text-white/70 hover:text-white p-1.5 rounded-lg hover:bg-white/10 shrink-0 cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          <NavLinks collapsed={false} onLinkClick={onCloseMobile} badgeCounts={badgeCounts} />
        </div>

        <ResponderBlock collapsed={false} responderName={responderName} responderId={responderId} />
      </nav>

      <nav
        style={{ width: sidebarWidth }}
        className="hidden md:flex md:flex-col md:shrink-0 md:relative bg-navy-deep"
      >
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
                <span className="font-black text-2xl leading-none select-none" style={{ color: '#F97316' }}>Q</span>
              )}
            </button>
          ) : (
            <div className="flex items-center justify-between w-full">
              <BrandWordmark />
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

        <NavLinks collapsed={collapsed} badgeCounts={badgeCounts} />

        <div className="flex-1" />

        <ResponderBlock collapsed={collapsed} responderName={responderName} responderId={responderId} />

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