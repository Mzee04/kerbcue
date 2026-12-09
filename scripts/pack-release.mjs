// Builds a release .ehpk against a hosted backend. Usage:
//   KERBCUE_BACKEND_ORIGIN=https://your-backend.example.com npm run pack:release
// It never edits app.json. The release manifest is written to .release/app.json (git-ignored).
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const origin = process.env.KERBCUE_BACKEND_ORIGIN?.trim() ?? ''
let url
try { url = new URL(origin) } catch { /* handled below */ }
if (!url || url.protocol !== 'https:' || url.origin !== origin) {
  console.error('Set KERBCUE_BACKEND_ORIGIN to an https origin with no path, for example https://kerbcue.example.com')
  process.exit(1)
}
if (/^(localhost|127\.|10\.|192\.168\.)/.test(url.hostname)) {
  console.error('KERBCUE_BACKEND_ORIGIN must be a public host, not a local address.')
  process.exit(1)
}

const manifest = JSON.parse(readFileSync('app.json', 'utf8'))
for (const permission of manifest.permissions) {
  if (permission.name === 'network') permission.whitelist = [origin]
}
mkdirSync('.release', { recursive: true })
writeFileSync('.release/app.json', `${JSON.stringify(manifest, null, 2)}\n`)

const run = (command, args, env = {}) => {
  const result = spawnSync(command, args, { stdio: 'inherit', env: { ...process.env, ...env } })
  if (result.status !== 0) process.exit(result.status ?? 1)
}
run('npx', ['tsc', '--noEmit'])
run('npx', ['vite', 'build'], { VITE_KERBCUE_BACKEND: origin })
run('npx', ['evenhub', 'pack', '.release/app.json', 'dist', '-o', 'kerbcue.ehpk', '--sdk-ver', '0.0.16'])
console.log(`Packed kerbcue.ehpk for ${origin}`)
