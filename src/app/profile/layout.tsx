"use client";

import { AppShell } from "@/components/en/AppShell";

export default function ProfileLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
