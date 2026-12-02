"use client";

import { ReactNode } from "react";
import { motion } from "framer-motion";

interface AuthCardProps {
  children: ReactNode;
}

export default function AuthCard({ children }: AuthCardProps) {
  return (
    <motion.div
      initial={{
        opacity: 0,
        y: 25,
      }}
      animate={{
        opacity: 1,
        y: 0,
      }}
      transition={{
        duration: 0.8,
        delay: 1,
        ease: "easeOut",
      }}
      className="
        w-full
        sm:rounded-3xl
        border
        border-transparent sm:border-white/10
        sm:bg-white/[0.04]
        p-0 sm:p-8
        sm:backdrop-blur-xl
        sm:shadow-2xl
      "
    >
      {children}
    </motion.div>
  );
}
