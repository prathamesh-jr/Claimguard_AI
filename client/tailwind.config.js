/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      screens: {
        xs: "420px",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        display: ["Plus Jakarta Sans", "Inter", "system-ui", "sans-serif"],
      },
      colors: {
        neu: {
          base: "#E8EEF5",
          surface: "#ECF1F8",
          elevated: "#F2F6FB",
          deep: "#DDE5F0",
          dark: "#C2CFE0",
          light: "#FFFFFF",
        },
        brand: {
          50: "#EEF2FF",
          100: "#E0E7FF",
          400: "#818CF8",
          500: "#6366F1",
          600: "#4F46E5",
          700: "#4338CA",
        },
      },
      boxShadow: {
        "neu-sm": "4px 4px 10px #c5d0df, -4px -4px 10px #ffffff",
        neu: "8px 8px 18px #c3cedd, -8px -8px 18px #ffffff",
        "neu-lg": "14px 14px 30px #becada, -14px -14px 30px #ffffff",
        "neu-hover": "11px 11px 22px #bcc8d9, -11px -11px 22px #ffffff",
        "neu-inset-sm": "inset 2px 2px 5px #c4cfde, inset -2px -2px 5px #ffffff",
        "neu-inset": "inset 4px 4px 9px #c4cfde, inset -4px -4px 9px #ffffff",
        "neu-inset-lg": "inset 6px 6px 14px #bcc8d9, inset -6px -6px 14px #ffffff",
        "neu-primary": "6px 6px 14px rgba(79, 70, 229, 0.34), -4px -4px 12px rgba(255, 255, 255, 0.9)",
        "neu-primary-active": "inset 3px 3px 8px rgba(30, 27, 75, 0.4), inset -2px -2px 6px rgba(165, 180, 252, 0.35)",
      },
      transitionTimingFunction: {
        spring: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
    },
  },
  plugins: [],
};
