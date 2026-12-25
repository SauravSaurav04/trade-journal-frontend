import React from 'react'
import { DashboardPreview } from './DashboardPreview.tsx'

export interface HeroSectionProps {
  onGetStarted?: () => void
}

export const HeroSection: React.FC<HeroSectionProps> = ({ onGetStarted }) => {
  return (
    <section id="home" className="hero" aria-labelledby="hero-heading">
      <div className="container">
        <div className="hero__grid">
          {/* Left Column: Copy & Primary CTA */}
          <div className="hero__content">
            <h1 id="hero-heading" className="hero__title">
              <span className="hero__title-line hero__title-line--white">
                Know your edge.
              </span>
              <span className="hero__title-line hero__title-line--gold">
                Trade with discipline.
              </span>
            </h1>

            <p className="hero__description">
              A trading journal to track your trades, analyze your performance,
              and build long-term consistency.
            </p>

            <div className="hero__cta-wrap">
              <button
                type="button"
                className="hero__cta"
                onClick={onGetStarted}
              >
                <span>Get Started</span>
                <svg
                  className="hero__cta-arrow"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M5 12h14" />
                  <path d="M13 6l6 6-6 6" />
                </svg>
              </button>
            </div>
          </div>

          {/* Right Column: Live React/CSS Dashboard Preview */}
          <div className="hero__visual">
            <DashboardPreview />
          </div>
        </div>
      </div>
    </section>
  )
}
