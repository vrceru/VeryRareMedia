import PublicPageShell from "@/components/layout/PublicPageShell";

export default function AboutPage() {
  return (
    <PublicPageShell title="About" subtitle="What VeryRare Media is, and who it's for">
      <section>
        <p>
          VeryRare Media is the private media platform of Very Rare Society — a self-hosted home for
          movies, shows, anime, music, live channels, and games, built for members rather than the
          general public. There&apos;s no ad-supported catalog here and nothing algorithmically pushed
          on you: just a library that grows as the Society grows, shaped in part by what members
          request.
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-white">What&apos;s here</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>A film, TV, and anime library with a proper watch/continue-watching experience</li>
          <li>A full music library with lyrics, queueing, and playlists</li>
          <li>Live channels alongside the on-demand catalog</li>
          <li>A curated games library for titles the Society already owns</li>
          <li>Watch Together and Listen Together — real-time synced rooms for watching or listening as a group</li>
        </ul>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-white">Self-hosted, on purpose</h2>
        <p>
          The platform runs on infrastructure the Society controls directly, rather than a third-party
          streaming service. That means the library reflects what members actually want to watch and
          play, and it means uptime, taste, and priorities are set by the community itself instead of a
          studio or distributor.
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-white">Not affiliated with any studio</h2>
        <p>
          VeryRare Media and Very Rare Society are independent and not affiliated with, endorsed by, or
          connected to any film studio, network, publisher, or distributor. All content is for the
          personal use of Society members.
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-white">Get involved</h2>
        <p>
          Members can request titles directly from the Requests page once signed in, and the Society&apos;s{" "}
          <a
            href="https://discord.gg/veryraresociety"
            target="_blank"
            rel="noreferrer noopener"
            className="text-[#D4AF37] hover:underline"
          >
            Discord
          </a>{" "}
          is where day-to-day discussion, requests, and announcements actually happen.
        </p>
      </section>
    </PublicPageShell>
  );
}
