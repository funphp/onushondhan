"use client";

import { Markdown } from "@tiptap/markdown";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Placeholder } from "@tiptap/extensions";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { useCallback, useId, useRef, useState, type ReactNode } from "react";
import { cn } from "@/components/ui/cn";
import { useI18n } from "@/i18n/client";
import { safeHref } from "@/lib/format";
import { REPORT_IMAGE_MAX_BYTES, REPORT_IMAGE_TYPES } from "@/lib/report-image";
import { ReportTable } from "./editorTable";
import { ReportImage, type ImageUploader } from "./ReportImageNode";
import { YouTubeVideo } from "./YouTubeNode";

/**
 * Word-processor style editor for the report body. Content is stored as Markdown (the same
 * format the public page renders without raw HTML), so only formatting that Markdown can
 * express is offered: headings, bold/italic/strike, inline code, lists, checklists, quotes,
 * code blocks, tables, links, dividers and pictures uploaded to our server — plus YouTube
 * videos, stored as a YouTube link on its own line (paste a YouTube link anywhere to embed it).
 */
export function RichTextEditor({ label, value, onChange, hint, error, disabled, placeholder, uploadImage }: {
  label: ReactNode; value: string; onChange: (markdown: string) => void; hint?: ReactNode; error?: string; disabled?: boolean; placeholder?: string;
  /** Uploads a picture and resolves to its URL; without it the editor offers no pictures. */
  uploadImage?: (file: File) => Promise<string>;
}) {
  const id = useId();
  const { t } = useI18n();
  const [uploading, setUploading] = useState(0);
  const [imageError, setImageError] = useState<string | null>(null);
  // Checks type/size, tracks progress and reports errors; used by the button, paste and drop.
  const tb = t.editor.toolbar;
  const checkedUpload = useCallback<ImageUploader>(async (file) => {
    setImageError(null);
    if (!uploadImage) return null;
    if (!REPORT_IMAGE_TYPES.includes(file.type)) return setImageError(tb.imageType), null;
    if (file.size > REPORT_IMAGE_MAX_BYTES) return setImageError(tb.imageSize), null;
    setUploading((n) => n + 1);
    try {
      return await uploadImage(file);
    } catch (e) {
      setImageError(e instanceof Error && e.message ? e.message : tb.imageFailed);
      return null;
    } finally {
      setUploading((n) => n - 1);
    }
  }, [uploadImage, tb]);
  const upload = uploadImage ? checkedUpload : null;
  const editor = useEditor({
    immediatelyRender: false,
    editable: !disabled,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        underline: false, // not expressible in Markdown
        link: { openOnClick: false, autolink: true, protocols: ["http", "https"], defaultProtocol: "https", isAllowedUri: (url) => safeHref(url) !== null },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      ...ReportTable,
      ...(upload ? [ReportImage.configure({ upload })] : []),
      Markdown,
      YouTubeVideo,
      Placeholder.configure({ placeholder: placeholder ?? "" }),
    ],
    content: value,
    contentType: "markdown",
    editorProps: {
      attributes: {
        id,
        role: "textbox",
        "aria-multiline": "true",
        "aria-labelledby": `${id}-label`,
        ...(hint ? { "aria-describedby": `${id}-hint` } : {}),
        ...(error ? { "aria-invalid": "true" } : {}),
        class: "prose-report min-h-[28rem] px-4 py-3 focus:outline-none",
      },
    },
    onUpdate: ({ editor: e }) => onChange(e.getMarkdown()),
  });

  return (
    <div className="flex flex-col gap-1">
      <span id={`${id}-label`} className="text-sm font-medium">{label}</span>
      <div className={cn("rounded-md border bg-surface focus-within:ring-2 focus-within:ring-accent/40", error ? "border-danger" : "border-line", disabled && "opacity-70")}>
        {editor && !disabled && <Toolbar editor={editor} upload={upload} uploading={uploading > 0} />}
        <EditorContent editor={editor} />
        {!editor && <div className="min-h-[28rem]" aria-hidden />}
      </div>
      {uploading > 0 && <p role="status" className="text-sm text-muted">{t.editor.toolbar.imageUploading}</p>}
      {imageError && <p role="alert" className="text-sm text-danger">{imageError}</p>}
      {hint && <p id={`${id}-hint`} className="text-xs text-muted">{hint}</p>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}

function Toolbar({ editor, upload, uploading }: { editor: Editor; upload: ImageUploader | null; uploading: boolean }) {
  const { t } = useI18n();
  const tb = t.editor.toolbar;
  const fileInput = useRef<HTMLInputElement>(null);
  const addImages = async (files: FileList | null) => {
    for (const file of Array.from(files ?? [])) {
      const src = await upload?.(file);
      if (!src) continue;
      const alt = window.prompt(tb.imageAltPrompt, "") ?? "";
      editor.chain().focus().setImage({ src, alt: alt.trim() }).run();
    }
    if (fileInput.current) fileInput.current.value = "";
  };
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      h2: e.isActive("heading", { level: 2 }), h3: e.isActive("heading", { level: 3 }),
      bold: e.isActive("bold"), italic: e.isActive("italic"), strike: e.isActive("strike"),
      code: e.isActive("code"), codeBlock: e.isActive("codeBlock"), task: e.isActive("taskList"),
      table: e.isActive("table"), headerRow: e.isActive("tableHeader"),
      bullet: e.isActive("bulletList"), ordered: e.isActive("orderedList"), quote: e.isActive("blockquote"), link: e.isActive("link"),
      canUndo: e.can().undo(), canRedo: e.can().redo(),
    }),
  });

  const setLink = () => {
    if (s.link) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    const input = window.prompt(tb.linkPrompt, "https://");
    if (input === null) return;
    const href = safeHref(input.trim());
    if (!href) {
      window.alert(tb.linkInvalid);
      return;
    }
    const chain = editor.chain().focus().extendMarkRange("link");
    if (editor.state.selection.empty) chain.insertContent({ type: "text", text: href, marks: [{ type: "link", attrs: { href } }] }).run();
    else chain.setLink({ href }).run();
  };

  const addVideo = () => {
    const input = window.prompt(tb.youtubePrompt, "https://www.youtube.com/watch?v=");
    if (input === null) return;
    if (!editor.chain().focus().insertYouTube(input.trim()).run()) window.alert(tb.youtubeInvalid);
  };

  const c = () => editor.chain().focus();
  const buttons: ButtonDef[] = [
    { label: tb.heading, icon: <span className="font-bold">H2</span>, on: s.h2, run: () => c().toggleHeading({ level: 2 }).run() },
    { label: tb.subheading, icon: <span className="font-bold">H3</span>, on: s.h3, run: () => c().toggleHeading({ level: 3 }).run() },
    "sep",
    { label: tb.bold, icon: <span className="font-bold">B</span>, on: s.bold, run: () => c().toggleBold().run() },
    { label: tb.italic, icon: <span className="font-serif italic">I</span>, on: s.italic, run: () => c().toggleItalic().run() },
    { label: tb.strike, icon: <span className="line-through">S</span>, on: s.strike, run: () => c().toggleStrike().run() },
    { label: tb.code, icon: <Icon d="m8 7-5 5 5 5M16 7l5 5-5 5" />, on: s.code, run: () => c().toggleCode().run() },
    { label: s.link ? tb.unlink : tb.link, icon: <Icon d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />, on: s.link, run: setLink },
    "sep",
    { label: tb.bulletList, icon: <Icon d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />, on: s.bullet, run: () => c().toggleBulletList().run() },
    { label: tb.orderedList, icon: <Icon d="M10 6h10M10 12h10M10 18h10M4 4.5h1v4M4 8.5h2M4 14.5a1 1 0 0 1 2 0c0 1-2 1.5-2 3h2" />, on: s.ordered, run: () => c().toggleOrderedList().run() },
    { label: tb.taskList, icon: <Icon d="M3 5.5 4.5 7 7 4.5M3 12.5 4.5 14 7 11.5M3 19.5 4.5 21 7 18.5M11 6h10M11 13h10M11 20h10" />, on: s.task, run: () => c().toggleTaskList().run() },
    { label: tb.quote, icon: <Icon d="M7 7h4v6H5v-2a4 4 0 0 1 2-4m8 0h4v6h-6v-2a4 4 0 0 1 2-4" />, on: s.quote, run: () => c().toggleBlockquote().run() },
    { label: tb.codeBlock, icon: <Icon d="M4 4h16v16H4zM9 9l-2.5 3L9 15M15 9l2.5 3L15 15" />, on: s.codeBlock, run: () => c().toggleCodeBlock().run() },
    { label: tb.divider, icon: <Icon d="M4 12h16" />, run: () => c().setHorizontalRule().run() },
    { label: tb.table, icon: <Icon d="M3 5h18v14H3zM3 10h18M3 15h18M9 5v14M15 5v14" />, on: s.table, run: () => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(), disabled: s.table },
    ...(upload ? [{ label: uploading ? tb.imageUploading : tb.image, icon: <Icon d="M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1m4.5 6a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3M21 15l-5-5-9 9" />, run: () => fileInput.current?.click(), disabled: uploading }] : []),
    { label: tb.youtube, icon: <Icon d="M3 8.5a3 3 0 0 1 2.6-3C7.6 5.2 9.8 5 12 5s4.4.2 6.4.5A3 3 0 0 1 21 8.5v7a3 3 0 0 1-2.6 3c-2 .3-4.2.5-6.4.5s-4.4-.2-6.4-.5A3 3 0 0 1 3 15.5zM10 9.5v5l4.5-2.5z" />, run: addVideo },
    "sep",
    { label: tb.undo, icon: <Icon d="M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3" />, run: () => c().undo().run(), disabled: !s.canUndo },
    { label: tb.redo, icon: <Icon d="m15 14 5-5-5-5M20 9H9a5 5 0 0 0 0 10h3" />, run: () => c().redo().run(), disabled: !s.canRedo },
  ];

  const tableButtons: ButtonDef[] = [
    { label: tb.rowAbove, icon: <TextIcon>{tb.rowAboveShort}</TextIcon>, run: () => c().addRowBefore().run() },
    { label: tb.rowBelow, icon: <TextIcon>{tb.rowBelowShort}</TextIcon>, run: () => c().addRowAfter().run() },
    { label: tb.deleteRow, icon: <TextIcon>{tb.deleteRowShort}</TextIcon>, run: () => c().deleteRow().run() },
    "sep",
    { label: tb.colLeft, icon: <TextIcon>{tb.colLeftShort}</TextIcon>, run: () => c().addColumnBefore().run() },
    { label: tb.colRight, icon: <TextIcon>{tb.colRightShort}</TextIcon>, run: () => c().addColumnAfter().run() },
    { label: tb.deleteCol, icon: <TextIcon>{tb.deleteColShort}</TextIcon>, run: () => c().deleteColumn().run() },
    "sep",
    { label: tb.deleteTable, icon: <TextIcon danger>{tb.deleteTableShort}</TextIcon>, run: () => c().deleteTable().run() },
  ];

  return (
    <div className="sticky top-0 z-10 rounded-t-md border-b border-line bg-surface">
      {upload && <input ref={fileInput} type="file" accept={REPORT_IMAGE_TYPES.join(",")} multiple className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => void addImages(e.target.files)} />}
      <ButtonRow label={tb.label} buttons={buttons} />
      {s.table && <ButtonRow label={tb.tableTools} buttons={tableButtons} className="border-t border-line bg-accent-soft/40" />}
    </div>
  );
}

type ButtonDef = { label: string; icon: ReactNode; on?: boolean; run: () => void; disabled?: boolean } | "sep";

function ButtonRow({ label, buttons, className }: { label: string; buttons: ButtonDef[]; className?: string }) {
  return (
    <div role="toolbar" aria-label={label} className={cn("flex flex-wrap items-center gap-0.5 p-1.5", className)}>
      {buttons.map((b, i) =>
        b === "sep" ? <span key={i} aria-hidden className="mx-1 h-5 w-px bg-line" /> : (
          <button key={b.label} type="button" title={b.label} aria-label={b.label} aria-pressed={b.on === undefined ? undefined : b.on} disabled={b.disabled}
            onMouseDown={(e) => e.preventDefault()} onClick={b.run}
            className={cn("inline-flex h-8 min-w-8 items-center justify-center rounded px-1.5 text-sm text-ink hover:bg-accent-soft disabled:opacity-40", b.on && "bg-accent-soft text-accent")}>
            {b.icon}
          </button>
        ),
      )}
    </div>
  );
}

function TextIcon({ children, danger }: { children: ReactNode; danger?: boolean }) {
  return <span className={cn("whitespace-nowrap text-xs font-medium", danger && "text-danger")}>{children}</span>;
}

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}
