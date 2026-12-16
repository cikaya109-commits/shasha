/**
 * Firebase (React Native Firebase) wird nur für Android eingebaut:
 * Der Stream-Anrufbaustein (callingx) verlangt es dort zwingend.
 * Auf dem iPhone bleibt es aus.
 * Den Push-Dienst von React Native Firebase entfernt app.config.js wieder,
 * damit Benachrichtigungen und Klingeln über den Stream/Expo-Dienst laufen.
 */
module.exports = {
  dependencies: {
    '@react-native-firebase/app': { platforms: { ios: null } },
    '@react-native-firebase/messaging': { platforms: { ios: null } },
  },
};
