import {
  BarChart3,
  Bell,
  Building2,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  CalendarRange,
  ClipboardCheck,
  FileInput,
  FilePlus2,
  Files,
  Gauge,
  HardHat,
  KeyRound,
  LayoutDashboard,
  Layers,
  MailCheck,
  Megaphone,
  MessageSquarePlus,
  MessageSquareWarning,
  Radio,
  Search,
  Send,
  Settings2,
  SquareStack,
  TriangleAlert,
  UploadCloud,
  UserCheck,
  Users,
  type LucideIcon,
} from "lucide-react";


export interface NavItem {
  label: string;
  to: string;
  module: string;
  permission?: string; // Add granular permission support
  icon: LucideIcon;
  children?: { label: string; to: string, permission?: string }[];
}

export const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "आढावा",
    items: [
      { label: "मुख्य डॅशबोर्ड", to: "/dashboard", module: "dashboard", icon: Gauge },
    ],
  },
  {
    title: "पत्रव्यवहार",
    items: [
      { label: "पत्र व्यवहार डॅशबोर्ड", to: "/letters/dashboard", module: "letters", permission: "letters:view", icon: LayoutDashboard },
      { label: "पत्र नोंदवही", to: "/letters", module: "letters", permission: "letters:view", icon: Files },
      { label: "नवीन पत्र नोंदणी", to: "/letters/new", module: "letters", permission: "letters:create", icon: FilePlus2 },
      { label: "जावक व रवानगी", to: "/letters/dispatch", module: "letters", permission: "letters:view", icon: Send },
      { label: "एस्कलेशन कक्ष", to: "/letters/escalations", module: "letters", permission: "letters:view", icon: TriangleAlert },
    ],
  },
  {
    title: "मतदारसंघ",
    items: [
      { label: "अर्ज नोंदवही", to: "/complaints", module: "complaints", permission: "complaints:view", icon: MessageSquareWarning },
      { label: "नवीन अर्ज नोंदणी", to: "/complaints/new", module: "complaints", permission: "complaints:create", icon: MessageSquarePlus },
      { label: "मतदारसंघातील कामाचा आढावा", to: "/constituencies/works", module: "constituencies", permission: "constituencies:view", icon: HardHat },
      { label: "मतदारसंघ आढावा", to: "/constituencies", module: "constituencies", permission: "constituencies:view", icon: Building2 },
    ],
  },
  {
    title: "बैठक व्यवस्थापन",
    items: [
      { label: "बैठक नोंदवही", to: "/meetings", module: "meetings", permission: "meetings:view", icon: Users },
      { label: "बैठक विनंत्या", to: "/meetings/requests", module: "meetings", permission: "meetings:view", icon: FileInput },
      { label: "बैठक नियोजन", to: "/meetings/new", module: "meetings", permission: "meetings:create", icon: CalendarRange },
      { label: "बैठक दिनदर्शिका", to: "/meetings/calendar", module: "meetings", permission: "meetings:view", icon: CalendarDays },
      { label: "बैठक पत्रक", to: "/meetings/sheet", module: "meetings", permission: "meetings:view", icon: CalendarClock },
      { label: "कार्यवाही अहवाल (ATR)", to: "/atr", module: "atr", permission: "atr:view", icon: ClipboardCheck },
    ],
  },
  {
    title: "कार्यक्रम व्यवस्थापन",
    items: [
      { label: "शासकीय कार्यक्रम", to: "/events", module: "events", permission: "events:view", icon: SquareStack },
      { label: "कार्यक्रम नोंदणी", to: "/events/new", module: "events", permission: "events:create", icon: CalendarPlus },
      { label: "कार्यक्रम दिनदर्शिका", to: "/events/calendar", module: "events", permission: "events:view", icon: CalendarDays },
      { label: "कार्यक्रम पत्रक", to: "/events/daily", module: "events", permission: "events:view", icon: CalendarClock },
    ],
  },
  {
    title: "प्रसिद्धी व्यवस्थापन",
    items: [
      { label: "प्रसिद्धीपत्रके", to: "/press", module: "press", permission: "press:view", icon: Megaphone },
      { label: "प्रसार माध्यम कक्ष", to: "/press/media", module: "press", permission: "press:view", icon: Radio },
    ],
  },


  {
    title: "योजना व अहवाल",
    items: [
      { label: "योजना अंमलबजावणी", to: "/schemes", module: "schemes", permission: "schemes:view", icon: Layers },
      { label: "अहवाल केंद्र", to: "/reports", module: "reports", permission: "reports:view", icon: BarChart3 },
    ],
  },
  {
    title: "प्रणाली",
    items: [
      { label: "एकत्रित शोध", to: "/search", module: "search", permission: "search:view", icon: Search },
      { label: "सूचना केंद्र", to: "/notifications", module: "notifications", permission: "notifications:view", icon: Bell },
      { label: "प्रशासन", to: "/admin", module: "admin", permission: "admin:view", icon: Settings2 },
      { label: "वापरकर्ता व्यवस्थापन", to: "/admin/users", module: "admin", permission: "admin:configure", icon: Users },
      { label: "परवानगी व्यवस्थापन", to: "/admin/permissions", module: "admin", icon: KeyRound },
      { label: "डेटा अपलोड", to: "/admin/upload", module: "admin", permission: "admin:configure", icon: UploadCloud },
      { label: "अधिकारी निर्देशिका", to: "/admin/officers", module: "admin", permission: "admin:configure", icon: UserCheck },
      { label: "संदेश व टेम्प्लेट्स", to: "/admin/communications", module: "admin", permission: "admin:configure", icon: MailCheck },
    ],
  },
];
