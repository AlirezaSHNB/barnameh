// Capacitor configuration for Phase 2 Android APK & future iOS builds
const config = {
  appId: 'ir.barnameh.app',
  appName: 'Barnameh',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_routine',
      iconColor: '#A50044',
    },
  },
};

export default config;
