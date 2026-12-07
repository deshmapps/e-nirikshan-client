import { createSlice, PayloadAction } from '@reduxjs/toolkit'
import { apiClient } from '@/lib/axios'

interface Role {
  id: string
  name: string
  permissions?: Record<string, boolean>
}

interface User {
  id: string
  name: string
  email: string
  role_id?: string
  role?: Role
}

interface AuthState {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  loading: boolean
  error: string | null
}

const initialState: AuthState = {
  user: null,
  token: null,
  isAuthenticated: false,
  loading: false,
  error: null,
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (
      state,
      action: PayloadAction<{ user: User; token: string }>
    ) => {
      state.user = action.payload.user
      state.token = action.payload.token
      state.isAuthenticated = true
      state.error = null
    },
    logout: (state) => {
      state.user = null
      state.token = null
      state.isAuthenticated = false
      state.error = null
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload
    },
    setError: (state, action: PayloadAction<string>) => {
      state.error = action.payload
      state.loading = false
    },
  },
})

export const verifyAuth = () => async (dispatch: any) => {
  const getCookie = (name: string) => {
    if (typeof window === 'undefined') return null;
    const value = `; ${document.cookie}`;
    const parts = value.split(`; ${name}=`);
    if (parts.length === 2) return parts.pop()?.split(';').shift();
    return null;
  };

  const token = getCookie('token');
  if (!token) {
    dispatch(performLogout());
    throw new Error('No token found');
  }

  try {
    const res = await apiClient.get('/users/me');
    dispatch(setCredentials({ user: res.data, token }));
    return res.data;
  } catch (error) {
    dispatch(performLogout());
    throw error;
  }
};

export const performLogout = () => (dispatch: any) => {
  if (typeof window !== 'undefined') {
    document.cookie = "token=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
    document.cookie = "refresh_token=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";

  }
  dispatch(logout());
};

export const { setCredentials, logout, setLoading, setError } = authSlice.actions
export default authSlice.reducer
