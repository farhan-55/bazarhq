'use client'

import Link from 'next/link'

/**
 * Cursor-reactive surface card with 60fps CSS-variable radial spotlight sheen.
 * Updates DOM CSS vars directly on pointer move to avoid React re-renders.
 */
export default function SpotlightCard({
  children,
  className = '',
  spotlightColor = 'rgba(166, 71, 47, 0.11)',
  href,
  external = false,
  style,
  ...rest
}) {
  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    e.currentTarget.style.setProperty('--mouse-x', `${x}px`)
    e.currentTarget.style.setProperty('--mouse-y', `${y}px`)
  }

  const baseClasses = `spotlight-card group/spot relative overflow-hidden ${className}`
  const mergedStyle = {
    '--spotlight-color': spotlightColor,
    ...style,
  }

  const content = (
    <>
      <div
        className="spotlight-glow pointer-events-none absolute inset-0 opacity-0 group-hover/spot:opacity-100 transition-opacity duration-300"
        aria-hidden="true"
      />
      <div className="relative z-10 h-full">{children}</div>
    </>
  )

  if (href && external) {
    return (
      <a
        href={href}
        onMouseMove={handleMouseMove}
        className={baseClasses}
        style={mergedStyle}
        {...rest}
      >
        {content}
      </a>
    )
  }

  if (href) {
    return (
      <Link
        href={href}
        onMouseMove={handleMouseMove}
        className={baseClasses}
        style={mergedStyle}
        {...rest}
      >
        {content}
      </Link>
    )
  }

  return (
    <div
      onMouseMove={handleMouseMove}
      className={baseClasses}
      style={mergedStyle}
      {...rest}
    >
      {content}
    </div>
  )
}
