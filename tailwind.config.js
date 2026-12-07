/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        mpprimary: "#aec4d4",
        mpprimarydark: "#57626a",
        mpsecondary: "#112544",
      },
      keyframes: {
        "overlay-in": {
          from: { opacity: "0", translate: "0 16px" },
          to: { opacity: "1", translate: "0 0" },
        },
        // Draws an SVG line with pathLength="1".
        strike: {
          from: { strokeDasharray: "1", strokeDashoffset: "1" },
          to: { strokeDasharray: "1", strokeDashoffset: "0" },
        },
      },
      animation: {
        "overlay-in": "overlay-in 400ms ease-out",
        strike: "strike 250ms ease-out both",
      },
    },
  },
  plugins: [],
};
