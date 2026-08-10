"use client";

import { ReactNode } from "react";
import { motion } from "framer-motion";

interface AuthButtonProps {
  children: ReactNode;
  type?: "button" | "submit";
  disabled?: boolean;
}

export default function AuthButton({
  children,
  type = "button",
  disabled,
}: AuthButtonProps) {
  return (
    <motion.button
      type={type}
      disabled={disabled}
      whileHover={disabled ? undefined : { scale: 1.03 }}
      whileTap={disabled ? undefined : { scale: 0.98 }}
      className="
        h-12
        w-full
        rounded-xl
        bg-white
        font-semibold
        text-black
        transition
        hover:bg-neutral-200
        disabled:cursor-not-allowed
        disabled:opacity-50
      "
    >
      {children}
    </motion.button>
  );
}
