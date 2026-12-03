import axios from 'axios';
import { useAuthStore } from '../auth/authStore';

const apiClient = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL || '/api', headers: { 'Content-Type': 'application/json' } });
apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
apiClient.interceptors.response.use((response) => response, (error) => {
  const { token, clearSession } = useAuthStore.getState();
  if (error.response?.status === 401 && token && error.config?.headers?.Authorization === `Bearer ${token}`) {
    clearSession();
  }
  return Promise.reject(error);
});
export default apiClient;
