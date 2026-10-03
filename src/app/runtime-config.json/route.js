import { createRuntimeServices } from '../../server/runtime-config.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export function GET() {
  return createRuntimeServices().runtimeResponse();
}

export function HEAD() {
  return createRuntimeServices().runtimeResponse('HEAD');
}
