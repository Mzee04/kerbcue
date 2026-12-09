import assert from 'node:assert/strict'
import test from 'node:test'
import type { AssignedJob, ClaimResponse, LinkResponse, OpenJobsResponse, StatusResponse } from '../../shared/jobs.ts'
import { buildStops, legLine, nextStopView, wakingServer } from '../../shared/stops.ts'
import { createApi, dayStart } from '../src/api.ts'
import { JobStore } from '../src/jobs.ts'

const short = (value: string, limit = 24) => value.length > limit ? `${value.slice(0, limit - 3)}...` : value

function job(id: string, status: AssignedJob['status'], claimedAt: string, extra: Partial<AssignedJob> = {}): AssignedJob {
  return {
    id, status, courierId: 'c1', courierName: 'Tunde', claimedAt,
    pickup: `Pickup ${id}`, drop: `Drop ${id}`, pay: '3000 NGN',
    pickupAt: { lat: 6.5, lng: 3.35 }, dropAt: { lat: 6.6, lng: 3.35 },
    ...(status !== 'claimed' ? { pickedUpAt: claimedAt } : {}),
    ...extra,
  }
}

test('stops: carried drops come first, then each claimed job pickup then drop, oldest first', () => {
  const stops = buildStops([
    job('b', 'claimed', '2026-12-09T09:10:00Z'),
    job('a', 'claimed', '2026-12-09T09:00:00Z'),
    job('c', 'picked_up', '2026-12-09T08:00:00Z', { pickedUpAt: '2026-12-09T08:30:00Z' }),
  ])
  assert.deepEqual(stops.map(stop => `${stop.kind}:${stop.job.id}`), ['drop:c', 'pickup:a', 'drop:a', 'pickup:b', 'drop:b'])
})

test('stops: a drop never precedes its own pickup, and delivered jobs are ignored', () => {
  const stops = buildStops([job('a', 'claimed', '2026-12-09T09:00:00Z'), job('z', 'delivered', '2026-12-09T07:00:00Z', { deliveredAt: '2026-12-09T07:30:00Z' })])
  assert.equal(stops.length, 2)
  assert.ok(stops.findIndex(stop => stop.kind === 'pickup') < stops.findIndex(stop => stop.kind === 'drop'))
  assert.deepEqual(buildStops([]), [])
})

test('leg distance is labelled, and absent when nothing can be measured', () => {
  const stops = buildStops([job('a', 'claimed', '2026-12-09T09:00:00Z'), job('b', 'claimed', '2026-12-09T09:10:00Z')])
  assert.match(legLine(stops, 0) ?? '', /^Trip 11 km straight-line$/, 'no rider position, so the job trip is shown and labelled')
  assert.match(legLine(stops, 1) ?? '', /^Leg 11 km straight-line$/)
  const carried = buildStops([job('c', 'picked_up', '2026-12-09T08:00:00Z')])
  assert.match(legLine(carried, 0) ?? '', /^Trip 11 km straight-line$/)
  const noCoords = buildStops([job('d', 'picked_up', '2026-12-09T08:00:00Z', { pickupAt: undefined, dropAt: undefined })])
  assert.equal(legLine(noCoords, 0), undefined)
})

test('next stop view: order, distance, remaining and delivered today, within glasses width', () => {
  const view = nextStopView([job('a', 'claimed', '2026-12-09T09:00:00Z'), job('b', 'picked_up', '2026-12-09T08:00:00Z')], 4, short)
  assert.equal(view.title, 'Next stop  1/3')
  assert.equal(view.stop?.kind, 'drop')
  assert.equal(view.stop?.job.id, 'b')
  assert.ok(view.lines.includes('DROP: Drop b'))
  assert.ok(view.lines.includes('Then pickup: Pickup a'))
  assert.ok(view.lines.some(line => line.startsWith('Trip 11 km')))
  assert.ok(view.lines.includes('To next 11 km straight-line'), 'drop b (6.6) to pickup a (6.5) is about 11 km')
  assert.ok(view.lines.includes('Today: 4 delivered, 3 left'))
  assert.ok(view.lines.every(line => [...line].length <= 32), 'every line fits the display')
  const long = nextStopView([job('x', 'claimed', '2026-12-09T09:00:00Z', { pickup: 'A very long pickup address in Lagos Island', drop: 'Another very long drop address' })], 0, short)
  assert.ok(long.lines.every(line => [...line].length <= 32))
  assert.ok(long.lines.includes('Then: last stop') === false, 'a claimed job has a drop after its pickup')
})

test('next stop view with no stops only reports today', () => {
  const view = nextStopView([], 2, short)
  assert.equal(view.stop, undefined)
  assert.deepEqual(view.lines, ['Today: 2 delivered'])
})

test('waking server shows only before the first load, after a short wait, for up to two minutes', () => {
  assert.equal(wakingServer(0, 3_000, false), false)
  assert.equal(wakingServer(0, 10_000, false), true)
  assert.equal(wakingServer(0, 119_000, false), true)
  assert.equal(wakingServer(0, 130_000, false), false, 'after two minutes it says Offline')
  assert.equal(wakingServer(0, 30_000, true), false, 'once loaded a real outage says Offline')
})

test('dayStart accepts a recent client midnight and rejects bad or far-off values', () => {
  const now = Date.parse('2026-12-09T15:00:00Z')
  const midnight = '2026-12-08T23:00:00.000Z'
  assert.equal(dayStart(midnight, now), Date.parse(midnight))
  assert.equal(dayStart('nonsense', now), now - 24 * 3600_000)
  assert.equal(dayStart('2026-12-01T00:00:00Z', now), now - 24 * 3600_000)
  assert.equal(dayStart('2027-01-01T00:00:00Z', now), now - 24 * 3600_000)
  assert.equal(dayStart(null, now), now - 24 * 3600_000)
})

test('/jobs reports deliveredToday for the calling courier only', async () => {
  const jobs = new JobStore()
  const api = createApi({ jobs, publicOrigin: '*', demo: false, sandbox: true })
  const call = (path: string, key: string, post = false) => api(new Request(`http://localhost:8787${path}`, {
    method: post ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    ...(post ? { body: '{"status":"picked_up"}' } : {}),
  }), { ip: '1.2.3.4' })
  const link = async () => await (await api(new Request('http://localhost:8787/couriers/link', { method: 'POST', body: '{}', headers: { 'Content-Type': 'application/json' } }), { ip: '1.2.3.4' })).json() as LinkResponse
  const a = await link()
  const b = await link()
  const start = new Date(Date.now() - 3600_000).toISOString()
  let board = await (await call(`/jobs?since=${encodeURIComponent(start)}`, a.deviceKey)).json() as OpenJobsResponse
  assert.equal(board.deliveredToday, 0)
  const claimed = await (await call(`/jobs/${board.jobs[0].id}/claim`, a.deviceKey, true)).json() as ClaimResponse
  await call(`/jobs/${claimed.job.id}/status`, a.deviceKey, true)
  const done = await api(new Request(`http://localhost:8787/jobs/${claimed.job.id}/status`, {
    method: 'POST', headers: { Authorization: `Bearer ${a.deviceKey}`, 'Content-Type': 'application/json' }, body: '{"status":"delivered"}',
  }), { ip: '1.2.3.4' })
  assert.equal(((await done.json()) as StatusResponse).job.status, 'delivered')
  board = await (await call(`/jobs?since=${encodeURIComponent(start)}`, a.deviceKey)).json() as OpenJobsResponse
  assert.equal(board.deliveredToday, 1)
  const other = await (await call(`/jobs?since=${encodeURIComponent(start)}`, b.deviceKey)).json() as OpenJobsResponse
  assert.equal(other.deliveredToday, 0)
  const later = await (await call(`/jobs?since=${encodeURIComponent(new Date(Date.now() + 5000).toISOString())}`, a.deviceKey)).json() as OpenJobsResponse
  assert.equal(later.deliveredToday, 1, 'a future "since" is rejected and falls back to the last 24 h')
})
