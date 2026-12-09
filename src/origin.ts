/**
 * Picks the backend origin: a build-time override (release builds) or the first network whitelist
 * entry in app.json (local development). Throws when the value is not a bare http(s) origin.
 */
export function resolveBackendOrigin(whitelist: readonly string[], override?: string): string {
  const configured = override?.trim() || whitelist[0]
  if (!configured) throw new Error('Add the backend origin to app.json.')
  const url = new URL(configured)
  if (
    !['http:', 'https:'].includes(url.protocol)
    || url.username || url.password || url.pathname !== '/' || url.search || url.hash
    || url.origin !== configured
  ) {
    throw new Error('Use a full backend origin in app.json.')
  }
  return url.origin
}
