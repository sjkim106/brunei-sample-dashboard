import { createRuntimeServices } from '../../server/runtime-config.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export function GET() {
  return createRuntimeServices().windyResponse();
}

export function HEAD() {
  return createRuntimeServices().windyResponse('HEAD');
}
