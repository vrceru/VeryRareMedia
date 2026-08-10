const CARD_GRADIENTS = [
  "from-[#3a2a12] via-black to-black",
  "from-[#3a1414] via-black to-black",
  "from-neutral-800 via-black to-black",
];

const HERO_BACKDROPS = [
  "radial-gradient(circle at 30% 20%, rgba(212,175,55,0.35), transparent 55%), linear-gradient(to top, #000 15%, #1a1a1a 100%)",
  "radial-gradient(circle at 70% 20%, rgba(155,28,28,0.35), transparent 55%), linear-gradient(to top, #000 15%, #1a1a1a 100%)",
  "radial-gradient(circle at 50% 10%, rgba(140,140,140,0.22), transparent 55%), linear-gradient(to top, #000 15%, #1a1a1a 100%)",
];

function hashId(id: string): number {
  return [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0);
}

export function cardGradientFor(id: string): string {
  return CARD_GRADIENTS[hashId(id) % CARD_GRADIENTS.length];
}

export function heroBackdropFor(id: string): string {
  return HERO_BACKDROPS[hashId(id) % HERO_BACKDROPS.length];
}

export function initialsFor(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join("");
}
