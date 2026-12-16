/**
 * Ergänzt app.json: google-services.json (Firebase, für Android-Benachrichtigungen und Klingeln)
 * liegt nicht im Repo. Die Gründerin kopiert sie vor dem Bauen in den Projektordner.
 * Fehlt sie, bricht ein Android-Build ab; iPhone-Builds brauchen sie nicht.
 */
const fs = require('fs');
const path = require('path');

module.exports = ({ config }) => {
  const file = path.join(__dirname, 'google-services.json');
  if (fs.existsSync(file)) return config;
  if (process.env.EAS_BUILD_PLATFORM === 'android') {
    throw new Error('google-services.json fehlt im Projektordner (Firebase). Android-Build abgebrochen.');
  }
  const { googleServicesFile, ...android } = config.android ?? {};
  return { ...config, android };
};
