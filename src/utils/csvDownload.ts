/**
 * Triggers a browser file download from an in-memory Blob and schedules safe
 * object URL revocation. Shared between Trades and Journal CSV exports.
 */
export function triggerBlobDownload(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
}

/**
 * Builds a fallback CSV filename when Content-Disposition is absent.
 * Matches backend filename convention: trades-<account-slug>-<YYYY-MM-DD>.csv.
 */
export function buildFallbackCsvFilename(accountName: string | undefined): string {
  const slug = (accountName ?? 'account')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
  const dateStamp = new Date().toISOString().slice(0, 10)
  return `trades-${slug || 'account'}-${dateStamp}.csv`
}
