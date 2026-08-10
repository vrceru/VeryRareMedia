"use client";

import Image from "next/image";
import LogoShimmer from "./LogoShimmer";

export default function LogoGlow() {
  return (
    <div className="relative flex items-center justify-center overflow-hidden">

      {/* Letter glow layer */}
      <Image
        src="/branding/vrsm-banner-dark-trans-cropped.png"
        alt=""
        width={558}
        height={132}
        priority
        aria-hidden="true"
        className="
          absolute
          h-auto
          w-[min(90vw,900px)]
          object-contain
          opacity-50
          blur-xl
        "
      />

      {/* Sharp logo */}
      <Image
        src="/branding/vrsm-banner-dark-trans-cropped.png"
        alt="VeryRare Media by Very Rare Society"
        width={558}
        height={132}
        priority
        className="
          relative
          z-10
          h-auto
          w-[min(90vw,900px)]
          object-contain
        "
      />

      {/* Metallic reflection */}
      <LogoShimmer />

    </div>
  );
}
