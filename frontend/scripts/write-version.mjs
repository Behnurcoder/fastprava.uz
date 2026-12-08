// Writes dist/version.json from src/version.ts after every production build.
// Installed apps (PWA/APK) poll this file to learn that a new release exists.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = readFileSync(join(root, 'src', 'version.ts'), 'utf8');
const match = source.match(/APP_VERSION\s*=\s*'([^']+)'/);
if (!match) {
  console.error('APP_VERSION not found in src/version.ts');
  process.exit(1);
}

const payload = {
  version: match[1],
  apkUrl: '/downloads/fastprava-android.apk',
};

writeFileSync(join(root, 'dist', 'version.json'), JSON.stringify(payload, null, 2) + '\n');
console.log(`version.json written: ${payload.version}`);
