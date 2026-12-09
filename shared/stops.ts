import { distanceLine, straightLineKm, type AssignedJob, type Coordinates } from './jobs.ts'

export interface Stop {
  kind: 'pickup' | 'drop'
  job: AssignedJob
  place: string
  at?: Coordinates
}

/**
 * Remaining stops in the order a courier would ride them, from the jobs they hold:
 * 1. drops of parcels already picked up, oldest pickup first;
 * 2. then, for each claimed job (oldest claim first), its pickup followed by its drop.
 * A drop never comes before its own pickup. The order follows claim and pickup time, not a
 * route optimiser: it is a plain, predictable rule a rider can reason about.
 */
export function buildStops(active: AssignedJob[]): Stop[] {
  const live = active.filter(job => job.status !== 'delivered')
  const drop = (job: AssignedJob): Stop => ({ kind: 'drop', job, place: job.drop, at: job.dropAt })
  const carried = live
    .filter(job => job.status === 'picked_up')
    .sort((a, b) => Date.parse(a.pickedUpAt ?? a.claimedAt) - Date.parse(b.pickedUpAt ?? b.claimedAt))
  const waiting = live
    .filter(job => job.status === 'claimed')
    .sort((a, b) => Date.parse(a.claimedAt) - Date.parse(b.claimedAt))
  return [
    ...carried.map(drop),
    ...waiting.flatMap(job => [{ kind: 'pickup', job, place: job.pickup, at: job.pickupAt } satisfies Stop, drop(job)]),
  ]
}

function formatKm(km: number): string {
  return km < 10 ? km.toFixed(1) : String(Math.round(km))
}

/**
 * Distance for the leg that ends at stops[index]. Between two stops with coordinates it is the
 * straight line from the previous stop. For the first stop there is no rider position, so it shows
 * the job's own trip (pickup to drop), labelled "Trip". Always labelled.
 */
export function legLine(stops: Stop[], index: number): string | undefined {
  const stop = stops[index]
  if (!stop) return undefined
  const previous = stops[index - 1]
  if (previous?.at && stop.at) return `Leg ${formatKm(straightLineKm(previous.at, stop.at))} km straight-line`
  const trip = distanceLine(stop.job)
  return trip ? `Trip ${trip}` : undefined
}

export interface NextStopView {
  title: string
  lines: string[]
  /** The stop the next tap acts on. */
  stop: Stop | undefined
}

/** Plain-text "Next stop" screen. `short` trims one line to the glasses width. */
export function nextStopView(
  active: AssignedJob[],
  deliveredToday: number,
  short: (value: string, limit?: number) => string,
): NextStopView {
  const stops = buildStops(active)
  const stop = stops[0]
  if (!stop) return { title: 'Next stop', lines: [`Today: ${deliveredToday} delivered`], stop: undefined }
  const then = stops[1]
  const leg = legLine(stops, 0)
  return {
    title: `Next stop  1/${stops.length}`,
    stop,
    lines: [
      `${stop.kind === 'pickup' ? 'PICKUP' : 'DROP'}: ${short(stop.place, 22)}`,
      ...(then ? [`Then ${then.kind}: ${short(then.place, 18)}`] : ['Then: last stop']),
      ...(leg ? [short(leg, 30)] : []),
      // Straight line from this stop to the one after it, when both have coordinates.
      ...(then ? [legLine(stops, 1)].flatMap(line => line?.startsWith('Leg ') ? [`To next ${line.slice(4)}`] : []) : []),
      `Pay: ${short(stop.job.pay)}`,
      `Today: ${deliveredToday} delivered, ${stops.length} left`,
    ],
  }
}

/**
 * A free host sleeps when idle and takes up to about a minute to wake. Before the first successful
 * load, a request that has run more than `afterMs` and less than `untilMs` reads as "waking",
 * not "offline". After a successful load this is always false, so a real outage still says offline.
 */
export function wakingServer(startedAt: number, now: number, loaded: boolean, afterMs = 6_000, untilMs = 120_000): boolean {
  const elapsed = now - startedAt
  return !loaded && elapsed >= afterMs && elapsed < untilMs
}
