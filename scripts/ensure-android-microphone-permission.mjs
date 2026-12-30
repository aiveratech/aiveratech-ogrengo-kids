import { readFile, writeFile } from 'node:fs/promises';

const manifestPath = 'android/app/src/main/AndroidManifest.xml';
let manifest = await readFile(manifestPath, 'utf8');

for (const permission of [
  'android.permission.RECORD_AUDIO',
  'android.permission.MODIFY_AUDIO_SETTINGS',
]) {
  if (manifest.includes(`android:name="${permission}"`)) continue;
  const applicationTag = /\\s*<application\\b/;
  if (!applicationTag.test(manifest)) {
    throw new Error('Android manifest has no <application> element; refusing to modify it.');
  }
  manifest = manifest.replace(
    applicationTag,
    `\\n    <uses-permission android:name="${permission}" />\\n\\n    <application`
  );
}
await writeFile(manifestPath, manifest, 'utf8');

// Capacitor 9's BridgeWebChromeClient already handles WebView AUDIO_CAPTURE
// permission requests, including Android runtime permissions and trusted origins.
// Do NOT replace it with a custom WebChromeClient: that breaks Capacitor's
// file chooser, dialogs, and permission lifecycle.
const activityPath = 'android/app/src/main/java/com/ogrengokids/app/MainActivity.java';
let activity = await readFile(activityPath, 'utf8');

if (!activity.includes('setMediaPlaybackRequiresUserGesture(false)')) {
  const playbackConfig = 'bridge.getWebView().getSettings().setMediaPlaybackRequiresUserGesture(false);';
  if (activity.includes('void onCreate(')) {
    if (!activity.includes('super.onCreate(savedInstanceState);')) {
      throw new Error('Existing MainActivity.onCreate does not have the expected super call.');
    }
    activity = activity.replace(
      'super.onCreate(savedInstanceState);',
      `super.onCreate(savedInstanceState);\\n    if (bridge != null && bridge.getWebView() != null) {\\n      ${playbackConfig}\\n    }`
    );
  } else {
    const classEnd = activity.lastIndexOf('}');
    if (classEnd < 0) throw new Error('MainActivity Java class is malformed.');
    const onCreate = `\\n  @Override\\n  public void onCreate(android.os.Bundle savedInstanceState) {\\n    super.onCreate(savedInstanceState);\\n    if (bridge != null && bridge.getWebView() != null) {\\n      ${playbackConfig}\\n    }\\n  }\\n\\n`;
    activity = activity.slice(0, classEnd) + onCreate + activity.slice(classEnd);
  }
}

// Remove the previously installed custom WebChromeClient. Capacitor's own
// BridgeWebChromeClient must remain attached to the WebView.
const customStart = activity.indexOf('private static final int WEB_AUDIO_PERMISSION_REQUEST');
if (customStart !== -1) {
  const methodEnd = activity.indexOf('  @Override\\n  public void onRequestPermissionsResult', customStart);
  if (methodEnd === -1) throw new Error('Cannot safely remove the old custom audio permission bridge.');
  const overrideEnd = activity.indexOf('\\n  }', methodEnd);
  if (overrideEnd === -1) throw new Error('Cannot safely locate old permission callback end.');
  const blockEnd = activity.indexOf('\\n  }', overrideEnd + 5);
  if (blockEnd === -1) throw new Error('Cannot safely locate old permission bridge end.');
  activity = activity.slice(0, customStart) + activity.slice(blockEnd + 5);
}
if (activity.includes('setWebChromeClient(new android.webkit.WebChromeClient')) {
  throw new Error('Custom WebChromeClient remains in MainActivity; refusing to build.');
}

await writeFile(activityPath, activity, 'utf8');
console.log('Android audio configured; Capacitor BridgeWebChromeClient preserved for microphone permissions.');
