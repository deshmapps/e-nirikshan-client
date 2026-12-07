import axios from 'axios'
import { makeStore } from '@/lib/store'
import { logout } from '@/store/slices/authSlice'

const baseURL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5080/api/v1'

export const apiClient = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Optional: You can attach a generic store instance here if needed,
// but for Next.js App Router, it's better to pass token explicitly
// or let the backend rely on HTTP-only cookies.
// Since we have a per-request store on SSR, we shouldn't rely on a global store
// for the client axios instance. We can use a request interceptor that reads
// from a client-side singleton or local storage if needed.

function getCookie(name: string) {
  if (typeof window === 'undefined') return null;
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop()?.split(';').shift();
  return null;
}

apiClient.interceptors.request.use(
  (config) => {
    if (typeof window !== 'undefined') {
      const token = getCookie('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`
      }
    }
    return config
  },
  (error) => Promise.reject(error)
)

let isRefreshing = false
let failedQueue: Array<{
  resolve: (value?: unknown) => void
  reject: (reason?: any) => void
}> = []

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach(prom => {
    if (error) {
      prom.reject(error)
    } else {
      prom.resolve(token)
    }
  })
  failedQueue = []
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config

    if (error.response?.status === 401 && typeof window !== 'undefined' && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise(function(resolve, reject) {
          failedQueue.push({ resolve, reject })
        }).then(token => {
          originalRequest.headers.Authorization = 'Bearer ' + token
          return apiClient(originalRequest)
        }).catch(err => {
          return Promise.reject(err)
        })
      }

      originalRequest._retry = true
      isRefreshing = true

      try {
        const response = await axios.post(`${baseURL}/auth/refresh-token`, {}, {
          withCredentials: true
        })

        const { accessToken } = response.data
        
        document.cookie = `token=${accessToken}; path=/; max-age=86400; SameSite=Lax`
        
        originalRequest.headers.Authorization = `Bearer ${accessToken}`

        processQueue(null, accessToken)
        
        return apiClient(originalRequest)
      } catch (err) {
        processQueue(err, null)
        window.dispatchEvent(new Event('auth:unauthorized'))
        return Promise.reject(err)
      } finally {
        isRefreshing = false
      }
    }
    
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(new Event('auth:unauthorized'))
    }

    return Promise.reject(error)
  }
)
