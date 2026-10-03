/** Read-only bridge from existing records to implementation DTOs. No storage rewrite. */
const statuses = { '접수': 'received', '대응 중': 'responding', '검토 대기': 'review_pending', '종결 검토': 'closure_pending', '종결': 'closed', '종결 미확인': 'unknown' };
const reportStatuses = { '접수': 'received', '대응 중': 'responding', '처리 완료': 'completed', '처리 확인 필요': 'unknown' };

export function recordedTime(value, endValue = null) {
  const rawText = value == null ? null : String(value);
  const precision = !rawText ? 'unknown' : /^\d{4}$/.test(rawText) ? 'year' : /^\d{4}-\d{2}$/.test(rawText) ? 'month' : /^\d{4}-\d{2}-\d{2}$/.test(rawText) ? 'day' : /T\d{2}:\d{2}/.test(rawText) ? 'minute' : 'unknown';
  // Do not manufacture a day, UTC offset, or closure time from a report period.
  return { rawText, rawEndText: endValue || null, precision, timeZone: 'Asia/Brunei', instant: precision === 'minute' && /(?:Z|[+-]\d{2}:\d{2})$/.test(rawText) ? rawText : null };
}

export function reportState(report, updates = []) {
  // Append order is the accepted revision order, not the backdated activity time.
  const latest = updates.filter(update => update.reportId === report.id).at(-1);
  const status = latest?.status || (report.completedAt ? '처리 완료' : report.outcomeCode === 'pending' ? '접수' : '처리 확인 필요');
  return { status, processingStatus: reportStatuses[status] || 'unknown', team: latest?.team || report.dispatchUnits?.join(' · ') || '',
    latestProcessedAt: latest?.at || report.completedAt || null, processingNote: latest?.outcome || '' };
}

/** publicId is stable. Database UUID/version remain null until a server issues them. */
export function createEventRepository(read) {
  return {
    snapshot() {
      const source = read();
      const events = source.events.map(event => ({
        databaseId: null, publicId: event.id, version: null, title: event.title,
        domain: event.domain === '수도' ? 'water' : 'disaster', typeCode: event.hazardCode || null,
        status: statuses[event.status] || 'unknown',
        origin: event.historical ? 'historical_import' : event.raw?.origin || 'manual',
        dataMode: event.historical ? 'operational' : event.raw?.dataMode || 'example',
        occurrenceTime: recordedTime(event.occurredAt, event.coveredUntil),
        districts: [...(event.districts || [])], sourcePublicId: event.raw?.sourceId || null,
        sourcePages: [...(event.raw?.sourcePages || [])],
      }));
      const ids = new Set(events.map(event => event.publicId));
      const reports = source.reports.map(report => {
        if (!ids.has(report.eventId)) throw new Error(`신고의 부모 이벤트가 없습니다: ${report.id}`);
        const current = reportState(report, source.reportUpdates);
        return { databaseId: null, publicId: report.id, eventPublicId: report.eventId, version: null,
          processingStatus: current.processingStatus, placeName: report.placeName,
          district: report.district || null, mukimId: report.mukimId || null,
          reportedTime: recordedTime(report.reportedAt), completedTime: recordedTime(report.completedAt),
          sourcePublicId: report.sourceId || null, sourcePage: report.sourcePage || null,
          sourceOutcome: report.outcome || null,
          updates: (source.reportUpdates || []).filter(update => update.reportId === report.id),
        };
      });
      return structuredClone({ events, reports });
    },
  };
}
