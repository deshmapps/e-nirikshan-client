"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Save, Send, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AiBanner, PageHeader, SectionCard } from "@/components/en/primitives";
import { AttachmentUploader, type AttachmentItem } from "@/components/en/AttachmentUploader";
import { apiClient } from "@/lib/axios";
import { useTranslation } from "@/i18n/i18n";

export default function PressNew() {
  const router = useRouter();
  const { language } = useTranslation();
  const en = language === "en";

  const [title, setTitle] = useState("");
  const [location, setLocation] = useState(en ? "Mumbai" : "मुंबई");
  const [lang, setLang] = useState("Marathi");
  const [summary, setSummary] = useState("");
  const [body, setBody] = useState("");
  const [tags, setTags] = useState("");
  const [points, setPoints] = useState("");
  const [files, setFiles] = useState<AttachmentItem[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // AI draft generator
  const generateAiDraft = () => {
    if (title.trim().length < 4) {
      toast.error(en ? "Please enter a title first to generate AI draft" : "AI मसुद्यासाठी प्रथम शीर्षक नोंदवा");
      return;
    }

    const bulletPoints = points
      .split("\n")
      .map((p) => p.trim())
      .filter(Boolean);

    const defaultPointsMr = [
      "शासनाची धोरणात्मक भूमिका व उद्दिष्टे",
      "अंमलबजावणी कालमर्यादा व जबाबदार विभाग",
      "सर्वसामान्य नागरिक व लाभार्थ्यांना होणारा थेट फायदा",
    ];

    const defaultPointsEn = [
      "Key policy background and government objectives",
      "Implementation schedule and responsible nodal departments",
      "Direct benefits delivered to citizens and target beneficiaries",
    ];

    const chosenPoints = bulletPoints.length ? bulletPoints : (en ? defaultPointsEn : defaultPointsMr);

    const draft = en
      ? [
          `Mumbai, Date: ${new Date().toLocaleDateString("en-IN")}`,
          "",
          `Press Release: ${title}`,
          "The Government today announced significant executive decisions and directives regarding the subject above.",
          "",
          "Key Highlights:",
          ...chosenPoints.map((p, i) => `${i + 1}. ${p}`),
          "",
          "The department has directed all administrative wings to ensure transparent execution and strict compliance.",
        ].join("\n")
      : [
          `मुंबई, दिनांक ${new Date().toLocaleDateString("mr-IN")}`,
          "",
          `${title} — या संदर्भात आज महत्त्वपूर्ण शासन निर्णय जाहीर करण्यात आला.`,
          "",
          "प्रमुख ठळक मुद्दे:",
          ...chosenPoints.map((p, i) => `${i + 1}. ${p}`),
          "",
          "या निर्णयामुळे संबंधित घटकांना थेट लाभ मिळणार असून, वेळेत अंमलबजावणीची खात्री करण्यासाठी नियमित आढावा घेतला जाईल.",
        ].join("\n");

    setBody(draft);
    if (!summary) {
      setSummary(title);
    }
    toast.success(en ? "AI draft generated — review and customize below" : "AI मसुदा तयार — कृपया तपासून संपादित करा");
  };

  const handleSave = async (submitForApproval: boolean) => {
    if (title.trim().length < 4) {
      toast.error(en ? "Please enter a valid title (at least 4 characters)" : "कृपया किमान ४ अक्षरांचे शीर्षक प्रविष्ट करा");
      return;
    }
    if (body.trim().length < 15) {
      toast.error(en ? "Please enter detailed content (at least 15 characters)" : "कृपया प्रसिद्धीपत्रकाचा सविस्तर मजकूर प्रविष्ट करा");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        summary: summary.trim() || title.trim(),
        location: location.trim() || "Mumbai",
        language: lang,
        content: body.trim(),
        status: submitForApproval ? "मंजुरीसाठी" : "मसुदा",
      };

      const res = await apiClient.post("/press", payload);
      if (res.data?.success) {
        toast.success(
          submitForApproval
            ? (en ? "Press release submitted for approval!" : "प्रेस नोट मंजुरीसाठी सादर!")
            : (en ? "Draft press release saved!" : "मसुदा जतन झाला!")
        );
        const newId = res.data?.data?.id;
        if (newId) {
          router.push(`/press/${newId}`);
        } else {
          router.push("/press");
        }
      }
    } catch (err: unknown) {
      console.error("Failed to create press release:", err);
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg || (en ? "Failed to save press release" : "प्रसिद्धीपत्रक जतन करण्यात अडचण आली"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <PageHeader
        title={en ? "New Press Release" : "नवीन प्रसिद्धीपत्रक"}
        subtitle={
          en
            ? "Create press release draft, assist with AI, and submit for review"
            : "मसुदा तयार करा, तथ्य पडताळणी करा व मंजुरीसाठी सादर करा"
        }
        breadcrumbs={[
          { label: en ? "Home" : "मुख्यपृष्ठ", href: "/dashboard" },
          { label: en ? "Press Releases" : "प्रसिद्धीपत्रके", href: "/press" },
          { label: en ? "New" : "नवीन" },
        ]}
        actions={
          <Button variant="outline" size="sm" className="gap-1.5" asChild>
            <Link href="/press">
              <ArrowLeft className="size-3.5" />
              <span>{en ? "Back to List" : "यादीकडे परत"}</span>
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 p-4 sm:p-6 lg:grid-cols-3">
        {/* Left Form Area (2 columns on large screen) */}
        <div className="space-y-4 lg:col-span-2">
          <SectionCard
            title={en ? "Basic Information" : "मूलभूत माहिती"}
            description={en ? "Enter the core announcement headline and content" : "प्रसिद्धीपत्रकाचे शीर्षक आणि मुख्य मजकूर प्रविष्ट करा"}
          >
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label className="text-xs font-semibold">
                  {en ? "Title / Headline *" : "शीर्षक / मुख्य मथळा *"}
                </Label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={en ? "Enter announcement headline..." : "प्रसिद्धीपत्रकाचे शीर्षक..."}
                  className="mt-1"
                />
              </div>

              <div>
                <Label className="text-xs font-semibold">{en ? "Location" : "स्थळ"}</Label>
                <Input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder={en ? "e.g. Mumbai, Pune" : "उदा. मुंबई, पुणे"}
                  className="mt-1"
                />
              </div>

              <div>
                <Label className="text-xs font-semibold">{en ? "Language" : "भाषा"}</Label>
                <Select value={lang} onValueChange={setLang}>
                  <SelectTrigger className="mt-1 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Marathi">{en ? "Marathi (मराठी)" : "मराठी"}</SelectItem>
                    <SelectItem value="English">{en ? "English" : "इंग्रजी"}</SelectItem>
                    <SelectItem value="Bilingual">{en ? "Bilingual" : "द्विभाषिक"}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="sm:col-span-2">
                <Label className="text-xs font-semibold">{en ? "Executive Summary" : "थोडक्यात सारांश"}</Label>
                <Textarea
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  rows={2}
                  className="mt-1 text-sm"
                  placeholder={en ? "1-2 sentence executive briefing..." : "१-२ वाक्यांत मुख्य निर्णय सारांश..."}
                />
              </div>

              <div className="sm:col-span-2">
                <Label className="text-xs font-semibold">{en ? "Detailed Content / Body *" : "संपूर्ण मजकूर *"}</Label>
                <Textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  rows={12}
                  className="mt-1 text-sm font-mono text-xs leading-relaxed sm:text-sm sm:font-sans"
                  placeholder={en ? "Full detailed text of the press release..." : "प्रसिद्धीपत्रकाचा संपूर्ण अधिकृत मजकूर…"}
                />
              </div>

              <div className="sm:col-span-2">
                <Label className="text-xs font-semibold">
                  {en ? "Tags (comma separated)" : "टॅग (स्वल्पविरामाने वेगळे करा)"}
                </Label>
                <Input
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  placeholder={en ? "rural development, policy, scheme" : "ग्रामविकास, योजना, धोरण, निधी"}
                  className="mt-1"
                />
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2.5 pt-2 border-t">
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5"
                disabled={submitting}
                onClick={() => handleSave(false)}
              >
                <Save className="size-3.5" />
                <span>{submitting ? (en ? "Saving..." : "जतन करत आहे...") : (en ? "Save Draft" : "मसुदा जतन करा")}</span>
              </Button>
              <Button
                size="sm"
                className="gap-1.5"
                disabled={submitting}
                onClick={() => handleSave(true)}
              >
                <Send className="size-3.5" />
                <span>{submitting ? (en ? "Submitting..." : "सादर करत आहे...") : (en ? "Submit for Approval" : "मंजुरीसाठी सादर करा")}</span>
              </Button>
            </div>
          </SectionCard>

          {/* Attachment Uploader */}
          <AttachmentUploader
            title={en ? "Attached Photos & Media Kits" : "संलग्न दस्तऐवज व छायाचित्रे"}
            description={
              en
                ? "Official photographs (JPG/PNG), press briefs, or scanned circulars (PDF)"
                : "प्रसिद्धीपत्रकाशी संबंधित छायाचित्रे (JPG/PNG) किंवा शासकीय आदेश (PDF)"
            }
            value={files}
            onChange={setFiles}
          />
        </div>

        {/* Right Sidebar (AI assistance & checklist) */}
        <div className="space-y-4">
          <SectionCard
            title={en ? "AI Drafting Assistant" : "AI मसुदा साहाय्य"}
            description={en ? "Draft press brief from key bullet points" : "मुद्द्यांवरून जलद मसुदा तयार करा"}
          >
            <AiBanner />
            <div className="mt-3">
              <Label className="text-xs font-medium">
                {en ? "Key Highlights (one per line)" : "मुख्य मुद्दे (प्रत्येक ओळीत एक)"}
              </Label>
              <Textarea
                value={points}
                onChange={(e) => setPoints(e.target.value)}
                rows={5}
                className="mt-1 text-sm"
                placeholder={en ? "Funding sanctioned\nTarget beneficiaries\nImplementation timeline" : "निधी मंजुरी\nलाभार्थी संख्या\nअंमलबजावणी कालमर्यादा"}
              />
            </div>
            <Button
              size="sm"
              variant="outline"
              className="mt-3 w-full gap-1.5"
              onClick={generateAiDraft}
            >
              <Sparkles className="size-3.5 text-primary" />
              <span>{en ? "Generate Draft with AI" : "AI मसुदा तयार करा"}</span>
            </Button>
          </SectionCard>

          <SectionCard
            title={en ? "Pre-Publication Checklist" : "प्रकाशनपूर्व पडताळणी"}
            description={en ? "Administrative quality checks" : "गुणवत्ता व पडताळणी मार्गदर्शक"}
          >
            <ul className="space-y-2 text-xs text-muted-foreground">
              <li className="flex items-start gap-1.5">
                <span className="text-primary font-bold">•</span>
                <span>{en ? "Verify facts, figures and dates with source records" : "तथ्य व आकडेवारी अधिकृत स्रोतासह पडताळा"}</span>
              </li>
              <li className="flex items-start gap-1.5">
                <span className="text-primary font-bold">•</span>
                <span>{en ? "Obtain approval from responsible department head" : "संबंधित विभाग प्रमुखांचा अभिप्राय व सहमती घ्या"}</span>
              </li>
              <li className="flex items-start gap-1.5">
                <span className="text-primary font-bold">•</span>
                <span>{en ? "Ensure high-resolution media attachments" : "उच्च गुणवत्तेची छायाचित्रे किंवा दस्तऐवज जोडा"}</span>
              </li>
              <li className="flex items-start gap-1.5">
                <span className="text-primary font-bold">•</span>
                <span>{en ? "Check language grammar and official tone" : "भाषा, शुद्धलेखन व अधिकृत शिष्टाचार तपासा"}</span>
              </li>
            </ul>
          </SectionCard>
        </div>
      </div>
    </>
  );
}
