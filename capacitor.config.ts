import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.ogrengo.app',
  appName: 'ÖğrenGo Kids',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
};

export default config;
