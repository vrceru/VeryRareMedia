import { crossfadeGains } from "@/lib/audio/flow";

export default function FlowCurve({ seconds, strength }: { seconds: number; strength: number }) {
  const width = 320;
  const left = 20;
  const right = 300;
  const overlapWidth = 64 + seconds / 30 * 168;
  const begin = (width - overlapWidth) / 2;
  const points = Array.from({ length: 33 }, (_, index) => {
    const progress = index / 32;
    const gains = strength ? crossfadeGains(seconds * (1 - progress), seconds, strength / 100)
      : { outgoing: progress < 0.5 ? 1 : 0, incoming: progress < 0.5 ? 0 : 1 };
    return { x: begin + overlapWidth * progress, ...gains };
  });
  const y = (gain: number) => 94 - gain * 70;
  const outgoing = [[left, 24], ...points.map((point) => [point.x, y(point.outgoing)]), [right, 94]];
  const incoming = [[left, 94], ...points.map((point) => [point.x, y(point.incoming)]), [right, 24]];

  return (
    <figure className="rounded-xl border border-white/10 bg-black/25 px-2 pb-3">
      <svg viewBox="0 0 320 110" aria-hidden="true" className="block w-full">
        {strength > 0 && <rect x={begin} y="12" width={overlapWidth} height="88" rx="5" fill="#D4AF37" opacity=".09" />}
        <path d="M20 24h280M20 59h280M20 94h280" fill="none" stroke="white" strokeOpacity=".16" strokeDasharray="3 5" />
        <polyline points={outgoing.map((point) => point.join(",")).join(" ")} fill="none" stroke="#F3C969" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points={incoming.map((point) => point.join(",")).join(" ")} fill="none" stroke="#BDB4FA" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <figcaption className="grid grid-cols-3 items-center gap-1 px-2 text-center text-[11px]">
        <span className="text-left text-[#F3C969]">Outgoing</span>
        <span className="text-white/75">{strength ? `${seconds}s overlap` : "Overlap off"}</span>
        <span className="text-right text-[#BDB4FA]">Incoming</span>
      </figcaption>
    </figure>
  );
}
