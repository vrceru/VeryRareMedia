import Link from "next/link";
import DiscordIcon from "@/components/ui/DiscordIcon";

interface FooterLink {
  label: string;
  href: string;
  external?: boolean;
}

interface FooterColumn {
  heading: string;
  links: FooterLink[];
}

const COLUMNS: FooterColumn[] = [
  {
    heading: "Watch",
    links: [
      { label: "Home", href: "/home" },
      { label: "Live TV", href: "/home/live" },
      { label: "Music", href: "/home/music" },
      { label: "Games", href: "/home/games" },
    ],
  },
  {
    heading: "Account",
    links: [
      { label: "Membership", href: "/subscription" },
      { label: "Sign in", href: "/signin" },
    ],
  },
  {
    heading: "Society",
    links: [
      { label: "Very Rare Society", href: "https://veryraresociety.dev", external: true },
      { label: "Discord", href: "https://discord.gg/veryraresociety", external: true },
    ],
  },
  {
    heading: "About",
    links: [
      { label: "About", href: "/about" },
      { label: "Contact", href: "/contact" },
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms of Service", href: "/terms" },
    ],
  },
];

function FooterAnchor({ link }: { link: FooterLink }) {
  const className = "text-sm text-white/50 transition hover:text-[#D4AF37]";

  if (link.external) {
    return (
      <a href={link.href} target="_blank" rel="noreferrer noopener" className={className}>
        {link.label}
      </a>
    );
  }

  return (
    <Link href={link.href} className={className}>
      {link.label}
    </Link>
  );
}

/**
 * Site-wide footer. Rendered by the page shells rather than the root layout so
 * that full-screen surfaces (the video player, the sign-in screen) can opt out.
 */
export default function Footer() {
  return (
    <footer className="border-t border-white/10 bg-black">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 sm:px-10 md:grid-cols-[1.3fr_repeat(4,1fr)]">
        <div>
          <p className="text-lg font-semibold tracking-tight text-white">
            VeryRare<span className="text-[#D4AF37]">Media</span>
          </p>

          <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/45">
            A private, self-hosted cinema for the Very Rare Society. Films, live channels,
            music, and games — in one place.
          </p>

          <a
            href="https://discord.gg/veryraresociety"
            target="_blank"
            rel="noreferrer noopener"
            aria-label="Very Rare Society on Discord"
            className="
              mt-5
              inline-flex
              h-9
              w-9
              items-center
              justify-center
              rounded-full
              border
              border-white/10
              bg-white/5
              text-white/60
              transition
              hover:border-[#D4AF37]/50
              hover:text-[#D4AF37]
            "
          >
            <DiscordIcon className="h-4 w-4" />
          </a>
        </div>

        {COLUMNS.map((column) => (
          <div key={column.heading}>
            <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.16em] text-white/35">
              {column.heading}
            </h2>

            <ul className="space-y-2.5">
              {column.links.map((link) => (
                <li key={link.label}>
                  <FooterAnchor link={link} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t border-white/5">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-6 py-6 text-xs text-white/30 sm:flex-row sm:items-center sm:justify-between sm:px-10">
          <p>© {new Date().getFullYear()} Very Rare Society. All rights reserved.</p>
          <p>Self-hosted. Members only. Not affiliated with any studio or distributor.</p>
        </div>
      </div>
    </footer>
  );
}
