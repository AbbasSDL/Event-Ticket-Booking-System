import type { ComponentPropsWithoutRef } from 'react'

const VARIANTS = {
  primary: 'bg-primary text-on-primary hover:bg-primary-hover',
  secondary: 'border border-border hover:border-primary hover:text-primary',
  danger: 'border border-error/40 text-error hover:bg-error/10',
  vip: 'bg-tier-vip text-on-primary hover:brightness-110',
}

interface ButtonProps extends ComponentPropsWithoutRef<'button'> {
  variant?: keyof typeof VARIANTS
}

export default function Button({
  variant = 'secondary',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      className={`rounded-full font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${VARIANTS[variant]} ${className}`}
      type={type}
    />
  )
}
