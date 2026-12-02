"use client";

interface LibraryModeSwitcherProps {
  modes: { id: string; label: string }[];
  active: string;
  onChange: (id: string) => void;
}

export default function LibraryModeSwitcher({ modes, active, onChange }: LibraryModeSwitcherProps) {
  return (
    <div className="mb-6 flex flex-wrap gap-2">
      {modes.map((mode) => (
        <button
          key={mode.id}
          aria-pressed={active === mode.id}
          onClick={() => onChange(mode.id)}
          className={`
            rounded-full
            border
            px-4
            py-2
            text-sm
            font-medium
            transition
            ${
              active === mode.id
                ? "border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#D4AF37]"
                : "border-white/10 bg-white/5 text-white/60 hover:text-white"
            }
          `}
        >
          {mode.label}
        </button>
      ))}
    </div>
  );
}
