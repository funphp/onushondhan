import { ImageResponse } from "next/og";
import { BRAND_MARK_DATA_URL } from "@/lib/brand-mark";

/**
 * 1200×630 social-share card for a public report (Open Graph / X). Facebook and others want
 * about 1.91:1 and at least 1200 px wide; report covers can be as small as 600×250, so the cover
 * is filled to that frame with the site name on it. Reports without a cover get a branded card.
 * Only published/archived reports have a cover available from the public API.
 */
const API = (process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8000").replace(/\/$/, "") + "/api/v1";
const INTERNAL_TOKEN = process.env.INTERNAL_API_TOKEN;
const SIZE = { width: 1200, height: 630 };
const ID = /^INV-\d{4}-[A-Z0-9]{4,16}$/;

async function coverDataUrl(id: string): Promise<string | null> {
  try {
    const res = await fetch(`${API}/investigations/${encodeURIComponent(id)}/cover`, {
      headers: INTERNAL_TOKEN ? { "X-Internal-Token": INTERNAL_TOKEN } : {},
      next: { revalidate: 3600 },
    });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !/^image\/(jpeg|png)$/.test(type)) return null;
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

function Brand({ dark }: { dark: boolean }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 22px", borderRadius: 999, background: dark ? "rgba(17,17,17,0.82)" : "#ffffff" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- rendered by ImageResponse, not the browser */}
      <img src={BRAND_MARK_DATA_URL} width={44} height={44} alt="" style={{ background: "#fbfaf7", borderRadius: 999 }} />
      <div style={{ fontSize: 34, fontWeight: 700, color: dark ? "#ffffff" : "#1b1f24" }}>onusondhan.com</div>
    </div>
  );
}

export async function GET(_req: Request, ctx: RouteContext<"/og/investigation/[id]">) {
  const { id } = await ctx.params;
  if (!ID.test(id)) return new Response("Not found", { status: 404 });
  const cover = await coverDataUrl(id);

  const card = cover ? (
    <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "#111" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- rendered by ImageResponse, not the browser */}
      <img src={cover} width={SIZE.width} height={SIZE.height} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 200, display: "flex", background: "linear-gradient(to top, rgba(0,0,0,0.55), rgba(0,0,0,0))" }} />
      <div style={{ position: "absolute", left: 40, bottom: 36, display: "flex" }}><Brand dark /></div>
    </div>
  ) : (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#fbfaf7", borderTop: "18px solid #1b1f24" }}>
      <div style={{ display: "flex", fontSize: 30, letterSpacing: 4, color: "#56606b" }}>{`FILE ${id.replace(/^INV-/, "")}`}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 48 }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- rendered by ImageResponse, not the browser */}
        <img src={BRAND_MARK_DATA_URL} width={200} height={200} alt="" />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 80, fontWeight: 700, letterSpacing: -2, color: "#1b1f24" }}>onusondhan.com</div>
          <div style={{ fontSize: 36, marginTop: 12, color: "#0f5c63" }}>Independent investigation</div>
        </div>
      </div>
      <div style={{ display: "flex", fontSize: 24, color: "#56606b" }}>Publication is not verification. Investigators are responsible for their own reports.</div>
    </div>
  );

  return new ImageResponse(card, { ...SIZE, headers: { "Cache-Control": "public, max-age=86400, s-maxage=86400" } });
}
