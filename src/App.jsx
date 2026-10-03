'use client';

import React, { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import L from 'leaflet';
import { createDashboardEngine } from './runtime/generated-engine.js';
import AppShell from './components/AppShell.jsx';
import HtmlView from './components/HtmlView.jsx';
import EventRegister from './features/events/EventRegister.jsx';
import { usePreferences } from './preferences.js';
import { createEventRepository, reportState } from './data/event-repository.js';

export default function App() {
  const engineRef = useRef(null);
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [view, setView] = useState({ route: location.pathname.slice(1) || 'disaster', html: '', revision: 0 });
  const [error, setError] = useState(null);
  const { t, language } = usePreferences();
  useEffect(() => {
    let active = true;
    const engine = createDashboardEngine({ leaflet: L, reportState,
      navigate: target => routerRef.current.push(target, { scroll: false }),
      commit: next => { if (active) flushSync(() => setView(next)); } });
    engine.repository = createEventRepository(engine.readModel);
    engineRef.current = engine;
    engine.initialize().catch(reason => { if (active) setError(reason.message || String(reason)); });
    return () => { active = false; engine.dispose(); engineRef.current = null; };
  }, []);
  useEffect(() => {
    // Let the router commit first; the domain view then mounts its GIS islands.
    let active = true;
    queueMicrotask(() => { if (active) engineRef.current?.syncRoute(); });
    return () => { active = false; };
  }, [pathname, search]);
  useEffect(() => { document.title = `${t(view.title || '재난상황관제')} · Brunei`; }, [view.title, language, t]);
  return <AppShell route={view.route} engine={engineRef.current}>
    {error ? <section role="alert" className="rounded-lg border border-red-400/40 bg-red-500/10 p-6"><h1>{t('화면을 불러오지 못했습니다.')}</h1><p>{error}</p><button type="button" className="btn mt-4" onClick={() => location.reload()}>{t('다시 시도')}</button></section>
      : !view.revision ? <div role="status" className="initial">{t('통합 관제 화면을 준비하고 있습니다.')}</div>
        : ['events', 'disaster-history'].includes(view.route) ? <EventRegister engine={engineRef.current} t={t} HtmlView={HtmlView} />
          : <HtmlView key={`${view.route}:${view.revision}`} html={view.html} engine={engineRef.current} />}
  </AppShell>;
}
