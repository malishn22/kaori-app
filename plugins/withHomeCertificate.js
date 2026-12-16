// Lets the app trust the home certificate authority for kaori.internal, the sync server.
//
// Since Android 7, apps ignore certificates the user installed on the phone unless their network
// security config says otherwise. This says so for that one name only. It is a config plugin
// because android/ is generated again by every build.
const fs = require('fs');
const path = require('path');
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const config = (base) => `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="${base}" />
  <domain-config cleartextTrafficPermitted="false">
    <domain includeSubdomains="false">kaori.internal</domain>
    <trust-anchors>
      <certificates src="system" />
      <certificates src="user" />
    </trust-anchors>
  </domain-config>
</network-security-config>
`;

function withConfigFiles(appConfig) {
  return withDangerousMod(appConfig, [
    'android',
    (mod) => {
      const write = (variant, cleartext) => {
        const dir = path.join(mod.modRequest.platformProjectRoot, 'app/src', variant, 'res/xml');
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, 'network_security_config.xml'), config(cleartext));
      };
      write('main', false);
      // Debug builds load their code from this computer over plain http.
      write('debug', true);
      write('debugOptimized', true);
      return mod;
    },
  ]);
}

module.exports = function withHomeCertificate(appConfig) {
  return withAndroidManifest(withConfigFiles(appConfig), (mod) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    app.$['android:networkSecurityConfig'] = '@xml/network_security_config';
    return mod;
  });
};
