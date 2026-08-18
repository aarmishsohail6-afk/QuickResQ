import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, CheckCheck } from 'lucide-react'
import { useNotificationStore } from '../../store/notificationStore'
import { useSettingsStore } from '../../store/settingsStore'
import { useChatStore } from '../../store/chatStore'
import { getNotificationIcon, formatNotificationTime } from '../../utils/notificationTypes'

// Optional: if a notification is tied to a page, clicking it can jump there.
// Static paths for most types. 'chat' is handled specially in
// resolveNotificationRoute below since the same relatedType is used for
// both the citizen and responder side of a conversation — the destination
// depends on which side the current viewer is on.
const RELATED_TYPE_ROUTES = {
  'pharmacy-order': '/pharmacy',
  emergency: '/',
  responder: '/',
}

// Theme tokens for the dropdown (navy block, burnt-orange accents)
const THEME = {
  panelBg: '#232762',      // navy background for the whole dropdown
  headerBorder: 'rgba(255,255,255,0.08)',
  itemBorder: 'rgba(255,255,255,0.06)',
  itemUnreadBg: 'rgba(255,255,255,0.04)',
  heading: '#F97316',      // burnt orange — "Notifications" label
  markAllRead: '#F97316',  // orange — "Mark all as read"
  title: '#FFFFFF',        // notification title — white bold
  message: '#FFFFFF',      // notification summary — white
  time: '#94A3B8',         // grey — timestamp
  iconBg: 'rgba(255,255,255,0.08)',
  iconBgUnread: 'rgba(184,82,2,0.25)',
  iconColor: '#EF820F',
  unreadDot: '#EF820F',
  emptyIcon: 'rgba(255,255,255,0.35)',
}

export default function NotificationBell() {
  const navigate = useNavigate()
  const userId = useSettingsStore((s) => s.userId)
  const notifications = useNotificationStore((s) => s.notifications)
  const markNotificationAsRead = useNotificationStore((s) => s.markNotificationAsRead)
  const markAllNotificationsAsRead = useNotificationStore((s) => s.markAllNotificationsAsRead)
  const conversations = useChatStore((s) => s.conversations)

  const [open, setOpen] = useState(false)
  const wrapperRef = useRef(null)

  // Always scoped to the current user — never render another user's data.
  const userNotifications = notifications
    .filter((n) => n.userId === userId)
    .sort((a, b) => b.createdAt - a.createdAt)

  const unreadCount = userNotifications.filter((n) => !n.read).length
  const badgeLabel = unreadCount > 99 ? '99+' : String(unreadCount)
  const hasUnread = unreadCount > 0

  useEffect(() => {
    if (!open) return
    const handleClickOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    const handleEscape = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [open])

  // Chat notifications share one relatedType ('chat') for both sides of a
  // conversation, so the destination page depends on whether the current
  // viewer (userId, from settingsStore) is the conversation's citizen
  // (userId) or its responder (responderId) — not on the notification data
  // alone.
  const resolveNotificationRoute = (notification) => {
    if (notification.relatedType === 'chat') {
      const convo = conversations[notification.relatedId]
      if (!convo) return null
      if (convo.userId === userId) return `/responder-chat/${convo.id}`
      if (convo.responderId === userId) return `/reporter-chat/${convo.id}`
      return null
    }
    return RELATED_TYPE_ROUTES[notification.relatedType] || null
  }

  const handleNotificationClick = (notification) => {
    if (!notification.read) {
      markNotificationAsRead(notification.id, userId)
    }
    const route = resolveNotificationRoute(notification)
    if (route) {
      setOpen(false)
      navigate(route)
    }
  }

  const ariaLabel =
    unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications, no unread notifications'

  return (
    // NOTE: ml-1 nudges the bell slightly left within its own slot.
    // The divider between the bell and the location text lives in Header.jsx,
    // right next to the existing location/status divider — add it there to match exactly.
    // `bell-unread` (see index.css) drives the periodic shake + red sonar-ping
    // rings while there's at least one unread notification; it's removed the
    // instant unreadCount hits 0, which also stops the animation immediately.
    <div className={`relative shrink-0 ml-1 ${hasUnread ? 'bell-unread' : ''}`} ref={wrapperRef}>
      <button
        onClick={() => setOpen((prev) => !prev)}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="bell-shake-target relative w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer hover:bg-white/10 active:bg-white/20"
      >
        <Bell size={18} style={{ color: '#94A3B8' }} />
        {unreadCount > 0 && (
          <span
            className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center text-[10px] font-bold leading-none"
            style={{ backgroundColor: '#DC2626', color: '#FFFFFF' }}
          >
            {badgeLabel}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 top-full mt-2 w-[calc(100vw-2rem)] max-w-[360px] sm:w-96 rounded-2xl border overflow-hidden z-[3000] animate-notif-in"
          style={{ backgroundColor: THEME.panelBg, borderColor: 'rgba(255,255,255,0.1)', boxShadow: '0 20px 40px rgba(0,0,0,0.35)' }}
        >
          <div
            className="flex items-center justify-between px-4 py-3"
            style={{ borderBottom: `1px solid ${THEME.headerBorder}` }}
          >
            <p className="font-bold text-sm" style={{ color: THEME.heading }}>
              Notifications
            </p>
            <button
              onClick={() => markAllNotificationsAsRead(userId)}
              disabled={unreadCount === 0}
              className="flex items-center gap-1 text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
              style={{ color: THEME.markAllRead }}
            >
              <CheckCheck size={13} />
              Mark all as read
            </button>
          </div>

          <div className="notif-scroll max-h-80 overflow-y-auto">
            {userNotifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-10 px-4 text-center">
                <Bell size={28} style={{ color: THEME.emptyIcon }} />
                <p className="text-sm font-bold" style={{ color: THEME.title }}>
                  You're all caught up
                </p>
                <p className="text-xs leading-snug" style={{ color: THEME.time }}>
                  New QuickResQ alerts and updates will appear here.
                </p>
              </div>
            ) : (
              userNotifications.map((notification) => {
                const Icon = getNotificationIcon(notification.type)
                return (
                  <button
                    key={notification.id}
                    onClick={() => handleNotificationClick(notification)}
                    className="w-full text-left flex items-start gap-3 px-4 py-3 cursor-pointer transition-colors hover:bg-white/5"
                    style={{
                      borderBottom: `1px solid ${THEME.itemBorder}`,
                      backgroundColor: notification.read ? 'transparent' : THEME.itemUnreadBg,
                    }}
                  >
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                      style={{ backgroundColor: notification.read ? THEME.iconBg : THEME.iconBgUnread }}
                    >
                      <Icon size={15} style={{ color: THEME.iconColor }} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {!notification.read && (
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: THEME.unreadDot }}
                          />
                        )}
                        <p
                          className="text-sm font-bold truncate"
                          style={{ color: THEME.title }}
                        >
                          {notification.title}
                        </p>
                      </div>
                      <p className="text-xs mt-0.5 leading-snug line-clamp-2" style={{ color: THEME.message }}>
                        {notification.message}
                      </p>
                      <p className="text-[11px] mt-1" style={{ color: THEME.time }}>
                        {formatNotificationTime(notification.createdAt)}
                      </p>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}