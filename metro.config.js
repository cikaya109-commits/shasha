// Sentry: gibt jedem Bündel eine Debug-ID, damit Fehler-Zeilen lesbar bleiben.
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname);
