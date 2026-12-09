import type { JobDetails } from '../../shared/jobs.ts'
import { newJob, type JobStore } from './jobs.ts'

/**
 * Review sandbox: a separate, token-less backend that a reviewer or beta tester can try with no
 * Telegram account. Each device links itself as "Reviewer" and the open board never runs dry.
 * index.ts refuses to start it next to a real bot token.
 */
export const sandboxMinOpen = 2

// Example persona: Tunde, a bike courier in Lagos. Addresses are illustrative.
const sampleJobs: JobDetails[] = [
  { pickup: 'Mama Put Kitchen, Yaba', drop: '14 Allen Avenue, Ikeja', pay: '3500 NGN', note: 'Two jollof boxes. Call on arrival.',
    pickupAt: { lat: 6.5158, lng: 3.3711 }, dropAt: { lat: 6.6018, lng: 3.3515 } },
  { pickup: 'Surulere Pharmacy', drop: '7 Admiralty Way, Lekki', pay: '4200 NGN',
    pickupAt: { lat: 6.5004, lng: 3.3569 }, dropAt: { lat: 6.4478, lng: 3.4723 } },
  { pickup: 'Balogun Market stall 22', drop: 'Ikoyi Club gate', pay: '2800 NGN', note: 'Fragile.',
    pickupAt: { lat: 6.4549, lng: 3.3896 }, dropAt: { lat: 6.4541, lng: 3.4316 } },
  { pickup: 'Computer Village, Ikeja', drop: 'Maryland Mall', pay: '2000 NGN',
    pickupAt: { lat: 6.6, lng: 3.3426 }, dropAt: { lat: 6.5722, lng: 3.3677 } },
]

let cursor = 0

/** Tops the open list up to sandboxMinOpen jobs. Returns how many it added. */
export function ensureSandboxJobs(jobs: JobStore): number {
  let added = 0
  while (jobs.listOpen().length < sandboxMinOpen) {
    jobs.add(newJob(sampleJobs[cursor++ % sampleJobs.length]))
    added += 1
  }
  return added
}
