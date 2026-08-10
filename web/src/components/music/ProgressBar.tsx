import type { MouseEvent as ReactMouseEvent } from "react";

interface ProgressBarProps {
  progress: number;
  className?: string;
  onSeek?: (percent: number) => void;
}

export default function ProgressBar({ progress, className = "", onSeek }: ProgressBarProps) {
  function handleClick(event: ReactMouseEvent<HTMLDivElement>) {
    if (!onSeek) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const percent = ((event.clientX - rect.left) / rect.width) * 100;
    onSeek(Math.min(100, Math.max(0, percent)));
  }

  return (
    <div
      onClick={handleClick}
      role={onSeek ? "slider" : undefined}
      aria-valuemin={onSeek ? 0 : undefined}
      aria-valuemax={onSeek ? 100 : undefined}
      aria-valuenow={onSeek ? Math.round(progress) : undefined}
      className={`h-1 w-full rounded-full bg-white/15 ${onSeek ? "cursor-pointer" : ""} ${className}`}
    >
      <div
        className="h-full rounded-full bg-[#D4AF37]"
        style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
      />
    </div>
  );
}
