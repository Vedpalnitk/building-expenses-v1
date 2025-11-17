import { PropsWithChildren, ReactNode } from "react";
import { twMerge } from "tailwind-merge";

export type GlassVariant = "graphite" | "aurora" | "midnight" | "cobalt" | "sunset" | "rose";

const variantTokens: Record<GlassVariant, { bg: string; border: string; shadow: string }> = {
  graphite: {
    bg: "var(--panel-graphite-bg)",
    border: "var(--panel-graphite-border)",
    shadow: "var(--panel-graphite-shadow)",
  },
  aurora: {
    bg: "var(--panel-aurora-bg)",
    border: "var(--panel-aurora-border)",
    shadow: "var(--panel-aurora-shadow)",
  },
  midnight: {
    bg: "var(--panel-midnight-bg)",
    border: "var(--panel-midnight-border)",
    shadow: "var(--panel-midnight-shadow)",
  },
  cobalt: {
    bg: "var(--panel-cobalt-bg)",
    border: "var(--panel-cobalt-border)",
    shadow: "var(--panel-cobalt-shadow)",
  },
  sunset: {
    bg: "var(--panel-sunset-bg)",
    border: "var(--panel-sunset-border)",
    shadow: "var(--panel-sunset-shadow)",
  },
  rose: {
    bg: "var(--panel-rose-bg)",
    border: "var(--panel-rose-border)",
    shadow: "var(--panel-rose-shadow)",
  },
};

interface GlassPanelProps extends PropsWithChildren {
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
  className?: string;
  variant?: GlassVariant;
}

export function GlassPanel({
  title,
  subtitle,
  actions,
  className,
  variant = "graphite",
  children,
}: GlassPanelProps) {
  const tokens = variantTokens[variant];

  return (
    <section
      className={twMerge(
        "rounded-3xl border p-5 text-slate-100 shadow-2xl backdrop-blur-2xl transition-all duration-300 sm:p-6",
        className,
      )}
      style={{
        background: tokens?.bg,
        borderColor: tokens?.border,
        boxShadow: tokens?.shadow,
      }}
    >
      {(title || actions) && (
        <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && (
              <h2 className="text-lg font-semibold tracking-tight text-white">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-sm text-slate-200">{subtitle}</p>
            )}
          </div>
          {actions && <div className="text-sm text-slate-100">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}
