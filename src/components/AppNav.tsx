"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { APP_NAME } from "@/lib/constants";
import type { UserRole } from "@/types";

interface AppNavProps {
  role: UserRole;
  username: string;
}

const teacherLinks = [
  { href: "/teacher", label: "Overview" },
  { href: "/teacher/availability", label: "Open Time" },
  { href: "/teacher/cancel", label: "Cancel Class" },
  { href: "/teacher/payslip", label: "Payslip" },
];

const studentLinks = [
  { href: "/student", label: "Overview" },
  { href: "/student/book", label: "Book Class" },
  { href: "/student/bookings", label: "My Bookings" },
];

export function AppNav({ role, username }: AppNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const links = role === "teacher" ? teacherLinks : studentLinks;

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 font-bold text-white">
            F
          </div>
          <div>
            <p className="font-bold text-slate-900">{APP_NAME}</p>
            <p className="text-xs capitalize text-slate-500">
              {role} · {username}
            </p>
          </div>
        </div>

        <nav className="hidden items-center gap-1 md:flex">
          {links.map((link) => (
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
          ))}
        </nav>

        <button
          onClick={handleLogout}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
        >
          Logout
        </button>
      </div>

      <nav className="flex gap-1 overflow-x-auto border-t border-slate-100 px-4 py-2 md:hidden">
        {links.map((link) => (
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
        ))}
      </nav>
    </header>
  );
}
