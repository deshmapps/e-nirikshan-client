import type { LetterMasterRecord, ValidationResult } from "./upload-types";

export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export const SOURCE_COLUMNS = [
  "S.No.",
  "Computer No.",
  "Subject",
  "Sender Details",
  "Remarks",
  "Sent To",
  "Current File Number",
  "Currently with",
  "Status",
  "Action Taken By Dept",
  "Category",
  "वर्गवारी",
];

export const MOVEMENT_FIELDS: { key: keyof LetterMasterRecord; label: string }[] = [
  { key: "currentlyWithName", label: "Currently With" },
  { key: "currentlyWithDepartment", label: "Currently With Department" },
  { key: "status", label: "Status" },
  { key: "actionTakenByDepartment", label: "Action Taken By Department" },
];

/**
 * Generate CSV export of errors and warnings from server validation results.
 */
export function errorReportCsv(result: ValidationResult): string {
  const head = ["Source Row", "Computer Number", "Field", "Severity", "Message"];
  const lines = [head.join(",")];
  result.rows.forEach((p) =>
    [...p.errors, ...p.warnings].forEach((e) =>
      lines.push(
        [e.sourceRowNumber, e.computerNumber, e.field, e.severity, `"${String(e.message || "").replace(/"/g, '""')}"`].join(","),
      ),
    ),
  );
  return lines.join("\n");
}
