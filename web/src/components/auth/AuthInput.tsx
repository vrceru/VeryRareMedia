"use client";

interface AuthInputProps {
  label: string;
  type?: string;
  placeholder?: string;
  name?: string;
  value?: string;
  onChange?: (value: string) => void;
  autoComplete?: string;
  disabled?: boolean;
  required?: boolean;
}

export default function AuthInput({
  label,
  type = "text",
  placeholder,
  name,
  value,
  onChange,
  autoComplete,
  disabled,
  required,
}: AuthInputProps) {
  return (
    <div className="flex flex-col gap-2">
      <label className="text-sm text-neutral-300">
        {label}
      </label>

      <input
        type={type}
        name={name}
        placeholder={placeholder}
        value={value}
        onChange={onChange ? (event) => onChange(event.target.value) : undefined}
        autoComplete={autoComplete}
        disabled={disabled}
        required={required}
        className="
          h-12
          w-full
          rounded-xl
          border
          border-white/10
          bg-black/40
          px-4
          text-white
          placeholder:text-neutral-500
          outline-none
          transition
          focus:border-white/30
          focus:bg-black/60
          disabled:opacity-50
        "
      />
    </div>
  );
}
