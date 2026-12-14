import axios from 'axios';

// In development the Django server runs locally. In production/PWA builds the
// API is same-origin. Inside the Android (Capacitor) app the webview origin is
// http://localhost, so `/api` would point at the phone itself. Detect the
// native shell and use the public backend instead.
const NATIVE_API_FALLBACK = 'https://fastprava-uz.itc-host.uz/api';

const isNativeShell = (() => {
  if (typeof window === 'undefined') return false;
  const capacitor = (window as any).Capacitor;
  if (capacitor?.isNativePlatform?.()) return true;
  // Capacitor uses androidScheme=http, which makes the webview origin
  // `http://localhost` with no port. A normal Vite preview runs on a port.
  return window.location.protocol === 'http:' &&
    window.location.hostname === 'localhost' &&
    window.location.port === '';
})();

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || (
  import.meta.env.DEV ? 'http://localhost:8000/api' : (isNativeShell ? NATIVE_API_FALLBACK : '/api')
);

// Some hosting setups serve several origins behind one domain. If the current
// origin returns 404/500 for the public catalogue, try the known good origin.
const ROAD_SIGN_FALLBACK = 'https://fastprava-uz.itc-host.uz/api';

export const fetchRoadSigns = (cacheBust: number) => {
  const bases = [API_BASE_URL];
  if (!bases.includes(ROAD_SIGN_FALLBACK)) bases.push(ROAD_SIGN_FALLBACK);
  let lastError: any = null;
  const attempt = (index: number): Promise<any> => {
    if (index >= bases.length) return Promise.reject(lastError);
    return apiClient.get(`${bases[index]}/materials/road-signs/?t=${cacheBust}`)
      .catch((error) => {
        lastError = error;
        return attempt(index + 1);
      });
  };
  return attempt(0);
};

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

const PUBLIC_AUTH_PATHS = ['/auth/login/', '/auth/register/', '/auth/token/refresh/'];
// These GET endpoints are public catalogues. Never attach a (possibly stale)
// access token to them: DRF rejects the whole request with 401 when a token is
// invalid, which would make the road signs page look empty.
const PUBLIC_READ_PATHS = ['/materials/road-signs/', '/tests/categories/', '/system/site-settings/'];

apiClient.interceptors.request.use((config) => {
  const url = config.url || '';
  const isPublicAuth = PUBLIC_AUTH_PATHS.some((path) => url.includes(path));
  const isPublicRead = (config.method || 'get').toLowerCase() === 'get'
    && PUBLIC_READ_PATHS.some((path) => url.includes(path));
  const token = localStorage.getItem('fastprava_access_token');
  // Never send a stale access token to login/register/refresh: DRF checks
  // authentication before permissions, so an invalid token would reject the
  // login request with "Given token not valid for any token type".
  if (token && !isPublicAuth && !isPublicRead) {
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
        } catch {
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
