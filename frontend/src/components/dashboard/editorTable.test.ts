import { Editor } from "@tiptap/core";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Markdown } from "@tiptap/markdown";
import StarterKit from "@tiptap/starter-kit";
import { afterEach, describe, expect, it } from "vitest";
import { ReportTable } from "./editorTable";

let editor: Editor | null = null;
afterEach(() => editor?.destroy());

const make = (content: string) =>
  (editor = new Editor({ extensions: [StarterKit, TaskList, TaskItem, ...ReportTable, Markdown], content, contentType: "markdown" }));

describe("tables and checklists in the report editor", () => {
  it("reads a Markdown table and saves it back as one", () => {
    const e = make("Intro\n\n| প্রকল্প | ব্যয় |\n| --- | --- |\n| আইসিটি | **১০** কোটি |\n\nAfter");
    expect(e.getJSON().content?.map((n) => n.type)).toEqual(["paragraph", "table", "paragraph"]);
    const md = e.getMarkdown();
    expect(md).toMatch(/\|\s*প্রকল্প\s*\|\s*ব্যয়\s*\|/);
    expect(md).toMatch(/\|\s*-+\s*\|\s*-+\s*\|/);
    expect(md).toContain("**১০** কোটি");
    expect(make(md).getJSON()).toEqual(make("Intro\n\n| প্রকল্প | ব্যয় |\n| --- | --- |\n| আইসিটি | **১০** কোটি |\n\nAfter").getJSON());
  });

  it("inserts a table with a header row, adds rows/columns and stays valid Markdown", () => {
    const e = make("Text");
    e.commands.focus("end");
    expect(e.commands.insertTable({ rows: 2, cols: 2, withHeaderRow: true })).toBe(true);
    e.commands.insertContent("A");
    e.commands.addColumnAfter();
    e.commands.addRowAfter();
    const md = e.getMarkdown();
    const rows = md.split("\n").filter((l) => l.trim().startsWith("|"));
    expect(rows).toHaveLength(4); // header, separator, two body rows
    expect(rows.every((r) => (r.match(/\|/g) ?? []).length === 4)).toBe(true);
    expect(rows[0]).toContain("A");
  });

  it("escapes pipes typed inside a cell", () => {
    const e = make("| a | b |\n| --- | --- |\n| x \\| y | z |");
    expect(make(e.getMarkdown()).getText()).toContain("x | y");
  });

  it("keeps checklists as GFM task items", () => {
    const e = make("- [ ] open\n- [x] done");
    expect(e.getMarkdown()).toMatch(/- \[ \] open\n- \[x\] done/);
  });
});

describe("pictures in the report editor", () => {
  const src = "/api/v1/investigations/INV-2026-SWWTW5BM/images/01kc0000000000000000000000";
  const withImages = async (content: string) => {
    const { ReportImage } = await import("./ReportImageNode");
    return (editor = new Editor({ extensions: [StarterKit, ReportImage, Markdown], content, contentType: "markdown" }));
  };

  it("keeps our own pictures as Markdown images", async () => {
    const e = await withImages(`Before\n\n![গুদামে পড়ে থাকা যন্ত্র](${src})\n\nAfter`);
    expect(JSON.stringify(e.getJSON())).toContain('"type":"image"');
    expect(e.getMarkdown()).toContain(`![গুদামে পড়ে থাকা যন্ত্র](${src})`);
  });

  it("inserts an uploaded picture with setImage", async () => {
    const e = await withImages("Text");
    e.commands.focus("end");
    e.commands.setImage({ src, alt: "ছবি" });
    expect(e.getMarkdown()).toContain(`![ছবি](${src})`);
  });

  it("does not accept pictures pasted as HTML from other sites", async () => {
    const e = await withImages("");
    e.commands.setContent('<p>x</p><img src="https://evil.example/pixel.gif">');
    expect(e.getMarkdown()).not.toContain("evil.example");
  });
});
