"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Building2, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  APP_NAME_MR,
  APP_NAME_EN,
  DEPT_OWNER_MR,
  APP_VERSION,
  DATA_DISCLAIMER_MR,
} from "@/lib/en/masters";

import { LanguageSelector } from "@/components/en/LanguageSelector";
import { apiClient } from "@/lib/axios";
import { useAppDispatch } from "@/lib/hooks";
import { setCredentials } from "@/store/slices/authSlice";

const HIGHLIGHTS = [
  { icon: ShieldCheck, title: "भूमिकाधारित प्रवेश", body: "११ भूमिका, तपशीलवार परवानग्या" },
  { icon: Building2, title: "३६ जिल्हे", body: "मतदारसंघनिहाय आढावा" },
  { icon: Lock, title: "पूर्ण लेखापरीक्षण", body: "प्रत्येक कृतीची नोंद" },
  { icon: Sparkles, title: "AI सहाय्य", body: "केवळ सल्लागार स्वरूपात" },
];

export default function SignInPage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [step, setStep] = useState<"credentials" | "otp">("credentials");
  const [employeeId, setEmployeeId] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("123456");
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && document.cookie.includes("token=")) {
      router.push("/dashboard");
    }
  }, [router]);

  async function submitCredentials(e: React.FormEvent) {
    e.preventDefault();
    try {
      // First verify password
      await apiClient.post('/auth/login', {
        email: employeeId.trim(),
        password: password.trim()
      });

      // If password is correct, request OTP
      await apiClient.post('/auth/request-otp', {
        email: employeeId.trim()
      });

      setError(null);
      setPendingUserId(employeeId);
      setStep("otp");
    } catch (err: any) {
      setError(err.response?.data?.message || "प्रवेश अयशस्वी (Invalid credentials)");
    }
  }

  async function submitOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!pendingUserId) return;
    try {
      const response = await apiClient.post('/auth/verify-otp', {
        email: pendingUserId,
        otp: otp
      });

      const { accessToken, refreshToken, user } = response.data;
      const actualRefreshToken = refreshToken || user?.refresh_token;

      if (typeof window !== 'undefined') {
        // Set in cookie for SSR / Middleware and Client
        document.cookie = `token=${accessToken}; path=/; max-age=86400; SameSite=Lax`;
        if (actualRefreshToken) {
          document.cookie = `refresh_token=${actualRefreshToken}; path=/; max-age=2592000; SameSite=Lax`; // 30 days
        }
        dispatch(setCredentials({ user, token: accessToken }));
      }

      setError(null);
      router.push("/dashboard");
    } catch (err: any) {
      setError(err.response?.data?.message || "OTP पडताळणी अयशस्वी (OTP Verification Failed)");
    }
  }

  return (
    <div className="hero-gradient min-h-screen">
      <div className="hero-grid min-h-screen">
        <div className="absolute top-3 right-3 z-20 sm:top-4 sm:right-5">
          <LanguageSelector inverted />
        </div>
        {/* leadership banner */}
        <div className="w-full bg-white">
          <img
            src="/enirikshan-banner.png"
            alt="e-Nirikshan — Government of Maharashtra"
            width={1728}
            height={1024}
            className="block h-auto w-full object-contain"
          />
        </div>

        <div className="gov-stripe h-1 w-full" />

        <div className="mx-auto grid w-full max-w-7xl gap-8 px-4 py-8 sm:px-5 sm:py-10 lg:grid-cols-[1.05fr_460px] lg:gap-10 lg:px-8 lg:py-14">
          {/* hero copy */}
          <section className="flex min-w-0 flex-col justify-center">
            <span className="w-fit rounded-full border border-saffron/40 bg-saffron/10 px-3 py-1 text-[11px] font-medium tracking-[0.16em] text-saffron uppercase">
              {APP_NAME_EN} · {APP_VERSION}
            </span>
            <h1 className="mt-5 text-3xl leading-[1.15] font-semibold break-words text-white sm:text-4xl lg:text-5xl">
              शासनाचा प्रत्येक निर्णय
              <br />
              <span className="text-gradient-gold">निरीक्षणाखाली, वेळेत.</span>
            </h1>
            <p className="mt-5 max-w-xl text-sm leading-relaxed break-words text-white/70 sm:text-base">
              पत्रांची नोंदणी, मुदतीचे निरीक्षण, अर्ज निवारण, बैठक इतिवृत्त, कार्यवाही अहवाल (ATR), शासकीय कार्यक्रम
              व प्रसिद्धीपत्रके — सर्व एका सुरक्षित, AI सक्षम शासन देखरेख प्रणालीत.
            </p>

            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {HIGHLIGHTS.map((f) => (
                <div
                  key={f.title}
                  className="lift rounded-xl border border-white/10 bg-white/[0.06] p-3.5 backdrop-blur-sm"
                >
                  <span className="grid size-8 place-items-center rounded-lg bg-saffron/15">
                    <f.icon className="size-4 text-saffron" />
                  </span>
                  <p className="mt-2.5 text-[13px] font-medium text-white">{f.title}</p>
                  <p className="text-[11px] text-white/55">{f.body}</p>
                </div>
              ))}
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-white/45">
              <span className="flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-success" /> सुरक्षित शासकीय प्रवेश
              </span>
              <span>पूर्ण लेखापरीक्षण नोंद</span>
              <span>{DEPT_OWNER_MR}</span>
            </div>
          </section>

          {/* sign-in card */}
          <section className="w-full min-w-0">
            <div className="rounded-2xl border border-white/12 bg-card p-6 shadow-[0_30px_80px_-30px_oklch(0_0_0/0.7)] sm:p-7">
              <div className="flex items-center gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-saffron to-primary text-base font-bold text-primary-foreground">
                  ई
                </span>
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold">{APP_NAME_MR}</p>
                  <p className="truncate text-[11px] text-muted-foreground">प्रणालीत सुरक्षित प्रवेश</p>
                </div>
              </div>

              <Separator className="my-5" />

              {error && (
                <Alert variant="destructive" className="mb-4 py-2">
                  <AlertDescription className="text-xs">{error}</AlertDescription>
                </Alert>
              )}

              {step === "credentials" ? (
                <form onSubmit={submitCredentials} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="eid" className="text-xs">
                      कर्मचारी ओळख क्रमांक / शासकीय ई-मेल
                    </Label>
                    <Input id="eid" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className="h-10" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pwd" className="text-xs">
                      संकेतशब्द
                    </Label>
                    <Input
                      id="pwd"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="h-10"
                    />
                  </div>
                  <Button type="submit" className="h-10 w-full">
                    पुढे जा <ArrowRight className="size-3.5" />
                  </Button>
                </form>
              ) : (
                <form onSubmit={submitOtp} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="otp" className="text-xs">
                      नोंदणीकृत भ्रमणध्वनीवर पाठविलेला सहा अंकी OTP
                    </Label>
                    <Input
                      id="otp"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      className="h-10 tracking-[0.4em]"
                      maxLength={6}
                    />
                    <p className="text-[11px] text-muted-foreground">Check the e-nirikshan-server terminal for your 6-digit OTP.</p>
                  </div>
                  <div className="flex gap-2">
                    <Button type="button" variant="outline" className="h-10 flex-1" onClick={() => setStep("credentials")}>
                      मागे
                    </Button>
                    <Button type="submit" className="h-10 flex-1">
                      पडताळणी करा
                    </Button>
                  </div>
                </form>
              )}

              <p className="mt-5 text-[10px] leading-relaxed text-muted-foreground">{DATA_DISCLAIMER_MR}</p>
            </div>
          </section>
        </div>
      </div>
      <footer className="border-t border-border bg-card px-6 py-3 text-center text-[11px] font-medium text-foreground/80">
        e-Nirikshan • Developed by DESHM AI • Rural Development Dept, Government of Maharashtra
      </footer>
    </div>
  );
}
