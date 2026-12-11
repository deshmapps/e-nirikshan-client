import { apiClient } from "@/lib/axios";

export type LetterRow = any;
export type MeetingRow = any;
export type ComplaintRow = any;
export type EventRow = any;

export const logExport = (_ctx: any, _module: string, _action: string, _count: number) => {};

export const sendReminder = async (_ctx: any, id: string, _ref: string, _module: string) => {
  const res = await apiClient.post(`/correspondence/letters/${encodeURIComponent(id)}/remind`, {
    triggeredBy: _ctx?.actorName || "प्रशासक",
  });
  return res.data;
};

export const getLetterJourney = async (id: string) => {
  try {
    const res = await apiClient.get(`/correspondence/letters/${encodeURIComponent(id)}/journey`);
    return res.data?.success ? res.data.data : null;
  } catch (err) {
    console.error("Failed to fetch letter journey:", err);
    return null;
  }
};
