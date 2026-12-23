"use client";

import { RequireAuth } from "@/components/RequireAuth";

export default function AuthorLayout({ children }: { children: React.ReactNode }) {
  return <RequireAuth roles={["AUTHOR", "ADMIN"]}>{children}</RequireAuth>;
}
