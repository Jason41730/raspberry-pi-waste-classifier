import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        planova: {
          primary: "#6366f1", // Indigo-500
          primaryDark: "#4f46e5", // Indigo-600
          primaryLight: "#818cf8", // Indigo-400
          secondary: "#8b5cf6", // Violet-500
          accent: "#a855f7", // Purple-500
          gradient: {
            from: "#6366f1", // Indigo
            to: "#8b5cf6", // Violet
          },
        },
      },
    },
  },
  plugins: [],
};
export default config;

