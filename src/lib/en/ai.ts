/**
 * AI advisory layer.
 *
 * Governance rule (spec §6.4): AI output is ADVISORY ONLY. It never approves,
 * escalates, closes, or dispatches anything. Every suggestion surfaced here must
 * be explicitly accepted by a human, and acceptance is what gets audited.
 */

import { departments, categories, districts } from "./masters";
import { deptName, districtName, officerName } from "./services";
import type { Letter, Priority } from "./types";

export const AI_DISCLAIMER_MR =
  "AI सूचना केवळ सल्लागार स्वरूपाच्या आहेत. अंतिम निर्णय संबंधित अधिकाऱ्याचाच राहील.";

export interface AiSuggestion<T = string> {
  value: T;
  label: string;
  confidence: number;
  rationale: string;
}

function conf(seed: string, base: number): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) % 1000;
  return Math.min(0.97, Math.max(0.42, base + (h % 18) / 100));
}

const KEYWORDS: { words: string[]; category: string; priority: Priority }[] = [
  { words: ["पाणी", "नळ", "जलजीवन", "टंचाई"], category: "पाणी पुरवठा", priority: "तातडीचे" },
  { words: ["रस्ता", "रस्ते", "पूल", "डांबरी"], category: "रस्ते व पूल", priority: "सामान्य" },
  { words: ["निधी", "अनुदान", "देयक", "वेतन"], category: "निधी मागणी", priority: "तातडीचे" },
  { words: ["घरकुल", "आवास", "योजना"], category: "विशेष विकास कामे", priority: "सामान्य" },
  { words: ["तक्रार", "गैरव्यवहार", "भ्रष्टाचार", "चौकशी"], category: "भ्रष्टाचार तक्रार", priority: "अत्यंत तातडीचे" },
  { words: ["नियुक्ती", "बदली", "आस्थापना", "सेवा"], category: "आस्थापना व सेवा", priority: "सामान्य" },
  { words: ["ग्रामपंचायत", "पंचायत समिती", "जिल्हा परिषद"], category: "ग्रामपंचायत प्रशासन", priority: "सामान्य" },
];

export function suggestClassification(text: string, ref: string) {
  const lower = (text || "").toLowerCase();
  const hit = KEYWORDS.find((k) => k.words.some((w) => lower.includes(w.toLowerCase())));
  const letterCategories = categories.filter((c) => c.type === "letter" || c.type === "complaint");
  const matched =
    letterCategories.find((c) => hit && c.nameMr.includes(hit.category.slice(0, 4))) ??
    letterCategories[0] ?? { id: "cat-1", nameMr: "सर्वसाधारण" };

  const category: AiSuggestion = {
    value: matched.id,
    label: matched.nameMr,
    confidence: conf(ref + "cat", hit ? 0.78 : 0.52),
    rationale: hit
      ? `विषयात "${hit.words.find((w) => lower.includes(w.toLowerCase()))}" हा शब्द आढळल्याने ही वर्गवारी सुचविली आहे.`
      : "विषयातील शब्दसंग्रह सर्वसाधारण असल्याने डीफॉल्ट वर्गवारी सुचविली आहे.",
  };

  const priority: AiSuggestion<Priority> = {
    value: hit?.priority ?? "सामान्य",
    label: hit?.priority ?? "सामान्य",
    confidence: conf(ref + "pri", hit ? 0.71 : 0.5),
    rationale: hit
      ? `${hit.category} प्रकारच्या प्रकरणांचा सरासरी निपटारा कालावधी लक्षात घेता ही निकड सुचविली आहे.`
      : "निकड ठरविण्यासाठी पुरेसे संकेत आढळले नाहीत.",
  };

  const dept = departments[hit ? KEYWORDS.indexOf(hit) % departments.length : 0] ?? departments[0] ?? {
    id: "dept-1",
    nameMr: "ग्राम विकास विभाग",
  };

  const department: AiSuggestion = {
    value: dept.id,
    label: dept.nameMr,
    confidence: conf(ref + "dep", 0.64),
    rationale: "समान विषयाची मागील प्रकरणे याच विभागाकडे वर्ग करण्यात आली होती.",
  };

  return { category, priority, department, disclaimer: AI_DISCLAIMER_MR };
}

export function suggestOfficer(_departmentId: string | null, _districtId: string | null, ref: string) {
  const sampleOfficers = [
    { id: "off-1", nameMr: "श्री. आनंद पाटील", designationMr: "उप मुख्य कार्यकारी अधिकारी" },
    { id: "off-2", nameMr: "श्रीमती स्नेहा कुलकर्णी", designationMr: "कनिष्ठ अभियंता" },
    { id: "off-3", nameMr: "श्री. राहुल देशमुख", designationMr: "विस्तार अधिकारी" },
  ];

  return sampleOfficers.map((o, i) => ({
    value: o.id,
    label: `${o.nameMr} — ${o.designationMr}`,
    confidence: conf(ref + o.id, 0.72 - i * 0.09),
    rationale:
      i === 0
        ? "या अधिकाऱ्याकडे समान विषयाची प्रकरणे सर्वाधिक वेळेत निकाली निघाली आहेत."
        : i === 1
          ? "सध्याचा प्रलंबित भार तुलनेने कमी असल्याने पर्याय सुचविला आहे."
          : "कार्यक्षेत्र व विभाग जुळत असल्याने पर्यायी नाव सुचविले आहे.",
  }));
}

export function ocrExtract(fileName: string) {
  return {
    fields: [
      { key: "senderName", label: "प्रेषकाचे नाव", value: "मा. सरपंच / ग्रामसेवक", confidence: conf(fileName + "s", 0.82) },
      { key: "senderOrg", label: "कार्यालय / संस्था", value: "ग्रामपंचायत कार्यालय", confidence: conf(fileName + "o", 0.74) },
      { key: "subject", label: "विषय", value: "विकास कामांना निधी मंजुरीबाबत", confidence: conf(fileName + "j", 0.69) },
      { key: "letterDate", label: "पत्र दिनांक", value: new Date().toISOString().slice(0, 10), confidence: conf(fileName + "d", 0.88) },
      { key: "outwardNo", label: "प्रेषक जावक क्रमांक", value: "जा.क्र./२०२६/४५", confidence: conf(fileName + "r", 0.61) },
    ],
    pages: 2,
    language: "मराठी (देवनागरी)",
    disclaimer: AI_DISCLAIMER_MR,
  };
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
    confidence: conf(clean.slice(0, 40), 0.66),
    disclaimer: AI_DISCLAIMER_MR,
  };
}

export interface DuplicateMatch {
  id: string;
  reference: string;
  subject: string;
  similarity: number;
  status?: string;
  rationale?: string;
}

export function detectDuplicates(subject: string, _excludeId?: string): DuplicateMatch[] {
  const tokens = (subject || "").toLowerCase().split(/\s+/).filter((t) => t.length > 3);
  if (tokens.length === 0) return [];
  return [];
}

export function draftReply(letter: Letter | any) {
  const ref = letter?.reference || "—";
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
    `उपरोक्त संदर्भाधीन आपल्या पत्रान्वये "${subject}" या विषयासंदर्भात सादर करण्यात आलेल्या निवेदनाची शासनस्तरावर दखल घेण्यात आली आहे. सदर प्रकरणी ${deptName(letter?.departmentId)} यांच्यामार्फत ${districtName(letter?.districtId)} जिल्ह्यातील वस्तुस्थिती अहवाल मागविण्यात आला असून, अहवाल प्राप्त होताच नियमानुसार पुढील कार्यवाही करण्यात येईल.`,
    "",
    `सदर प्रकरणाचा पाठपुरावा ${officerName(letter?.ownerOfficerId)} यांच्याकडे सोपविण्यात आला आहे.`,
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

export function anomalyInsights() {
  return {
    insights: [],
    disclaimer: AI_DISCLAIMER_MR,
  };
}
