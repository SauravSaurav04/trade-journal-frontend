import React from 'react'
import { FeatureSection } from '../components/landing/FeatureSection.tsx'
import { HeroSection } from '../components/landing/HeroSection.tsx'
import { Navbar } from '../components/layout/Navbar.tsx'

export interface LandingPageProps {
  onLoginClick?: () => void
  onGetStartedClick?: () => void
  onNavigate?: (sectionId: string) => void
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onLoginClick,
  onGetStartedClick,
  onNavigate,
}) => {
  return (
    <div className="landing-page">
      {/* Decorative golden ambient glow and flowing wave ribbons */}
      <div className="landing-backdrop" aria-hidden="true">
        <div className="landing-backdrop__glow-right" />
        <div className="landing-backdrop__glow-left" />
        <svg
          className="landing-backdrop__waves"
          viewBox="0 0 1600 760"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="wave-gold-ribbon" x1="0" y1="420" x2="1600" y2="210" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#9C6500" stopOpacity="0.16" />
              <stop offset="12%" stopColor="#F5B400" stopOpacity="0.58" />
              <stop offset="28%" stopColor="#C98600" stopOpacity="0.22" />
              <stop offset="56%" stopColor="#F5B400" stopOpacity="0.28" />
              <stop offset="86%" stopColor="#FFC928" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#FFE173" stopOpacity="0.96" />
            </linearGradient>

            <linearGradient id="wave-gold-fill" x1="800" y1="160" x2="800" y2="740" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#E9A900" stopOpacity="0.24" />
              <stop offset="38%" stopColor="#9C6500" stopOpacity="0.1" />
              <stop offset="76%" stopColor="#14110A" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#060709" stopOpacity="0" />
            </linearGradient>

            <linearGradient id="wave-edge-highlight" x1="0" y1="540" x2="1600" y2="260" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFC928" stopOpacity="0.52" />
              <stop offset="16%" stopColor="#8F5C00" stopOpacity="0.08" />
              <stop offset="68%" stopColor="#FFC928" stopOpacity="0.18" />
              <stop offset="90%" stopColor="#FFE066" stopOpacity="0.82" />
              <stop offset="100%" stopColor="#FFF0A8" stopOpacity="0.92" />
            </linearGradient>

            <filter id="wave-soft-blur" x="-10%" y="-20%" width="120%" height="140%">
              <feGaussianBlur stdDeviation="16" />
            </filter>

            <filter id="wave-tight-blur" x="-10%" y="-20%" width="120%" height="140%">
              <feGaussianBlur stdDeviation="6" />
            </filter>
          </defs>

          {/* Deep dark-gold flowing silk wave body */}
          <path
            d="M -40 430 C 120 385, 220 430, 360 410 C 560 380, 680 285, 920 268 C 1180 250, 1380 245, 1640 165 L 1640 720 L -40 720 Z"
            fill="url(#wave-gold-fill)"
          />

          {/* Soft golden crest band sweeping behind hero & flaring right */}
          <path
            d="M -40 535 C 90 545, 185 505, 310 470 C 485 422, 620 450, 810 410 C 1020 365, 1210 310, 1640 170 L 1640 330 C 1340 420, 1110 485, 860 525 C 620 562, 410 530, 220 595 C 95 638, 20 620, -40 605 Z"
            fill="url(#wave-gold-ribbon)"
            filter="url(#wave-soft-blur)"
            opacity="0.72"
          />

          {/* Lower crisp undulating gold rim along left floor */}
          <path
            d="M -40 520 C 75 552, 165 558, 285 512 C 445 450, 565 480, 740 462 C 950 440, 1250 385, 1640 240"
            stroke="url(#wave-edge-highlight)"
            strokeWidth="3.5"
            filter="url(#wave-tight-blur)"
          />
          <path
            d="M -40 520 C 75 552, 165 558, 285 512 C 445 450, 565 480, 740 462 C 950 440, 1250 385, 1640 240"
            stroke="url(#wave-edge-highlight)"
            strokeWidth="1.2"
            opacity="0.65"
          />

          {/* Secondary bright golden flare crest rising on far right behind preview */}
          <path
            d="M 1180 280 C 1310 250, 1455 188, 1640 140 L 1640 295 C 1495 330, 1340 380, 1180 410 Z"
            fill="url(#wave-gold-ribbon)"
            filter="url(#wave-soft-blur)"
            opacity="0.68"
          />
        </svg>
      </div>

      <div className="landing-shell">
        <Navbar onLoginClick={onLoginClick} onNavigate={onNavigate} />
        <main>
          <HeroSection onGetStarted={onGetStartedClick} />
          <FeatureSection />
        </main>
      </div>
    </div>
  )
}
