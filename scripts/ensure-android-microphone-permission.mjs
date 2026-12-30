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

const activityPath = 'android/app/src/main/java/com/ogrengokids/app/MainActivity.java';
let activity;
try {
  activity = await readFile(activityPath, 'utf8');
} catch {
  throw new Error(`Capacitor MainActivity not found at ${activityPath}; refusing to ship an APK without WebView audio permission handling.`);
}

if (!activity.includes('onPermissionRequest')) {
  const permissionBridge = `
  private static final int WEB_AUDIO_PERMISSION_REQUEST = 7402;
  private android.webkit.PermissionRequest pendingWebPermissionRequest;

  private void configureWebViewAudioPermission() {
    if (bridge == null || bridge.getWebView() == null) return;
    bridge.getWebView().getSettings().setMediaPlaybackRequiresUserGesture(false);
    bridge.getWebView().setWebChromeClient(new android.webkit.WebChromeClient() {
      @Override
      public void onPermissionRequest(android.webkit.PermissionRequest request) {
        runOnUiThread(() -> {
          boolean asksForAudio = false;
          for (String resource : request.getResources()) {
            if (android.webkit.PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)) {
              asksForAudio = true;
              break;
            }
          }
          if (!asksForAudio) { request.deny(); return; }
          if (androidx.core.content.ContextCompat.checkSelfPermission(
              MainActivity.this, android.Manifest.permission.RECORD_AUDIO)
              == android.content.pm.PackageManager.PERMISSION_GRANTED) {
            request.grant(new String[] { android.webkit.PermissionRequest.RESOURCE_AUDIO_CAPTURE });
            return;
          }
          if (pendingWebPermissionRequest != null) pendingWebPermissionRequest.deny();
          pendingWebPermissionRequest = request;
          androidx.core.app.ActivityCompat.requestPermissions(
              MainActivity.this,
              new String[] { android.Manifest.permission.RECORD_AUDIO },
              WEB_AUDIO_PERMISSION_REQUEST
          );
        });
      }

      @Override
      public void onPermissionRequestCanceled(android.webkit.PermissionRequest request) {
        if (pendingWebPermissionRequest == request) pendingWebPermissionRequest = null;
      }
    });
  }

  @Override
  public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
    super.onRequestPermissionsResult(requestCode, permissions, grantResults);
    if (requestCode == WEB_AUDIO_PERMISSION_REQUEST && pendingWebPermissionRequest != null) {
      android.webkit.PermissionRequest request = pendingWebPermissionRequest;
      pendingWebPermissionRequest = null;
      if (grantResults.length > 0
          && grantResults[0] == android.content.pm.PackageManager.PERMISSION_GRANTED) {
        request.grant(new String[] { android.webkit.PermissionRequest.RESOURCE_AUDIO_CAPTURE });
      } else {
        request.deny();
      }
    }
  }
`;

  if (activity.includes('void onCreate(')) {
    if (!activity.includes('super.onCreate(savedInstanceState);')) {
      throw new Error('Existing MainActivity.onCreate does not have the expected super call.');
    }
    activity = activity.replace(
      'super.onCreate(savedInstanceState);',
      'super.onCreate(savedInstanceState);\n    configureWebViewAudioPermission();'
    );
  } else {
    const classEnd = activity.lastIndexOf('}');
    if (classEnd < 0) throw new Error('MainActivity Java class is malformed; refusing to patch.');
    const onCreate = `
  @Override
  public void onCreate(android.os.Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);
    configureWebViewAudioPermission();
  }

`;
    activity = activity.slice(0, classEnd) + onCreate + activity.slice(classEnd);
  }

  const classEnd = activity.lastIndexOf('}');
  if (classEnd < 0) throw new Error('MainActivity Java class is malformed; refusing to patch.');
  activity = activity.slice(0, classEnd) + permissionBridge + '\n' + activity.slice(classEnd);
  await writeFile(activityPath, activity, 'utf8');
  console.log('Installed Android WebView microphone permission bridge.');
} else {
  console.log('Android WebView microphone permission bridge already exists.');
}
