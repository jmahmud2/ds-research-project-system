import * as XLSX from "xlsx";
import { AppError } from "./errors.js";

const UPLOAD_EXTENSIONS = [".csv", ".tsv", ".xlsx", ".xlsm", ".xls", ".ods"] as const;

export const SPREADSHEET_UPLOAD_HINT =
  "Upload a CSV, TSV, Excel (.xls / .xlsx), or OpenDocument (.ods) file.";

function extensionOf(originalname: string) {
  const name = originalname.toLowerCase();
  return UPLOAD_EXTENSIONS.find((ext) => name.endsWith(ext)) ?? null;
}

function cellText(value: unknown): string {
  if (value == null) return "";
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

function tableToCsv(table: string[][]) {
  return table
    .map((row) =>
      row
        .map((cell) => {
          const value = cell ?? "";
          if (/[",\n]/.test(value)) return `"${value.replaceAll('"', '""')}"`;
          return value;
        })
        .join(","),
    )
    .join("\n");
}

/** First sheet of a spreadsheet upload as rows of plain text. */
export async function readSheet(buffer: Buffer, originalname: string) {
  if (!extensionOf(originalname)) {
    throw new AppError(400, SPREADSHEET_UPLOAD_HINT, "BAD_FILE");
  }
  const workbook = XLSX.read(buffer, { type: "buffer", raw: false, cellDates: true });
  const name = workbook.SheetNames[0];
  if (!name) throw new AppError(400, "That file has no sheet.", "EMPTY_FILE");
  const sheet = workbook.Sheets[name];
  const table = XLSX.utils.sheet_to_json<(string | number | boolean | Date | null)[]>(sheet, {
    header: 1,
    defval: "",
    raw: false,
    blankrows: false,
  });
  return table.map((row) => {
    const cells = Array.isArray(row) ? row : [];
    return Array.from({ length: cells.length }, (_, i) => cellText(cells[i]));
  });
}

/** CSV/TSV stay as text. Excel/ODS become comma CSV for existing parsers. */
export async function spreadsheetTextFromUpload(
  file?: { buffer: Buffer; originalname?: string } | null,
  csvBody?: string,
) {
  if (file?.buffer?.length) {
    const originalname = file.originalname || "upload.csv";
    const name = originalname.toLowerCase();
    if (name.endsWith(".csv") || name.endsWith(".tsv")) {
      return file.buffer.toString("utf8").replace(/^\uFEFF/, "");
    }
    return tableToCsv(await readSheet(file.buffer, originalname));
  }
  if (csvBody?.trim()) return csvBody;
  throw new AppError(400, SPREADSHEET_UPLOAD_HINT, "BAD_FILE");
}
