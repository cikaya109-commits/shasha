/**
 * Der Stream-Anrufbaustein (callingx) verlangt Firebase nur für Android.
 * shayra. ist eine reine iPhone-App: Firebase wird darum NICHT in die App eingebaut.
 */
module.exports = {
  dependencies: {
    '@react-native-firebase/app': { platforms: { ios: null, android: null } },
    '@react-native-firebase/messaging': { platforms: { ios: null, android: null } },
  },
};
