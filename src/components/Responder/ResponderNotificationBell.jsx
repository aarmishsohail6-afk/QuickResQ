import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, CheckCheck } from 'lucide-react'
import { useNotificationStore } from '../../store/notificationStore'
import { useResponderStore } from '../../store/responderStore'
import { useChatStore } from '../../store/chatStore'
import mockServices from '../../data/mockServices.json'
import { getNotificationIcon, formatNotificationTime } from '../../utils/notificationTypes'

function normalizePhone(p) {
  return (p || '').replace(/[\s-]/g, '')
}

// Same navy/orange theme as the citizen-side NotificationBell dropdown.
const THEME = {
  panelBg: '#232762',
  headerBorder: 'rgba(255,255,255,0.08)',
  itemBorder: 'rgba(255,255,255,0.06)',
  itemUnreadBg: 'rgba(255,255,255,0.04)',
  heading: '#F97316',
  markAllRead: '#F97316',
  title: '#FFFFFF',
  message: '#FFFFFF',
  time: '#94A3B8',
  iconBg: 'rgba(255,255,255,0.08)',
  iconBgUnread: 'rgba(184,82,2,0.25)',
  iconColor: '#EF820F',
  unreadDot: '#EF820F',
  emptyIcon: 'rgba(255,255,255,0.35)',
}

export default function ResponderNotificationBell() {
  const navigate = useNavigate()
  const { contactNumber } = useResponderStore()

  // Responder identity is resolved the same way ResponderDashboard.jsx and
  // ReporterChatPage.jsx do: match this device's saved contact number to
  // mockServices.json. Notifications for the responder side are keyed by
  // this same service.id (see requestStore.createRequest and chatStore's
  // "notify the responder" branch in sendMessage).
  const myService = mockServices.find((s) => normalizePhone(s.phone) === normalizePhone(contactNumber))
  const responderId = myService?.id || null

  const notifications = useNotificationStore((s) => s.notifications)
  const markNotificationAsRead = useNotificationStore((s) => s.markNotificationAsRead)
  const markAllNotificationsAsRead = useNotificationStore((s) => s.markAllNotificationsAsRead)
  const conversations = useChatStore((s) => s.conversations)

  const [open, setOpen] = useState(false)
  const wrapperRef = useRef(null)

  const myNotifications = responderId
    ? notifications.filter((n) => n.userId === responderId).sort((a, b) => b.createdAt - a.createdAt)
    : []

  const unreadCount = myNotifications.filter((n) => !n.read).length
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

  // 'chat' notifications -> open the reporter chat.
  // 'request' notifications (new emergency booked for this station) -> open
  // the dashboard detail view for that request, reusing the same
  // returnRequestId navigation-state pattern ResponderDashboard already
  // listens for (see its location.state effect).
  const resolveNotificationRoute = (notification) => {
    if (notification.relatedType === 'chat') {
      const convo = conversations[notification.relatedId]
      if (!convo) return null
      return { to: `/reporter-chat/${convo.id}` }
    }
    if (notification.relatedType === 'request') {
      return { to: '/responder', state: { returnRequestId: notification.relatedId } }
    }
    return null
  }

  const handleNotificationClick = (notification) => {
    if (!notification.read) {
      markNotificationAsRead(notification.id, responderId)
    }
    const route = resolveNotificationRoute(notification)
    if (route) {
      setOpen(false)
      navigate(route.to, route.state ? { state: route.state } : undefined)
    }
  }

  const ariaLabel =
    unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications, no unread notifications'

  return (
    // `bell-unread` (see index.css) drives the periodic shake + red
    // sonar-ping rings while there's at least one unread notification; it's
    // removed the instant unreadCount hits 0, which also stops the
    // animation immediately.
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
              onClick={() => markAllNotificationsAsRead(responderId)}
              disabled={unreadCount === 0}
              className="flex items-center gap-1 text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
              style={{ color: THEME.markAllRead }}
            >
              <CheckCheck size={13} />
              Mark all as read
            </button>
          </div>

          <div className="notif-scroll max-h-80 overflow-y-auto">
            {!responderId ? (
              <div className="flex flex-col items-center justify-center gap-2 py-10 px-4 text-center">
                <Bell size={28} style={{ color: THEME.emptyIcon }} />
                <p className="text-sm font-bold" style={{ color: THEME.title }}>
                  No station linked
                </p>
                <p className="text-xs leading-snug" style={{ color: THEME.time }}>
                  Save your contact number in Responder Settings to start receiving notifications.
                </p>
              </div>
            ) : myNotifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-10 px-4 text-center">
                <Bell size={28} style={{ color: THEME.emptyIcon }} />
                <p className="text-sm font-bold" style={{ color: THEME.title }}>
                  You're all caught up
                </p>
                <p className="text-xs leading-snug" style={{ color: THEME.time }}>
                  New requests and reporter messages will appear here.
                </p>
              </div>
            ) : (
              myNotifications.map((notification) => {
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
                        <p className="text-sm font-bold truncate" style={{ color: THEME.title }}>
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