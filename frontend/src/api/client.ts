import axios from 'axios';

// In development the Django server runs locally. In production/PWA/APK builds
// the API must point to the public backend host; `localhost` would mean the
// phone itself, not the server.
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || (
  import.meta.env.DEV ? 'http://localhost:8000/api' : '/api'
);

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

const PUBLIC_AUTH_PATHS = ['/auth/login/', '/auth/register/', '/auth/token/refresh/'];

apiClient.interceptors.request.use((config) => {
  const url = config.url || '';
  const isPublicAuth = PUBLIC_AUTH_PATHS.some((path) => url.includes(path));
  const token = localStorage.getItem('fastprava_access_token');
  // Never send a stale access token to login/register/refresh: DRF checks
  // authentication before permissions, so an invalid token would reject the
  // login request with "Given token not valid for any token type".
  if (token && !isPublicAuth) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => Promise.reject(error));

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      const refreshToken = localStorage.getItem('fastprava_refresh_token');
      if (refreshToken) {
        try {
          const res = await axios.post(`${API_BASE_URL}/auth/token/refresh/`, {
            refresh: refreshToken,
          });
          const newAccess = res.data.access;
          localStorage.setItem('fastprava_access_token', newAccess);
          originalRequest.headers.Authorization = `Bearer ${newAccess}`;
          return apiClient(originalRequest);
        } catch (refreshErr) {
          localStorage.removeItem('fastprava_access_token');
          localStorage.removeItem('fastprava_refresh_token');
          localStorage.removeItem('fastprava_user');
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

export default apiClient;
