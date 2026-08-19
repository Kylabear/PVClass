"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { APP_NAME } from "@/lib/constants";
import { useOptionalI18n } from "@/lib/i18n/I18nProvider";
import type { UserRole } from "@/types";

interface AppNavProps {
  role: UserRole;
  username: string;
  profilePhotoUrl?: string | null;
}

const teacherLinks = [
  { href: "/teacher", label: "Overview" },
  { href: "/teacher/availability", label: "Open Time" },
  { href: "/teacher/cancel", label: "Cancel Class" },
  { href: "/teacher/payslip", label: "Payslip" },
];

const studentLinkKeys = [
  { href: "/student", key: "overview" as const },
  { href: "/student/book", key: "bookClass" as const },
  { href: "/student/bookings", key: "myBookings" as const },
];

export function AppNav({ role, username, profilePhotoUrl }: AppNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const i18n = useOptionalI18n();
  const profileHref = role === "teacher" ? "/teacher/profile" : "/student/profile";
  const profileImage = profilePhotoUrl || "https://ui-avatars.com/api/?name=" + encodeURIComponent(username || "User") + "&background=6366f1&color=fff";

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const logoutLabel = role === "student" && i18n ? i18n.t.nav.logout : "Logout";

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 font-bold text-white shadow-md shadow-violet-200">
            F
          </div>
          <div>
            <p className="font-bold tracking-tight text-slate-900">{APP_NAME}</p>
            <p className="text-xs capitalize text-slate-500">
              {role} · {username}
            </p>
          </div>
        </div>

        <nav className="hidden items-center gap-1 md:flex">
          {role === "teacher"
            ? teacherLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`rounded-lg px-3 py-2 text-sm font-medium ${
                    pathname === link.href
                      ? "bg-indigo-50 text-indigo-700"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {link.label}
                </Link>
              ))
            : studentLinkKeys.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    pathname === link.href
                      ? "bg-violet-100 text-violet-800"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {i18n ? i18n.t.nav[link.key] : link.key}
                </Link>
              ))}
        </nav>

        <div className="flex items-center gap-2">
          {role === "student" && i18n && (
            <button
              onClick={i18n.toggleLocale}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              {i18n.locale === "en" ? "中文" : "EN"}
            </button>
          )}
          <Link
            href={profileHref}
            className="group flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-slate-100 shadow-sm transition hover:border-indigo-300 hover:shadow-md"
            aria-label="Open profile"
            title="Open profile"
          >
            <img
              src={profileImage}
              alt="Profile"
              className="h-full w-full object-cover"
            />
          </Link>
          <button
            onClick={handleLogout}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
          >
            {logoutLabel}
          </button>
        </div>
      </div>

      <nav className="flex gap-1 overflow-x-auto border-t border-slate-100 px-4 py-2 md:hidden">
        {role === "teacher"
          ? teacherLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium ${
                  pathname === link.href
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                {link.label}
              </Link>
            ))
          : studentLinkKeys.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium ${
                  pathname === link.href
                    ? "bg-violet-100 text-violet-800"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                {i18n ? i18n.t.nav[link.key] : link.key}
              </Link>
            ))}
      </nav>
    </header>
  );
}
