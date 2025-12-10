/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./pages/**/*.{js,jsx}",
    "./components/**/*.{js,jsx}",
    "./app/**/*.{js,jsx}"
  ],
  theme: {
    extend: {
      boxShadow: {
        'soft-glow': "0 0 60px rgba(16, 185, 129, 0.25)"
      }
    },
  },
  plugins: [],
};
