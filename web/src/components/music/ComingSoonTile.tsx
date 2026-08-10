export default function ComingSoonTile({ label }: { label: string }) {
  return (
    <div
      className="
        flex
        aspect-[4/3]
        w-full
        flex-col
        items-center
        justify-center
        gap-2
        rounded-2xl
        border
        border-dashed
        border-white/15
        text-center
      "
    >
      <span className="text-sm font-medium text-white/50">{label}</span>
      <span className="text-xs text-white/30">Coming Soon</span>
    </div>
  );
}
