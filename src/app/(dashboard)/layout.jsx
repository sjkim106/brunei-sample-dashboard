import { Suspense } from 'react';
import DashboardClient from '../../components/DashboardClient.jsx';
export default function DashboardLayout({ children }) {
  return <><Suspense fallback={<div className="initial">관제 화면을 준비하고 있습니다.</div>}><DashboardClient /></Suspense>{children}</>;
}
