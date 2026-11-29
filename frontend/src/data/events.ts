export const organizerCategories = ['學校', '系學會', '社團'] as const;
export const eventTypes = ['迎新', '宿營', '茶會', '晚會', '競賽', '其他'] as const;
export const registrationStatuses = ['尚未開放', '報名中', '已額滿', '報名截止', '免報名', '已結束', '待確認'] as const;

// Add verified departments here using stable IDs; filters read this list automatically.
// No department names or current activities have been verified for this release.
export const departments: ReadonlyArray<{ id: string; name: string }> = [];
type OrganizerCategory = typeof organizerCategories[number];
export interface CampusEvent {
  /** Unique URL-safe slug, e.g. lowercase letters, digits and hyphens. */
  slug: string;
  name: string;
  /** ISO calendar date: YYYY-MM-DD. */
  date: string;
  location: string;
  organizer: { name: string } & (
    | { category: '系學會'; departmentId: string }
    | { category: Exclude<OrganizerCategory, '系學會'>; departmentId?: never }
  );
  type: typeof eventTypes[number];
  registration: typeof registrationStatuses[number];
  /** Verified organizer-provided HTTPS registration URL; omit if unconfirmed. */
  registrationUrl?: string;
  /** Verified official source attribution; HTTPS without credentials only. */
  sourceUrl?: string;
  description: string;
}
// Publish only confirmed information. Do not substitute demo records for real events.
export const events: readonly CampusEvent[] = [];
export interface EventFilters { organizer: string; department: string; type: string; search?: string }
export function matchesEvent(event: Pick<CampusEvent, 'name' | 'organizer' | 'type'>, filters: EventFilters): boolean {
  return (!filters.organizer || event.organizer.category === filters.organizer)
    && (filters.organizer !== '系學會' || !filters.department || event.organizer.departmentId === filters.department)
    && (!filters.type || event.type === filters.type)
    && (!filters.search?.trim() || event.name.toLocaleLowerCase('zh-TW').includes(filters.search.trim().toLocaleLowerCase('zh-TW')));
}

export function calendarDate(value: string): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value ? value : undefined;
}
export function campusToday(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  return ['year', 'month', 'day'].map(type => parts.find(part => part.type === type)!.value).join('-');
}
type DatedEvent = Pick<CampusEvent, 'date' | 'registration'>;
export function eventEnded(event: DatedEvent, today: string): boolean {
  const date = calendarDate(event.date);
  // No times are supplied: an event remains current for its entire Taipei day.
  return event.registration === '已結束' || (!!date && date < today);
}
export function compareEvents(a: DatedEvent, b: DatedEvent, today: string): number {
  const dateA = calendarDate(a.date), dateB = calendarDate(b.date);
  const rank = (event: DatedEvent, date: string | undefined) => eventEnded(event, today) ? 2 : date ? 0 : 1;
  const rankA = rank(a, dateA), rankB = rank(b, dateB);
  if (rankA !== rankB) return rankA - rankB;
  if (!dateA || !dateB) return dateA ? -1 : dateB ? 1 : 0;
  return rankA === 2 ? dateB.localeCompare(dateA) : dateA.localeCompare(dateB);
}
function registrationLink(value: string | undefined): string | undefined {
  if (!value?.trim()) return undefined;
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : undefined;
  } catch { return undefined; }
}
export function eventPresentation(event: CampusEvent, today: string) {
  const date = calendarDate(event.date);
  const ended = eventEnded(event, today);
  return {
    name: event.name.trim() || '活動名稱待確認', date, dateLabel: date ?? '日期待確認',
    location: event.location.trim() || '地點待確認', organizer: event.organizer.name.trim() || '主辦單位待確認',
    type: event.type || '類型待確認', ended, status: ended ? '已結束' : event.registration || '待確認',
    sourceUrl: registrationLink(event.sourceUrl),
    registrationUrl: !ended && event.registration === '報名中' ? registrationLink(event.registrationUrl) : undefined,
  };
}
export function eventPath(base: string, slug: string): string {
  return `${base.replace(/\/$/, '')}/events/${encodeURIComponent(slug)}/`;
}
