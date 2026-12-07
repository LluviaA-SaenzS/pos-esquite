import { create } from 'axios';
import { Platform } from 'react-native';

export const apiBaseUrl = process.env.EXPO_PUBLIC_API_URL ?? (Platform.OS === 'web' ? '' : 'http://10.0.2.2:3000');
export const apiConfigured = apiBaseUrl.length > 0;

export const api = create({
  baseURL: apiBaseUrl,
  timeout: 8000,
  headers: { 'Content-Type': 'application/json' },
});
