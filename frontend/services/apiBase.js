import { Platform } from 'react-native';
import Constants from 'expo-constants';

const PORT = 5002;

/**
 * Resolves the backend base URL (…/api) for Expo web, emulators, and physical devices.
 * Physical devices need the PC LAN IP from Expo (debuggerHost); 10.0.2.2 only works on Android emulator → host.
 */
export function getApiBaseUrl() {
  if (Platform.OS === 'web') {
    return `http://localhost:${PORT}/api`;
  }

  const expoCfg = Constants.expoConfig;
  const legacyManifest = Constants.manifest;

  const dbg =
    (typeof expoCfg?.hostUri === 'string' && expoCfg.hostUri) ||
    (typeof expoCfg?.debuggerHost === 'string' && expoCfg.debuggerHost) ||
    (Constants.expoGoConfig && Constants.expoGoConfig.debuggerHost) ||
    (legacyManifest && legacyManifest.debuggerHost);

  const raw = typeof dbg === 'string' ? dbg : '';
  const host = raw.split(':')[0].trim();
  if (host && /^(\d{1,3}\.){3}\d{1,3}$/.test(host)) {
    return `http://${host}:${PORT}/api`;
  }

  if (Platform.OS === 'android') {
    return `http://10.0.2.2:${PORT}/api`;
  }

  return `http://localhost:${PORT}/api`;
}
