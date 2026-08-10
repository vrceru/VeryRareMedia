export default function ProgressBar({ percent }: { percent: number }) {
  const clamped = Math.min(100, Math.max(0, percent));

  return (
    <div
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-1 w-full overflow-hidden rounded-full bg-white/15"
    >
      <div className="h-full rounded-full bg-[#D4AF37]" style={{ width: `${clamped}%` }} />
    </div>
  );
}
