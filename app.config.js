/**
 * Ergänzt app.json:
 * 1. google-services.json (Firebase, für Android-Benachrichtigungen und Klingeln)
 *    liegt nicht im Repo. Die Gründerin kopiert sie vor dem Bauen in den Projektordner.
 *    Fehlt sie, bricht ein Android-Build ab; iPhone-Builds brauchen sie nicht.
 * 2. Gradle verbietet einen Projektnamen mit Punkt am Ende («shayra.»).
 *    Der interne Android-Projektname wird darum «shayra»; der App-Name auf dem Handy bleibt «shayra.».
 * 3. React Native Firebase ist auf Android eingebaut (callingx verlangt es). Sein eigener Push-Dienst
 *    wird entfernt, damit nur der Stream/Expo-Dienst Pushes empfängt. Unsere Benachrichtigungsfarbe hat Vorrang.
 */
const fs = require('fs');
const path = require('path');
const { withSettingsGradle, withAndroidManifest } = require('expo/config-plugins');

const ANDROID_PROJECT_NAME = 'shayra';

function withAndroidProjectName(config) {
  return withSettingsGradle(config, (cfg) => {
    cfg.modResults.contents = cfg.modResults.contents.replace(
      /rootProject\.name\s*=\s*['"][^'"]*['"]/,
      `rootProject.name = '${ANDROID_PROJECT_NAME}'`,
    );
    return cfg;
  });
}

const RNFB_SERVICE = 'io.invertase.firebase.messaging.ReactNativeFirebaseMessagingService';

function withoutRnfbMessagingService(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    manifest.$['xmlns:tools'] = manifest.$['xmlns:tools'] || 'http://schemas.android.com/tools';
    const app = manifest.application[0];
    const services = (app.service ?? []).filter((s) => s.$['android:name'] !== RNFB_SERVICE);
    services.push({ $: { 'android:name': RNFB_SERVICE, 'tools:node': 'remove' } });
    app.service = services;
    // React Native Firebase legt auch eine Benachrichtigungsfarbe fest (Weiss); unsere (Navy) soll gelten.
    for (const meta of app['meta-data'] ?? []) {
      if (meta.$['android:name'] === 'com.google.firebase.messaging.default_notification_color') {
        meta.$['tools:replace'] = 'android:resource';
      }
    }
    return cfg;
  });
}

module.exports = ({ config }) => {
  const file = path.join(__dirname, 'google-services.json');
  if (!fs.existsSync(file)) {
    if (process.env.EAS_BUILD_PLATFORM === 'android') {
      throw new Error('google-services.json fehlt im Projektordner (Firebase). Android-Build abgebrochen.');
    }
    const { googleServicesFile, ...android } = config.android ?? {};
    config = { ...config, android };
  }
  return withoutRnfbMessagingService(withAndroidProjectName(config));
};
