import { motion } from 'framer-motion'

export default function Button({ children, variant = 'primary', className = '', ...props }) {
  const base = 'inline-flex items-center justify-center rounded-xl px-5 py-3 text-base font-semibold transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed'

  const variants = {
    primary: 'bg-navy-deep text-white hover:bg-navy-mid active:bg-navy-mid',
    danger: 'bg-brand-primary text-white hover:bg-brand-primary-hover active:bg-brand-primary-hover',
    ghost: 'bg-transparent text-brand-text border border-brand-border hover:bg-brand-surface',
  }

  return (
    <motion.button
      whileTap={props.disabled ? undefined : { scale: 0.96 }}
      transition={{ duration: 0.12, ease: 'easeOut' }}
      className={`${base} ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </motion.button>
  )
}