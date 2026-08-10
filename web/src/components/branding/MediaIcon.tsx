"use client";

import Image from "next/image";
import LogoShimmer from "@/components/branding/LogoShimmer";

export default function MediaIcon() {
  return (
    <div
      className="
        relative
        flex
        h-24
        w-auto
        items-center
        justify-center
        overflow-hidden
      "
    >

      {/* Glow layer */}
      <Image
        src="/branding/vrsm-banner-dark-trans-cropped.png"
        alt=""
        width={558}
        height={132}
        priority
        aria-hidden="true"
        className="
          absolute
          h-12
          w-auto
          object-contain
          opacity-50
          blur-xl
        "
      />

      {/* Sharp logo */}
      <Image
        src="/branding/vrsm-banner-dark-trans-cropped.png"
        alt="VeryRare Media"
        width={558}
        height={132}
        priority
        className="
          relative
          z-10
          h-12
          w-auto
          object-contain
        "
      />

      {/* Metallic reflection */}
      <LogoShimmer />

    </div>
  );
}
