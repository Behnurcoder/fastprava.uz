// Bumped manually on each release that should be offered to installed apps.
// `npm run build` copies this value into dist/version.json (see
// scripts/write-version.mjs); installed PWA/APK builds compare their bundled
// APP_VERSION against the server's version.json and prompt "update available".
export const APP_VERSION = '1.3.1';
