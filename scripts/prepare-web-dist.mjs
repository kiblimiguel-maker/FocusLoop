import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const publicFiles = ['_redirects', '_headers'];

await mkdir(join(root, 'dist'), { recursive: true });

for (const fileName of publicFiles) {
  await copyFile(join(root, 'public', fileName), join(root, 'dist', fileName));
}
