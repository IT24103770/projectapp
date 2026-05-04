import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApiBaseUrl } from './apiBase';
import { router } from 'expo-router';

/**
 * Shared axios instance for authenticated API calls.
 * - Omits Authorization when there is no real token (avoids Bearer undefined → invalid JWT).
 * - On 401 from protected routes, clears session and sends user to login (expired/invalid token).
 */
const httpClient = axios.create({
  baseURL: getApiBaseUrl(),
});

httpClient.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('token');
  if (token && token !== 'undefined' && token !== 'null') {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

httpClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    const skipRedirect =
      url.includes('/auth/login') ||
      url.includes('/auth/signup') ||
      url.includes('test-login');

    if (status === 401 && !skipRedirect) {
      await AsyncStorage.multiRemove(['token', 'user']);
      try {
        router.replace('/login');
      } catch (_) {
        /* Router may be unavailable outside the app shell */
      }
    }
    return Promise.reject(error);
  }
);

export default httpClient;
