import { createSlice } from '@reduxjs/toolkit';

// Guard localStorage access — this module is evaluated in Node.js during
// the SSR prerender build where `localStorage` is not defined.
const isBrowser = typeof localStorage !== 'undefined';

const getInitialTheme = () => {
  if (!isBrowser) return 'system';
  return localStorage.getItem('theme') || 'system';
};

const initialState = {
  theme: getInitialTheme(),
  isAIAssistantOpen: false,
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    toggleTheme: (state) => {
      state.theme = state.theme === 'light' ? 'dark' : 'light';
      if (isBrowser) localStorage.setItem('theme', state.theme);
    },
    setTheme: (state, action) => {
      state.theme = action.payload;
      if (isBrowser) localStorage.setItem('theme', action.payload);
    },
    toggleAIAssistant: (state) => {
      state.isAIAssistantOpen = !state.isAIAssistantOpen;
    },
    setAIAssistantOpen: (state, action) => {
      state.isAIAssistantOpen = action.payload;
    }
  },
});

export const { toggleTheme, setTheme, toggleAIAssistant, setAIAssistantOpen } = uiSlice.actions;
export default uiSlice.reducer;
