import React from 'react'

/* eslint-disable @next/next/no-img-element -- a small local file, nothing to optimise */

/** Portrait mark in the header, in place of Payload's. */
export const BrandIcon = () => <img className="brand-icon" src="/brand/icon-dark.png" alt="Dashboard" width={26} height={26} />

/** Mark and name on the sign-in page. */
export const BrandLogo = () => (
  <div className="brand-logo">
    <img src="/brand/daniel.png" alt="" width={72} height={72} />
    <h1>Portfolio CMS</h1>
  </div>
)
