"use client";

import { useEffect, useRef, useState } from "react";
import { useMusicPlayer } from "@/components/music/MusicPlayerContext";
import { ConnectIcon } from "@/components/music/icons";

export default function ConnectMenu() {
  const {
    castSupported,
    castAvailable,
    castState,
    promptCast,
    outputDeviceSupported,
    activeOutputDeviceId,
    listOutputDevices,
    selectOutputDevice,
  } = useMusicPlayer();

  const [open, setOpen] = useState(false);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [open]);

  const unsupported = !castSupported && !outputDeviceSupported;
  const castDisabled = castState === "connecting" || (!castAvailable && castState === "disconnected");

  function handleToggle() {
    const next = !open;
    setOpen(next);
    if (next && outputDeviceSupported) {
      listOutputDevices().then(setDevices).catch(() => setDevices([]));
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        onClick={handleToggle}
        aria-label="Connect to a device"
        title="Connect to a device"
        aria-expanded={open}
        className={`transition ${
          castState === "connected" ? "text-[#D4AF37]" : "text-white/50 hover:text-white"
        }`}
      >
        <ConnectIcon className="h-4 w-4" />
      </button>

      {open && (
        <div
          className="
            absolute
            bottom-8
            right-0
            z-10
            w-64
            overflow-hidden
            rounded-xl
            border
            border-white/10
            bg-black/95
            p-1.5
            shadow-[0_20px_60px_rgba(0,0,0,0.6)]
            backdrop-blur-2xl
          "
        >
          {unsupported && (
            <p className="px-3 py-2.5 text-xs text-white/40">
              Casting and output-device selection aren&apos;t supported in this browser.
            </p>
          )}

          {castSupported && (
            <button
              onClick={() => {
                promptCast();
                setOpen(false);
              }}
              disabled={castDisabled}
              className="
                flex
                w-full
                items-center
                justify-between
                rounded-lg
                px-3
                py-2.5
                text-left
                text-sm
                text-white/80
                transition
                hover:bg-white/5
                disabled:cursor-not-allowed
                disabled:text-white/30
                disabled:hover:bg-transparent
              "
            >
              <span>Cast</span>
              <span className="text-xs text-white/40">
                {castState === "connected"
                  ? "Connected"
                  : castState === "connecting"
                    ? "Connecting…"
                    : castAvailable
                      ? ""
                      : "No devices"}
              </span>
            </button>
          )}

          {outputDeviceSupported && (
            <>
              {castSupported && <div className="my-1 h-px bg-white/10" />}

              <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wide text-white/30">
                Output Device
              </p>

              {devices.length === 0 && (
                <p className="px-3 py-2 text-xs text-white/40">No output devices found.</p>
              )}

              {devices.map((device, index) => (
                <button
                  key={device.deviceId}
                  onClick={() => {
                    selectOutputDevice(device.deviceId).catch(() => {});
                    setOpen(false);
                  }}
                  className={`
                    w-full
                    truncate
                    rounded-lg
                    px-3
                    py-2
                    text-left
                    text-sm
                    transition
                    hover:bg-white/5
                    ${activeOutputDeviceId === device.deviceId ? "text-[#D4AF37]" : "text-white/80"}
                  `}
                >
                  {device.label || `Output device ${index + 1}`}
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
