"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

const links = [
  { href: "/", label: "Dashboard" },
  { href: "/jobs", label: "Jobs" },
  { href: "/resumes", label: "Resumes" },
];

const activeClasses = "rounded-md bg-zinc-800 px-3 py-1.5 text-sm font-medium text-zinc-100";
const inactiveClasses =
  "rounded-md px-3 py-1.5 text-sm text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200";

function NavLinks({ pathname }: { pathname: string | null }) {
  return (
    <>
      {links.map((link) => {
        const active = pathname !== null && (link.href === "/" ? pathname === "/" : pathname.startsWith(link.href));
        return (
          <Link key={link.href} href={link.href} className={active ? activeClasses : inactiveClasses}>
            {link.label}
          </Link>
        );
      })}
    </>
  );
}

export function NavBar() {
  return (
    <header className="sticky top-0 z-10 border-b border-zinc-800 bg-zinc-950/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="text-sm font-semibold tracking-tight text-zinc-100">
          Job Match Center
        </Link>
        <nav className="flex gap-1">
          <Suspense fallback={<NavLinks pathname={null} />}>
            <NavLinksHost />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}

function NavLinksHost() {
  const pathname = usePathname();
  return <NavLinks pathname={pathname} />;
}
