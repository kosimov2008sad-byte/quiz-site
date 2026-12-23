"use client";

import { RequireAuth } from "@/components/RequireAuth";

export default function CabinetLayout({ children }: { children: React.ReactNode }) {
  return <RequireAuth>{children}</RequireAuth>;
}
