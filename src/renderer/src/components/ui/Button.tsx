import React from 'react'

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'dangerSolid' | 'dangerGhost' | 'ghost'
export type ButtonSize = 'sm' | 'md' | 'lg'

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  'data-testid'?: string
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-primary-600 hover:bg-primary-700 text-white border border-transparent',
  secondary: [
    'bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600',
    'text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700',
  ].join(' '),
  danger: [
    'bg-white dark:bg-gray-800 border border-red-300 dark:border-red-700',
    'text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20',
  ].join(' '),
  dangerSolid: 'bg-red-600 hover:bg-red-700 text-white border border-transparent',
  dangerGhost: [
    'border border-transparent text-red-700 dark:text-red-400',
    'hover:bg-red-50 dark:hover:bg-red-900/20',
  ].join(' '),
  ghost: [
    'border border-transparent text-gray-700 dark:text-gray-200',
    'hover:bg-gray-100 dark:hover:bg-gray-800',
  ].join(' '),
}

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-sm gap-1.5',
  md: 'px-4 py-2 text-sm gap-2',
  lg: 'px-4 py-2.5 text-sm gap-2',
}

/** Pulsante standard dell'app: varianti e dimensioni coerenti, focus visibile. */
const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', type = 'button', className = '', children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={[
        'inline-flex items-center justify-center font-medium rounded-lg transition-colors whitespace-nowrap',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-1 dark:focus-visible:ring-offset-gray-900',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        variantClasses[variant],
        sizeClasses[size],
        className,
      ].join(' ')}
      {...rest}
    >
      {children}
    </button>
  )
})

export default Button
