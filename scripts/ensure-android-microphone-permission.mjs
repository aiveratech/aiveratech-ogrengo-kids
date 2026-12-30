import { readFile, writeFile } from 'node:fs/promises';

const manifestPath = 'android/app/src/main/AndroidManifest.xml';
let manifest;
try {
  manifest = await readFile(manifestPath, 'utf8');
} catch {
  throw new Error(`Android manifest not found at ${manifestPath}. Run Capacitor Android generation first.`);
}

const permission = 'android.permission.RECORD_AUDIO';
if (!manifest.includes(`android:name="${permission}"`)) {
  const applicationTag = /\s*<application\b/;
  if (!applicationTag.test(manifest)) {
    throw new Error('Android manifest has no <application> element; refusing to modify it.');
  }
  manifest = manifest.replace(applicationTag, `\n    <uses-permission android:name="${permission}" />\n\n    <application`);
  await writeFile(manifestPath, manifest, 'utf8');
  console.log('Added Android RECORD_AUDIO permission.');
} else {
  console.log('Android RECORD_AUDIO permission already exists.');
}
