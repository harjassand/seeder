import type { DeviceSyncResponse, LearnerSummary } from './types'

const CONTROL_API_BASE_URL = (
  import.meta.env.VITE_CONTROL_API_BASE_URL ?? '/control-api'
).replace(/\/$/, '')

async function requestJson<T>(path: string, init?: RequestInit) {
  const response = await fetch(`${CONTROL_API_BASE_URL}${path}`, init)

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as
      | { error?: string }
      | null
    throw new Error(body?.error ?? `Request failed with ${response.status}.`)
  }

  return (await response.json()) as T
}

export function syncDevice(deviceId: string) {
  return requestJson<DeviceSyncResponse>(
    `/device/${encodeURIComponent(deviceId)}/sync`,
  )
}

export function pushLearnerSummaries(deviceId: string, summaries: LearnerSummary[]) {
  return requestJson<{ accepted: number; ok: true }>(
    `/device/${encodeURIComponent(deviceId)}/summaries`,
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({ summaries }),
    },
  )
}
