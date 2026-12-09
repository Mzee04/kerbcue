import assert from 'node:assert/strict'
import test from 'node:test'
import type { ClaimResponse, LinkResponse, OpenJobsResponse } from '../../shared/jobs.ts'
import { resolveBackendOrigin } from '../../src/origin.ts'
import { createApi } from '../src/api.ts'
import { JobStore } from '../src/jobs.ts'
import { ensureSandboxJobs, sandboxMinOpen } from '../src/sandbox.ts'

function call(api: ReturnType<typeof createApi>, path: string, deviceKey?: string, post = false) {
  const headers: Record<string, string> = deviceKey ? { Authorization: `Bearer ${deviceKey}` } : {}
  return api(new Request(`http://localhost:8787${path}`, post ? { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: '{}' } : { headers }), { ip: '1.2.3.4' })
}

test('sandbox: a fresh device links itself as Reviewer and sees example jobs with no Telegram', async () => {
  const jobs = new JobStore()
  const api = createApi({ jobs, publicOrigin: '*', demo: false, sandbox: true })
  const link = await (await call(api, '/couriers/link', undefined, true)).json() as LinkResponse
  const board = await (await call(api, '/jobs', link.deviceKey)).json() as OpenJobsResponse
  assert.equal(board.courier?.name, 'Reviewer')
  assert.ok(board.jobs.length >= sandboxMinOpen)
  assert.ok(board.jobs.every(job => job.pickupAt && job.dropAt), 'example jobs carry coordinates so distance shows')
})

test('sandbox: the board is topped up after a claim, and two reviewers are separate couriers', async () => {
  const jobs = new JobStore()
  const api = createApi({ jobs, publicOrigin: '*', demo: false, sandbox: true })
  const a = await (await call(api, '/couriers/link', undefined, true)).json() as LinkResponse
  const b = await (await call(api, '/couriers/link', undefined, true)).json() as LinkResponse
  const board = await (await call(api, '/jobs', a.deviceKey)).json() as OpenJobsResponse
  const claimed = await call(api, `/jobs/${board.jobs[0].id}/claim`, a.deviceKey, true)
  assert.equal(claimed.status, 200)
  assert.equal(((await claimed.json()) as ClaimResponse).job.status, 'claimed')
  const again = await call(api, `/jobs/${board.jobs[0].id}/claim`, b.deviceKey, true)
  assert.equal(again.status, 409)
  const next = await (await call(api, '/jobs', b.deviceKey)).json() as OpenJobsResponse
  assert.ok(next.jobs.length >= sandboxMinOpen)
  assert.equal(next.active.length, 0, 'the second reviewer does not see the first reviewer\'s job')
})

test('sandbox off: an unlinked device stays unlinked and gets no jobs', async () => {
  const jobs = new JobStore()
  const api = createApi({ jobs, publicOrigin: '*', demo: false })
  const link = await (await call(api, '/couriers/link', undefined, true)).json() as LinkResponse
  const board = await (await call(api, '/jobs', link.deviceKey)).json() as OpenJobsResponse
  assert.equal(board.courier, null)
  assert.deepEqual(board.jobs, [])
  assert.equal(jobs.listOpen().length, 0)
})

test('sandbox does not enable the open demo routes', async () => {
  const api = createApi({ jobs: new JobStore(), publicOrigin: '*', demo: false, sandbox: true })
  assert.equal((await call(api, '/jobs', undefined, true)).status, 404)
  assert.equal((await call(api, '/couriers/demo-link', undefined, true)).status, 404)
})

test('ensureSandboxJobs only adds what is missing', () => {
  const jobs = new JobStore()
  assert.equal(ensureSandboxJobs(jobs), sandboxMinOpen)
  assert.equal(ensureSandboxJobs(jobs), 0)
})

test('backend origin: a build-time override wins and must be a bare origin', () => {
  assert.equal(resolveBackendOrigin(['http://localhost:8787']), 'http://localhost:8787')
  assert.equal(resolveBackendOrigin(['http://localhost:8787'], 'https://kerbcue.example.com'), 'https://kerbcue.example.com')
  assert.throws(() => resolveBackendOrigin(['http://localhost:8787'], 'https://kerbcue.example.com/api'))
  assert.throws(() => resolveBackendOrigin([]), /Add the backend origin/)
})
