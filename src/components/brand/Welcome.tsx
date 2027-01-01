import React from 'react'

/** Title and shortcuts above the dashboard cards. */
export const Welcome = () => {
  const site = new URL(process.env.PORTFOLIO_URL || 'http://localhost:3000')
  const links = [
    ['View site', site.origin],
    ['Finance tracker', `${site.protocol}//finance.${site.host.replace(/^www\./, '')}`],
  ]
  return (
    <div className="welcome">
      <h1>Portfolio CMS</h1>
      <div>
        {links.map(([label, href]) => (
          <a key={label} href={href} target="_blank" rel="noopener noreferrer">
            {label}
          </a>
        ))}
      </div>
    </div>
  )
}
