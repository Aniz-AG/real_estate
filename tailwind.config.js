/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
    "./app/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    container: {
      center: true,
      padding: { DEFAULT: "1rem", sm: "1.5rem", lg: "2rem" },
      screens: {
        "2xl": "1360px",
      },
    },
    extend: {
      fontFamily: {
        // Display: Archivo (light, tight tracking) — editorial grotesk headings
        display: ["var(--font-display)", "Archivo", "system-ui", "sans-serif"],
        // UI/body: Manrope — crisp geometric sans with tabular figures
        sans: ["var(--font-sans)", "Manrope", "system-ui", "sans-serif"],
        body: ["var(--font-sans)", "Manrope", "system-ui", "sans-serif"],
        // Legacy alias kept so older pages using font-grotesk still resolve
        grotesk: ["var(--font-sans)", "Manrope", "system-ui", "sans-serif"],
      },
      colors: {
        // VSK brand tokens
        ink: {
          DEFAULT: "#16140F",
          soft: "#2A2722",
          muted: "#6B665D",
        },
        paper: "#F4F2ED",
        mist: "#EAE6DF",
        line: "#E3DED5",
        sand: "#F5EBDD",
        sky: "#E3EAF2",
        terracotta: {
          50: "#FDF3EC",
          100: "#FBE6DA",
          200: "#F6CBB3",
          400: "#EE7E50",
          500: "#E0622B",
          600: "#C2491D",
          700: "#9E3A15",
        },
        // shadcn semantic tokens (driven by CSS variables in globals.css)
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
        tile: "1.25rem",
        panel: "1.75rem",
      },
      letterSpacing: {
        display: "-0.035em",
      },
      transitionTimingFunction: {
        // Expo-out: quick start, long gentle settle — the reference's feel
        out: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: 0 },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: 0 },
        },
        marquee: {
          from: { transform: "translate3d(0,0,0)" },
          to: { transform: "translate3d(-50%,0,0)" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        marquee: "marquee 40s linear infinite",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
