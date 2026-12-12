"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { signOutAction } from "@/app/(dashboard)/actions";
import { useMobileNav } from "./mobile-nav-context";

const NAV_ITEMS = [
  {
    href: "/dashboard",
    label: "Overview",
    match: (p: string) => p === "/dashboard",
  },
  {
    href: "/demo",
    label: "How it decides",
    match: (p: string) => p.startsWith("/demo"),
  },
  {
    href: "/transactions",
    label: "Payments",
    match: (p: string) =>
      p.startsWith("/transactions") || p.startsWith("/dashboard/diagnosis"),
  },
  {
    href: "/recovery",
    label: "Recovery run",
    match: (p: string) => p.startsWith("/recovery"),
  },
  {
    href: "/audit-log",
    label: "Audit log",
    match: (p: string) => p.startsWith("/audit-log"),
  },
] as const;

/** The brand mark: a red square, the report's one spot colour. */
function Mark() {
  return <span aria-hidden="true" className="block h-3.5 w-3.5 shrink-0 bg-signal" />;
}

interface SidebarProps {
  readonly email: string;
  readonly merchant: string;
}

export function Sidebar({ email, merchant }: SidebarProps) {
  const pathname = usePathname() ?? "";
  const { open, setOpen } = useMobileNav();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const firstLinkRef = useRef<HTMLAnchorElement>(null);
  // The rail is a drawer below lg: when closed there, take it out of the tab order.
  const [isDesktop, setIsDesktop] = useState(true);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!open) return;
    firstLinkRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  return (
    <>
      {/* Phone / tablet bar */}
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between bg-shell px-4 text-on-shell lg:hidden">
        <Link
          href="/dashboard"
          className="flex items-center gap-2.5 text-base font-bold tracking-[-0.01em]"
        >
          <Mark />
          RecoverAI
        </Link>
        <button
          ref={toggleRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open navigation"
          aria-expanded={open}
          aria-controls="app-nav"
          className="flex h-11 w-11 items-center justify-center rounded text-on-shell hover:bg-shell-2"
        >
          <Menu className="h-5 w-5" strokeWidth={1.75} />
        </button>
      </div>

      {open ? (
        <div
          className="fixed inset-0 z-40 bg-shell/50 lg:hidden"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      ) : null}

      {/* On wide screens this column carries the to the foot of the page; below lg it adds no box. */}
      <div className="contents lg:block lg:w-60 lg:shrink-0 lg:bg-shell">
        <aside
          id="app-nav"
          aria-label="Main navigation"
          inert={!isDesktop && !open ? true : undefined}
          className={cn(
            "fixed inset-y-0 left-0 z-50 flex w-72 -translate-x-full flex-col bg-shell text-on-shell transition-transform duration-200 ease-out",
            "lg:sticky lg:top-0 lg:z-auto lg:h-dvh lg:w-60 lg:translate-x-0",
            open && "translate-x-0",
          )}
        >
          <div className="flex h-16 items-center justify-between gap-2 px-5">
            <Link
              href="/dashboard"
              className="flex items-center gap-2.5 text-lg font-bold tracking-[-0.01em]"
            >
              <Mark />
              RecoverAI
            </Link>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                toggleRef.current?.focus();
              }}
              aria-label="Close navigation"
              className="flex h-11 w-11 items-center justify-center rounded text-on-shell-muted hover:bg-shell-2 hover:text-on-shell lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav className="flex flex-1 flex-col px-3 pt-4">
            {NAV_ITEMS.map(({ href, label, match }, index) => {
              const active = match(pathname);
              return (
                <Link
                  key={href}
                  ref={index === 0 ? firstLinkRef : undefined}
                  href={href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-11 items-center gap-3 px-3 text-[15px] transition-colors duration-150",
                    active ? "font-semibold text-on-shell" : "text-on-shell-muted hover:text-on-shell",
                  )}
                >
                  <span aria-hidden="true" className={cn("h-2 w-2 shrink-0", active ? "bg-signal" : "bg-transparent")} />
                  {label}
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-on-shell/15 px-5 py-4">
            <p className="text-sm font-bold">{merchant}</p>
            <p className="truncate text-xs text-on-shell-muted">{email}</p>
            <form action={signOutAction} className="mt-3">
              <button
                type="submit"
                className="flex h-11 w-full items-center gap-2 border border-on-shell/40 px-3 text-sm font-semibold text-on-shell hover:bg-shell-2"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.9} />
                Sign out
              </button>
            </form>
          </div>
        </aside>
      </div>
    </>
  );
}
