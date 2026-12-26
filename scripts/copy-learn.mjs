import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');
const target = resolve(root, '../shovandhara.github.io/learn');

if (!existsSync(dist)) {
  throw new Error('Missing dist/. Run npm run build:learn first.');
}

if (!existsSync(resolve(root, '../shovandhara.github.io'))) {
  throw new Error('Expected the Pages repo at ../shovandhara.github.io');
}

rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
cpSync(dist, target, { recursive: true });

console.log(`Copied ${dist} → ${target}`);
