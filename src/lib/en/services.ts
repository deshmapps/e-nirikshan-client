import { categories, constituencies, departments, districts } from "./masters";

export type LetterRow = any;
export type MeetingRow = any;
export type ComplaintRow = any;
export type EventRow = any;

export const logExport = (_ctx: any, _module: string, _action: string, _count: number) => {};

export const complaintKpis = (): any => ({
  total: 0,
  pending: 0,
  resolved: 0,
  reopened: 0,
  overdue: 0,
});

export const listComplaints = async () => ({ rows: [], total: 0 });

export const masters = () => ({
  departments,
  categories,
  districts,
  constituencies,
});

export const registerComplaint = async (_data?: any) => {};

export const eventKpis = (): any => ({
  total: 0,
  upcoming: 0,
  completed: 0,
  cancelled: 0,
});

export const listEvents = async () => ({ rows: [], total: 0 });
export const createEvent = async (_data?: any) => {};
export const officers = () => [];

export const meetingKpis = (): any => ({
  total: 0,
  scheduled: 0,
  completed: 0,
  postponed: 0,
  cancelled: 0,
  pendingRequests: 0,
  agendaReady: 0,
  momCompliance: 0,
});

export const listMeetings = async () => ({ rows: [], total: 0 });
export const decorateMeeting = (m: any) => m;
export const listMeetingRequests = async () => ({ rows: [], total: 0 });

export const pressKpis = (): any => ({
  total: 0,
  published: 0,
  draft: 0,
});

export const listPress = async () => ({ rows: [], total: 0 });
export const listNotifications = async () => ({ rows: [], total: 0 });

// Fallback for letter functions
export const letterKpis = (): any => ({
  total: 0,
  pending: 0,
  inProcess: 0,
  dispatched: 0,
  overdue: 0,
  escalated: 0,
});

export const listLetters = async () => ({ rows: [], total: 0 });
export const sendReminder = (_ctx: any, _id: string, _ref: string, _module: string) => {};
export const getLetter = async (_id: string) => null;
export const addLetterRemark = async (_ctx: any, _letterId: string, _remark: string) => {};

export const getLetterJourney = async (id: string) => {
  try {
    const { apiClient } = await import("@/lib/axios");
    const res = await apiClient.get(`/correspondence/letters/${encodeURIComponent(id)}/journey`);
    return res.data?.success ? res.data.data : null;
  } catch (err) {
    console.error("Failed to fetch letter journey:", err);
    return null;
  }
};

// Master name lookups
export const categoryName = (id?: string | null) => {
  if (!id) return "—";
  return categories.find((c) => c.id === id)?.nameMr ?? id;
};

export const deptName = (id?: string | null) => {
  if (!id) return "—";
  return departments.find((d) => d.id === id)?.nameMr ?? id;
};

export const districtName = (id?: string | null) => {
  if (!id) return "—";
  return districts.find((d) => d.id === id)?.nameMr ?? id;
};

export const officerName = (id?: string | null) => id ?? "—";
