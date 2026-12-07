"use client";

import { AppShell } from "@/components/en/AppShell";

export default function PressLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
