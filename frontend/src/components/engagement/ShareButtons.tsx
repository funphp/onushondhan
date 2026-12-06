"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { cn } from "@/components/ui/cn";
import { useI18n } from "@/i18n/client";

type Platform = { key: string; label: string; href: string; icon: ReactNode; color: string; mobileOnly?: boolean };

const svg = (d: string) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden>
    <path d={d} />
  </svg>
);

export function sharePlatforms(url: string, title: string, emailLabel: string): Platform[] {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  return [
    { key: "facebook", label: "Facebook", color: "#1877F2", href: `https://www.facebook.com/sharer/sharer.php?u=${u}`, icon: svg("M14 8.5V6.8c0-.8.2-1.3 1.4-1.3H17V2.3c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2H7.5V12h2.8v9.8H14V12h2.8l.4-3.5z") },
    { key: "whatsapp", label: "WhatsApp", color: "#25D366", href: `https://wa.me/?text=${t}%20${u}`, icon: svg("M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2m0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2m4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.3.8 3.2.7.5-.1 1.5-.6 1.7-1.2s.2-1.1.2-1.2l-.6-.2") },
    { key: "messenger", label: "Messenger", color: "#0084FF", mobileOnly: true, href: `fb-messenger://share/?link=${u}`, icon: svg("M12 2C6.4 2 2 6.1 2 11.7c0 2.9 1.2 5.5 3.2 7.2v3.1l3-1.6c1.2.3 2.4.5 3.8.5 5.6 0 10-4.1 10-9.7S17.6 2 12 2m1 13-2.5-2.7L5.6 15l5.4-5.7 2.6 2.7L18.4 9z") },
    { key: "x", label: "X", color: "#000000", href: `https://x.com/intent/post?url=${u}&text=${t}`, icon: svg("M17.8 2.5h3.2l-7 8 8.3 11h-6.5l-5-6.6-5.8 6.6H1.8l7.5-8.6-8-10.4h6.6l4.6 6.1zm-1.1 17h1.8L7.4 4.3H5.5z") },
    { key: "linkedin", label: "LinkedIn", color: "#0A66C2", href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`, icon: svg("M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5M3 9.5h4v12H3zm7 0h3.8v1.7h.1a4.2 4.2 0 0 1 3.8-2c4 0 4.8 2.6 4.8 6.1v6.2h-4v-5.5c0-1.3 0-3-1.8-3s-2.1 1.4-2.1 2.9v5.6h-4z") },
    { key: "telegram", label: "Telegram", color: "#26A5E4", href: `https://t.me/share/url?url=${u}&text=${t}`, icon: svg("M21.9 4.3 18.7 19.4c-.2 1.1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.3-5 9.1-8.2c.4-.4-.1-.6-.6-.2L6.2 13.1l-4.8-1.5c-1-.3-1.1-1 .2-1.5L20.5 2.9c.9-.3 1.6.2 1.4 1.4") },
    { key: "email", label: emailLabel, color: "#6B7280", href: `mailto:?subject=${t}&body=${u}`, icon: svg("M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1m9 7.6L4 7.4V17h16V7.4zm0-2.2L19 7H5z") },
  ];
}

const noSubscribe = () => () => undefined;

function track(id: string, platform: string) {
  void fetch(`/api/v1/investigations/${encodeURIComponent(id)}/share`, {
    method: "POST",
    credentials: "same-origin",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ platform }),
  }).catch(() => undefined);
}

/**
 * Share controls for a public report. `compact` is an icon row (under the headline);
 * `full` is a labelled block (end of the article). On devices with a system share sheet
 * (phones) a "Share" button opens it.
 */
export function ShareButtons({ id, url, title, variant = "full", className }: { id: string; url: string; title: string; variant?: "compact" | "full"; className?: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  // Browser capabilities: false during server rendering, read after hydration.
  const native = useSyncExternalStore(noSubscribe, () => typeof navigator.share === "function", () => false);
  const touch = useSyncExternalStore(noSubscribe, () => window.matchMedia("(pointer: coarse)").matches, () => false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      track(id, "copy_link");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt(t.share.copy, url);
    }
  };
  const nativeShare = async () => {
    try {
      await navigator.share({ title, url });
      track(id, "other");
    } catch {
      /* dismissed */
    }
  };

  const compact = variant === "compact";
  const platforms = sharePlatforms(url, title, t.share.email).filter((p) => !p.mobileOnly || touch);
  const btn = compact
    ? "inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-ink transition-colors hover:text-white"
    : "inline-flex h-10 items-center gap-2 rounded-md border border-line bg-surface px-3 text-sm text-ink transition-colors hover:text-white";

  return (
    <div className={cn(compact ? "flex flex-wrap items-center gap-2" : "rounded-lg border border-line bg-surface p-4", className)}>
      {compact ? <span className="mr-1 text-sm font-semibold text-muted">{t.share.title}:</span> : <h2 className="mb-1 font-display text-lg font-bold">{t.share.heading}</h2>}
      {!compact && <p className="mb-3 text-sm text-muted">{t.share.lead}</p>}
      <ul className={"flex flex-wrap gap-2"}>
        {native && (
          <li>
            <button type="button" onClick={nativeShare} title={t.share.native} aria-label={compact ? t.share.native : undefined}
              className={cn(btn, "border-accent bg-accent text-white hover:bg-accent/90", !compact && "font-semibold")}>
              {svg("M18 16a3 3 0 0 0-2.4 1.2l-6.7-3.4a3 3 0 0 0 0-1.6l6.7-3.4A3 3 0 1 0 15 7l-6.7 3.4a3 3 0 1 0 0 3.2l6.7 3.4A3 3 0 1 0 18 16")}
              {!compact && t.share.native}
            </button>
          </li>
        )}
        {platforms.map((p) => (
          <li key={p.key}>
            <a href={p.href} target="_blank" rel="noopener noreferrer" onClick={() => track(id, p.key)} title={p.label} aria-label={compact ? p.label : undefined}
              className={btn}
              onMouseEnter={(e) => { e.currentTarget.style.background = p.color; e.currentTarget.style.borderColor = p.color; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = ""; e.currentTarget.style.borderColor = ""; }}>
              {p.icon}
              {!compact && p.label}
            </a>
          </li>
        ))}
        <li>
          <button type="button" onClick={copy} title={copied ? t.share.copied : t.share.copy} aria-label={compact ? (copied ? t.share.copied : t.share.copy) : undefined}
            className={cn(btn, "hover:bg-ink hover:border-ink", copied && "border-success text-success")}>
            {copied ? svg("M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z") : svg("M10.6 13.4a1 1 0 0 1 0-1.4l3.4-3.4a1 1 0 1 1 1.4 1.4L12 13.4a1 1 0 0 1-1.4 0M8.5 20a4.5 4.5 0 0 1-3.2-7.7l2.1-2.1a1 1 0 1 1 1.4 1.4l-2.1 2.1a2.5 2.5 0 0 0 3.5 3.5l2.1-2.1a1 1 0 0 1 1.4 1.4l-2.1 2.1A4.5 4.5 0 0 1 8.5 20m7-6.8a1 1 0 0 1-.7-1.7l2.1-2.1a2.5 2.5 0 0 0-3.5-3.5l-2.1 2.1a1 1 0 0 1-1.4-1.4l2.1-2.1a4.5 4.5 0 0 1 6.4 6.4l-2.1 2.1a1 1 0 0 1-.8.2")}
            {!compact && (copied ? t.share.copied : t.share.copy)}
          </button>
          <span className="sr-only" aria-live="polite">{copied ? t.share.copiedAnnounce : ""}</span>
        </li>
      </ul>
    </div>
  );
}
