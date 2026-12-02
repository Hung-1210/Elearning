import axios from 'axios';
import { useAuthStore } from '../store/authStore';
import type { AuthPayload } from '../types';

export const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:3001/api').replace(/\/+$/, '');
export const BACKEND_ORIGIN = API_BASE.replace(/\/api$/, '');

export const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true, // for httpOnly refresh token cookie
});

// Attach access token to every request
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export interface RefreshResult {
  status: 'ok' | 'unauthorized' | 'network_error';
  accessToken?: string;
  user?: AuthPayload;
}

// Single-flight refresh promise shared across App boot, Axios 401 interceptor, and Socket reconnects
let activeRefreshPromise: Promise<RefreshResult> | null = null;

export function refreshAccessTokenSingleFlight(): Promise<RefreshResult> {
  if (activeRefreshPromise) return activeRefreshPromise;

  activeRefreshPromise = axios
    .post<{ success: boolean; data?: { accessToken?: string; user?: AuthPayload } }>(
      `${API_BASE}/auth/refresh`,
      {},
      { withCredentials: true },
    )
    .then(({ data }) => {
      const token = data?.data?.accessToken;
      const user = data?.data?.user;
      if (!token) {
        return { status: 'unauthorized' as const };
      }
      if (user) {
        useAuthStore.getState().setAuth(user, token);
      } else {
        useAuthStore.getState().setAccessToken(token);
      }
      return { status: 'ok' as const, accessToken: token, user };
    })
    .catch((err: any) => {
      const httpStatus = err?.response?.status;
      if (httpStatus === 401 || httpStatus === 403) {
        return { status: 'unauthorized' as const };
      }
      return { status: 'network_error' as const };
    })
    .finally(() => {
      activeRefreshPromise = null;
    });

  return activeRefreshPromise;
}

// Auto-refresh access token on 401
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
      originalRequest._retry = true;

      const result = await refreshAccessTokenSingleFlight();
      if (result.status === 'ok' && result.accessToken) {
        originalRequest.headers.Authorization = `Bearer ${result.accessToken}`;
        return api(originalRequest);
      }

      if (result.status === 'unauthorized') {
        useAuthStore.getState().logout();
        window.location.href = '/login';
      }
      return Promise.reject(error);
    }

    return Promise.reject(error);
  },
);

export default api;
