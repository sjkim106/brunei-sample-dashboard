import React from 'react';

const STATUS_FILTERS = ['전체', '진행', '검토 대기', '종결', '기존 이력'];
const STATUS_COLORS = {
  '접수': 'amber', '대응 중': 'blue', '검토 대기': 'amber',
  '종결 검토': 'teal', '종결': 'gray', '종결 미확인': 'gray',
};
const DISTRICT_LABELS = {
  'Brunei-Muara': '브루네이-무아라', Tutong: '투통', Belait: '벨라잇', Temburong: '템부롱',
};
const RESET_FILTERS = {
  opsDomain: '전체', opsDistrict: '전체', opsMukim: '전체', opsType: '',
  opsWaterZone: '전체', opsStatus: '전체', opsOrigin: '전체', opsQuery: '', opsFrom: '', opsTo: '',
};
const identity = value => value;

function RegisterIcon({ name }) {
  const paths = {
    download: 'M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4',
    plus: 'M12 5v14M5 12h14',
    list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
    pin: 'M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0ZM12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
    reset: 'M3 10a9 9 0 1 1 2 8M3 4v6h6',
  };
  return <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}

function SelectField({ id, label, value, onChange, children, className }) {
  return <label htmlFor={id} className={className}><span>{label}</span><select id={id} value={value} onChange={event => onChange(event.target.value)}>{children}</select></label>;
}

function matchesStatus(row, status) {
  if (status === '전체') return true;
  if (status === '진행') return !row.historical && row.status !== '종결';
  if (status === '기존 이력') return row.historical;
  if (status === '검토 대기') return ['검토 대기', '종결 검토'].includes(row.status);
  return row.status === status;
}

function rowMukimId(row) {
  return row.mukimId || row.raw?.mukimId || '미확인';
}

function dateLabel(value, t) {
  return value ? String(value).replace('T', ' ').slice(0, 16) : t('미확인');
}

/** Native controls and records; the map view keeps the existing GIS lifecycle. */
export default function EventRegister({ engine, t = identity, HtmlView }) {
  const model = engine.getEventRegisterModel();
  const { state, rows = [], allRows = [], districts = [] } = model;
  if ((model.view || state.opsView) === 'map') {
    return <HtmlView html={engine.getEventRegisterHtml()} engine={engine} />;
  }

  const disasterOnly = state.route === 'disaster-history';
  const domain = disasterOnly ? '재난' : state.opsDomain;
  const patch = values => engine.patchState(values);
  const districtLabel = value => t(DISTRICT_LABELS[value] || value);
  const features = (engine.mukims || []).map(feature => feature.properties || feature)
    .filter(feature => state.opsDistrict === '전체' || feature.district_id === state.opsDistrict)
    .sort((left, right) => String(left.name_en).localeCompare(String(right.name_en)));
  const regionRows = allRows.filter(row =>
    (domain === '전체' || row.domain === domain) &&
    (state.opsDistrict === '전체' || (row.districts || []).includes(state.opsDistrict))
  );
  // The engine supplies spatially resolved rows, including boundary matches.
  const scopeRows = model.scopeRows || regionRows.filter(row =>
    state.opsMukim === '전체' || rowMukimId(row) === state.opsMukim
  );
  const activeRows = regionRows.filter(row => !row.historical && row.status !== '종결');
  const mukimCounts = new Map();
  for (const row of activeRows) {
    const id = rowMukimId(row);
    mukimCounts.set(id, (mukimCounts.get(id) || 0) + 1);
  }
  const typeOptions = engine.getTypeOptions(domain).filter(option => option.value !== '');
  const selectedTypeMissing = state.opsType && !typeOptions.some(option => option.value === state.opsType);
  const hasSpecialStatus = ['접수', '미배정'].includes(state.opsStatus);
  const mukimOption = feature => <option key={feature.mukim_id} value={feature.mukim_id}>{feature.name_en} · {t(`${mukimCounts.get(feature.mukim_id) || 0}건`)}</option>;

  return <div className="ops-page min-w-0" data-react-feature="event-register">
    <div className="page-heading flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0"><h1>{t('이벤트 관리')}</h1><p>{t('접수·대응·종결 이력을 같은 이벤트 번호로 관리합니다.')}</p></div>
      <div className="page-actions flex flex-wrap gap-2">
        <button type="button" className="btn" onClick={() => engine.command('ops-export', {})}><RegisterIcon name="download" />{t('목록 내보내기')}</button>
        <button type="button" className="btn primary" onClick={() => engine.command('new-event', {})}><RegisterIcon name="plus" />{t('신규 이벤트 접수')}</button>
      </div>
    </div>
    <nav className="ops-subnav" aria-label={t('이벤트 관리 하위 메뉴')}>
      <a href="/events" className="active" aria-current="page">{t('이벤트 목록')}</a>
      <a href="/tasks">{t('대응 업무')}</a><a href="/insights">{t('이력 조회')}</a>
    </nav>
    <div className="ops-scopebar flex flex-wrap gap-3">
      {disasterOnly ? <strong>{t('재난')} {t('운영')}</strong> : <SelectField id="react-ops-domain" label={t('관리 분야')} value={state.opsDomain} onChange={opsDomain => patch({ opsDomain, opsType: '', ...(opsDomain !== '수도' ? { opsWaterZone: '전체' } : {}) })}>
        {['전체', '재난', '수도'].map(value => <option key={value} value={value}>{t(value)}</option>)}
      </SelectField>}
      <SelectField id="react-ops-district" label={t('행정구')} value={state.opsDistrict} onChange={opsDistrict => patch({ opsDistrict, opsMukim: '전체' })}>
        {['전체', ...districts, '미확인'].map(value => <option key={value} value={value}>{districtLabel(value)}</option>)}
      </SelectField>
      <SelectField id="react-ops-mukim" className="admin-mukim-select" label={<>{t('무킴')} <small>Mukim · {features.length}</small></>} value={state.opsMukim || '전체'} onChange={opsMukim => {
        const feature = features.find(item => item.mukim_id === opsMukim);
        patch({ opsMukim, ...(feature ? { opsDistrict: feature.district_id } : {}) });
      }}>
        <option value="전체">{t('전체 무킴')} · {t(`${activeRows.length}건`)}</option>
        {state.opsDistrict === '전체'
          ? districts.map(district => <optgroup key={district} label={districtLabel(district)}>{features.filter(feature => feature.district_id === district).map(mukimOption)}</optgroup>)
          : features.map(mukimOption)}
        <option value="미확인">{t('무킴 미확인')} · {t(`${mukimCounts.get('미확인') || 0}건`)}</option>
      </SelectField>
      <span className="ops-muted">{t('무킴별 건수는 활성 이벤트 기준 · GIS 대조')}</span>
      {state.opsType ? <span className="ops-inline-filter">{t('유형')}: {t(state.opsType)}</span> : null}
      {state.opsWaterZone && state.opsWaterZone !== '전체' ? <span className="ops-inline-filter">{t('급수자료 구역')}: {state.opsWaterZone}</span> : null}
    </div>
    <div className="ops-register-toolbar flex flex-wrap gap-3">
      <div className="ops-segments flex flex-wrap" aria-label={t('상태')}>
        {STATUS_FILTERS.map(status => <button type="button" key={status} className={`btn ${state.opsStatus === status ? 'active' : ''}`} aria-pressed={state.opsStatus === status} onClick={() => patch({ opsStatus: status })}>{t(status)} <span>{scopeRows.filter(row => matchesStatus(row, status)).length}</span></button>)}
      </div>
      <div className="ops-segments" aria-label={t('조회')}>
        <button type="button" className="btn active" aria-pressed="true" onClick={() => patch({ opsView: 'list' })}><RegisterIcon name="list" />{t('목록')}</button>
        <button type="button" className="btn" aria-pressed="false" onClick={() => patch({ opsView: 'map' })}><RegisterIcon name="pin" />{t('지도')}</button>
      </div>
    </div>
    {hasSpecialStatus ? <div className="ops-inline-note">{t('적용 조건')}: {t(state.opsStatus)} <button type="button" className="btn small ghost" onClick={() => patch({ opsStatus: '전체' })}>{t('전체로 보기')}</button></div> : null}
    <div className="ops-register-filters">
      <SelectField id="react-ops-origin" label={t('기록 구분')} value={state.opsOrigin} onChange={opsOrigin => patch({ opsOrigin })}>
        {['전체', '예시 데이터', '기존 이력'].map(value => <option key={value} value={value}>{t(value)}</option>)}
      </SelectField>
      <SelectField id="react-ops-type" label={t('이벤트 유형')} value={state.opsType} onChange={opsType => patch({ opsType })}>
        <option value="">{t('전체 유형')}</option>
        {typeOptions.map(option => <option key={option.value} value={option.value}>{t(option.label)}</option>)}
        {selectedTypeMissing ? <option value={state.opsType}>{t(state.opsType)}</option> : null}
      </SelectField>
      <label htmlFor="react-ops-from">{t('발생일 시작')}<input type="date" id="react-ops-from" value={state.opsFrom} onChange={event => patch({ opsFrom: event.target.value })} /></label>
      <label htmlFor="react-ops-to">{t('종료')}<input type="date" id="react-ops-to" value={state.opsTo} onChange={event => patch({ opsTo: event.target.value })} /></label>
      <label htmlFor="react-ops-query" className="ops-search">{t('이벤트 검색')}<input type="search" id="react-ops-query" value={state.opsQuery} placeholder={t('이벤트·신고 번호·제목·지역·담당')} onChange={event => patch({ opsQuery: event.target.value })} /></label>
      <button type="button" className="btn small ghost" onClick={() => patch({ ...RESET_FILTERS })}><RegisterIcon name="reset" />{t('초기화')}</button>
    </div>
    {state.opsFrom && state.opsTo && state.opsFrom > state.opsTo ? <div className="ops-inline-note" role="status">{t('시작일이 종료일보다 늦습니다.')}</div> : null}
    <section className="ops-section panel">
      <div className="ops-section-head"><h2>{t('이벤트')} {t(`${rows.length}건`)}</h2><span className="ops-muted">{t('예방계획은 참고자료에서 관리')}</span></div>
      <div className="ops-table-wrap overflow-x-auto">
        <table className="ops-table w-full" aria-label={t('이벤트 목록')}>
          <thead><tr>{['이벤트', '지역·발생일', '상태', '담당·최근 기록'].map(label => <th key={label} scope="col">{t(label)}</th>)}</tr></thead>
          <tbody>{rows.length ? rows.map(row => <tr key={row.id}>
            <td><button type="button" className="ops-case-link text-left" onClick={() => engine.openEvent(row.id)}><span>{row.title}</span><small>{row.id}</small></button><span className="ops-origin"><span className="badge teal">{t(row.domain)}</span> {t(row.type)} · <span className={`badge ${row.historical ? 'gray' : 'amber'}`}>{t(row.historical ? '이관 이력' : '예시 데이터')}</span></span></td>
            <td><strong>{row.area}</strong><small>{row.mukimName || t('무킴 미확인')} · {t(row.raw?.mukimId ? '등록 지역' : 'GIS 대조')}</small><small>{t('발생')} {dateLabel(row.occurredAt, t)}</small></td>
            <td><span className={`badge ${STATUS_COLORS[row.status] || 'gray'}`}>{t(row.status)}</span>{row.historical ? <small>{t('종결일 미확인')}</small> : Number.isFinite(row.completedSteps) ? <small>{row.completedSteps}/5 {t('조치 확인')}</small> : null}</td>
            <td><strong>{['담당 미배정', '이관 기록 · 주관 확인 필요'].includes(row.team) ? t(row.team) : row.team}</strong><small className="ops-last">{row.lastAction || t('접수 내용 확인 대기')}</small></td>
          </tr>) : <tr><td colSpan={4}><div className="ops-empty">{t('조건에 맞는 이벤트가 없습니다. 필터를 변경하거나 이벤트를 접수하세요.')}</div></td></tr>}</tbody>
        </table>
      </div>
    </section>
    <p className="ops-muted ops-footnote">{t('기존 이력도 동일한 이벤트 상세 구조로 관리합니다. 예시 데이터와 이관 이력은 집계·출력에서 구분됩니다.')}</p>
  </div>;
}
