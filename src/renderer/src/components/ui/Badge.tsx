import React from 'react'

export type BadgeVariant = 'success' | 'warning' | 'danger' | 'neutral' | 'info'

interface BadgeProps {
  variant: BadgeVariant
  children: React.ReactNode
  className?: string
  'data-testid'?: string
}

const variantClasses: Record<BadgeVariant, string> = {
  success: 'bg-green-100 text-green-800 dark:bg-[#0F3A22] dark:text-green-300',
  warning: 'bg-amber-100 text-amber-800 dark:bg-[#45290A] dark:text-amber-300',
  danger: 'bg-red-100 text-red-800 dark:bg-[#4C1519] dark:text-red-300',
  neutral: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  // Segue il colore scelto nelle Impostazioni
  info: 'bg-primary-100 text-primary-800 dark:bg-primary-900 dark:text-primary-100',
}

export default function Badge({ variant, children, className = '', 'data-testid': dataTestId }: BadgeProps): React.JSX.Element {
  return (
    <span
      data-testid={dataTestId}
      className={[
        'inline-flex items-center px-2 py-0.5 rounded text-sm font-medium whitespace-nowrap',
        variantClasses[variant],
        className,
      ].join(' ')}
    >
      {children}
    </span>
  )
}
