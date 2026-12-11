/**
 * Advisory classification & drafting helpers backed by PostgreSQL APIs.
 */

import { apiClient } from "@/lib/axios";
import type { Letter, Priority } from "./types";

export const AI_DISCLAIMER_MR =
  "AI सूचना केवळ सल्लागार स्वरूपाच्या आहेत. अंतिम निर्णय संबंधित अधिकाऱ्याचाच राहील.";

export interface AiSuggestion<T = string> {
  value: T;
  label: string;
  confidence: number;
  rationale: string;
}

/**
 * Classifies subject + remarks using live category rules stored in PostgreSQL
 * (`/api/v1/masters/category-rules/test`) without any hardcoded fallback tables.
 */
export async function suggestClassificationFromDb(
  text: string,
  _ref = "",
  masters?: { categories?: any[]; departments?: any[] },
) {
  let matchedResult: any = null;
  try {
    const res = await apiClient.post("/masters/category-rules/test", {
      subject: text,
      remarks: "",
    });
    matchedResult = res.data?.data?.result || null;
  } catch (err) {
    console.error("Category rule test failed:", err);
  }

  const primaryCatId = matchedResult?.primaryCategoryDbId || "";
  const matchedSub = matchedResult?.subcategory || matchedResult?.primaryCategory || "";
  const catFallback = masters?.categories?.[0];

  const category: AiSuggestion = {
    value: primaryCatId || catFallback?.id || "",
    label: matchedSub || catFallback?.name || "अवर्गीकृत",
    confidence: Number(matchedResult?.confidence) || 0,
    rationale: matchedResult?.matchedKeywords?.length
      ? `डेटाबेस नियमानुसार "${matchedResult.matchedKeywords.join(", ")}" जुळले.`
      : "डेटाबेसमध्ये थेट नियम जुळला नाही; योग्य वर्गवारी निवडा.",
  };

  const dept =
    masters?.departments?.find((d) => d.id === matchedResult?.defaultDepartmentId) ||
    masters?.departments?.[0] ||
    { id: "", nameMr: "—" };

  const department: AiSuggestion = {
    value: dept.id || "",
    label: dept.nameMr || "—",
    confidence: matchedResult?.defaultDepartmentId ? 0.85 : 0.45,
    rationale: matchedResult?.defaultDepartmentId
      ? "नियमाशी जोडलेल्या डिफॉल्ट विभागावरून सुचवले आहे."
      : "उपलब्ध विभागांमधून प्राथमिक निवड सुचवली आहे.",
  };

  const isUrgent = /तातडी|मुख्यमंत्री|चौकशी|तक्रार|निधी/.test(text || "");
  const priority: AiSuggestion<Priority> = {
    value: isUrgent ? "तातडीचे" : "सामान्य",
    label: isUrgent ? "तातडीचे" : "सामान्य",
    confidence: isUrgent ? 0.72 : 0.6,
    rationale: isUrgent
      ? "विषयातील शब्दसंग्रहानुसार प्राधान्य सुचविले आहे."
      : "सामान्य प्रक्रियेनुसार प्राधान्य सुचविले आहे.",
  };

  return { category, priority, department, disclaimer: AI_DISCLAIMER_MR };
}

export function rankOfficersForDepartment(
  officersList: any[],
  departmentId: string | null,
): AiSuggestion[] {
  if (!Array.isArray(officersList) || officersList.length === 0) return [];
  const matching = departmentId
    ? officersList.filter((o) => o.departmentId === departmentId)
    : [];
  const pool = matching.length > 0 ? matching : officersList.slice(0, 3);
  return pool.slice(0, 3).map((o, idx) => ({
    value: o.id,
    label: `${o.nameMr || o.name || "अधिकारी"} — ${o.designationMr || ""}`.trim(),
    confidence: Math.max(0.55, 0.85 - idx * 0.1),
    rationale:
      idx === 0
        ? "संबंधित विभागातील उपलब्ध अधिकारी."
        : "पर्यायी उपलब्ध अधिकारी.",
  }));
}

export function summarise(text: string, kind: "letter" | "meeting" | "complaint" | "press" = "letter") {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  const sentences = clean.split(/[।.]\s*/).filter(Boolean);
  const head = sentences.slice(0, 2).join("। ");
  const bulletsBase = {
    letter: [
      "प्रकरणाचा मुख्य मुद्दा व मागणी स्पष्ट नमूद आहे.",
      "संबंधित विभागाकडून वस्तुस्थिती अहवाल अपेक्षित आहे.",
      "मुदतीत उत्तर न दिल्यास एस्कलेशन लागू होईल.",
    ],
    meeting: [
      "विषयनिहाय निर्णय व जबाबदार अधिकारी निश्चित करण्यात आले.",
      "प्रत्येक कार्यवाहीसाठी अंतिम मुदत नोंदविण्यात आली.",
      "पुढील आढावा बैठकीत अनुपालन तपासले जाईल.",
    ],
    complaint: [
      "अर्जदाराची मुख्य तक्रार व अपेक्षित निवारण नोंदविले आहे.",
      "क्षेत्रीय पडताळणी अहवाल आवश्यक आहे.",
      "निवारणानंतर अर्जदारास कळविणे बंधनकारक आहे.",
    ],
    press: [
      "शासन निर्णयाचा नागरिकांवरील थेट परिणाम अधोरेखित आहे.",
      "आकडेवारीचा स्रोत नमूद करणे आवश्यक आहे.",
      "प्रसिद्धीपूर्वी विभाग प्रमुखांची मंजुरी आवश्यक आहे.",
    ],
  } as const;

  return {
    summary: head || "उपलब्ध मजकूर संक्षेपासाठी अपुरा आहे.",
    bullets: bulletsBase[kind],
    wordCount: clean ? clean.split(" ").length : 0,
    confidence: clean ? 0.72 : 0.4,
    disclaimer: AI_DISCLAIMER_MR,
  };
}

export function draftReply(
  letter: Letter | any,
  resolvedDeptName = "संबंधित विभाग",
  resolvedDistrictName = "संबंधित",
  resolvedOfficerName = "संबंधित अधिकारी",
) {
  const ref = letter?.reference || letter?.computerNumber || "—";
  const date = letter?.receivedAt ? String(letter.receivedAt).slice(0, 10) : new Date().toISOString().slice(0, 10);
  const sender = letter?.senderName || "अर्जदार / प्रेषक";
  const org = letter?.senderOrg || "संबंधित कार्यालय";
  const subject = letter?.subject || "—";

  return [
    `संदर्भ: ${ref} दिनांक ${date}`,
    "",
    `प्रति,\n${sender},\n${org}`,
    "",
    "महोदय / महोदया,",
    "",
    `उपरोक्त संदर्भाधीन आपल्या पत्रान्वये "${subject}" या विषयासंदर्भात सादर करण्यात आलेल्या निवेदनाची शासनस्तरावर दखल घेण्यात आली आहे. सदर प्रकरणी ${resolvedDeptName} यांच्यामार्फत ${resolvedDistrictName} जिल्ह्यातील वस्तुस्थिती अहवाल मागविण्यात आला असून, अहवाल प्राप्त होताच नियमानुसार पुढील कार्यवाही करण्यात येईल.`,
    "",
    `सदर प्रकरणाचा पाठपुरावा ${resolvedOfficerName} यांच्याकडे सोपविण्यात आला आहे.`,
    "",
    "आपला विश्वासू,",
    "(अवर सचिव)\nग्राम विकास व पंचायत राज विभाग\nमहाराष्ट्र शासन",
  ].join("\n");
}

export function draftPressNote(title: string, points: string[]) {
  return [
    `मुंबई, दिनांक ${new Date().toLocaleDateString("mr-IN")}`,
    "",
    `${title} — या संदर्भात ग्राम विकास व पंचायत राज विभागामार्फत आज महत्त्वपूर्ण निर्णय जाहीर करण्यात आला.`,
    "",
    ...points.map((p, i) => `${i + 1}. ${p}`),
    "",
    "या निर्णयामुळे ग्रामीण भागातील नागरिकांना थेट लाभ मिळणार असून, अंमलबजावणीचा नियमित आढावा घेण्यात येईल.",
  ].join("\n");
}
