import { useSyncExternalStore } from "react";
export type AuditContext = any;
export const writeAudit = (...args: any[]) => {};
import { MOVEMENT_FIELDS } from "./upload";
import type {
  LetterMasterRecord,
  MovementRecord,
  RowError,
  SourceSnapshot,
  UploadBatch,
  UploadRepository,
  ValidationResult,
} from "./upload-types";

const KEY = "enirikshan.upload.v1";

const empty: UploadRepository = {
  letterMaster: [],
  movementHistory: [],
  uploadHistory: [],
  rowErrors: [],
  sourceSnapshots: [],
};

let repo: UploadRepository | null = null;
let version = 0;
const listeners = new Set<() => void>();

function isBrowser() {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function getRepo(): UploadRepository {
  if (repo) return repo;
  if (isBrowser()) {
    try {
      const raw = window.localStorage.getItem(KEY);
      if (raw) {
        repo = { ...empty, ...(JSON.parse(raw) as UploadRepository) };
        return repo;
      }
    } catch {
      /* corrupted local copy — start clean */
    }
  }
  repo = structuredClone(empty);
  return repo;
}

function persist() {
  if (!isBrowser() || !repo) return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(repo));
  } catch {
    /* quota exceeded — in-memory state stays authoritative */
  }
}

function notify() {
  version += 1;
  listeners.forEach((l) => l());
}

export function useUploadRepo(): UploadRepository {
  const v = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => version,
    () => -1,
  );
  return v < 0 ? empty : getRepo();
}

export interface CommitOutcome {
  batch: UploadBatch;
  inserted: number;
  updated: number;
  movements: number;
}

/**
 * Transactional commit: every repository write is staged on clones and swapped in
 * only when the whole batch succeeds, so a failure leaves no partial import.
 */
export function commitUpload(ctx: AuditContext, result: ValidationResult, uploadId: string): CommitOutcome {
  const current = getRepo();
  const staged: UploadRepository = structuredClone(current);
  const now = new Date().toISOString();
  const commitStartedAt = now;

  try {
    const index = new Map(staged.letterMaster.map((m) => [m.computerNumber, m]));
    let inserted = 0;
    let updated = 0;
    let movements = 0;

    result.rows.forEach((p) => {
      const r = p.row;

      staged.sourceSnapshots.push({
        uploadId,
        sourceRowNumber: r.sourceRowNumber,
        raw: r.raw,
        normalized: {
          "Computer Number": r.computerNumber,
          Subject: r.subject,
          "Sender Name": r.senderName,
          "Sender Designation": r.senderDesignation,
          "Sender Address": r.senderAddress,
          "Sender Mobile Number": r.senderMobile,
          "Sent To Name": r.sentToName,
          "Sent To Designation": r.sentToDesignation,
          "Sent To Department": r.sentToDepartment,
          "Currently With Name": r.currentlyWithName,
          "Currently With Designation": r.currentlyWithDesignation,
          "Currently With Department": r.currentlyWithDepartment,
          Status: r.status,
          "Action Taken By Department": r.actionTakenByDepartment,
          "Category": r.categoryName,
        },
      });

      [...p.errors, ...p.warnings].forEach((e: RowError) =>
        staged.rowErrors.push({ ...e, uploadId }),
      );

      if (p.errors.length || p.recordType === 'duplicate') return; // invalid / superseded rows are skipped

      const existing = index.get(r.computerNumber);
      if (existing) {
        MOVEMENT_FIELDS.forEach(({ key, label }) => {
          const next = String((r as unknown as Record<string, unknown>)[key] ?? "");
          const prev = String(existing[key] ?? "");
          if (next === prev) return; // no material change → no false movement event
          const mv: MovementRecord = {
            id: `mov-${uploadId}-${staged.movementHistory.length + 1}`,
            computerNumber: r.computerNumber,
            field: label,
            previousValue: prev,
            newValue: next,
            at: now,
            uploadId,
          };
          staged.movementHistory.unshift(mv);
          movements += 1;
        });
        Object.assign(existing, {
          subject: r.subject,
          senderRaw: r.senderRaw,
          senderName: r.senderName,
          senderDesignation: r.senderDesignation,
          senderAddress: r.senderAddress,
          senderMobile: r.senderMobile,
          remarks: r.remarks,
          sentToRaw: r.sentToRaw,
          sentToName: r.sentToName,
          sentToDesignation: r.sentToDesignation,
          sentToDepartment: r.sentToDepartment,
          currentFileNumber: r.currentFileNumber,
          currentlyWithRaw: r.currentlyWithRaw,
          currentlyWithName: r.currentlyWithName,
          currentlyWithDesignation: r.currentlyWithDesignation,
          currentlyWithDepartment: r.currentlyWithDepartment,
          status: r.status as LetterMasterRecord["status"],
          actionTakenByDepartment: r.actionTakenByDepartment,
          sourcePayload: r.sourcePayload,
          lastUploadDate: now,
          lastUpdatedAt: now,
          lastUploadId: uploadId,
        });
        updated += 1;
      } else {
        const rec: LetterMasterRecord = {
          computerNumber: r.computerNumber,
          subject: r.subject,
          senderRaw: r.senderRaw,
          senderName: r.senderName,
          senderDesignation: r.senderDesignation,
          senderAddress: r.senderAddress,
          senderMobile: r.senderMobile,
          remarks: r.remarks,
          sentToRaw: r.sentToRaw,
          sentToName: r.sentToName,
          sentToDesignation: r.sentToDesignation,
          sentToDepartment: r.sentToDepartment,
          currentFileNumber: r.currentFileNumber,
          currentlyWithRaw: r.currentlyWithRaw,
          currentlyWithName: r.currentlyWithName,
          currentlyWithDesignation: r.currentlyWithDesignation,
          currentlyWithDepartment: r.currentlyWithDepartment,
          status: r.status as LetterMasterRecord["status"],
          actionTakenByDepartment: r.actionTakenByDepartment,
          categoryName: r.categoryName,
          sourcePayload: r.sourcePayload,
          firstSeenAt: now,
          lastUploadDate: now,
          lastUpdatedAt: now,
          lastUploadId: uploadId,
        };
        staged.letterMaster.push(rec);
        index.set(rec.computerNumber, rec);
        inserted += 1;
      }
    });

    const rejected = result.totals.invalid + result.totals.duplicate;
    const batch: UploadBatch = {
      id: uploadId,
      fileName: result.file.fileName,
      fileSize: result.file.fileSize,
      checksum: result.file.checksum,
      sheetName: result.file.sheetName,
      headerRow: result.file.headerRow,
      sourcePeriod: result.file.sourcePeriod || "ओळखता आला नाही",
      uploadedAt: now,
      uploadedBy: ctx.actorName,
      totalRows: result.totals.total,
      acceptedCount: inserted + updated,
      rejectedCount: rejected,
      newRecordCount: inserted,
      updatedRecordCount: updated,
      movementCount: movements,
      warningCount: result.totals.warnings,
      unknownColumnCount: result.totals.unknownColumns,
      status: rejected ? "Partially Committed" : "Committed",
      errorReportReference: rejected ? `${uploadId}-errors.csv` : "",
      commitStartedAt,
      commitCompletedAt: new Date().toISOString(),
    };
    staged.uploadHistory.unshift(batch);

    repo = staged; // atomic swap
    persist();
    writeAudit(ctx, {
      module: "admin",
      action: "upload.commit",
      entityType: "upload_batch",
      entityId: uploadId,
      entityRef: result.file.fileName,
      summary: `eOffice Excel आयात — ${inserted} नवीन, ${updated} अद्ययावत, ${movements} हालचाली, ${rejected} नाकारले`,
      after: { uploadId, inserted, updated, movements, rejected },
    });
    notify();
    return { batch, inserted, updated, movements };
  } catch (error) {
    repo = current; // rollback — no partial import survives
    const failed: UploadBatch = {
      id: uploadId,
      fileName: result.file.fileName,
      fileSize: result.file.fileSize,
      checksum: result.file.checksum,
      sheetName: result.file.sheetName,
      headerRow: result.file.headerRow,
      sourcePeriod: result.file.sourcePeriod,
      uploadedAt: now,
      uploadedBy: ctx.actorName,
      totalRows: result.totals.total,
      acceptedCount: 0,
      rejectedCount: result.totals.total,
      newRecordCount: 0,
      updatedRecordCount: 0,
      movementCount: 0,
      warningCount: result.totals.warnings,
      unknownColumnCount: result.totals.unknownColumns,
      status: "Failed",
      errorReportReference: `${uploadId}-errors.csv`,
      commitStartedAt,
      commitCompletedAt: new Date().toISOString(),
    };
    current.uploadHistory.unshift(failed);
    persist();
    notify();
    throw error;
  }
}

export function isRepeatedChecksum(checksum: string) {
  return getRepo().uploadHistory.some((b) => b.checksum === checksum && b.status !== "Failed");
}

export function snapshotsFor(uploadId: string): SourceSnapshot[] {
  return getRepo().sourceSnapshots.filter((s) => s.uploadId === uploadId);
}
