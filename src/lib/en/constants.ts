export const APP_NAME_MR = "ई-निरीक्षण";
export const APP_NAME_EN = "e-Nirikshan";
export const DEPT_OWNER_MR = "ग्राम विकास व पंचायत राज विभाग, महाराष्ट्र शासन";
export const APP_VERSION = "v1.2.0";

export const PRIORITIES = ["अत्यंत तातडीचे", "तातडीचे", "सामान्य"] as const;

export const LETTER_STATUSES = [
  "मसुदा",
  "नोंदणीकृत",
  "नियुक्त",
  "प्रक्रियेत",
  "प्रलंबित",
  "एस्कलेटेड",
  "निकाली",
  "बंद",
] as const;

export const COMPLAINT_STATUSES = [
  "नोंदणीकृत",
  "नियुक्त",
  "प्रक्रियेत",
  "माहिती प्रतीक्षेत",
  "निवारण",
  "पुनःउघडलेली",
  "बंद",
] as const;

export const EVENT_STATUSES = [
  "आमंत्रण प्राप्त",
  "छाननीत",
  "मंजूर",
  "नाकारलेले",
  "नियोजित",
  "पूर्ण",
  "रद्द",
] as const;

export const MEETING_STATUSES = [
  "नियोजित",
  "पुष्टी",
  "सुरू",
  "पूर्ण",
  "स्थगित",
  "रद्द",
] as const;

export const WORK_STATUSES = ["प्रस्तावित", "प्रगतीत", "पूर्ण", "स्थगित"] as const;
export const WORK_TYPES = ["विकासकामे", "प्रशासकीय"] as const;

export const DEFAULT_LETTER_SOURCES = [
  "मंत्री कार्यालय",
  "लोकप्रतिनिधी",
  "जिल्हा परिषद",
  "ग्रामपंचायत",
  "नागरिक",
  "इतर विभाग",
  "न्यायालय",
  "टपाल",
] as const;

export const DEFAULT_DISPATCH_MODES = [
  "टपाल",
  "ई-मेल",
  "हस्ते",
  "स्पीड पोस्ट",
  "ई-ऑफिस",
] as const;
