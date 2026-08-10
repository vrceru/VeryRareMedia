import Link from "next/link";
import type { ReactNode } from "react";
import Footer from "@/components/layout/Footer";

interface PublicPageShellProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
}

/**
 * Shared shell for standalone public pages (About, Privacy, Terms, Contact)
 * reached from the footer — outside the authenticated /home layout, so it
 * brings its own minimal back-link instead of a sidebar.
 */
export default function PublicPageShell({ title, subtitle, children }: PublicPageShellProps) {
  return (
    <>
      <main className="min-h-screen bg-black text-white">
        <div className="mx-auto max-w-3xl px-6 py-16 sm:px-10">
          <Link href="/" className="text-sm text-white/50 transition hover:text-[#D4AF37]">
            ← VeryRare<span className="text-[#D4AF37]">Media</span>
          </Link>

          <h1 className="mt-6 text-3xl font-semibold tracking-tight text-white sm:text-4xl">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-white/50">{subtitle}</p>}

          <div className="prose-invert mt-10 space-y-8 text-sm leading-relaxed text-white/70">{children}</div>
        </div>
      </main>

      <Footer />
    </>
  );
}
