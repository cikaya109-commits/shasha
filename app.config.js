/**
 * Ergänzt app.json:
 * 1. google-services.json (Firebase, für Android-Benachrichtigungen und Klingeln)
 *    liegt nicht im Repo. Die Gründerin kopiert sie vor dem Bauen in den Projektordner.
 *    Fehlt sie, bricht ein Android-Build ab; iPhone-Builds brauchen sie nicht.
 * 2. Gradle verbietet einen Projektnamen mit Punkt am Ende («shayra.»).
 *    Der interne Android-Projektname wird darum «shayra»; der App-Name auf dem Handy bleibt «shayra.».
 */
const fs = require('fs');
const path = require('path');
const { withSettingsGradle } = require('expo/config-plugins');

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

module.exports = ({ config }) => {
  const file = path.join(__dirname, 'google-services.json');
  if (!fs.existsSync(file)) {
    if (process.env.EAS_BUILD_PLATFORM === 'android') {
      throw new Error('google-services.json fehlt im Projektordner (Firebase). Android-Build abgebrochen.');
    }
    const { googleServicesFile, ...android } = config.android ?? {};
    config = { ...config, android };
  }
  return withAndroidProjectName(config);
};
