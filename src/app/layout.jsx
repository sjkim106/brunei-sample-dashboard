import '../../assets/vendor/leaflet/leaflet.css';
import '../../styles.css';
import '../../v2.css';
import '../../v2-water.css';
import '../../v2-analysis.css';
import '../../operations.css';
import '../../sample-theme.css';
import '../../sample-theme-domains.css';
import '../../dashboard-overview.css';
import '../../mukim-water.css';
import '../../water-facility-icons.css';
import '../../data-monitoring.css';
import '../../disaster-history-map.css';
import '../../disaster-history.css';
import '../../disaster-photos.css';
import '../../event-reports.css';
import '../../windy-map.css';
import '../../water-layer-legend.css';
import '../../leak-analysis-details.css';
import '../../leak-analysis-layout.css';
import '../../river-sensor-layer.css';
import '../../river-observation.css';
import '../../weather-live.css';
import '../../appearance.css';
import '../styles.css';
import Script from 'next/script';
export const metadata = { title: '브루나이 상황관리', description: '브루나이 재난·수도 상황관리' };
export default function RootLayout({children}) {
  return <html lang="ko" data-app-framework="react" suppressHydrationWarning><head><base href="/" /></head><body>
    <Script id="appearance-boot" strategy="beforeInteractive">{`try { const p=JSON.parse(localStorage.getItem('brunei-display-preferences-v1')||'{}'); document.documentElement.dataset.theme=p.theme==='light'?'light':'dark'; document.documentElement.lang=p.language==='en'?'en':'ko'; } catch {}`}</Script>
    <div id="root" data-react-managed>{children}</div>
  </body></html>;
}
