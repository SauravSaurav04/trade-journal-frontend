import React from 'react'

interface FeatureItem {
  id: string
  title: string
  description: string
  icon: React.ReactNode
}

const FEATURES: FeatureItem[] = [
  {
    id: 'track',
    title: 'Track Your Trades',
    description: 'Keep a clear and organized record of your trading activity.',
    icon: (
      <svg className="feature-item__icon" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
        <rect x="4" y="18" width="4.4" height="9.5" rx="1.6" />
        <rect x="10.6" y="13.5" width="4.4" height="14" rx="1.6" />
        <rect x="17.2" y="9" width="4.4" height="18.5" rx="1.6" />
        <rect x="23.8" y="4.5" width="4.4" height="23" rx="1.6" />
      </svg>
    ),
  },
  {
    id: 'analyze',
    title: 'Analyze Performance',
    description: 'Understand your results, patterns, and trading behavior.',
    icon: (
      <svg
        className="feature-item__icon"
        viewBox="0 0 32 32"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M5 23L12.5 15.5L17.5 20.5L26.5 9.5" />
        <path d="M19.5 9.5H26.5V16.5" />
      </svg>
    ),
  },
  {
    id: 'discipline',
    title: 'Improve Your Discipline',
    description: 'Identify mistakes, stay accountable, and make better trading decisions.',
    icon: (
      <svg
        className="feature-item__icon"
        viewBox="0 0 32 32"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="15" cy="17" r="10.5" />
        <circle cx="15" cy="17" r="6" />
        <circle cx="15" cy="17" r="2.2" fill="currentColor" stroke="none" />
        <path d="M15.8 16.2L26.5 5.5" />
        <path d="M23.5 5.5H26.5V8.5" />
        <path d="M21 7.2L24.8 11" strokeWidth="1.8" />
      </svg>
    ),
  },
]

export const FeatureSection: React.FC = () => {
  return (
    <section id="features" className="features" aria-label="Core SelfEdge features">
      <div className="container">
        <div className="features__grid">
          {FEATURES.map((feature) => (
            <article key={feature.id} className="feature-item">
              <div className="feature-item__icon-box">{feature.icon}</div>
              <div className="feature-item__content">
                <h2 className="feature-item__title">{feature.title}</h2>
                <p className="feature-item__desc">{feature.description}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
