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
