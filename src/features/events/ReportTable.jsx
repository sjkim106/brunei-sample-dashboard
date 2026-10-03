import React from 'react';

const identity = value => value;
const DISTRICT_LABELS = {
  'Brunei-Muara': '브루네이-무아라', Tutong: '투통', Belait: '벨라잇', Temburong: '템부롱',
};

function reportDate(value, t) {
  return value ? String(value).replace('T', ' ').slice(0, 16) : t('미확인');
}

/** Report records stay separate from the parent event's workflow and status. */
export default function ReportTable({ reports = [], eventId, onOpenReport, onShowMap, onAddReport, bodyOnly = false, t = identity }) {
  const table = <div className="ops-table-wrap dh-report-table overflow-x-auto" data-react-feature="report-table">
      <table className="ops-table w-full min-w-[760px]" aria-label={t('신고 데이터')}>
        <thead><tr>{['신고번호 / 유형', '지역', '신고 / 최근 처리', '담당·출동대', '처리 상태', '조회'].map(label => <th key={label} scope="col">{t(label)}</th>)}</tr></thead>
        <tbody>{reports.length ? reports.map(report => <tr key={report.id}>
          <td><strong>{report.reportNumber ?? t('추가')} · {report.incidentType || t('신고')}</strong><small>{report.id}</small></td>
          <td>{report.placeName || t('지역 미기재')}<small>{t(DISTRICT_LABELS[report.district] || report.district || '미확인')} · {report.mukimName || t('무킴 미확인')}</small></td>
          <td>{reportDate(report.reportedAt, t)}<small>{t('최근 처리')} {reportDate(report.latestProcessedAt || report.completedAt, t)} · BNT</small></td>
          <td>{report.team || t('미기재')}</td>
          <td><span className={`badge ${report.status === '처리 완료' ? 'teal' : 'amber'}`}>{t(report.status || '처리 확인 필요')}</span>{report.processingNote ? <small>{report.processingNote}</small> : null}</td>
          <td><div className="dh-report-row-actions flex flex-wrap gap-2"><button type="button" className="btn small" onClick={() => onOpenReport(report.id)} aria-label={`${t('신고 상세')} · ${report.id}`}>{t('신고 상세')}</button>{report.hasLocation && onShowMap ? <button type="button" className="btn small" onClick={() => onShowMap(report.id)} aria-label={`${t('지도')} · ${report.id}`}>{t('지도')}</button> : null}</div></td>
        </tr>) : <tr><td colSpan={6}><div className="ops-empty">{t('조회 조건에 해당하는 연결 신고가 없습니다.')}</div></td></tr>}</tbody>
      </table>
    </div>;
  if (bodyOnly) return table;
  return <section className="ops-section panel min-w-0">
    <div className="ops-section-head flex flex-wrap gap-3">
      <h2>{t('연결 신고')} {t(`${reports.length}건`)}</h2>
      <div className="flex flex-wrap items-center gap-2"><span className="badge teal">{t('이벤트 하위 신고')}</span>{onAddReport ? <button type="button" className="btn primary small" onClick={() => onAddReport(eventId)}>{t('신고 등록')}</button> : null}</div>
    </div>
    <div className="dh-report-parent">{eventId}<span>{t('이 이벤트에 접수된 신고별 피해·출동·처리 기록')}</span></div>
    {table}
  </section>;
}
