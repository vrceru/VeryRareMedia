import PublicPageShell from "@/components/layout/PublicPageShell";

export default function ContactPage() {
  return (
    <PublicPageShell title="Contact" subtitle="How to reach us">
      <section>
        <p>
          VeryRare Media is run by Very Rare Society members, not a support team — so the fastest way to
          reach someone is the same place the community already hangs out.
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-white">Discord</h2>
        <p>
          For account requests, bug reports, content requests, or anything else, the Society&apos;s{" "}
          <a
            href="https://discord.gg/veryraresociety"
            target="_blank"
            rel="noreferrer noopener"
            className="text-[#D4AF37] hover:underline"
          >
            Discord server
          </a>{" "}
          is the main channel — post there or message an admin directly.
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-white">Already a member?</h2>
        <p>
          If you&apos;re signed in, the{" "}
          <a href="/home/requests" className="text-[#D4AF37] hover:underline">
            Requests
          </a>{" "}
          page is the quickest way to ask for a specific movie or show to be added to the library.
        </p>
      </section>
    </PublicPageShell>
  );
}
