/** Master Data Repository types for the eOffice Excel → e-Nirikshan data upload pipeline. */

export type LetterStatus = "Active" | "Closed";
export type Severity = "error" | "warning";
export type RecordType = "new" | "update" | "duplicate" | "invalid";

export interface NormalizedRow {
  sourceRowNumber: number;
  computerNumber: string;
  subject: string;
  senderRaw: string;
  senderName: string;
  senderDesignation: string;
  senderAddress: string;
  senderMobile: string;
  senderEmail?: string;
  remarks: string;
  sentToRaw: string;
  sentToName: string;
  sentToDesignation: string;
  sentToDepartment: string;
  currentFileNumber: string;
  currentlyWithRaw: string;
  currentlyWithName: string;
  currentlyWithDesignation: string;
  currentlyWithDepartment: string;
  status: string;
  actionTakenByDepartment: string;
  categoryName: string;
  primaryCategoryId?: string;
  primaryCategory?: string;
  subcategory?: string;
  subcategoryId?: string | null;
  matchedKeywords?: string[];
  classificationMethod?: string;
  classificationConfidence?: number;
  receiptNo?: string;
  letterNoDate?: string;
  diarisedBy?: string;
  diaryDate?: string;
  sourcePayload: Record<string, string>;
  raw?: Record<string, string>;
}

export interface RowError {
  id: string;
  uploadId: string;
  sourceRowNumber: number;
  computerNumber: string;
  field: string;
  message: string;
  severity: Severity;
}

export interface PreviewRow {
  row: NormalizedRow;
  recordType: RecordType;
  movementFields: string[];
  errors: RowError[];
  warnings: RowError[];
}

export interface FileInfo {
  fileName: string;
  fileSize: number;
  sheetName: string;
  sheetNames: string[];
  headerRow: number;
  sourcePeriod: string;
  checksum: string;
  unknownColumns: string[];
  missingColumns: string[];
}

export interface ValidationResult {
  file: FileInfo;
  rows: PreviewRow[];
  totals: {
    total: number;
    valid: number;
    invalid: number;
    duplicate: number;
    newRecords: number;
    updates: number;
    movements: number;
    warnings: number;
    unknownColumns: number;
    classified?: number;
    unclassified?: number;
  };
  repeatedFile: boolean;
}

export interface LetterMasterRecord {
  computerNumber: string;
  subject: string;
  senderRaw: string;
  senderName: string;
  senderDesignation: string;
  senderAddress: string;
  senderMobile: string;
  senderEmail?: string;
  remarks: string;
  sentToRaw: string;
  sentToName: string;
  sentToDesignation: string;
  sentToDepartment: string;
  currentFileNumber: string;
  currentlyWithRaw: string;
  currentlyWithName: string;
  currentlyWithDesignation: string;
  currentlyWithDepartment: string;
  status: LetterStatus;
  actionTakenByDepartment: string;
  categoryName: string;
  sourcePayload: Record<string, string>;
  firstSeenAt: string;
  lastUploadDate: string;
  lastUpdatedAt: string;
  lastUploadId: string;
}

export interface MovementRecord {
  id: string;
  computerNumber: string;
  previousOfficer?: string;
  previousDepartment?: string;
  newOfficer?: string;
  newDepartment?: string;
  status?: string;
  uploadDate?: string;
  updatedBy?: string;
  field?: string;
  previousValue?: string;
  newValue?: string;
  at?: string;
  uploadId?: string;
}

export type UploadStatus = "Validated" | "Committed" | "Partially Committed" | "Failed" | "Cancelled";

export interface UploadBatch {
  id: string;
  fileName: string;
  fileSize: number;
  checksum: string;
  sheetName: string;
  headerRow: number;
  sourcePeriod: string;
  uploadedAt: string;
  uploadedBy: string;
  totalRows: number;
  acceptedCount: number;
  rejectedCount: number;
  newRecordCount: number;
  updatedRecordCount: number;
  movementCount: number;
  warningCount: number;
  unknownColumnCount: number;
  status: UploadStatus;
  errorReportReference: string;
  commitStartedAt: string;
  commitCompletedAt: string;
}

export interface SourceSnapshot {
  uploadId: string;
  sourceRowNumber: number;
  raw: Record<string, string>;
  normalized: Record<string, string>;
}

export interface UploadRepository {
  letterMaster: LetterMasterRecord[];
  movementHistory: MovementRecord[];
  uploadHistory: UploadBatch[];
  rowErrors: RowError[];
  sourceSnapshots: SourceSnapshot[];
}
