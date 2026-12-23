/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        pixel: ["'Press Start 2P'", "monospace"],
      },
      colors: {
        pixel: {
          "sky-top": "#8B8CF4",
          "sky-bottom": "#4E5ED6",
          grass: "#3FA97A",
          cream: "#EFE6D2",
          "cream-dark": "#DFD1AF",
          red: "#E35757",
          "red-dark": "#B93A3A",
          brown: "#56412A",
          "brown-dark": "#352515",
          orange: "#F59E3A",
          "orange-dark": "#C9781C",
          pink: "#E95CA1",
          green: "#46B96A",
          "green-dark": "#338A50",
          ink: "#2E2340",
        },
      },
      keyframes: {
        drift: {
          '0%': { transform: 'translateX(0px)' },
          '50%': { transform: 'translateX(15px)' },
          '100%': { transform: 'translateX(0px)' },
        },
        driftSlow: {
          '0%': { transform: 'translateX(0px)' },
          '50%': { transform: 'translateX(25px)' },
          '100%': { transform: 'translateX(0px)' },
        },
        bob: {
          '0%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-8px)' },
          '100%': { transform: 'translateY(0px)' },
        },
        driftBob: {
          '0%': { transform: 'translate(0px, 0px)' },
          '25%': { transform: 'translate(10px, -6px)' },
          '50%': { transform: 'translate(20px, 0px)' },
          '75%': { transform: 'translate(10px, 6px)' },
          '100%': { transform: 'translate(0px, 0px)' },
        },
      },
      animation: {
        drift: 'drift 6s ease-in-out infinite',
        driftSlow: 'driftSlow 10s ease-in-out infinite',
        bob: 'bob 4s ease-in-out infinite',
        driftBob: 'driftBob 8s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}