"use client";

import { usePathname } from "next/navigation";

/** Public design tokens stay outside the admin console's styling scope. */
export function SiteFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdmin = pathname === "/admin" || pathname.startsWith("/admin/");
  return <div className={isAdmin ? "admin-shell" : "public-shell"}>{children}</div>;
}
