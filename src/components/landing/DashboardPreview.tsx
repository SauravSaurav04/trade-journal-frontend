import React, { useId } from 'react'
import { CumulativePnlChart } from './CumulativePnlChart.tsx'

const SIDEBAR_ITEMS = [
  { id: 'overview', label: 'Overview', active: true },
  { id: 'trades', label: 'Trades', active: false },
  { id: 'analytics', label: 'Analytics', active: false },
  { id: 'journal', label: 'Journal', active: false },
  { id: 'settings', label: 'Settings', active: false },
] as const

const renderSidebarIcon = (id: (typeof SIDEBAR_ITEMS)[number]['id']) => {
  switch (id) {
    case 'overview':
      return (
        <svg className="preview-nav__icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 3.2L3.5 10.2c-.3.2-.5.6-.5 1v8.3c0 .8.7 1.5 1.5 1.5h4.8c.4 0 .7-.3.7-.7v-4.8c0-.4.3-.7.7-.7h2.6c.4 0 .7.3.7.7v4.8c0 .4.3.7.7.7h4.8c.8 0 1.5-.7 1.5-1.5v-8.3c0-.4-.2-.8-.5-1L12 3.2z" />
        </svg>
      )
    case 'trades':
      return (
        <svg className="preview-nav__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M7 10h13l-3.5-3.5" />
          <path d="M17 14H4l3.5 3.5" />
        </svg>
      )
    case 'analytics':
      return (
        <svg className="preview-nav__icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <rect x="4" y="13" width="3.5" height="7" rx="1" />
          <rect x="10.25" y="8" width="3.5" height="12" rx="1" />
          <rect x="16.5" y="4" width="3.5" height="16" rx="1" />
        </svg>
      )
    case 'journal':
      return (
        <svg className="preview-nav__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2 5.5A2.5 2.5 0 014.5 3H12v18H4.5A2.5 2.5 0 012 18.5v-13z" />
          <path d="M22 5.5A2.5 2.5 0 0019.5 3H12v18h7.5a2.5 2.5 0 002.5-2.5v-13z" />
        </svg>
      )
    case 'settings':
      return (
        <svg className="preview-nav__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 00.34 1.87l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.7 1.7 0 00-1.87-.34 1.7 1.7 0 00-1 1.54V21a2 2 0 01-4 0v-.09a1.7 1.7 0 00-1.08-1.54 1.7 1.7 0 00-1.87.34l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.7 1.7 0 00.34-1.87 1.7 1.7 0 00-1.54-1H3a2 2 0 010-4h.09a1.7 1.7 0 001.54-1.08 1.7 1.7 0 00-.34-1.87l-.06-.06a2 2 0 012.83-2.83l.06.06a1.7 1.7 0 001.87.34H9a1.7 1.7 0 001-1.54V3a2 2 0 014 0v.09a1.7 1.7 0 001 1.54 1.7 1.7 0 001.87-.34l.06-.06a2 2 0 012.83 2.83l-.06.06a1.7 1.7 0 00-.34 1.87V9a1.7 1.7 0 001.54 1H21a2 2 0 010 4h-.09a1.7 1.7 0 00-1.51 1z" />
        </svg>
      )
  }
}

export const DashboardPreview: React.FC = () => {
  const ringGradientId = useId()
  const winRate = 66.7
  const radius = 19
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference * (1 - winRate / 100)

  return (
    <div className="preview-stage" aria-label="Interactive-style preview of the SelfEdge trading journal dashboard">
      <div className="preview-stage__halo" aria-hidden="true" />

      <div className="preview-frame">
        {/* Browser traffic lights bar */}
        <div className="preview-chrome" aria-hidden="true">
          <span className="preview-dot preview-dot--red" />
          <span className="preview-dot preview-dot--yellow" />
          <span className="preview-dot preview-dot--green" />
        </div>

        <div className="preview-body">
          {/* Left sidebar + floating Net P&L card */}
          <div className="preview-sidebar">
            <div className="preview-netpnl">
              <div>
                <div className="preview-netpnl__label">Net P&amp;L</div>
                <div className="preview-netpnl__value">$1,240.50</div>
              </div>
              <div className="preview-netpnl__badge">
                <svg className="preview-netpnl__badge-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M2 11.5L6.2 7.3l2.6 2.6L14 4.5" />
                  <path d="M10.5 4.5H14V8" />
                </svg>
                <span>+14.2% this week</span>
              </div>
            </div>

            <div className="preview-nav" role="presentation">
              {SIDEBAR_ITEMS.map((item) => (
                <div
                  key={item.id}
                  className={`preview-nav__item${item.active ? ' preview-nav__item--active' : ''}`}
                >
                  {renderSidebarIcon(item.id)}
                  <span>{item.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right main content area */}
          <div className="preview-main">
            <CumulativePnlChart />

            <div className="preview-kpis">
              {/* KPI 1: Win Rate */}
              <div className="preview-kpi preview-kpi--winrate">
                <div>
                  <div className="preview-kpi__label">Win Rate</div>
                  <div className="preview-kpi__body">
                    <span className="preview-kpi__value">66.7%</span>
                  </div>
                </div>
                <svg
                  className="preview-ring"
                  viewBox="0 0 48 48"
                  aria-label="66.7 percent win rate"
                >
                  <circle
                    cx="24"
                    cy="24"
                    r={radius}
                    fill="none"
                    stroke="rgba(255, 255, 255, 0.1)"
                    strokeWidth="5.5"
                  />
                  <circle
                    cx="24"
                    cy="24"
                    r={radius}
                    fill="none"
                    stroke={`url(#${ringGradientId})`}
                    strokeWidth="5.5"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    transform="rotate(-90 24 24)"
                  />
                  <defs>
                    <linearGradient id={ringGradientId} x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#FFE066" />
                      <stop offset="100%" stopColor="#E9A900" />
                    </linearGradient>
                  </defs>
                </svg>
              </div>

              {/* KPI 2: Total Trades */}
              <div className="preview-kpi">
                <div className="preview-kpi__label">Total Trades</div>
                <div className="preview-kpi__value">48</div>
                <div className="preview-kpi__sub">32 Wins · 16 Losses</div>
              </div>

              {/* KPI 3: R:R Ratio */}
              <div className="preview-kpi">
                <div className="preview-kpi__label">R:R Ratio</div>
                <div className="preview-kpi__value">1.42</div>
                <div className="preview-kpi__sub">Avg Win/Loss 1.42:1</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
