/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      borderRadius: {
        lg: '0.375rem',
        xl: '0.5rem',
        '2xl': '0.625rem',
        '3xl': '0.75rem',
      },
      colors: {
        navy: '#0F2C59',
        sky: '#007FFF',
        gold: '#F7D117',
        accent: '#CE1126',
        paper: '#F8FAFC',
      },
    },
  },
  plugins: [],
}
