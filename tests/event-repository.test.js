import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEventRepository, recordedTime, reportState } from '../src/data/event-repository.js';
const history = JSON.parse(readFileSync(new URL('../assets/disaster-history.json', import.meta.url)));
const events = history.events.map(raw => ({ id: raw.id, title: raw.title, historical: true, status: '종결 미확인', domain: '재난', occurredAt: raw.dateStart, coveredUntil: raw.dateEnd, districts: raw.districts, raw }));
const read = () => ({ events, reports: history.reports, reportUpdates: [] });
test('migration projection preserves parent counts, immutable IDs and unknown closure', () => {
  const data = createEventRepository(read).snapshot();
  assert.equal(data.events.length, 17); assert.equal(data.reports.length, 82);
  assert.equal(new Set(data.reports.map(report => report.eventPublicId)).size, 1);
  assert.ok(data.events.every(event => event.status === 'unknown' && event.databaseId === null && event.version === null));
  assert.ok(data.reports.every(report => data.events.some(event => event.publicId === report.eventPublicId)));
  assert.ok(data.reports.some(report => report.processingStatus === 'completed'));
  data.events[0].title = 'changed'; assert.notEqual(createEventRepository(read).snapshot().events[0].title, 'changed');
});
test('month/year dates do not gain fabricated days or timezones', () => {
  assert.equal(recordedTime('2024-07').precision, 'month'); assert.equal(recordedTime('2024-07').instant, null);
  assert.equal(recordedTime('2024').precision, 'year'); assert.equal(recordedTime(null).precision, 'unknown');
  assert.equal(recordedTime('2024-08-30T10:06').instant, null);
  assert.equal(recordedTime('2024-08-30T10:06+08:00').instant, '2024-08-30T10:06+08:00');
});
test('latest accepted processing record supersedes team and status without rewriting source', () => {
  const report = history.reports[0], original = JSON.stringify(report);
  const row = reportState(report, [{reportId: report.id, status: '대응 중', team: '담당팀', at: '2026-10-03T09:00+08:00', outcome: '추가 점검'}]);
  assert.equal(row.processingStatus, 'responding'); assert.equal(row.team, '담당팀'); assert.equal(row.processingNote, '추가 점검');
  assert.equal(JSON.stringify(report), original);
});
test('orphan reports cannot be silently imported', () => {
  assert.throws(() => createEventRepository(() => ({events: [], reports: history.reports, reportUpdates: []})).snapshot(), /부모 이벤트/);
});
