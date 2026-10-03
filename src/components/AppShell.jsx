import React from 'react';
import Icon from './Icon.jsx';
import { usePreferences } from '../preferences.js';

const navigation = [
  ['관제 대시보드', [['disaster', '재난상황관제', 'alert', ['disaster', 'overview']], ['water', '수도관제', 'water', ['water', 'water-analysis', 'water-assets']]]],
  ['공통 업무', [['events', '이벤트 관리', 'list', ['events', 'incident', 'tasks', 'insights', 'sop', 'disaster-history']], ['weather', '관측 정보', 'chart', ['weather', 'river', 'history', 'data']]]],
  ['보조 메뉴', [['plans', '참고자료', 'database', ['plans']]]],
];
export default function AppShell({ route, engine, children }) {
  const { language, theme, set, t } = usePreferences();
  return <>
    <a className="skip-link" href="#content">{t('본문으로 이동')}</a>
    <aside className="sidebar" id="sidebar">
      <a className="brand" href="/disaster" aria-label={t('재난상황관제')}>
        <div className="brand-mark"><i /><i /><i /></div><div><strong>{t('브루나이 상황관리')}</strong><small>DISASTER &amp; WATER</small></div>
      </a>
      <nav aria-label={t('주요 메뉴')}>{navigation.map(([label, links]) => <div className="nav-group" key={label}>
        <div className="nav-label">{t(label)}</div>{links.map(([url, text, symbol, active]) => <a key={url} href={`/${url}`}
          className={`nav-link ${active.includes(route) ? 'active' : ''}`} aria-current={active.includes(route) ? 'page' : undefined} title={t(text)}>
          <Icon name={symbol} /><span>{t(text)}</span>
        </a>)}
      </div>)}</nav>
      <div className="nav-bottom"><b>{t('브루나이 · 수도 · 재난')}</b><br />{t('통합 관제센터')}</div>
    </aside>
    <div className="workspace">
      <header className="topbar" id="topbar">
        <div className="top-left min-w-0">
          <button className="icon-button menu-toggle" type="button" aria-label={t('메뉴 열기')} onClick={() => document.getElementById('sidebar').classList.toggle('open')}>☰</button>
          <span className="topbar-title truncate">{t('재난·수도 상황관리')}</span>
        </div>
        <div className="top-right">
          <div className="display-preferences">
            <div className="preference-language" role="group" aria-label="Language / 언어">
              <button className="preference-button" type="button" aria-pressed={language === 'ko'} aria-label="한국어" onClick={() => set({ language: 'ko' })}>한</button>
              <button className="preference-button" type="button" aria-pressed={language === 'en'} aria-label="English" onClick={() => set({ language: 'en' })}>EN</button>
            </div>
            <button className="preference-button theme-toggle" type="button" aria-label={language === 'en' ? `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme` : `${theme === 'dark' ? '화이트' : '블랙'} 테마로 변경`}
              onClick={() => set({ theme: theme === 'dark' ? 'light' : 'dark' })}>
              <span aria-hidden="true">{theme === 'dark' ? '☾' : '☀'}</span><span>{language === 'en' ? (theme === 'dark' ? 'Dark' : 'Light') : (theme === 'dark' ? '다크' : '라이트')}</span>
            </button>
          </div>
          <form className="global-search" id="react-global-search" onSubmit={event => {
            event.preventDefault();
            engine?.patchState({ opsQuery: String(new FormData(event.currentTarget).get('q') || ''), opsStatus: '전체', opsDomain: '전체', opsDistrict: '전체', opsMukim: '전체', opsWaterZone: '전체', opsType: '', opsOrigin: '전체', opsFrom: '', opsTo: '' });
            engine?.navigate('events');
          }}><input name="q" aria-label={t('이벤트 통합 검색')} placeholder={t('이벤트 번호·지역 검색')} /><kbd>↵</kbd></form>
          <button className="icon-button" type="button" aria-label={t('시안 안내')} onClick={() => engine?.command('help')}><Icon name="help" /></button>
          <button className="icon-button" type="button" aria-label={t('업무 알림')} onClick={() => engine?.command('notifications')}><Icon name="bell" /></button>
          <span className="avatar">{language === 'en' ? 'Ops' : '관제'}</span>
        </div>
      </header>
      <main id="content" tabIndex={-1}>{children}</main>
    </div>
    <dialog id="dialog" aria-labelledby="dialog-title" data-imperative="dialog" />
    <div id="toast" role="status" aria-live="polite" data-imperative="toast" />
  </>;
}
