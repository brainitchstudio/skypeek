export const TELEMETRY_CONSENT_KEY = 'sky-peek-anonymous-usage-v1';

export const EVENT_DETAILS = {
  app_opened: [''],
  screen_viewed: ['today', 'hourly', 'days', 'radar', 'alerts', 'alertDetail', 'santa', 'guide', 'settings'],
  feature_available: ['weekend_planner', 'ten_day', 'spotcheck'],
  feature_used: ['weekend_planner', 'ten_day', 'hour_selected', 'day_expanded', 'spotcheck'],
  tour_finished: ['completed', 'skipped'],
} as const;

export type EventName = keyof typeof EVENT_DETAILS;
export type TelemetryEvent = { name: EventName; detail: string };
export type SubmittedEvent = TelemetryEvent & { id: string };
export type TelemetryBatch = { session: string; version: string; events: SubmittedEvent[] };

const hexId = /^[a-f0-9]{32}$/;
const version = /^\d{1,4}\.\d{1,4}\.\d{1,4}(?:-[a-z0-9.]{1,12})?$/;

export function validEvent(name: unknown, detail: unknown): name is EventName {
  return typeof name === 'string' && Object.hasOwn(EVENT_DETAILS, name)
    && typeof detail === 'string' && (EVENT_DETAILS[name as EventName] as readonly string[]).includes(detail);
}

export function parseTelemetryBatch(value: unknown): TelemetryBatch | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const batch = value as Record<string, unknown>;
  if (Object.keys(batch).sort().join(',') !== 'events,session,version'
    || typeof batch.session !== 'string' || !hexId.test(batch.session)
    || typeof batch.version !== 'string' || !version.test(batch.version)
    || !Array.isArray(batch.events) || batch.events.length < 1 || batch.events.length > 20) return null;
  const ids = new Set<string>();
  for (const event of batch.events) {
    if (!event || typeof event !== 'object' || Array.isArray(event)) return null;
    const item = event as Record<string, unknown>;
    if (Object.keys(item).sort().join(',') !== 'detail,id,name'
      || typeof item.id !== 'string' || !hexId.test(item.id)
      || !validEvent(item.name, item.detail) || ids.has(item.id)) return null;
    ids.add(item.id);
  }
  return batch as TelemetryBatch;
}
