/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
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
