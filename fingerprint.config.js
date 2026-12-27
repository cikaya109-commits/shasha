/**
 * Diese zwei Patches ändern nur Android-Manifeste (Google-Play-Erklärungen: kein Foto-Zugriff,
 * keine Bildschirmübertragung). Ignorieren, damit die iPhone-Version (Build 25) gleich bleibt
 * und OTA-Updates sie weiter erreichen.
 */
/** @type {import('expo/fingerprint').Config} */
module.exports = {
  ignorePaths: ['patches/expo-screen-capture+58.0.6.patch', 'patches/@stream-io+react-native-webrtc+156.0.1.patch'],
};
