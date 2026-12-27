/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ukNavy: '#0F2942',
        ukNavyDark: '#091A2B',
        // Deep saffron (#BF360C) meets WCAG 2.1 AA >= 4.5:1 against white, orange-50, orange-100, slate-50, and slate-200
        ukSaffron: '#BF360C',
        // Darker hover fill (#9A3412) gives 7.31:1 contrast with white button text
        ukSaffronDark: '#9A3412',
        // Bright saffron (#F47920) is reserved for accents on dark navy backgrounds (5.37:1+)
        ukSaffronLight: '#F47920',
        ukEmerald: '#047857',
        // Soft neutral UI borders meeting WCAG 1.4.11 (>= 3:1) without looking heavy
        ukBorder: '#788597', // 3.75:1 on white, 3.58:1 on slate-50, 3.42:1 on slate-100, 3.53:1 on orange-50
        ukBorderDark: '#8593A5', // 4.68:1 on slate-800, 3.31:1 on slate-700, 5.62:1 on ukNavyDark
      },
      fontFamily: {
        sans: ['Inter', '"Noto Sans Devanagari"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
