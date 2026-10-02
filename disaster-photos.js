'use strict';
let disasterPhotoData = {photos: [], metadata: {}};
let disasterPhotoError = false;
let disasterPhotoViewer = {ids: [], index: 0, reportId: null};

async function loadDisasterPhotos() {
  try {
    const response = await fetch('assets/disaster-photos.json');
    if (!response.ok) throw new Error('Photo manifest '+response.status);
    const data = await response.json();
    if (!Array.isArray(data.photos)) throw new Error('Invalid photo manifest');
    disasterPhotoData = data;
  } catch (error) { disasterPhotoError = true; console.warn('재난 사진 목록 읽기 실패', error); }
}
function disasterPhotosFor(record) {
  if (!record) return [];
  const id = record.id, parent = record.parentId || record.raw?.parentId;
  const order={event:0,group:1,reference:2};
  return disasterPhotoData.photos.filter(p => (p.eventIds || []).includes(id) || (p.groupIds || []).includes(id) || parent && (p.groupIds || []).includes(parent)).sort((a,b)=>order[disasterPhotoKind(a,record)]-order[disasterPhotoKind(b,record)] || a.page-b.page || a.index-b.index);
}
function disasterPhotoKind(photo, record) {
  if (photo.context === 'reference') return 'reference';
  if (photo.context === 'group' || !(photo.eventIds || []).includes(record.id)) return 'group';
  return 'event';
}
function disasterPhotoDate(photo) {
  return photo.capturedAt ? '촬영 '+photo.capturedAt : '촬영일 미확인';
}
function disasterPhotoCard(photo, record) {
  const kind = disasterPhotoKind(photo, record), label = {event:'이력 연결 사진',reference:'과거·관련 참고',group:'장기 사례 참고'}[kind];
  return `<button class="dp-photo-card" data-action="dp-open" data-photo-id="${esc(photo.id)}" data-case-id="${esc(record.id)}" aria-label="${esc(photo.captionKo)} 확대 보기"><span class="dp-photo-image"><img src="${esc(photo.thumbnailSrc)}" alt="${esc(photo.captionKo)}" loading="lazy" decoding="async" data-dp-photo><span class="dp-photo-error">사진을 불러오지 못했습니다.</span><span class="dp-photo-tag ${kind}">${label}</span><span class="dp-photo-zoom">${icon('expand')}</span></span><span class="dp-photo-caption"><strong>${esc(photo.captionKo)}</strong><small>${esc(disasterPhotoDate(photo))} · 원문 ${photo.page}쪽</small></span></button>`;
}
function disasterPhotoPreview(record) {
  const photos = disasterPhotosFor(record);
  if (!photos.length) return '';
  const ordered = [...photos].sort((a,b) => (disasterPhotoKind(a,record)==='event'?0:1)-(disasterPhotoKind(b,record)==='event'?0:1));
  return opsSection('원문 현장 사진', `<div class="dp-photo-grid dp-photo-preview">${ordered.slice(0,3).map(p=>disasterPhotoCard(p,record)).join('')}</div>`, opsButton('사진 '+photos.length+'장 전체 보기','ops-tab','', 'data-tab="photos"'));
}
function disasterPhotoGallery(record) {
  if (disasterPhotoError) return opsSection('현장 사진','<div class="ops-empty">사진 목록을 불러오지 못했습니다. 페이지를 새로고침해 주세요.</div>');
  const photos = disasterPhotosFor(record);
  if (!photos.length) return opsSection('현장 사진','<div class="ops-empty">이 발생 이력에 연결할 수 있는 원문 사진이 없습니다.</div>');
  const sections = [
    ['event','이력에 연결된 사진','원문 제목·사진 설명과 발생 기록을 대조해 연결했습니다. 촬영일이 기재되지 않은 사진은 미확인으로 표시합니다.'],
    ['group','장기 사례 참고 사진','같은 장소의 후속 검토 또는 발생 회차가 명확하지 않은 사진입니다. 선택한 발생일의 사진과 구분합니다.'],
    ['reference','과거·관련 참고 사진','다른 연도 또는 별도 맥락의 참고 사진입니다. 선택한 재난의 피해 사진으로 집계하지 않습니다.'],
  ];
  return `<div class="dp-gallery-note">사진 ${photos.length}장 · 원문 사진 영역 발췌 · 사진 수는 재난 발생 건수와 별도</div>`+sections.map(([kind,title,note])=>{
    const rows=photos.filter(p=>disasterPhotoKind(p,record)===kind);
    return rows.length?opsSection(title,`<p class="dp-section-note">${note}</p><div class="dp-photo-grid">${rows.map(p=>disasterPhotoCard(p,record)).join('')}</div>`,badge(rows.length+'장',kind==='event'?'teal':'amber')):'';
  }).join('');
}
function showDisasterPhoto(id, caseId, reportId = null) {
  const record=opsGet(caseId);
  const photos=reportId?disasterPhotoData.photos.filter(p=>(p.reportIds||[]).includes(reportId)):disasterPhotosFor(record);
  const index=photos.findIndex(p=>p.id===id);
  if (index<0) return;
  disasterPhotoViewer={ids:photos.map(p=>p.id),index,reportId};
  renderDisasterPhotoViewer();
}
function renderDisasterPhotoViewer() {
  const {ids,index,reportId}=disasterPhotoViewer;
  const photo=disasterPhotoData.photos.find(p=>p.id===ids[index]);
  if (!photo) return;
  const source=disasterHistoryData.metadata.sources.find(s=>s.id===photo.sourceId);
  const context={event:'이력 연결 사진',group:'장기 사례 참고 사진',reference:'과거·관련 참고 사진'}[photo.context]||'참고 사진';
  const pageNumbers=[...new Set([photo.page,...(photo.sourcePages||[])])];
  const nav=(step,label,disabled)=>`<button class="btn small" data-action="dp-step" data-step="${step}" ${disabled?'disabled':''}>${label}</button>`;
  modal('현장 사진',`<figure class="dp-viewer"><div class="dp-photo-image"><img src="${esc(photo.src)}" alt="${esc(photo.captionKo)}" data-dp-photo><span class="dp-photo-error">사진을 불러오지 못했습니다. 아래 원문 보기로 확인해 주세요.</span></div><figcaption><div class="dp-viewer-heading">${badge(context,photo.context==='event'?'teal':'amber')}<span>${index+1} / ${ids.length}</span></div><h3>${esc(photo.captionKo)}</h3><dl><div><dt>장소</dt><dd>${esc(photo.locationName||'원문 특정 장소 미기재')}</dd></div><div><dt>촬영일</dt><dd>${esc(photo.capturedAt||'미확인')}</dd></div>${photo.captionDate&&!photo.capturedAt?`<div><dt>원문 설명 시기</dt><dd>${esc(photo.captionDate)}<br><small>${esc(photo.dateBasis||'발생·작업 시기이며 촬영일과 구분')}</small></dd></div>`:''}<div><dt>연결 근거</dt><dd>${esc(photo.relationshipNote||'원문 보고서의 현장 사진')}</dd></div><div><dt>출처</dt><dd>${esc(source?.title||photo.sourceId)} · ${pageNumbers.join('·')}쪽</dd></div></dl><div class="dp-source-links">${pageNumbers.map(page=>historicSourceLinkV2(photo,page,'원문 '+page+'쪽')).join('')}</div></figcaption></figure>`,`${nav(-1,'← 이전',index===0)}${nav(1,'다음 →',index===ids.length-1)}${reportId?`<button class="btn" data-action="dp-report-back" data-report-id="${esc(reportId)}">신고 정보로</button>`:''}${button('닫기','close-modal')}`,true);
  document.getElementById('dialog').classList.add('dp-viewer-dialog');
}
function handleDisasterPhotos(action,el) {
  if(action==='dp-open'){showDisasterPhoto(el.dataset.photoId,el.dataset.caseId,el.dataset.reportId||null);return true;}
  if(action==='dp-step'){
    disasterPhotoViewer.index=Math.max(0,Math.min(disasterPhotoViewer.ids.length-1,disasterPhotoViewer.index+Number(el.dataset.step)));
    renderDisasterPhotoViewer();
    document.querySelector('#dialog [data-action="dp-step"]:not([disabled])')?.focus();
    return true;
  }
  if(action==='dp-report-back'){dhReportDetail(el.dataset.reportId);return true;}
  return false;
}
document.addEventListener('keydown',event=>{
  const dialog=document.getElementById('dialog');
  if(!dialog?.open||!dialog.classList.contains('dp-viewer-dialog')||!['ArrowLeft','ArrowRight'].includes(event.key))return;
  event.preventDefault();handleDisasterPhotos('dp-step',{dataset:{step:event.key==='ArrowLeft'?-1:1}});
});
document.addEventListener('error',event=>{
  if(event.target instanceof HTMLImageElement&&event.target.hasAttribute('data-dp-photo'))event.target.closest('.dp-photo-image')?.classList.add('has-error');
},true);
