import { describe, expect, it } from "vitest";
import { sharePlatforms } from "./ShareButtons";

describe("share links", () => {
  const url = "https://onusondhan.com/investigation/INV-2026-ABC/প্রশাসন-ক্যাডার";
  const title = "প্রশাসন ক্যাডারের হাতে কারিগরি প্রকল্প & অভিযোগ";
  const links = Object.fromEntries(sharePlatforms(url, title, "Email").map((p) => [p.key, p.href]));

  it("encodes the Bangla URL and title for every platform", () => {
    for (const href of Object.values(links)) {
      expect(href).toContain(encodeURIComponent(url));
      expect(href).not.toContain(" ");
      expect(href).not.toContain("প্রশাসন");
    }
    expect(links.x).toContain(`text=${encodeURIComponent(title)}`);
  });

  it("uses each platform's share endpoint", () => {
    expect(links.facebook).toMatch(/^https:\/\/www\.facebook\.com\/sharer\/sharer\.php\?u=/);
    expect(links.whatsapp).toMatch(/^https:\/\/wa\.me\/\?text=/);
    expect(links.linkedin).toMatch(/^https:\/\/www\.linkedin\.com\/sharing\/share-offsite\/\?url=/);
    expect(links.telegram).toMatch(/^https:\/\/t\.me\/share\/url\?url=/);
    expect(links.email).toMatch(/^mailto:\?subject=/);
  });
});
