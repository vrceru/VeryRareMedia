import PublicPageShell from "@/components/layout/PublicPageShell";

export default function PrivacyPage() {
  return (
    <PublicPageShell title="Privacy Policy" subtitle="Last updated August 2026">
      <section>
        <p>
          This page explains what VeryRare Media collects and why, in plain terms. It&apos;s written for a
          small, private, self-hosted platform run by Very Rare Society for its own members — not a
          commercial service, and not a substitute for legal advice.
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-white">What we collect</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <span className="text-white/90">Your account.</span> Sign-in is handled by the Society&apos;s
            Jellyfin server, which stores your username and password — this platform never sees or
            stores your password itself.
          </li>
          <li>
            <span className="text-white/90">A session cookie.</span> An httpOnly cookie identifies you
            as signed in after you log in. It isn&apos;t used for tracking or advertising, and it&apos;s cleared
            when you sign out.
          </li>
          <li>
            <span className="text-white/90">Watch and listen activity.</span> Playback position and
            history are recorded so Continue Watching, resume points, and Listen Together sync work
            correctly.
          </li>
          <li>
            <span className="text-white/90">Wishlist and preference data.</span> Games you wishlist, and
            similar per-account preferences, are stored on the server tied to your account.
          </li>
          <li>
            <span className="text-white/90">IP address, briefly.</span> Used only to rate-limit login
            attempts and room creation against abuse — not retained beyond that purpose.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-white">What we don&apos;t do</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>No advertising, and no ad trackers of any kind</li>
          <li>No third-party analytics tracking your activity across other sites</li>
          <li>No selling, renting, or sharing member data with advertisers or data brokers</li>
        </ul>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-white">Third-party lookups</h2>
        <p>
          To show game details, cover art, and song lyrics, the server looks up titles against IGDB,
          SteamGridDB, and Genius. Those requests send only the title being looked up (e.g. a game or
          song name) — never your account information or personal data.
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-white">Where data lives</h2>
        <p>
          Everything is stored on infrastructure Very Rare Society controls directly — not a third-party
          cloud platform, and not shared with any outside company.
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-white">Questions</h2>
        <p>
          If you want to know exactly what&apos;s stored for your account, or want it removed, reach out
          via the <a href="/contact" className="text-[#D4AF37] hover:underline">Contact</a> page or the
          Society&apos;s Discord.
        </p>
      </section>
    </PublicPageShell>
  );
}
