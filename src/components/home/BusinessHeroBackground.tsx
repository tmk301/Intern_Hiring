import React from "react";

export const BusinessHeroBackground: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden bg-gradient-to-br from-[#0a1938] via-[#123582] to-[#1d4ed8] dark:from-background dark:via-[#102653] dark:to-primary-dark"
    >
      {/* Crisp architectural business grid */}
      <div
        className="absolute inset-0 opacity-90"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(147, 197, 253, 0.13) 1px, transparent 1px), linear-gradient(to bottom, rgba(147, 197, 253, 0.13) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
          WebkitMaskImage:
            "radial-gradient(ellipse 90% 85% at 50% 50%, rgba(0,0,0,0.65) 0%, rgba(0,0,0,1) 68%, transparent 100%)",
          maskImage:
            "radial-gradient(ellipse 90% 85% at 50% 50%, rgba(0,0,0,0.65) 0%, rgba(0,0,0,1) 68%, transparent 100%)",
        }}
      />

      {/* Luminous deep-blue & gold corporate glows */}
      <div className="hero-biz-pulse absolute -left-20 -top-24 h-80 w-80 rounded-full bg-sky-400/25 blur-3xl" />
      <div className="hero-biz-pulse-delayed absolute -bottom-24 -right-20 h-96 w-96 rounded-full bg-blue-400/25 blur-3xl" />
      <div className="hero-biz-pulse absolute right-1/4 top-8 h-56 w-56 rounded-full bg-amber-400/15 blur-3xl" />

      {/* Fast gliding light beams along architectural grid lines */}
      <span
        className="hero-biz-beam-x absolute left-0 top-[20%] h-px w-52 bg-gradient-to-r from-transparent via-sky-300/80 to-transparent"
        style={{ animationDelay: "0s" }}
      />
      <span
        className="hero-biz-beam-x absolute left-0 top-[52%] h-px w-44 bg-gradient-to-r from-transparent via-primary-foreground/60 to-transparent"
        style={{ animationDelay: "-1.8s", animationDuration: "5.2s" }}
      />
      <span
        className="hero-biz-beam-x absolute left-0 top-[80%] h-px w-60 bg-gradient-to-r from-transparent via-amber-300/80 to-transparent"
        style={{ animationDelay: "-3.1s", animationDuration: "5.8s" }}
      />
      <span
        className="hero-biz-beam-y absolute left-[16%] top-0 h-40 w-px bg-gradient-to-b from-transparent via-sky-300/75 to-transparent"
        style={{ animationDelay: "-0.8s" }}
      />
      <span
        className="hero-biz-beam-y absolute left-[48%] top-0 h-36 w-px bg-gradient-to-b from-transparent via-primary-foreground/45 to-transparent"
        style={{ animationDelay: "-2.4s", animationDuration: "4.6s" }}
      />
      <span
        className="hero-biz-beam-y absolute right-[18%] top-0 h-44 w-px bg-gradient-to-b from-transparent via-amber-300/70 to-transparent"
        style={{ animationDelay: "-1.5s", animationDuration: "4.8s" }}
      />

      {/* Geometric SVG corporate network vectors */}
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 1440 600"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <defs>
          <linearGradient id="biz-line-cyan" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#93c5fd" stopOpacity="0.06" />
            <stop offset="50%" stopColor="#7dd3fc" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#93c5fd" stopOpacity="0.06" />
          </linearGradient>
          <linearGradient id="biz-line-gold" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#fcd34d" stopOpacity="0.06" />
            <stop offset="50%" stopColor="#fbbf24" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#fcd34d" stopOpacity="0.06" />
          </linearGradient>
        </defs>

        {/* Left flank vectors */}
        <path
          d="M-40 490 L165 335 L275 135 L435 55"
          stroke="url(#biz-line-cyan)"
          strokeWidth="1.6"
          strokeDasharray="7 8"
          className="hero-biz-dash"
        />
        <path
          d="M35 115 L195 225 L145 455"
          stroke="url(#biz-line-gold)"
          strokeWidth="1.4"
          strokeDasharray="5 7"
          className="hero-biz-dash-reverse"
        />

        {/* Right flank vectors */}
        <path
          d="M1480 125 L1255 255 L1145 455 L975 545"
          stroke="url(#biz-line-cyan)"
          strokeWidth="1.6"
          strokeDasharray="7 8"
          className="hero-biz-dash-reverse"
        />
        <path
          d="M1385 475 L1215 350 L1285 115"
          stroke="url(#biz-line-gold)"
          strokeWidth="1.4"
          strokeDasharray="5 7"
          className="hero-biz-dash"
        />

        {/* Glowing geometric nodes */}
        <circle cx="165" cy="335" r="4.5" fill="#7dd3fc" fillOpacity="0.85" />
        <circle cx="275" cy="135" r="4" fill="#fbbf24" fillOpacity="0.9" />
        <circle cx="195" cy="225" r="3.5" fill="#ffffff" fillOpacity="0.7" />
        <circle cx="1255" cy="255" r="4.5" fill="#7dd3fc" fillOpacity="0.85" />
        <circle cx="1145" cy="455" r="4" fill="#fbbf24" fillOpacity="0.9" />
        <circle cx="1215" cy="350" r="3.5" fill="#ffffff" fillOpacity="0.7" />
      </svg>

      {/* Top-right fast rotating concentric orbital rings */}
      <div className="hero-biz-orbit absolute -right-20 -top-24 hidden h-80 w-80 items-center justify-center rounded-full border border-dashed border-sky-300/35 sm:flex">
        <div className="relative h-56 w-56 rounded-full border border-white/25">
          <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-sky-300 shadow-[0_0_12px_rgba(125,211,252,0.95)]" />
          <span className="absolute -right-1 bottom-6 h-2.5 w-2.5 rounded-full bg-amber-300 shadow-[0_0_12px_rgba(252,211,77,0.95)]" />
        </div>
      </div>

      {/* Bottom-left fast rotating orbital ring */}
      <div className="hero-biz-orbit-reverse absolute -bottom-28 -left-24 hidden h-72 w-72 items-center justify-center rounded-full border border-white/25 sm:flex">
        <div className="relative h-48 w-48 rounded-full border border-dashed border-sky-300/35">
          <span className="absolute -right-1.5 top-1/2 h-3 w-3 -translate-y-1/2 rounded-full bg-sky-300 shadow-[0_0_12px_rgba(125,211,252,0.95)]" />
        </div>
      </div>

      {/* Left floating frosted glass squares, circles & diamonds */}
      <div className="hero-biz-float absolute left-[5%] top-[16%] h-14 w-14 rounded-xl border border-white/30 bg-primary-foreground/10 shadow-lg backdrop-blur-sm">
        <div className="m-2.5 h-9 w-9 rounded-md border border-sky-300/40 bg-sky-300/15" />
      </div>
      <div
        className="hero-biz-diamond-reverse absolute left-[12%] top-[58%] h-11 w-11 rounded-md border border-sky-300/45 bg-sky-300/15 shadow-md backdrop-blur-[2px]"
        style={{ animationDelay: "-1.2s" }}
      />
      <div
        className="hero-biz-diamond absolute bottom-[14%] left-[21%] hidden h-7 w-7 rounded-sm border border-amber-300/70 bg-amber-300/25 shadow-sm md:block"
        style={{ animationDelay: "-2.1s" }}
      />
      <div
        className="hero-biz-float-reverse absolute left-[23%] top-[18%] hidden h-9 w-9 rounded-full border-2 border-sky-300/40 bg-primary-foreground/10 lg:block"
        style={{ animationDelay: "-0.7s" }}
      />
      <div
        className="hero-biz-float absolute left-[4%] bottom-[22%] hidden h-6 w-6 rounded-md border border-white/30 bg-primary-foreground/15 md:block"
        style={{ animationDelay: "-1.9s" }}
      />

      {/* Right floating frosted glass squares, circles & diamonds */}
      <div
        className="hero-biz-float-reverse absolute right-[7%] top-[20%] flex h-16 w-16 items-center justify-center rounded-2xl border border-white/30 bg-primary-foreground/10 shadow-lg backdrop-blur-sm"
        style={{ animationDelay: "-0.9s" }}
      >
        <div className="h-8 w-8 rotate-45 rounded-md border border-amber-300/65 bg-amber-300/20" />
      </div>
      <div
        className="hero-biz-diamond absolute bottom-[22%] right-[11%] h-12 w-12 rounded-lg border border-sky-300/45 bg-primary-foreground/10 shadow-md backdrop-blur-[2px]"
        style={{ animationDelay: "-1.6s" }}
      />
      <div
        className="hero-biz-diamond-reverse absolute right-[21%] top-[13%] hidden h-6 w-6 rounded-sm border border-amber-300/65 bg-amber-300/25 lg:block"
        style={{ animationDelay: "-2.6s" }}
      />
      <div
        className="hero-biz-float absolute bottom-[15%] right-[23%] hidden h-10 w-10 rounded-full border-2 border-sky-300/40 bg-sky-300/15 md:block"
        style={{ animationDelay: "-1.1s" }}
      />
      <div
        className="hero-biz-float-reverse absolute bottom-[44%] right-[4%] hidden h-8 w-8 rounded-lg border border-white/30 bg-primary-foreground/10 lg:block"
        style={{ animationDelay: "-2.3s" }}
      />

      {/* Subtle deep-navy vignette around center text for crisp legibility */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 60% 58% at 50% 50%, rgba(10, 25, 56, 0.38) 0%, rgba(10, 25, 56, 0.12) 65%, transparent 100%)",
        }}
      />

      {/* Smooth bottom fade below the initial viewport, blending into the About section */}
      <div
        className="absolute inset-x-0 bottom-0 h-36"
        style={{
          background:
            "linear-gradient(to bottom, transparent, hsl(var(--background) / 0.18) 38%, hsl(var(--background) / 0.68) 76%, hsl(var(--background)))",
        }}
      />
    </div>
  );
};
