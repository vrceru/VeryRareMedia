"use client";

import { ReactNode } from "react";
import AmbientBackground from "@/effects/AmbientBackground";
import LogoReveal from "@/components/branding/LogoReveal";

interface AuthLayoutProps {
  children: ReactNode;
}

export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <main className="relative flex min-h-dvh items-start justify-center sm:items-center overflow-x-clip bg-black text-white">

      {/* Background */}
      <AmbientBackground />

      {/* Content */}
      <section className="relative z-10 flex w-full max-w-md flex-col items-center px-6 py-10 sm:py-6">

        {/* Logo */}
        <div className="mb-10 w-full max-w-72 sm:mb-2 sm:max-w-none">
          <LogoReveal />
        </div>

        {/* Auth Content */}
        {children}

      </section>

    </main>
  );
}
