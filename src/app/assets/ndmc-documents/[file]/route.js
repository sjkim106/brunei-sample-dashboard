import { createRuntimeServices } from '../../../../server/runtime-config.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(_request, { params }) {
  const { file } = await params;
  return createRuntimeServices().documentResponse(file);
}

export async function HEAD(_request, { params }) {
  const { file } = await params;
  return createRuntimeServices().documentResponse(file, 'HEAD');
}
