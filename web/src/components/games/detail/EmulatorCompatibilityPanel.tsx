import { getEmulatorInfo } from "@/lib/games/emulators";
import { ControllerIcon } from "@/components/games/icons";

// Stands in for a PC-style System Requirements section — these are console
// ROMs run through an emulator, not native PC software with hardware specs
// to list. Renders nothing for a platform this app doesn't have a mapping
// for yet, rather than guessing.
export default function EmulatorCompatibilityPanel({ platform }: { platform: string }) {
  const info = getEmulatorInfo(platform);
  if (!info) return null;

  return (
    <section className="mb-10 rounded-2xl border border-white/10 bg-black/20 p-5">
      <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold tracking-tight text-white">
        <ControllerIcon className="h-4 w-4 text-[#D4AF37]" />
        Emulator Compatibility
      </h2>
      <p className="text-sm text-white/70">
        Runs on{" "}
        <a
          href={info.downloadUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={`Download ${info.emulatorName} from ${info.downloadUrl}`}
          className="font-medium text-white underline decoration-white/20 underline-offset-4 transition hover:text-[#D4AF37] hover:decoration-[#D4AF37]/50"
        >
          {info.emulatorName}
        </a>
        . {info.note}
      </p>
    </section>
  );
}
