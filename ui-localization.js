/* Presentation only: original records, route IDs and form values stay canonical. */
(() => {
  'use strict';
  const preferences = window.BruneiPreferences;
  const dictionary = window.BRUNEI_UI_TRANSLATIONS || {};
  const sourceTexts = new WeakMap(), sourceAttributes = new WeakMap();
  const attributes = ['title', 'aria-label', 'placeholder', 'alt', 'label'];
  const excluded = 'script,style,code,pre,[contenteditable="true"],[translate="no"],[data-no-translate]';
  const reactOwned = element => element.closest('[data-react-managed]') && !element.closest('[data-imperative]');
  // Single-character weather/direction labels are exact matches only.
  const phrases = Object.keys(dictionary).filter(value => value.length > 1).sort((a, b) => b.length - a.length);
  const pattern = phrases.length ? new RegExp(phrases.map(value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g') : null;
  function translate(source) {
    if (preferences.get().language !== 'en' || !source || !/[가-힣]/.test(source)) return source;
    const trimmed = source.trim();
    if (Object.hasOwn(dictionary, trimmed)) return source.replace(trimmed, dictionary[trimmed]);
    const units = { '건': '', '개': '', '장': 'photos', '쪽': 'page' };
    if (Object.hasOwn(units, trimmed)) return source.replace(trimmed, units[trimmed]);
    const templates = [
      [/^선택\s+(\d+)개?\s*지점 평균\s*·\s*(\d+)분 간격$/, 'Mean across $1 selected sites · every $2 minutes'],
      [/^(\d+)개?\s*하천\s*·\s*(\d+)개?\s*지점$/, '$1 rivers · $2 sites'],
      [/^현재 (\d+) \/ 전체 (\d+)건$/, 'Showing $1 of $2'],
      [/^조회 조건에 해당하는 신고 \/ 전체 (\d+)건$/, 'Matching reports / $1 total'],
      [/^같은 (?:위치|장소)의 (\d+)차 발생/, 'Occurrence $1 at the same location'],
      [/^(\d{4})~(\d{4})년 제공 자료 · 재난 발생별 이벤트와 연결 신고$/, 'Source records from $1–$2 · Disaster events and linked reports'],
      [/^시간별 기온 · 섭씨 (-?\d+(?:\.\d+)?)도에서 (-?\d+(?:\.\d+)?)도 범위$/, 'Hourly temperature · Range: $1°C to $2°C'],
    ];
    const template = templates.find(([regex]) => regex.test(trimmed));
    const templated = template ? source.replace(trimmed, trimmed.replace(template[0], template[1])) : source;
    const dates = templated
      .replace(/(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일/g, (_, year, month, day) => `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`)
      .replace(/(\d{4})년\s*(\d{1,2})(?:[~–](\d{1,2}))?월/g, (_, year, month, end) => `${year}-${month.padStart(2, '0')}${end ? '–' + end.padStart(2, '0') : ''}`)
      .replace(/(\d{4})년/g, '$1')
      .replace(/(\d+)\s*분 간격/g, 'every $1 minutes')
      .replace(/(\d+)\s*분마다 갱신/g, 'refreshes every $1 minutes')
      .replace(/(\d+)개?\s*지점/g, '$1 sites')
      .replace(/(\d+)\s*곳/g, '$1 locations')
      .replace(/(\d+)\s*단계/g, 'level $1');
    return (pattern ? dates.replace(pattern, match => dictionary[match]) : dates)
      .replace(/(\d[\d,.]*)\s*건/g, '$1 records').replace(/(\d[\d,.]*)\s*개/g, '$1')
      .replace(/(\d[\d,.]*)\s*명/g, '$1 people').replace(/(\d[\d,.]*)\s*회/g, '$1 times')
      .replace(/(\d+)\s*쪽/g, 'p. $1').replace(/(\d+)\s*장/g, '$1 photos')
      .replace(/(\d+)\s*단계/g, 'level $1')
      .replace(/\b1 records\b/g, '1 record')
      .replace(/Photos (\d+) photos/g, 'Photos $1');
  }
  function translateText(node) {
    if (!node.parentElement || reactOwned(node.parentElement) || node.parentElement.closest(excluded + ',textarea')) return;
    const previous = sourceTexts.get(node);
    const source = previous && node.nodeValue === previous.rendered ? previous.source : node.nodeValue;
    const english = preferences.get().language === 'en';
    const rendered = source.trim() === '관제' && node.parentElement.classList.contains('avatar')
      ? (english ? 'Ops' : source)
      : source.trim() === '동' && node.parentElement.tagName === 'SMALL'
        ? (english ? 'buildings' : source) : translate(source);
    sourceTexts.set(node, { source, rendered });
    if (node.nodeValue !== rendered) {
      // Implicit option values must remain unchanged when their labels change.
      const option = node.parentElement.closest('option');
      if (option && !option.hasAttribute('value')) option.setAttribute('value', option.value);
      node.nodeValue = rendered;
    }
  }
  function translateAttributes(element) {
    if (reactOwned(element) || element.closest(excluded)) return;
    let sources = sourceAttributes.get(element);
    if (!sources) sourceAttributes.set(element, sources = {});
    for (const name of attributes) {
      if (!element.hasAttribute(name)) { delete sources[name]; continue; }
      const value = element.getAttribute(name), previous = sources[name];
      const source = previous && value === previous.rendered ? previous.source : value;
      const rendered = translate(source);
      sources[name] = { source, rendered };
      if (value !== rendered) element.setAttribute(name, rendered);
    }
  }
  function apply(root = document.body) {
    if (!root) return;
    if (root.nodeType === Node.TEXT_NODE) return translateText(root);
    if (root.nodeType !== Node.ELEMENT_NODE || root.closest(excluded)) return;
    translateAttributes(root);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: node => node.nodeType === Node.ELEMENT_NODE && node.matches(excluded) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
    });
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node.nodeType === Node.TEXT_NODE) translateText(node); else translateAttributes(node);
    }
  }
  const sun = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/></svg>';
  const moon = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M20.5 14.2A8.7 8.7 0 0 1 9.8 3.5 8.8 8.8 0 1 0 20.5 14.2Z"/></svg>';
  function updateControls() {
    if (document.documentElement.dataset.appFramework === 'react') return;
    const { language, theme } = preferences.get();
    document.querySelectorAll('[data-language]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.language === language)));
    const toggle = document.getElementById('theme-toggle');
    if (toggle) {
      toggle.innerHTML = (theme === 'dark' ? moon : sun) + `<span>${language === 'en' ? (theme === 'dark' ? 'Dark' : 'Light') : (theme === 'dark' ? '다크' : '라이트')}</span>`;
      toggle.setAttribute('aria-label', language === 'en' ? `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme` : `${theme === 'dark' ? '화이트' : '블랙'} 테마로 변경`);
      toggle.title = toggle.getAttribute('aria-label');
    }
  }
  function mountControls() {
    if (document.documentElement.dataset.appFramework === 'react') return;
    const top = document.querySelector('#topbar .top-right');
    if (!top || top.querySelector('.display-preferences')) return;
    const group = document.createElement('div');
    group.className = 'display-preferences';
    group.innerHTML = '<div class="preference-language" role="group" aria-label="Language / 언어" translate="no"><button type="button" class="preference-button" data-language="ko" lang="ko" aria-label="한국어">한</button><button type="button" class="preference-button" data-language="en" lang="en" aria-label="English">EN</button></div><button type="button" class="preference-button theme-toggle" id="theme-toggle" translate="no"></button>';
    top.prepend(group);
    updateControls();
  }
  if (typeof appShell === 'function') {
    const original = appShell;
    appShell = function () { original(); mountControls(); };
  }
  document.addEventListener('click', event => {
    const button = event.target.closest('.display-preferences button');
    if (!button || reactOwned(button)) return;
    if (button.dataset.language) preferences.set({ language: button.dataset.language });
    else if (button.id === 'theme-toggle') preferences.set({ theme: preferences.get().theme === 'dark' ? 'light' : 'dark' });
  });
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.target === document.documentElement) {
        // Windy's late initialization may reset the frame language to the browser locale.
        if (document.documentElement.lang !== preferences.get().language) document.documentElement.lang = preferences.get().language;
      }
      else if (record.type === 'characterData') translateText(record.target);
      else if (record.type === 'attributes') translateAttributes(record.target);
      else for (const node of record.addedNodes) apply(node);
    }
  });
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: attributes });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  const title = document.querySelector('title');
  if (title) observer.observe(title, { subtree: true, childList: true, characterData: true });
  addEventListener('brunei-preferences-change', () => { updateControls(); apply(); apply(title); });
  window.BruneiUI = { translate, apply };
  mountControls(); apply(); apply(title);
})();
