import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";

/**
 * Tables for the report editor, limited to what a Markdown (GFM) table can store: one paragraph
 * of inline text per cell, a header row, no merged cells and no column widths.
 */
export const ReportTable = [
  Table.configure({ resizable: false, allowTableNodeSelection: true }),
  TableRow,
  TableHeader.extend({ content: "paragraph" }),
  TableCell.extend({ content: "paragraph" }),
];
