import { motion } from 'framer-motion'

export default function Card({
  children,
  className = '',
  onClick,
  style,
  role,
  tabIndex,
  onKeyDown,
  ...rest
}) {
  const interactive = typeof onClick === 'function'

  const handleKeyDown = (e) => {
    onKeyDown?.(e)
    if (interactive && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault()
      onClick(e)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -40px 0px' }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      whileTap={interactive ? { scale: 0.98 } : undefined}
      className={`bg-white border border-brand-border rounded-2xl shadow-sm p-4 ${className}`}
      onClick={onClick}
      style={style}
      role={interactive ? role || 'button' : role}
      tabIndex={interactive ? tabIndex ?? 0 : tabIndex}
      onKeyDown={interactive ? handleKeyDown : onKeyDown}
      {...rest}
    >
      {children}
    </motion.div>
  )
}