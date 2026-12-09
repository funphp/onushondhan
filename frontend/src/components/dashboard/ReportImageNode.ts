import Image from "@tiptap/extension-image";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { isReportImage, REPORT_IMAGE_TYPES } from "@/lib/report-image";

export type ImageUploader = (file: File) => Promise<string | null>;

/**
 * A picture inside the report body, stored in Markdown as ![description](url). Only pictures
 * uploaded to our own server are accepted; pasting or dropping image files uploads them.
 */
export const ReportImage = Image.extend<{ upload: ImageUploader | null } & ReturnType<NonNullable<typeof Image.config.addOptions>>>({
  addOptions() {
    return { ...this.parent!(), inline: false, allowBase64: false, upload: null, HTMLAttributes: { class: "report-image", loading: "lazy" } };
  },

  parseHTML() {
    return [{ tag: "img[src]", getAttrs: (el) => (isReportImage((el as HTMLElement).getAttribute("src")) ? null : false) }];
  },

  /** A picture from anywhere else (e.g. typed as Markdown) is shown as a placeholder, never loaded. */
  renderHTML({ node, HTMLAttributes }) {
    if (!isReportImage(node.attrs.src)) return ["span", { class: "report-image-blocked" }, `[🖼 ${String(node.attrs.alt ?? "")}]`];
    return ["img", { ...this.options.HTMLAttributes, ...HTMLAttributes }];
  },

  addProseMirrorPlugins() {
    const upload = this.options.upload;
    if (!upload) return [];
    const editor = this.editor;
    const insertFiles = (files: File[], pos?: number) => {
      const images = files.filter((f) => REPORT_IMAGE_TYPES.includes(f.type));
      if (images.length === 0) return false;
      void (async () => {
        for (const file of images) {
          const src = await upload(file);
          if (!src) continue;
          const chain = editor.chain().focus();
          (pos === undefined ? chain : chain.setTextSelection(pos)).setImage({ src, alt: "" }).run();
          pos = undefined;
        }
      })();
      return true;
    };
    return [
      new Plugin({
        key: new PluginKey("reportImageUpload"),
        props: {
          handlePaste: (_view, event) => insertFiles(Array.from(event.clipboardData?.files ?? [])),
          handleDrop: (view, event) => {
            const files = Array.from((event as DragEvent).dataTransfer?.files ?? []);
            if (files.length === 0) return false;
            const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
            const handled = insertFiles(files, pos);
            if (handled) event.preventDefault();
            return handled;
          },
        },
      }),
    ];
  },
});
