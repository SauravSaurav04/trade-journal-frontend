import React from 'react'

interface CalloutBadge {
  label: string
  x: number
  y: number
  anchorX: number
  anchorY: number
  width: number
}

const CALLOUTS: CalloutBadge[] = [
  { label: '+$180', x: 69, y: 112, anchorX: 98, anchorY: 162, width: 58 },
  { label: '−$90', x: 181, y: 69, anchorX: 208, anchorY: 116, width: 54 },
  { label: '+$320', x: 315, y: 20, anchorX: 344, anchorY: 72, width: 58 },
]

// Subtle background candlesticks reinforcing the trading journal chart motif
const CANDLES = [
  { x: 66, wickTop: 150, wickBot: 186, bodyTop: 160, bodyH: 16, filled: true },
  { x: 98, wickTop: 140, wickBot: 176, bodyTop: 150, bodyH: 18, filled: true },
  { x: 164, wickTop: 118, wickBot: 154, bodyTop: 128, bodyH: 16, filled: false },
  { x: 196, wickTop: 96, wickBot: 142, bodyTop: 108, bodyH: 22, filled: true },
  { x: 256, wickTop: 96, wickBot: 142, bodyTop: 108, bodyH: 22, filled: false },
  { x: 288, wickTop: 68, wickBot: 120, bodyTop: 82, bodyH: 24, filled: true },
  { x: 320, wickTop: 52, wickBot: 104, bodyTop: 64, bodyH: 28, filled: true },
  { x: 356, wickTop: 34, wickBot: 82, bodyTop: 46, bodyH: 24, filled: true },
]

// Smooth cubic Bezier path passing directly through every milestone anchor dot
const CURVE_PATH =
  'M 12 186 C 42 174, 64 164, 98 162 C 122 161, 134 168, 156 150 C 178 132, 188 112, 208 116 C 226 120, 236 138, 252 128 C 278 112, 304 82, 344 72 C 374 64, 392 42, 412 18'

const AREA_PATH = `${CURVE_PATH} L 412 192 L 12 192 Z`

export const CumulativePnlChart: React.FC = () => {
  return (
    <div className="preview-chart-card">
      <div className="preview-chart-card__header">
        <span className="preview-chart-card__title">Cumulative P&amp;L</span>
      </div>
      <svg
        className="pnl-chart"
        viewBox="0 0 432 198"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Cumulative P&L upward-trending demonstration chart showing +$180, -$90, and +$320 milestones"
      >
        <defs>
          <linearGradient id="pnl-area-gradient" x1="216" y1="18" x2="216" y2="192" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFC928" stopOpacity="0.34" />
            <stop offset="48%" stopColor="#E9A900" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#E9A900" stopOpacity="0" />
          </linearGradient>

          <linearGradient id="pnl-line-gradient" x1="12" y1="180" x2="412" y2="18" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E09E00" />
            <stop offset="45%" stopColor="#FFC928" />
            <stop offset="100%" stopColor="#FFE478" />
          </linearGradient>

          <filter id="pnl-glow" x="-15%" y="-25%" width="130%" height="150%">
            <feGaussianBlur stdDeviation="4.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <filter id="pnl-dot-glow" x="-100%" y="-100%" width="300%" height="300%">
            <feGaussianBlur stdDeviation="6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <filter id="pnl-pill-shadow" x="-25%" y="-40%" width="150%" height="180%">
            <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#000000" floodOpacity="0.55" />
          </filter>
        </defs>

        {/* Horizontal grid lines */}
        {[24, 58, 92, 126, 160, 192].map((y) => (
          <line
            key={`h-${y}`}
            x1="8"
            y1={y}
            x2="424"
            y2={y}
            stroke="rgba(255, 255, 255, 0.065)"
            strokeWidth="1"
          />
        ))}

        {/* Vertical grid lines */}
        {[66, 132, 198, 264, 330, 396].map((x) => (
          <line
            key={`v-${x}`}
            x1={x}
            y1="14"
            x2={x}
            y2="192"
            stroke="rgba(255, 255, 255, 0.045)"
            strokeWidth="1"
          />
        ))}

        {/* Background subtle candlestick bars */}
        <g opacity="0.28">
          {CANDLES.map((c) => (
            <g key={`c-${c.x}`}>
              <line
                x1={c.x}
                y1={c.wickTop}
                x2={c.x}
                y2={c.wickBot}
                stroke="#FFC928"
                strokeWidth="1.2"
              />
              <rect
                x={c.x - 4.5}
                y={c.bodyTop}
                width="9"
                height={c.bodyH}
                rx="1.5"
                fill={c.filled ? '#E9A900' : 'rgba(233, 169, 0, 0.25)'}
                stroke="#FFC928"
                strokeWidth="0.8"
              />
            </g>
          ))}
        </g>

        {/* Gradient area under curve */}
        <path d={AREA_PATH} fill="url(#pnl-area-gradient)" />

        {/* Glowing curve */}
        <path
          d={CURVE_PATH}
          stroke="url(#pnl-line-gradient)"
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter="url(#pnl-glow)"
        />

        {/* Milestone connector stems and glowing points */}
        <g>
          {CALLOUTS.map((badge) => (
            <React.Fragment key={`m-${badge.label}`}>
              <line
                x1={badge.anchorX}
                y1={badge.y + 24}
                x2={badge.anchorX}
                y2={badge.anchorY}
                stroke="rgba(255, 201, 40, 0.42)"
                strokeWidth="1"
                strokeDasharray="2 2"
              />
              <circle cx={badge.anchorX} cy={badge.anchorY} r="8" fill="#FFC928" fillOpacity="0.28" />
              <circle cx={badge.anchorX} cy={badge.anchorY} r="4.5" fill="#FFE066" filter="url(#pnl-dot-glow)" />
            </React.Fragment>
          ))}

          {/* Terminal peak beacon */}
          <circle cx="412" cy="18" r="11" fill="#FFC928" fillOpacity="0.34" />
          <circle cx="412" cy="18" r="5.6" fill="#FFF0A8" filter="url(#pnl-dot-glow)" />
        </g>

        {/* Floating callout pills */}
        {CALLOUTS.map((badge) => (
          <g key={badge.label} filter="url(#pnl-pill-shadow)">
            <rect
              x={badge.x}
              y={badge.y}
              width={badge.width}
              height="24"
              rx="12"
              fill="rgba(34, 30, 22, 0.94)"
              stroke="rgba(255, 209, 72, 0.85)"
              strokeWidth="1.2"
            />
            <text
              x={badge.x + badge.width / 2}
              y={badge.y + 15.8}
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="11.5"
              fontWeight="700"
              fontFamily="Inter, system-ui, sans-serif"
            >
              {badge.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  )
}
