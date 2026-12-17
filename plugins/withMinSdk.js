// Android 8, the oldest version the speech library in modules/kaori-dictation runs on.
const { withGradleProperties } = require('expo/config-plugins');

const KEY = 'android.minSdkVersion';

module.exports = function withMinSdk(appConfig) {
  return withGradleProperties(appConfig, (config) => {
    config.modResults = config.modResults.filter((p) => p.type !== 'property' || p.key !== KEY);
    config.modResults.push({ type: 'property', key: KEY, value: '26' });
    return config;
  });
};
