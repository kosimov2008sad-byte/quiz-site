"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";

export function RequireAuth({
  children,
  roles,
}: {
  children: React.ReactNode;
  roles?: string[];
}) {
  const { user, ready } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const allowed = Boolean(user && (!roles || roles.includes(user.role)));

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      router.replace(`/auth?next=${encodeURIComponent(pathname)}`);
      return;
    }
    if (roles && !roles.includes(user.role)) {
      router.replace("/cabinet");
    }
  }, [ready, user, roles, router, pathname]);

  if (!ready || !allowed) {
    return (
      <div className="mx-auto w-full max-w-[1180px] px-4 py-16">
        <div className="h-8 w-48 animate-pulse rounded-xl bg-card" />
        <div className="mt-6 h-40 animate-pulse rounded-[28px] bg-card" />
      </div>
    );
  }

  return <>{children}</>;
}

export function GuestOnly({
  children,
  next = "/cabinet",
}: {
  children: React.ReactNode;
  next?: string;
}) {
  const { user, ready } = useAuth();
  const router = useRouter();
  const target = next.startsWith("/") && !next.startsWith("//") ? next : "/cabinet";

  useEffect(() => {
    if (!ready || !user) return;
    router.replace(target);
  }, [ready, user, router, target]);

  if (!ready || user) {
    return <p className="text-muted">Загрузка…</p>;
  }

  return <>{children}</>;
}
