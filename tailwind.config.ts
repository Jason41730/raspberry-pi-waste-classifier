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
          cadetBlue: "#5F9EA0", // CadetBlue - 當前使用
          cadetBlueDark: "#4a7d7f", // 深色版本
          cadetBlueLight: "#7ab5b7", // 淺色版本
          mediumTurquoise: "#48D1CC", // Medium Turquoise - 備選
          mediumTurquoiseDark: "#3ab0ac", // 深色版本
          mediumTurquoiseLight: "#5ee3dd", // 淺色版本
          coral: "#FF7F50", // Coral
          coralDark: "#e66a3a", // 深色版本
          coralLight: "#ff9d75", // 淺色版本
          primary: "#5F9EA0", // 使用 CadetBlue 作為主色
          primaryDark: "#4a7d7f",
          primaryLight: "#7ab5b7",
          secondary: "#FF7F50", // 使用 Coral 作為輔助色
          accent: "#FF7F50",
        },
      },
    },
  },
  plugins: [],
};
export default config;

