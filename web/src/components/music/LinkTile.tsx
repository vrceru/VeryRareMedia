"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { heroBackdropFor } from "@/lib/backdrop";

interface LinkTileProps {
  id: string;
  title: string;
  subtitle?: string;
  href: string;
}

export default function LinkTile({ id, title, subtitle, href }: LinkTileProps) {
  return (
    <Link href={href} className="block w-full">
      <motion.div
        whileHover={{ scale: 1.05 }}
        transition={{ duration: 0.2 }}
        style={{ backgroundImage: heroBackdropFor(id) }}
        className="
          relative
          flex
          aspect-[4/3]
          w-full
          cursor-pointer
          flex-col
          justify-end
          overflow-hidden
          rounded-2xl
          border
          border-white/10
          p-5
          transition
          hover:border-[#D4AF37]/50
        "
      >
        <h3 className="text-2xl font-semibold tracking-tight text-white">{title}</h3>
        {subtitle && <p className="mt-1 text-xs text-white/60">{subtitle}</p>}
      </motion.div>
    </Link>
  );
}
