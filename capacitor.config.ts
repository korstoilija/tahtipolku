import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'fi.viljamivirolainen.tahtipolku',
  appName: 'Tähtipolku',
  webDir: 'dist',
  ios: {
    contentInset: 'never',
    backgroundColor: '#0b1022',
    allowsLinkPreview: false,
  },
};

export default config;
