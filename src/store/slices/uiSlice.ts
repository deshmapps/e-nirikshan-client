import { createSlice, PayloadAction } from '@reduxjs/toolkit'
import { ThemeMode } from '@/lib/theme'

interface UiState {
  sidebarOpen: boolean
  theme: ThemeMode
}

const initialState: UiState = {
  sidebarOpen: true,
  theme: 'system',
}

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    toggleSidebar: (state) => {
      state.sidebarOpen = !state.sidebarOpen
    },
    setSidebarOpen: (state, action: PayloadAction<boolean>) => {
      state.sidebarOpen = action.payload
    },
    setThemePref: (state, action: PayloadAction<ThemeMode>) => {
      state.theme = action.payload
    },
  },
})

export const { toggleSidebar, setSidebarOpen, setThemePref } = uiSlice.actions
export default uiSlice.reducer
