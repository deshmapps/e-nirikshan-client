/**
 * माण विधानसभा मतदारसंघ (जि. सातारा) — कामे व अर्ज आढावा डेटा स्तर.
 * स्थानिक संचयन (localStorage) आधारित, UI-प्रदर्शनासाठी.
 */

/** भारतीय चलन स्वरूप — लाख/कोटी. */
export function fmtINR(n: number) {
  const f = (v: number, d = 2) =>
    new Intl.NumberFormat("mr-IN", { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
  if (n >= 10000000) return `₹ ${f(n / 10000000)} कोटी`;
  if (n >= 100000) return `₹ ${f(n / 100000)} लाख`;
  return `₹ ${new Intl.NumberFormat("mr-IN").format(n)}`;
}

export const MAN_CONSTITUENCY = {
  code: "SAT-AC-MAN",
  nameMr: "माण विधानसभा मतदारसंघ",
  districtNameMr: "सातारा",
  representative: "मा. श्री. जयकुमार गोरे — मंत्री, ग्रामविकास व पंचायत राज विभाग",
};

export const MAN_TALUKAS = ["माण", "खटाव"] as const;
export type ManTaluka = (typeof MAN_TALUKAS)[number];

export const MAN_VILLAGES: Record<ManTaluka, string[]> = {
  माण: ["दहिवडी", "म्हसवड", "गोंदवले बुद्रुक", "शिंगणापूर", "पळशी", "मार्डी", "कुकुडवाड", "बिदाल"],
  खटाव: ["वडूज", "पुसेगाव", "मायणी", "औंध", "कातरखटाव", "पुसेसावळी", "निमसोड", "खटाव"],
};

export const WORK_STATUSES = ["प्रस्तावित", "प्रगतीपथावर", "पूर्ण", "स्थगित"] as const;
export type WorkStatus = (typeof WORK_STATUSES)[number];

export const WORK_TYPES = ["विकासकामे", "प्रशासकीय"] as const;
export type WorkType = (typeof WORK_TYPES)[number];

export interface WorkAttachment {
  id: string;
  name: string;
  type: string;
  size: number;
  url: string;
}

export interface ManWork {
  id: string;
  workOrderNo: string;
  workOrderDetails: string;
  workName: string;
  taluka: string;
  village: string;
  officer: string;
  sanctioned: number;
  spent: number;
  status: WorkStatus;
  type: WorkType;
  createdAt: string;
  attachments: WorkAttachment[];
}

const KEY = "enirikshan.man.works.v1";
const listeners = new Set<() => void>();
let cache: ManWork[] | null = null;

function isBrowser() {
  return typeof window !== "undefined";
}

/** सोपा deterministic PRNG — प्रात्यक्षिक डेटा स्थिर राहावा म्हणून. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

const workNames = [
  "अंतर्गत रस्ता काँक्रिटीकरण",
  "ग्रामपंचायत इमारत दुरुस्ती",
  "पाणी पुरवठा जलवाहिनी विस्तार",
  "सामाजिक सभागृह बांधकाम",
  "स्मशानभूमी शेड उभारणी",
  "अंगणवाडी इमारत बांधकाम",
  "गाव तलाव गाळमुक्ती",
  "पथदिवे (सौर) बसविणे",
  "शालेय संरक्षक भिंत",
  "सिमेंट नाला बांध",
  "जोडरस्ता खडीकरण व डांबरीकरण",
  "आरोग्य उपकेंद्र नूतनीकरण",
];

const adminWorks = [
  "तालुका कार्यालय संगणकीकरण",
  "अभिलेख कक्ष आधुनिकीकरण",
  "ग्रामसेवक प्रशिक्षण कार्यक्रम",
  "ई-सेवा केंद्र सुसज्जीकरण",
];

const officers = [
  "श्री. सु. रा. पाटील (गटविकास अधिकारी)",
  "श्रीमती. अ. दि. जाधव (उपअभियंता)",
  "श्री. म. ना. शिंदे (कनिष्ठ अभियंता)",
  "श्री. वि. भा. मोरे (विस्तार अधिकारी)",
  "श्रीमती. सं. प. कुलकर्णी (तहसीलदार)",
];

function buildSeedWorks(): ManWork[] {
  const r = rng(20260902);
  const out: ManWork[] = [];
  let n = 0;
  MAN_TALUKAS.forEach((t) => {
    MAN_VILLAGES[t].forEach((v) => {
      const count = 2 + Math.floor(r() * 2);
      for (let i = 0; i < count; i++) {
        n++;
        const isAdmin = r() < 0.22;
        const status = WORK_STATUSES[Math.floor(r() * 4)]!;
        const sanctioned = (5 + Math.floor(r() * 90)) * 100000;
        const ratio = status === "पूर्ण" ? 0.92 + r() * 0.08 : status === "प्रगतीपथावर" ? 0.25 + r() * 0.5 : r() * 0.08;
        out.push({
          id: `mw-${n}`,
          workOrderNo: `RDD/MAN/${2025 + (n % 2)}/${String(1000 + n)}`,
          workOrderDetails: `कार्यारंभ आदेश दि. ${1 + (n % 27)}/${1 + (n % 12)}/${2025 + (n % 2)} — निधी स्रोत: ${
            isAdmin ? "प्रशासकीय अनुदान" : n % 3 === 0 ? "आमदार स्थानिक विकास निधी" : "जिल्हा वार्षिक योजना"
          }`,
          workName: isAdmin
            ? `${adminWorks[n % adminWorks.length]!}, ${v}`
            : `${workNames[n % workNames.length]!}, ${v}`,
          taluka: t,
          village: v,
          officer: officers[n % officers.length]!,
          sanctioned,
          spent: Math.round((sanctioned * ratio) / 1000) * 1000,
          status,
          type: isAdmin ? "प्रशासकीय" : "विकासकामे",
          createdAt: new Date(2025, n % 12, 1 + (n % 27)).toISOString(),
          attachments: [],
        });
      }
    });
  });
  return out;
}

export function getWorks(): ManWork[] {
  if (cache) return cache;
  if (isBrowser()) {
    try {
      const raw = window.localStorage.getItem(KEY);
      if (raw) {
        cache = JSON.parse(raw) as ManWork[];
        return cache;
      }
    } catch {
      /* ignore */
    }
  }
  cache = buildSeedWorks();
  persistWorks();
  return cache;
}

function persistWorks() {
  if (!isBrowser() || !cache) return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    /* ignore */
  }
}

export function subscribeWorks(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function addWork(input: Omit<ManWork, "id" | "createdAt">) {
  const list = getWorks();
  const work: ManWork = { ...input, id: `mw-${Date.now()}`, createdAt: new Date().toISOString() };
  cache = [work, ...list];
  persistWorks();
  listeners.forEach((l) => l());
  return work;
}

export function deleteWork(id: string) {
  cache = getWorks().filter((w) => w.id !== id);
  persistWorks();
  listeners.forEach((l) => l());
}

/** गाव-निहाय अर्ज आढावा (नवीन / प्रलंबित / पूर्ण + प्रशासकीय व विकासकामे). */
export interface VillageRollup {
  taluka: string;
  village: string;
  fresh: number;
  pending: number;
  completed: number;
  admin: number;
  development: number;
  total: number;
  resolutionPct: number;
}

export function villageRollup(): VillageRollup[] {
  const r = rng(777202609);
  const out: VillageRollup[] = [];
  MAN_TALUKAS.forEach((t) => {
    MAN_VILLAGES[t].forEach((v) => {
      const fresh = 3 + Math.floor(r() * 14);
      const pending = 4 + Math.floor(r() * 22);
      const completed = 10 + Math.floor(r() * 46);
      const total = fresh + pending + completed;
      const admin = Math.round(total * (0.28 + r() * 0.2));
      out.push({
        taluka: t,
        village: v,
        fresh,
        pending,
        completed,
        admin,
        development: total - admin,
        total,
        resolutionPct: Math.round((completed / total) * 100),
      });
    });
  });
  return out;
}

export interface TalukaRollup extends Omit<VillageRollup, "village"> {
  villages: number;
  works: number;
  sanctioned: number;
  spent: number;
}

export function talukaRollup(): TalukaRollup[] {
  const villages = villageRollup();
  const works = getWorks();
  return MAN_TALUKAS.map((t) => {
    const vs = villages.filter((v) => v.taluka === t);
    const ws = works.filter((w) => w.taluka === t);
    const sum = (k: keyof VillageRollup) => vs.reduce((s, v) => s + (v[k] as number), 0);
    const completed = sum("completed");
    const total = sum("total");
    return {
      taluka: t,
      villages: vs.length,
      fresh: sum("fresh"),
      pending: sum("pending"),
      completed,
      admin: sum("admin"),
      development: sum("development"),
      total,
      resolutionPct: total ? Math.round((completed / total) * 100) : 0,
      works: ws.length,
      sanctioned: ws.reduce((s, w) => s + w.sanctioned, 0),
      spent: ws.reduce((s, w) => s + w.spent, 0),
    };
  });
}
