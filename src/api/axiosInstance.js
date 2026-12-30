import axios from "axios"

const baseURL = import.meta.env.VITE_API_BASE_URL || "https://api.pujapathsanskar.com/api"

const api = axios.create({
  baseURL,
  timeout: 120000, // Increased to 2 mins for large video uploads
  withCredentials: true,
})

// Request interceptor to handle token if needed
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token")
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Auto-clear stale/expired token on 401 Unauthorized
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("token")
      localStorage.removeItem("user")
      window.dispatchEvent(new Event("auth:unauthorized"))
    }
    return Promise.reject(error)
  }
)

export default api
