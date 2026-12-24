import type { Config } from "tailwindcss";
import colors from "tailwindcss/colors";
import tailwindcssAnimate from "tailwindcss-animate";

// Existing utilities use the same shade for different purposes. Resolve each
// by property so e.g. red text brightens without lightening a red action button.
// Keep Tailwind's original RGB values and opacity modifiers in light mode.
const shades = (palette: Record<number, string>, tokens: Record<number, string>) =>
  Object.fromEntries(Object.entries(tokens).map(([step, token]) => {
    const hex = palette[Number(step)];
    const rgb = hex.slice(1).match(/../g)!.map((part) => parseInt(part, 16)).join(" ");
    return [step, `rgb(var(--${token}, ${rgb}) / <alpha-value>)`];
  }));

const statusPalettes = {
  blue: colors.blue, sky: colors.sky, emerald: colors.emerald, amber: colors.amber,
  red: colors.red, rose: colors.rose, purple: colors.purple, orange: colors.orange,
};

const statusShades = (role: "surface" | "border" | "text", steps: number[]) =>
  Object.fromEntries(Object.entries(statusPalettes).map(([name, palette]) => [
    name, shades(palette, Object.fromEntries(steps.map(step => [step, `${name}-${role}`]))),
  ]));

export default {
  darkMode: ["class"],
  content: ["./pages/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      backgroundColor: {
        // Legacy white panels follow the card surface. Use primary-foreground for white on blue.
        white: "hsl(var(--card))",
        slate: shades(colors.slate, { 50: "canvas", 100: "subtle", 200: "raised", 300: "neutral" }),
        ...statusShades("surface", [50, 100]),
      },
      gradientColorStops: {
        white: "hsl(var(--card))",
        slate: shades(colors.slate, { 50: "canvas" }),
      },
      borderColor: {
        slate: shades(colors.slate, { 100: "divider", 200: "divider", 300: "neutral" }),
        ...statusShades("border", [100, 200, 300]),
      },
      textColor: {
        primary: { DEFAULT: "hsl(var(--link))", dark: "hsl(var(--link-strong))" },
        destructive: { DEFAULT: "hsl(var(--danger-text))" },
        slate: shades(colors.slate, {
          400: "hint", 500: "hint", 600: "body", 700: "body", 800: "heading", 900: "heading", 950: "heading",
        }),
        ...statusShades("text", [500, 600, 700, 800, 900, 950]),
        yellow: shades(colors.yellow, { 700: "amber-text" }),
      },
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        page: "hsl(var(--page))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
          light: "hsl(var(--primary-light))",
          dark: "hsl(var(--primary-dark))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
          dark: "hsl(var(--destructive-dark))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
          light: "hsl(var(--accent-light))",
        },
        success: {
          DEFAULT: "hsl(var(--success))",
          foreground: "hsl(var(--success-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        sidebar: {
          DEFAULT: "hsl(var(--sidebar-background))",
          foreground: "hsl(var(--sidebar-foreground))",
          primary: "hsl(var(--sidebar-primary))",
          "primary-foreground": "hsl(var(--sidebar-primary-foreground))",
          accent: "hsl(var(--sidebar-accent))",
          "accent-foreground": "hsl(var(--sidebar-accent-foreground))",
          border: "hsl(var(--sidebar-border))",
          ring: "hsl(var(--sidebar-ring))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      keyframes: {
        "accordion-down": {
          from: {
            height: "0",
          },
          to: {
            height: "var(--radix-accordion-content-height)",
          },
        },
        "accordion-up": {
          from: {
            height: "var(--radix-accordion-content-height)",
          },
          to: {
            height: "0",
          },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [tailwindcssAnimate],
} satisfies Config;
