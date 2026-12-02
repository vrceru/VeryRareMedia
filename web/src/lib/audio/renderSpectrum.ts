import type { SpectrumScene } from "./spectrum";

export interface SpectrumFrame {
  scene: SpectrumScene;
  palette: readonly [string, string, string];
  width: number; height: number; time: number; energy: number; beat: number;
  frequencies: Uint8Array; samples: Uint8Array;
  brightness: number; atmosphere: number; quality: number;
}

function noise(n: number) {
  const value = Math.sin(n * 127.1 + 91.7) * 43758.5453;
  return value - Math.floor(value);
}

export function renderSpectrum(ctx: CanvasRenderingContext2D, frame: SpectrumFrame) {
  const { scene, palette: [dark, color, light], width: w, height: h, time: t, energy, beat, brightness, quality } = frame;
  const radius = Math.min(w, h);
  const cx = w / 2;
  const cy = h / 2;
  ctx.clearRect(0, 0, w, h);
  ctx.globalAlpha = frame.atmosphere;
  ctx.fillStyle = "#05050b";
  ctx.fillRect(0, 0, w, h);
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.58);
  glow.addColorStop(0, dark);
  glow.addColorStop(1, "transparent");
  ctx.globalAlpha = frame.atmosphere * brightness;
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = brightness;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  if (scene === "liquid" || scene === "atmosphere") {
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < 5; i++) {
      const x = cx + Math.sin(t * 0.24 + i * 1.61) * w * (scene === "liquid" ? 0.26 : 0.38);
      const y = cy + Math.cos(t * 0.17 + i * 2.2) * h * 0.28;
      const size = radius * (0.28 + i * 0.05 + energy * 0.55);
      const cloud = ctx.createRadialGradient(x, y, 0, x, y, size);
      const tint = i % 2 ? color : light;
      cloud.addColorStop(0, tint + (scene === "liquid" ? "80" : "42"));
      cloud.addColorStop(0.5, color + "23");
      cloud.addColorStop(1, "transparent");
      ctx.fillStyle = cloud;
      ctx.fillRect(x - size, y - size, size * 2, size * 2);
    }
    ctx.globalCompositeOperation = "source-over";
    if (scene === "liquid") {
      const silk = ctx.createLinearGradient(0, 0, w, 0);
      silk.addColorStop(0, "transparent");
      silk.addColorStop(0.38, color + "54");
      silk.addColorStop(0.68, light + "68");
      silk.addColorStop(1, "transparent");
      ctx.strokeStyle = silk;
      ctx.lineWidth = 1.2 + beat * 2;
      for (let ribbon = 0; ribbon < 7; ribbon++) {
        ctx.globalAlpha = brightness * (0.64 - ribbon * 0.06);
        ctx.beginPath();
        for (let i = 0; i <= 72; i++) {
          const p = i / 72;
          const drift = Math.sin(p * 6 + t * 0.36 + ribbon * 0.14) + 0.28 * Math.cos(p * 11 - t * 0.18);
          const y = h * (0.43 + ribbon * 0.018) + drift * radius * (0.12 + energy * 0.19);
          if (i === 0) ctx.moveTo(p * w, y); else ctx.lineTo(p * w, y);
        }
        ctx.stroke();
      }
    }
  } else if (scene === "particles" || scene === "hyperspace") {
    const space = scene === "hyperspace";
    for (let i = 0; i < Math.round(120 * quality); i++) {
      const angle = noise(i + 2) * Math.PI * 2;
      const depth = (noise(i + 301) + t * (space ? 0.17 : 0.04) * (0.4 + noise(i))) % 1;
      const spread = space ? depth ** 2 : Math.sqrt(depth) * 0.84;
      const dx = Math.cos(angle) * w * spread;
      const dy = Math.sin(angle) * h * spread;
      const x = cx + dx;
      const y = cy + dy;
      ctx.globalAlpha = brightness * Math.min(0.95, 0.18 + depth * 0.53 + beat * 0.25);
      ctx.strokeStyle = ctx.fillStyle = i % 5 ? color : light;
      ctx.lineWidth = 0.6 + depth * (1 + energy * 2);
      ctx.beginPath();
      if (space) {
        ctx.moveTo(x - dx * (0.04 + beat * 0.14), y - dy * (0.04 + beat * 0.14));
        ctx.lineTo(x, y);
        ctx.stroke();
      } else {
        ctx.arc(x, y, 0.6 + depth * (2.5 + energy * 3), 0, 2 * Math.PI);
        ctx.fill();
      }
    }
  } else if (scene === "geometry" || scene === "object") {
    const globe = scene === "object";
    const size = radius * (0.24 + energy * 0.12);
    const rings = globe ? 12 : 8;
    for (let k = 0; k < rings; k++) {
      ctx.globalAlpha = brightness * (0.3 + k / rings * 0.48);
      ctx.strokeStyle = k % 2 ? light : color;
      ctx.lineWidth = 1 + beat * 2;
      ctx.beginPath();
      for (let i = 0; i <= 72; i++) {
        const angle = i / 72 * Math.PI * 2;
        const phase = t * 0.34 + k * 0.31;
        const wave = 1 + (globe ? 0 : 0.19 * Math.cos(angle * 5 + phase));
        const x = cx + Math.cos(angle) * size * wave * (globe ? Math.cos(phase) : 1 + k * 0.08);
        const y = cy + Math.sin(angle) * size * wave * (globe ? 1 : 0.7 + k * 0.058);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if (scene === "landscape") {
    const halo = ctx.createRadialGradient(cx, h * 0.51, 0, cx, h * 0.51, radius * (0.23 + energy * 0.16));
    halo.addColorStop(0, light);
    halo.addColorStop(1, "transparent");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);
    for (let layer = 0; layer < 5; layer++) {
      ctx.beginPath();
      for (let i = 0; i <= 45; i++) {
        const x = w * i / 45;
        const y = h * (0.57 + layer * 0.079) + (Math.sin(i * 0.31 + t * 0.21 + layer) + Math.cos(i * 0.64 + layer)) * radius * (0.046 + energy * 0.035);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fillStyle = layer % 2 ? dark : "#0c101c";
      ctx.strokeStyle = color + "78";
      ctx.fill();
      ctx.stroke();
    }
  } else if (scene === "bars") {
    const columns = 52;
    const step = w / columns;
    const grad = ctx.createLinearGradient(0, cy + h * 0.25, 0, cy - h * 0.25);
    grad.addColorStop(0, color + "45");
    grad.addColorStop(0.5, light);
    grad.addColorStop(1, color);
    ctx.fillStyle = grad;
    for (let i = 0; i < columns; i++) {
      const bin = Math.floor(340 ** (i / columns));
      const size = Math.max(2, (frame.frequencies[bin] ?? 0) / 255 * h * (0.15 + energy * 0.7));
      ctx.fillRect(i * step + step * 0.24, cy - size / 2, step * 0.52, size);
    }
  } else {
    for (let lane = 0; lane < 3; lane++) {
      ctx.globalAlpha = brightness * (lane === 0 ? 0.92 : 0.27);
      ctx.strokeStyle = lane === 0 ? light : color;
      ctx.lineWidth = lane === 0 ? 2 : 1;
      ctx.beginPath();
      for (let i = 0; i <= 160; i++) {
        const p = i / 160;
        const index = Math.min(frame.samples.length - 1, Math.floor(p * frame.samples.length));
        const sample = ((frame.samples[index] ?? 128) - 128) / 128;
        const envelope = Math.sin(p * Math.PI);
        const y = cy + (lane - 1) * 16 + sample * envelope * h * (0.13 + energy * 0.36);
        if (i === 0) ctx.moveTo(0, y); else ctx.lineTo(p * w, y);
      }
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}
