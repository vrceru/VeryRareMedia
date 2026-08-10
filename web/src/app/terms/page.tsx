import PublicPageShell from "@/components/layout/PublicPageShell";

export default function TermsPage() {
  return (
    <PublicPageShell title="Terms of Service" subtitle="Last updated August 2026">
      <section>
        <p>
          These are the terms for using VeryRare Media, the private platform run by Very Rare Society
          for its members. By signing in, you&apos;re agreeing to them.
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-white">Membership</h2>
        <p>
          Accounts aren&apos;t self-serve — they&apos;re set up by a Society administrator. Access is a
          privilege extended to members, not a public service, and can be limited or revoked at the
          administrator&apos;s discretion, including for sharing account access outside the Society or
          otherwise misusing the platform.
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-white">Personal use only</h2>
        <p>
          Everything on the platform — movies, shows, anime, music, live channels, and games — is for
          your own personal use as a Society member. None of it may be redistributed, re-uploaded,
          rehosted, or shared outside the Society. The games library specifically only serves titles the
          Society already owns; downloading from it doesn&apos;t transfer ownership or a license to anyone
          who isn&apos;t already a member.
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-white">Watch Together &amp; Listen Together</h2>
        <p>
          Anyone with a room code can join a Watch Together or Listen Together session. Keep codes
          within the Society — they&apos;re not meant to be shared publicly. Chat within these rooms should
          stay respectful; abusive behavior can result in losing access.
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-white">No warranty</h2>
        <p>
          This is a self-hosted platform run on a best-effort basis, not a commercial service with an
          uptime guarantee. Content availability, streaming quality, and features may change or break
          without notice. It&apos;s provided as-is, without warranty of any kind.
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-white">Not affiliated with any studio</h2>
        <p>
          Very Rare Society and VeryRare Media are independent and not affiliated with, endorsed by, or
          connected to any film studio, network, publisher, or distributor.
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-white">Changes</h2>
        <p>
          These terms may be updated as the platform evolves. Continuing to use the platform after a
          change means you accept the updated terms.
        </p>
      </section>
    </PublicPageShell>
  );
}
