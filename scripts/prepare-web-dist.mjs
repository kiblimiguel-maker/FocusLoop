import { copyFile, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const dist = join(root, 'dist');

await copyFile(join(root, 'public', '_headers'), join(dist, '_headers'));

// Das Vorschaubild geteilter Links braucht die volle Adresse. Sie kommt aus dem Hosting, nicht aus dem Repo.
const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const siteUrl = process.env.SITE_URL || (vercelHost ? `https://${vercelHost}` : '');
if (siteUrl) {
  const page = join(dist, 'index.html');
  const html = await readFile(page, 'utf8');
  const image = 'property="og:image" content="';
  if (!html.includes(`${image}/`)) throw new Error('og:image fehlt in dist/index.html');
  await writeFile(page, html.replace(`${image}/`, `${image}${new URL('/', siteUrl).href}`));
}
