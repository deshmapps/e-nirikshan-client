/**
 * e-Nirikshan core domain types.
 * Mirrors the relational model in the Production Development Specification v1.2
 * (section 9 — Core Data Model).
 */

export type ID = string;
export type ISODate = string;

export type RoleCode =
  | "SUPER_ADMIN"
  | "CABINET_VIEWER"
  | "DEPT_ADMIN"
  | "PA_COORDINATOR"
  | "DEPT_HEAD"
  | "SECTION_OFFICER"
  | "LETTER_OFFICER"
  | "MEETING_COORDINATOR"
  | "EVENT_COORDINATOR"
  | "PRESS_OFFICER"
  | "VIEWER";

export type ModuleCode =
  | "dashboard"
  | "letters"
  | "constituencies"
  | "complaints"
  | "meetings"
  | "atr"
  | "events"
  | "schemes"
  | "press"
  | "reports"
  | "search"
  | "notifications"
  | "admin"
  | "profile";

export type ActionCode =
  | "view"
  | "create"
  | "edit"
  | "assign"
  | "forward"
  | "approve"
  | "reject"
  | "escalate"
  | "close"
  | "publish"
  | "delete"
  | "export"
  | "configure";

export type Permission = `${ModuleCode}:${ActionCode}`;

export interface Role {
  code: RoleCode;
  nameMr: string;
  nameEn: string;
  description: string;
  protected: boolean;
  permissions: Permission[];
  version: number;
  updatedAt: ISODate;
}

export interface Department {
  id: ID;
  code: string;
  nameMr: string;
  nameEn: string;
  active: boolean;
  effectiveFrom: ISODate;
}

export interface District {
  id: ID;
  code: string;
  nameMr: string;
  division: string;
  active: boolean;
}

export interface Taluka {
  id: ID;
  code: string;
  nameMr: string;
  districtId: ID;
  active: boolean;
}

export interface Constituency {
  id: ID;
  code: string;
  nameMr: string;
  districtId: ID;
  type: "विधानसभा" | "लोकसभा";
  representative: string;
  active: boolean;
}

export interface Officer {
  id: ID;
  code: string;
  nameMr: string;
  designationMr: string;
  departmentId: ID;
  districtId: ID | null;
  email: string;
  mobile: string;
  active: boolean;
}

export interface User {
  id: ID;
  employeeId: string;
  nameMr: string;
  designationMr: string;
  role: RoleCode;
  departmentId: ID | null;
  districtId: ID | null;
  email: string;
  mobile: string;
  status: "सक्रिय" | "निष्क्रिय" | "स्थगित";
  lastLoginAt: ISODate | null;
  createdAt: ISODate;
  scopeNote: string;
}

export type LetterStatus =
  | "Active"
  | "Closed"
  | "सक्रिय"
  | "मसुदा"
  | "नोंदणीकृत"
  | "नियुक्त"
  | "प्रक्रियेत"
  | "प्रलंबित"
  | "एस्कलेटेड"
  | "निकाली"
  | "बंद";

export type Priority = "अत्यंत तातडीचे" | "तातडीचे" | "सामान्य";

export type LetterDirection = "आवक" | "जावक";

export interface Letter {
  id: ID;
  reference: string;
  inwardNo: string;
  direction: LetterDirection;
  subject: string;
  senderName: string;
  senderOrg: string;
  source: string;
  categoryId: ID;
  priority: Priority;
  status: LetterStatus | string;
  departmentId: ID;
  ownerOfficerId: ID | null;
  districtId: ID | null;
  constituencyId: ID | null;
  receivedAt: ISODate;
  slaDays: number;
  dueAt: ISODate;
  closedAt: ISODate | null;
  escalationLevel: 0 | 1 | 2 | 3;
  linkedComplaintId: ID | null;
  remarks: string;
  dispatchMode: string | null;
  dispatchedAt: ISODate | null;
  acknowledgedAt: ISODate | null;
  trackingRef: string | null;
  attachments: Attachment[];
  deleted: boolean;
  createdBy: ID;
  createdAt: ISODate;
  updatedAt: ISODate;

  // Master Data Design Spec v1.0 Fields
  computer_number?: string;
  reference_number?: string;
  sender_name?: string;
  sender_mobile?: string;
  sender_email?: string;
  sender_address?: string;
  sent_to_name?: string;
  sent_to_department?: string;
  current_file_number?: string;
  currently_with_name?: string;
  currently_with_department?: string;
  action_taken_by_department?: string;
  received_date?: ISODate;
  last_upload_date?: ISODate;
  aging_days?: number;
  last_updated_timestamp?: ISODate;
  status_color?: "Yellow" | "Green";
}

export interface LetterJourneyStep {
  step: number;
  officer: string;
  department: string;
  previousOfficer?: string;
  previousDepartment?: string;
  status: string;
  date: ISODate;
  type: "origin" | "transfer" | "disposal";
  label: string;
  isCurrent?: boolean;
}

export interface LetterJourneyResponse {
  letter: {
    id: string;
    computer_number: string;
    subject: string;
    current_file_number?: string;
    currently_with_name?: string;
    currently_with_department?: string;
    status: "Active" | "Closed" | string;
    status_color: "Yellow" | "Green";
    action_taken_by_department?: string;
    aging_days: number;
    last_updated_timestamp?: string;
    last_upload_date?: string;
    sender_name?: string;
    sent_to_name?: string;
    sent_to_department?: string;
  };
  journey: LetterJourneyStep[];
  totalSteps: number;
  currentStep: number;
  isCompleted: boolean;
}

export interface Attachment {
  id: ID;
  name: string;
  sizeKb: number;
  mime: string;
  uploadedAt: ISODate;
  uploadedBy: string;
  version: number;
  url?: string;
}

export interface LetterMovement {
  id: ID;
  letterId: ID;
  fromOfficerId: ID | null;
  toOfficerId: ID | null;
  action: string;
  reason: string;
  actor: string;
  at: ISODate;
  daysHeld: number;
}

export interface LetterRemark {
  id: ID;
  letterId: ID;
  text: string;
  author: string;
  at: ISODate;
}

export interface Escalation {
  id: ID;
  entityType: "letter" | "complaint" | "atr";
  entityId: ID;
  reference: string;
  level: 1 | 2 | 3;
  reason: string;
  raisedBy: string;
  raisedAt: ISODate;
  dueAt: ISODate;
  breachHours: number;
  ownerOfficerId: ID | null;
  departmentId: ID;
  acknowledgedAt: ISODate | null;
  closedAt: ISODate | null;
  remindersSent: number;
}

export type ComplaintStatus =
  | "नोंदणीकृत"
  | "नियुक्त"
  | "प्रक्रियेत"
  | "माहिती प्रतीक्षेत"
  | "निवारण"
  | "पुनःउघडलेली"
  | "बंद";

export interface Complaint {
  id: ID;
  reference: string;
  applicantName: string;
  applicantMobile: string;
  applicantAddress: string;
  subject: string;
  detail: string;
  categoryId: ID;
  priority: Priority;
  status: ComplaintStatus;
  departmentId: ID;
  districtId: ID;
  talukaId: ID | null;
  constituencyId: ID;
  ownerOfficerId: ID | null;
  receivedAt: ISODate;
  slaDays: number;
  dueAt: ISODate;
  resolvedAt: ISODate | null;
  resolutionNote: string | null;
  reopenReason: string | null;
  attachments: Attachment[];
  channel: string;
  deleted: boolean;
  createdAt: ISODate;
  updatedAt: ISODate;
}

export interface ComplaintAction {
  id: ID;
  complaintId: ID;
  action: string;
  note: string;
  actor: string;
  at: ISODate;
}

export type MeetingStatus =
  | "नियोजित"
  | "पुष्टी"
  | "सुरू"
  | "पूर्ण"
  | "स्थगित"
  | "रद्द";

export interface Meeting {
  id: ID;
  reference: string;
  title: string;
  purpose: string;
  status: MeetingStatus;
  mode: "प्रत्यक्ष" | "ऑनलाइन" | "संमिश्र";
  venue: string;
  meetingLink: string | null;
  chairOfficerId: ID;
  departmentId: ID;
  districtId: ID | null;
  scheduledAt: ISODate;
  durationMin: number;
  requestId: ID | null;
  agendaReady: boolean;
  momStatus: "प्रलंबित" | "मसुदा" | "मंजुरीसाठी" | "मंजूर";
  documents: Attachment[];
  cancellationReason: string | null;
  createdAt: ISODate;
  updatedAt: ISODate;
  deleted: boolean;
}

export interface MeetingRequest {
  id: ID;
  reference: string;
  requesterName: string;
  requesterOrg: string;
  subject: string;
  preferredDate: ISODate;
  departmentId: ID;
  priority: Priority;
  participantsCount: number;
  status: "नवीन" | "छाननीत" | "मंजूर" | "नाकारलेली" | "परत पाठवलेली" | "नियोजित";
  decisionNote: string | null;
  decidedBy: string | null;
  decidedAt: ISODate | null;
  meetingId: ID | null;
  attachments: Attachment[];
  createdAt: ISODate;
}

export interface MeetingParticipant {
  id: ID;
  meetingId: ID;
  officerId: ID | null;
  name: string;
  designation: string;
  organisation: string;
  invitationStatus: "आमंत्रित" | "स्वीकृत" | "नाकारलेले" | "प्रतीक्षेत";
  attendance: "उपस्थित" | "अनुपस्थित" | "नोंद नाही";
  isChair: boolean;
}

export interface AgendaItem {
  id: ID;
  meetingId: ID;
  serial: number;
  title: string;
  presenter: string;
  discussion: string;
  decision: string;
  linkedLetterId: ID | null;
}

export interface MomDocument {
  id: ID;
  meetingId: ID;
  version: number;
  status: "मसुदा" | "मंजुरीसाठी" | "मंजूर";
  content: string;
  preparedBy: string;
  approvedBy: string | null;
  approvedAt: ISODate | null;
  createdAt: ISODate;
}

export type AtrStatus =
  | "प्रलंबित"
  | "प्रक्रियेत"
  | "सादर"
  | "दुरुस्तीसाठी"
  | "मंजूर"
  | "बंद";

export interface AtrItem {
  id: ID;
  reference: string;
  meetingId: ID | null;
  agendaItemId: ID | null;
  action: string;
  detail: string;
  ownerOfficerId: ID;
  departmentId: ID;
  districtId: ID | null;
  dueAt: ISODate;
  status: AtrStatus;
  priority: Priority;
  submittedAt: ISODate | null;
  approvedAt: ISODate | null;
  reviewerComment: string | null;
  progressPct: number;
  evidence: AtrEvidence[];
  createdAt: ISODate;
  updatedAt: ISODate;
}

export interface AtrEvidence {
  id: ID;
  atrId: ID;
  name: string;
  note: string;
  version: number;
  uploadedBy: string;
  uploadedAt: ISODate;
}

export type EventStatus =
  | "आमंत्रण प्राप्त"
  | "छाननीत"
  | "मंजूर"
  | "नाकारलेले"
  | "नियोजित"
  | "पूर्ण"
  | "रद्द";

export interface GovEvent {
  id: ID;
  reference: string;
  title: string;
  type: string;
  source: string;
  organiser: string;
  districtId: ID;
  talukaId: ID | null;
  venue: string;
  scheduledAt: ISODate;
  durationMin: number;
  travelBufferMin: number;
  priority: Priority;
  status: EventStatus;
  chiefGuest: string;
  expectedAttendance: number;
  approvalNote: string | null;
  approvedBy: string | null;
  approvedAt: ISODate | null;
  cancellationReason: string | null;
  completionNote: string | null;
  itinerary: { time: string; activity: string }[];
  attachments: Attachment[];
  createdAt: ISODate;
  updatedAt: ISODate;
  deleted: boolean;
}

export interface EventApproval {
  id: ID;
  eventId: ID;
  stage: string;
  decision: "मंजूर" | "नाकारलेले" | "प्रलंबित";
  note: string;
  actor: string;
  at: ISODate;
}

export type PressStatus =
  | "मसुदा"
  | "मंजुरीसाठी"
  | "दुरुस्तीसाठी"
  | "मंजूर"
  | "नियोजित"
  | "प्रकाशित"
  | "संग्रहित";

export interface PressRelease {
  id: ID;
  reference: string;
  title: string;
  location: string;
  language: "मराठी" | "इंग्रजी" | "द्विभाषिक";
  body: string;
  summary: string;
  tags: string[];
  status: PressStatus;
  departmentId: ID;
  authorName: string;
  approverName: string | null;
  approvedAt: ISODate | null;
  scheduledAt: ISODate | null;
  publishedAt: ISODate | null;
  archivedAt: ISODate | null;
  checklist: { label: string; done: boolean }[];
  attachments?: Attachment[];
  currentVersion: number;
  createdAt: ISODate;
  updatedAt: ISODate;
  deleted: boolean;
}

export interface PressVersion {
  id: ID;
  releaseId: ID;
  version: number;
  title: string;
  body: string;
  author: string;
  note: string;
  createdAt: ISODate;
}

export interface PressMedia {
  id: ID;
  releaseId: ID;
  name: string;
  kind: "छायाचित्र" | "व्हिडिओ" | "दस्तऐवज";
  caption: string;
  approved: boolean;
  sharedChannels: { channel: string; sharedAt: ISODate; by: string }[];
  createdAt: ISODate;
}

export interface Scheme {
  id: ID;
  code: string;
  nameMr: string;
  departmentId: ID;
  financialYear: string;
  outlayCr: number;
  spentCr: number;
  physicalTarget: number;
  physicalAchieved: number;
  beneficiaries: number;
  beneficiaryTarget: number;
  status: "सुरू" | "पूर्ण" | "स्थगित";
  lastSyncedAt: ISODate;
  milestones: { name: string; dueAt: ISODate; done: boolean }[];
  risks: string[];
}

export interface SchemeProgress {
  id: ID;
  schemeId: ID;
  districtId: ID;
  month: string;
  physicalAchieved: number;
  spentCr: number;
  beneficiaries: number;
  capturedAt: ISODate;
}

export interface Notification {
  id: ID;
  title: string;
  body: string;
  category: "पत्र" | "तक्रार" | "बैठक" | "ATR" | "कार्यक्रम" | "प्रेस" | "प्रणाली";
  priority: "उच्च" | "मध्यम" | "कमी";
  entityType: string | null;
  entityId: ID | null;
  href: string | null;
  read: boolean;
  createdAt: ISODate;
  forRole: RoleCode[] | null;
}

export interface AuditLog {
  id: ID;
  at: ISODate;
  actorId: ID;
  actorName: string;
  actorRole: RoleCode;
  module: ModuleCode;
  action: string;
  entityType: string;
  entityId: ID;
  entityRef: string;
  summary: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  ip: string;
  device: string;
}

export interface WorkflowStage {
  key: string;
  nameMr: string;
  slaDays: number;
  approverRole: RoleCode;
  escalateAfterDays: number;
}

export interface WorkflowDefinition {
  id: ID;
  code: string;
  nameMr: string;
  module: ModuleCode;
  version: number;
  status: "मसुदा" | "प्रकाशित" | "निवृत्त";
  stages: WorkflowStage[];
  escalationLevels: { level: number; afterDays: number; toRole: RoleCode }[];
  notifyOn: string[];
  publishedAt: ISODate | null;
  publishedBy: string | null;
  createdAt: ISODate;
}

export interface ImportBatch {
  id: ID;
  batchNo: string;
  masterType: string;
  fileName: string;
  totalRows: number;
  validRows: number;
  errorRows: number;
  status: "अपलोड" | "तपासणी" | "आयात पूर्ण" | "रद्द" | "त्रुटी";
  uploadedBy: string;
  uploadedAt: ISODate;
  errors: { row: number; column: string; message: string }[];
}

export interface Session {
  id: ID;
  userId: ID;
  device: string;
  ip: string;
  location: string;
  startedAt: ISODate;
  current: boolean;
}

export interface MasterCategory {
  id: ID;
  type: "letter" | "complaint" | "event" | "press";
  code: string;
  name: string;
  nameEn?: string;
  active: boolean;
  effectiveFrom: ISODate;
  defaultSlaDays: number;
}

/** Generic query envelope used by every list service. */
export interface QueryParams {
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortDir?: "asc" | "desc";
  search?: string;
  filters?: Record<string, string | undefined>;
}

export interface Paged<T> {
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
  generatedAt: ISODate;
}
