import { cp, mkdir, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { root, writeRuntime } from './build-runtime.mjs';
import { frameSources } from './runtime-manifest.mjs';
export async function prepareProject() {
  await writeRuntime();
  const output = path.join(root, 'public');
  await mkdir(output, { recursive: true });
  // Generated public data never contains original PDFs or local keys.
  const documents = path.join(output, 'assets/ndmc-documents');
  for (const name of await readdir(documents).catch(() => [])) if (name.endsWith('.pdf')) await rm(path.join(documents, name));
  await cp(path.join(root, 'assets'), path.join(output, 'assets'), {recursive: true, filter: source => !source.toLowerCase().endsWith('.pdf') && !path.basename(source).startsWith('.')});
  await Promise.all(frameSources.map(name => cp(path.join(root, name), path.join(output, name))));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await prepareProject();
  console.log('Prepared domain module and public GIS assets.');
}
