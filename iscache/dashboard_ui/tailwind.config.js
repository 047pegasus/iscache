export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: '#3ECF8E', dark: '#2db87a' },
        surface: { 0: '#0a0a0a', 1: '#111111', 2: '#1a1a1a', 3: '#262626' },
        border: { DEFAULT: '#1a1a1a', muted: '#262626' },
        fg: { DEFAULT: '#ffffff', muted: '#a1a1aa', subtle: '#52525b' },
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
}
