import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";

const hsl = (name: string) => `hsl(var(--${name}) / <alpha-value>)`;

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        shell: {
          DEFAULT: hsl("shell"),
          2: hsl("shell-2"),
          3: hsl("shell-3"),
        },
        "on-shell": {
          DEFAULT: hsl("on-shell"),
          muted: hsl("on-shell-muted"),
        },
        signal: hsl("signal"),
        surface: hsl("surface"),
        border: hsl("border"),
        background: hsl("background"),
        foreground: hsl("foreground"),
        "ink-2": hsl("ink-2"),
        muted: {
          DEFAULT: hsl("muted"),
          foreground: hsl("muted-foreground"),
        },
        line: {
          act: hsl("line-act"),
          wait: hsl("line-wait"),
          block: hsl("line-block"),
          escalate: hsl("line-escalate"),
          skip: hsl("line-skip"),
        },
        ink: {
          act: hsl("ink-act"),
          wait: hsl("ink-wait"),
          block: hsl("ink-block"),
          escalate: hsl("ink-escalate"),
        },
        card: {
          DEFAULT: hsl("card"),
          foreground: hsl("card-foreground"),
        },
        primary: {
          DEFAULT: hsl("primary"),
          foreground: hsl("primary-foreground"),
        },
        accent: {
          DEFAULT: hsl("accent"),
          foreground: hsl("accent-foreground"),
        },
        success: hsl("success"),
        warning: hsl("warning"),
        danger: hsl("danger"),
      },
      borderRadius: {
        DEFAULT: "2px",
        panel: "0px",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        // Reference numbers: the same grotesk, tabular (see globals.css).
        mono: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      fontSize: {
        // Product scale, ratio ~1.2
        xs: ["0.75rem", { lineHeight: "1.1rem" }],
        sm: ["0.875rem", { lineHeight: "1.35rem" }],
        base: ["1rem", { lineHeight: "1.55rem" }],
        lg: ["1.25rem", { lineHeight: "1.75rem" }],
        xl: ["1.5rem", { lineHeight: "2rem" }],
        "2xl": ["2rem", { lineHeight: "2.4rem" }],
        "3xl": ["2.75rem", { lineHeight: "3rem" }],
        "4xl": ["3.5rem", { lineHeight: "3.6rem" }],
      },
    },
  },
  plugins: [tailwindcssAnimate],
};

export default config;
