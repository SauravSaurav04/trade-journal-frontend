import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { afterEach, describe, it } from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const originalFetch = globalThis.fetch
const originalEnv = process.env.VITE_API_BASE_URL

afterEach(() => {
  globalThis.fetch = originalFetch
  if (originalEnv === undefined) {
    delete process.env.VITE_API_BASE_URL
  } else {
    process.env.VITE_API_BASE_URL = originalEnv
  }
})

async function loadModules() {
  process.env.VITE_API_BASE_URL = 'http://localhost:8080'

  const server = await createServer({
    logLevel: 'silent',
    envFile: false,
    server: { middlewareMode: true },
    appType: 'custom',
  })

  try {
    const panelModule = await server.ssrLoadModule('/src/components/journal/JournalReviewPanel.tsx')
    const actionsModule = await server.ssrLoadModule('/src/components/journal/JournalActions.tsx')
    const journalPageModule = await server.ssrLoadModule('/src/pages/JournalPage.tsx')
    const csvModule = await server.ssrLoadModule('/src/utils/csvDownload.ts')
    const tradesApiModule = await server.ssrLoadModule('/src/services/tradesApi.ts')

    return {
      JournalReviewPanel: panelModule.JournalReviewPanel,
      JournalActions: actionsModule.JournalActions,
      JournalPage: journalPageModule.JournalPage,
      buildFallbackCsvFilename: csvModule.buildFallbackCsvFilename,
      exportTradesCsv: tradesApiModule.tradesApi.exportTradesCsv,
      close: () => server.close(),
    }
  } catch (error) {
    await server.close()
    throw error
  }
}

const ACCOUNT_ID = '11111111-1111-1111-1111-111111111111'
const TRADE_ID = '22222222-2222-2222-2222-222222222222'

const SAMPLE_ACCOUNT = {
  id: ACCOUNT_ID,
  name: 'Main Live Account',
  broker: 'IC Markets',
  accountType: 'LIVE',
  currency: 'USD',
  initialBalance: '10000.0000',
  archived: false,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
}

describe('Phase 5 Journal Right Review UI', () => {
  it('renders all four empty review sections in exact order with zero dummy scores or bullets', async () => {
    const { JournalReviewPanel, close } = await loadModules()
    try {
      const html = renderToStaticMarkup(
        React.createElement(JournalReviewPanel, {
          exportDisabled: false,
          isExporting: false,
          editDisabled: false,
          onExportCsv: () => {},
          onEditJournal: () => {},
        }),
      )

      // Exact section order
      const myIdx = html.indexOf('data-journal-review-section="my-review"')
      const aiIdx = html.indexOf('data-journal-review-section="ai-review"')
      const wellIdx = html.indexOf('data-journal-review-section="went-well"')
      const impIdx = html.indexOf('data-journal-review-section="improve"')
      const actionsIdx = html.indexOf('data-journal-actions="true"')
      assert.ok(myIdx > -1 && myIdx < aiIdx && aiIdx < wellIdx && wellIdx < impIdx && impIdx < actionsIdx)

      // My Trade Review & AI Trade Review totals are empty
      assert.match(html, /data-journal-review-total="my-review"[^>]*>.*?My Score:.*?— \/ 25/s)
      assert.match(html, /data-journal-review-total="ai-review"[^>]*>.*?AI Score:.*?— \/ 25/s)

      // All 5 criteria appear empty (— / 5) on both cards
      for (const section of ['my-review', 'ai-review']) {
        for (const key of [
          'marketStructure',
          'ema200Setup',
          'entryConfirmation',
          'riskManagement',
          'exitDiscipline',
        ]) {
          assert.match(
            html,
            new RegExp(`data-journal-criterion="${section}:${key}"[^>]*>.*?— \\/ 5`, 's'),
          )
        }
      }

      // Criteria labels match approved design
      assert.match(html, />Market Structure</)
      assert.match(html, />200 EMA Setup</)
      assert.match(html, />Entry Confirmation</)
      assert.match(html, />Risk Management</)
      assert.match(html, />Exit Discipline</)

      // Insight sections are strictly empty (no list items / fake recommendations)
      assert.match(html, /data-journal-empty="went-well"/)
      assert.match(html, /data-journal-empty="improve"/)
      assert.doesNotMatch(html, /<li\b/i)
      assert.doesNotMatch(html, /width:\s*[1-9]\d*%/)

      // Export CSV is immediately to the LEFT of Edit Journal
      const exportIdx = html.indexOf('Export CSV')
      const editIdx = html.indexOf('Edit Journal')
      assert.ok(exportIdx > -1 && editIdx > -1 && exportIdx < editIdx)
    } finally {
      await close()
    }
  })
})

describe('Phase 5 JournalActions states & Edit Journal gating', () => {
  it('renders loading, disabled, success, and error states for Export CSV and Edit Journal', async () => {
    const { JournalActions, close } = await loadModules()
    try {
      const exportingHtml = renderToStaticMarkup(
        React.createElement(JournalActions, {
          exportDisabled: false,
          isExporting: true,
          editDisabled: true,
          editDisabledReason: 'Select a valid trade to edit',
          onExportCsv: () => {},
          onEditJournal: () => {},
        }),
      )
      assert.match(exportingHtml, /Exporting\.\.\./)
      assert.match(exportingHtml, /aria-busy="true"/)
      assert.match(exportingHtml, /journal-action-btn--export"[^>]*disabled=""/)
      assert.match(exportingHtml, /journal-action-btn--edit"[^>]*disabled=""/)

      const successHtml = renderToStaticMarkup(
        React.createElement(JournalActions, {
          exportDisabled: false,
          isExporting: false,
          editDisabled: false,
          feedback: { tone: 'success', message: 'Exported trades to main.csv.' },
          onDismissFeedback: () => {},
          onExportCsv: () => {},
          onEditJournal: () => {},
        }),
      )
      assert.match(successHtml, /journal-actions-feedback--success/)
      assert.match(successHtml, /Exported trades to main\.csv\./)
      assert.doesNotMatch(successHtml, /journal-action-btn--edit"[^>]*disabled=""/)

      const errorHtml = renderToStaticMarkup(
        React.createElement(JournalActions, {
          exportDisabled: false,
          isExporting: false,
          editDisabled: false,
          feedback: { tone: 'error', message: 'Export failed.' },
          onExportCsv: () => {},
          onEditJournal: () => {},
        }),
      )
      assert.match(errorHtml, /journal-actions-feedback--error/)
      assert.match(errorHtml, /Export failed\./)
    } finally {
      await close()
    }
  })

  it('disables Edit Journal when no valid trade is selected or account is archived', async () => {
    const { JournalPage, close } = await loadModules()
    try {
      const noTradeHtml = renderToStaticMarkup(
        React.createElement(JournalPage, {
          user: null,
          selectedTradeId: null,
          onEditJournal: () => {},
          initialState: {
            accountsStatus: 'success',
            accounts: [SAMPLE_ACCOUNT],
            selectedAccountId: ACCOUNT_ID,
            dateRange: 'ALL_TIME',
            timezone: 'UTC',
            search: '',
            page: 0,
            size: 10,
            trades: { status: 'idle', data: null, error: null },
          },
        }),
      )
      assert.match(noTradeHtml, /journal-action-btn--edit"[^>]*disabled=""/)

      const invalidTradeHtml = renderToStaticMarkup(
        React.createElement(JournalPage, {
          user: null,
          selectedTradeId: 'not-a-uuid',
          onEditJournal: () => {},
          initialState: {
            accountsStatus: 'success',
            accounts: [SAMPLE_ACCOUNT],
            selectedAccountId: ACCOUNT_ID,
            dateRange: 'ALL_TIME',
            timezone: 'UTC',
            search: '',
            page: 0,
            size: 10,
            trades: { status: 'idle', data: null, error: null },
          },
        }),
      )
      assert.match(invalidTradeHtml, /journal-action-btn--edit"[^>]*disabled=""/)

      const archivedHtml = renderToStaticMarkup(
        React.createElement(JournalPage, {
          user: null,
          selectedTradeId: TRADE_ID,
          onEditJournal: () => {},
          initialState: {
            accountsStatus: 'success',
            accounts: [{ ...SAMPLE_ACCOUNT, archived: true }],
            selectedAccountId: ACCOUNT_ID,
            dateRange: 'ALL_TIME',
            timezone: 'UTC',
            search: '',
            page: 0,
            size: 10,
            trades: { status: 'idle', data: null, error: null },
          },
        }),
      )
      assert.match(archivedHtml, /journal-action-btn--edit"[^>]*disabled=""/)
      assert.match(archivedHtml, /Archived accounts are read-only/)

      const activeHtml = renderToStaticMarkup(
        React.createElement(JournalPage, {
          user: null,
          selectedTradeId: TRADE_ID,
          onEditJournal: () => {},
          initialState: {
            accountsStatus: 'success',
            accounts: [SAMPLE_ACCOUNT],
            selectedAccountId: ACCOUNT_ID,
            dateRange: 'ALL_TIME',
            timezone: 'UTC',
            search: '',
            page: 0,
            size: 10,
            trades: { status: 'idle', data: null, error: null },
          },
        }),
      )
      assert.doesNotMatch(activeHtml, /journal-action-btn--edit"[^>]*disabled=""/)
    } finally {
      await close()
    }
  })
})

describe('Phase 5 CSV export utility reuse & unpaginated filtering', () => {
  it('calls /api/v1/trades/export with active filters, UTC timezone, and no pagination params', async () => {
    const { exportTradesCsv, buildFallbackCsvFilename, close } = await loadModules()
    try {
      let requestedUrl = null
      globalThis.fetch = async (url) => {
        requestedUrl = String(url)
        return new Response('Trade #,Instrument\n38,EURUSD\n', {
          status: 200,
          headers: {
            'Content-Type': 'text/csv;charset=UTF-8',
            'Content-Disposition': 'attachment; filename="trades-main-live-2026-12-30.csv"',
          },
        })
      }

      const result = await exportTradesCsv({
        accountId: ACCOUNT_ID,
        dateRange: 'CUSTOM',
        timezone: 'UTC',
        fromDate: '2026-12-01',
        toDate: '2026-12-31',
        search: '#38',
        sortBy: 'TRADE_NUMBER',
        sortDir: 'DESC',
      })

      assert.equal(result.ok, true)
      assert.equal(result.data.filename, 'trades-main-live-2026-12-30.csv')
      assert.ok(requestedUrl)

      const parsed = new URL(requestedUrl)
      assert.equal(parsed.pathname, '/api/v1/trades/export')
      assert.equal(parsed.searchParams.get('accountId'), ACCOUNT_ID)
      assert.equal(parsed.searchParams.get('dateRange'), 'CUSTOM')
      assert.equal(parsed.searchParams.get('timezone'), 'UTC')
      assert.equal(parsed.searchParams.get('fromDate'), '2026-12-01')
      assert.equal(parsed.searchParams.get('toDate'), '2026-12-31')
      assert.equal(parsed.searchParams.get('search'), '#38')
      assert.equal(parsed.searchParams.get('sortBy'), 'TRADE_NUMBER')
      assert.equal(parsed.searchParams.get('sortDir'), 'DESC')
      assert.equal(parsed.searchParams.has('page'), false)
      assert.equal(parsed.searchParams.has('size'), false)

      const fallback = buildFallbackCsvFilename('Main Live Account!')
      assert.match(fallback, /^trades-main-live-account-\d{4}-\d{2}-\d{2}\.csv$/)
    } finally {
      await close()
    }
  })

  it('handles export API errors gracefully without throwing', async () => {
    const { exportTradesCsv, close } = await loadModules()
    try {
      globalThis.fetch = async () =>
        new Response(JSON.stringify({ message: 'Unable to generate CSV right now.' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        })

      const result = await exportTradesCsv({
        accountId: ACCOUNT_ID,
        dateRange: 'ALL_TIME',
        timezone: 'UTC',
      })

      assert.equal(result.ok, false)
      assert.equal(result.code, 'SERVER_ERROR')
    } finally {
      await close()
    }
  })
})

describe('Phase 2 Right Review compact layout CSS contracts', () => {
  it('uses compact card spacing while preserving overflow-y auto fallback and action bar spacing', async () => {
    const css = await readFile(new URL('../src/styles/journal.css', import.meta.url), 'utf8')

    // Preserves usable scrolling on short viewports (never hides overflow on review scroll container)
    assert.match(css, /\.journal-review__scroll\s*\{[^}]*overflow-y:\s*auto;/s)
    assert.doesNotMatch(css, /\.journal-review__scroll\s*\{[^}]*overflow-y:\s*hidden;/s)

    // Compact layout rules for all 4 review cards
    assert.match(css, /\.journal-review-card\s*\{[^}]*padding:\s*0\.62rem\s+0\.78rem;[^}]*gap:\s*0\.44rem;/s)
    assert.match(css, /\.journal-review-card__header\s*\{[^}]*flex-wrap:\s*wrap;[^}]*align-items:\s*center;[^}]*justify-content:\s*space-between;/s)
    assert.match(css, /\.journal-review-card__criteria\s*\{[^}]*gap:\s*0\.32rem;/s)
    assert.match(css, /\.journal-criterion\s*\{[^}]*gap:\s*0\.16rem;/s)
    assert.match(css, /\.journal-criterion__track\s*\{[^}]*height:\s*4px;/s)
    assert.match(css, /\.journal-insight-card__empty\s*\{\s*min-height:\s*40px;\s*\}/)

    // Bottom action bar remains non-shrinking and un-clipped
    assert.match(css, /\.journal-actions-bar\s*\{[^}]*flex:\s*0\s+0\s+auto;/s)
  })
})
