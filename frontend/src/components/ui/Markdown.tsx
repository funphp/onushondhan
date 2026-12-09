import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Element } from "hast";
import { safeHref } from "@/lib/format";
import { isReportImage } from "@/lib/report-image";
import { parseYouTube } from "@/lib/youtube";
import { YouTubeEmbed } from "./YouTubeEmbed";

/** A paragraph that is nothing but a YouTube link becomes an embedded (click-to-play) video. */
function videoIn(node: Element | undefined) {
  const kids = (node?.children ?? []).filter((c) => !(c.type === "text" && !c.value.trim()));
  const only = kids.length === 1 ? kids[0] : null;
  return only && only.type === "element" && only.tagName === "a" ? parseYouTube(String(only.properties?.href ?? "")) : null;
}

/**
 * Renders user-authored Markdown safely: raw HTML is never rendered (no rehype-raw),
 * links are limited to http(s) and open with rel="noopener noreferrer ugc nofollow",
 * only pictures uploaded to our own server are shown (never arbitrary hosts), and a YouTube link on its own line becomes a
 * click-to-play video.
 */
export function Markdown({ children, className = "prose-report" }: { children: string | null | undefined; className?: string }) {
  if (!children) return null;
  return (
    <div className={className}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        components={{
          a: ({ href, children: c }) => {
            const safe = safeHref(href);
            return safe ? <a href={safe} rel="noopener noreferrer ugc nofollow" target="_blank">{c}</a> : <span>{c}</span>;
          },
          // Only pictures uploaded to our own server are shown; any other image address is not loaded.
          img: ({ src, alt, title }) =>
            isReportImage(src) ? (
              <span className="report-figure">
                {/* eslint-disable-next-line @next/next/no-img-element -- metadata-free rendition served by our API */}
                <img src={src} alt={alt ?? ""} loading="lazy" decoding="async" />
                {(title || alt) && <span className="report-caption">{title || alt}</span>}
              </span>
            ) : <span className="text-muted">[🖼 {alt ?? ""}]</span>,
          h1: ({ children: c }) => <h2>{c}</h2>,
          p: ({ node, children: c }) => {
            const video = videoIn(node);
            return video ? <YouTubeEmbed video={video} /> : <p>{c}</p>;
          },
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
