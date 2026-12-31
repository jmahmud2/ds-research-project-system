/** CSV / Excel / OpenDocument download helpers used by staff list screens. */
import ExcelJS from "exceljs";
import type { Response } from "express";
import * as XLSX from "xlsx";
import { AppError } from "./errors.js";

export type TableFormat = "csv" | "xlsx" | "xls" | "ods";

export function parseTableFormat(raw: unknown): TableFormat {
  const value = String(raw ?? "csv").trim().toLowerCase();
  if (!value || value === "csv") return "csv";
  if (value === "xlsx" || value === "xls" || value === "ods") return value;
  throw new AppError(400, "Download as csv, xlsx, xls, or ods.", "BAD_FORMAT");
}

/** RFC-style CSV: quote cells that contain commas, quotes, or newlines. */
export function sendCsv(res: Response, filename: string, headers: string[], rows: (string | number | null | undefined)[][]) {
  const lines = [
    headers.join(","),
    ...rows.map((row) =>
      row
        .map((cell) => {
          const value = cell === null || cell === undefined ? "" : String(cell);
          if (/[",\n]/.test(value)) return `"${value.replaceAll('"', '""')}"`;
          return value;
        })
        .join(","),
    ),
  ];
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.send(lines.join("\n"));
}

export async function sendXlsx(
  res: Response,
  filename: string,
  sheetName: string,
  headers: string[],
  rows: (string | number | null | undefined)[][],
) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(sheetName);
  sheet.addRow(headers);
  for (const row of rows) sheet.addRow(row);
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  await workbook.xlsx.write(res);
  res.end();
}

function sendSheetJs(
  res: Response,
  filename: string,
  mime: string,
  bookType: XLSX.BookType,
  sheetName: string,
  headers: string[],
  rows: (string | number | null | undefined)[][],
) {
  const workbook = XLSX.utils.book_new();
  const aoa = [headers, ...rows.map((row) => row.map((cell) => (cell == null ? "" : cell)))];
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(aoa), sheetName.slice(0, 31) || "Sheet1");
  const buffer = XLSX.write(workbook, { type: "buffer", bookType });
  res.setHeader("Content-Type", mime);
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.send(Buffer.from(buffer));
}

export async function sendTable(
  res: Response,
  formatRaw: unknown,
  filenameBase: string,
  sheetName: string,
  headers: string[],
  rows: (string | number | null | undefined)[][],
) {
  const format = parseTableFormat(formatRaw);
  const filename = `${filenameBase}.${format}`;
  if (format === "csv") {
    sendCsv(res, filename, headers, rows);
    return;
  }
  if (format === "xlsx") {
    await sendXlsx(res, filename, sheetName, headers, rows);
    return;
  }
  if (format === "xls") {
    sendSheetJs(res, filename, "application/vnd.ms-excel", "xls", sheetName, headers, rows);
    return;
  }
  sendSheetJs(
    res,
    filename,
    "application/vnd.oasis.opendocument.spreadsheet",
    "ods",
    sheetName,
    headers,
    rows,
  );
}
