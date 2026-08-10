import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSession, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { getAllEmulatorMappings } from "@/lib/games/emulators";
import FaqAccordion, { type FaqEntry } from "@/components/support/FaqAccordion";

const DOWNLOADS_FAQ: FaqEntry[] = [
  {
    question: "What do I actually get when I download a game?",
    answer:
      "A .zip archive containing the original game disc image, exactly as it exists on the server — nothing is repackaged or converted. Extract it with any unzip tool, then point your emulator at the extracted file.",
  },
  {
    question: "Which emulator do I need?",
    answer: (
      <>
        <p className="mb-3">
          Depends on the platform. Each game&rsquo;s page also lists this under &ldquo;Emulator Compatibility.&rdquo;
        </p>
        <div className="overflow-hidden rounded-lg border border-white/10">
          {getAllEmulatorMappings().map(({ platform, emulatorName, downloadUrl }, index) => (
            <div
              key={platform}
              className={`flex items-center justify-between px-4 py-2.5 text-sm ${
                index % 2 === 0 ? "bg-white/[0.02]" : ""
              }`}
            >
              <span className="text-white/70">{platform}</span>
              <a
                href={downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={`Download ${emulatorName} from ${downloadUrl}`}
                className="font-medium text-white underline decoration-white/20 underline-offset-4 transition hover:text-[#D4AF37] hover:decoration-[#D4AF37]/50"
              >
                {emulatorName}
              </a>
            </div>
          ))}
        </div>
      </>
    ),
  },
  {
    question: "A game is missing its trailer, screenshots, or rating — is something broken?",
    answer:
      "No — that metadata comes from an external game database, and not every title (especially older or obscure ones) has a full match there. The download itself is unaffected either way.",
  },
  {
    question: "Is it okay for me to download and play these?",
    answer:
      "Yes — this library only serves games the household already owns, for personal use by the household. It isn't for sharing outside the household or redistributing further.",
  },
];

const ACCOUNT_FAQ: FaqEntry[] = [
  {
    question: "I can't sign in.",
    answer: "Accounts aren't self-serve — ask whoever administers the server to set one up or reset your password.",
  },
  {
    question: "What's the difference between Wishlist and Watchlist?",
    answer:
      "Watchlist is for movies and shows you want to watch; Wishlist is the same idea for games. Both save to your account automatically and follow you across devices.",
  },
  {
    question: "How do I request a movie or show that isn't in the library?",
    answer: "Use the Requests page in the sidebar — it goes straight to whoever manages the library.",
  },
];

const TOGETHER_FAQ: FaqEntry[] = [
  {
    question: "How does Watch Together work?",
    answer:
      "Start a room from a movie or show, share the room code, and everyone who joins stays in sync — play, pause, and seek apply to the whole room.",
  },
  {
    question: "How does Listen Together work?",
    answer: "Same idea, for music — start or join a room and everyone hears the same track at the same position.",
  },
];

export default async function SupportPage() {
  const cookieStore = await cookies();
  const session = getSession(cookieStore.get(SESSION_COOKIE_NAME)?.value);

  if (!session) {
    redirect("/signin");
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">Support</h1>
      <p className="mt-2 text-sm text-white/50">Answers to the questions that come up most.</p>

      <div className="mt-8 space-y-10">
        <section>
          <h2 className="mb-4 text-lg font-semibold text-white">Downloads &amp; Games</h2>
          <FaqAccordion entries={DOWNLOADS_FAQ} />
        </section>

        <section>
          <h2 className="mb-4 text-lg font-semibold text-white">Account &amp; General</h2>
          <FaqAccordion entries={ACCOUNT_FAQ} />
        </section>

        <section>
          <h2 className="mb-4 text-lg font-semibold text-white">Watch Together &amp; Listen Together</h2>
          <FaqAccordion entries={TOGETHER_FAQ} />
        </section>
      </div>
    </div>
  );
}
