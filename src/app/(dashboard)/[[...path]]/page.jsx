import { notFound } from 'next/navigation';
import { appRouteNames } from '../../../routes.js';
export function generateStaticParams() { return [{ path: [] }, ...appRouteNames.map(route => ({ path: [route] }))]; }
export const dynamicParams = false;
export default async function DashboardPage({ params }) {
  const { path = [] } = await params;
  if (path.length > 1 || (path.length === 1 && !appRouteNames.includes(path[0]))) notFound();
  return null;
}
