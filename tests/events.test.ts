import assert from 'node:assert/strict';
import { test } from 'node:test';
import { events, matchesEvent, eventPath, calendarDate, campusToday, compareEvents, eventPresentation, type CampusEvent } from '../frontend/src/data/events.ts';

// Synthetic records used only by tests; never published as campus activities.
const fixture: CampusEvent = { slug: 'test-only', name: '測試活動', date: '2026-10-25', location: '測試地點', organizer: { category: '系學會', name: '測試主辦', departmentId: 'test-dept' }, type: '茶會', registration: '尚未開放', description: '測試內容' };
test('production event list contains no invented activities', () => assert.deepEqual(events, []));
test('event filters combine organizer, department and type', () => {
  assert.equal(matchesEvent(fixture, { organizer: '系學會', department: 'test-dept', type: '茶會' }), true);
  assert.equal(matchesEvent(fixture, { organizer: '學校', department: '', type: '' }), false);
  assert.equal(matchesEvent(fixture, { organizer: '系學會', department: 'another', type: '' }), false);
  assert.equal(matchesEvent(fixture, { organizer: '', department: '', type: '晚會' }), false);
  assert.equal(matchesEvent(fixture, { organizer: '', department: 'stale', type: '' }), true);
});
test('detail URLs preserve base path and encode a single segment', () => {
  assert.equal(eventPath('/aeust-life/', 'test-only'), '/aeust-life/events/test-only/');
  assert.equal(eventPath('/aeust-life', '<test>'), '/aeust-life/events/%3Ctest%3E/');
});

test('event name search combines with existing filters without matching other metadata', () => {
  const event = { ...fixture, name: 'AEUST 校園茶會' };
  assert.equal(matchesEvent(event, { organizer: '系學會', department: 'test-dept', type: '茶會', search: ' aeust ' }), true);
  assert.equal(matchesEvent(event, { organizer: '學校', department: '', type: '', search: '茶會' }), false);
  assert.equal(matchesEvent(event, { organizer: '', department: '', type: '', search: '測試主辦' }), false);
  assert.equal(matchesEvent(event, { organizer: '', department: '', type: '', search: '不存在' }), false);
});

test('strict calendar dates reject rollover and use Taipei midnight', () => {
  for (const date of ['', '2026-2-01', '2026-02-29', '2026-04-31', '2026-13-01', '2026-10-26T00:00:00Z']) assert.equal(calendarDate(date), undefined);
  assert.equal(calendarDate('2028-02-29'), '2028-02-29');
  assert.equal(campusToday(new Date('2026-10-25T15:59:59Z')), '2026-10-25');
  assert.equal(campusToday(new Date('2026-10-25T16:00:00Z')), '2026-10-26');
});

test('sorts upcoming first, unknown dates next, ended last without mutating source', () => {
  const source = [
    { ...fixture, slug: 'old', date: '2026-10-01' },
    { ...fixture, slug: 'later', date: '2026-11-01' },
    { ...fixture, slug: 'unknown', date: '2026-02-30' },
    { ...fixture, slug: 'today', date: '2026-10-26' },
    { ...fixture, slug: 'yesterday', date: '2026-10-25' },
    { ...fixture, slug: 'explicit-ended', date: '2026-11-02', registration: '已結束' as const },
  ];
  const sorted = [...source].sort((a, b) => compareEvents(a, b, '2026-10-26'));
  assert.deepEqual(sorted.map(e => e.slug), ['today', 'later', 'unknown', 'explicit-ended', 'yesterday', 'old']);
  assert.equal(source[0]!.slug, 'old');
  assert.equal(compareEvents(fixture, fixture, '2026-10-26'), 0);
});

test('card presentation safely handles missing fields and unsafe registration links', () => {
  const event = { ...fixture, date: '2026-10-26', registration: '報名中' as const, registrationUrl: 'https://example.invalid/register' };
  assert.equal(eventPresentation(event, '2026-10-26').registrationUrl, event.registrationUrl);
  for (const registrationUrl of ['', 'javascript:alert(1)', 'data:text/html,test', '//example.invalid', 'http://example.invalid', 'https://user:secret@example.invalid']) {
    assert.equal(eventPresentation({ ...event, registrationUrl }, '2026-10-26').registrationUrl, undefined);
  }
  assert.equal(eventPresentation(event, '2026-10-27').status, '已結束');
  assert.equal(eventPresentation(event, '2026-10-27').registrationUrl, undefined);
  assert.equal(eventPresentation({ ...event, registration: '已額滿' }, '2026-10-26').registrationUrl, undefined);
  const missing = eventPresentation({ ...fixture, name: '', date: '', location: '', organizer: { category: '學校', name: '' } }, '2026-10-26');
  assert.equal(missing.name, '活動名稱待確認');
  assert.equal(missing.dateLabel, '日期待確認');
  assert.equal(missing.location, '地點待確認');
  assert.equal(missing.organizer, '主辦單位待確認');
  assert.equal(missing.date, undefined);
});

test('source attribution only exposes credential-free HTTPS URLs', () => {
  const base = { name: '測試來源', date: '2026-12-01', location: '測試地點', organizer: { name: '測試單位', category: '學校' as const }, type: '其他' as const, registration: '待確認' as const, description: '隔離測試', slug: 'test-source' };
  assert.equal(eventPresentation({ ...base, sourceUrl: 'https://example.invalid/source' }, '2026-11-30').sourceUrl, 'https://example.invalid/source');
  for (const sourceUrl of ['javascript:alert(1)', 'http://example.invalid', 'https://user:password@example.invalid', 'not a URL']) assert.equal(eventPresentation({ ...base, sourceUrl }, '2026-11-30').sourceUrl, undefined);
});