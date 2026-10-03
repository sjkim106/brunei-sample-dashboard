'use client';
import dynamic from 'next/dynamic';
// Leaflet and the existing SDKs require document/window during module evaluation.
const Dashboard = dynamic(() => import('../App.jsx'), {
  ssr: false,
  loading: () => <div className="initial" role="status">관제 화면을 준비하고 있습니다.</div>,
});
export default function DashboardClient() { return <Dashboard />; }
