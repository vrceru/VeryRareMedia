import { describe, expect, it } from "vitest";
import { cleanGameTitle } from "@/lib/games";

describe("cleanGameTitle", () => {
  it("strips a single region tag", () => {
    expect(cleanGameTitle("Need for Speed - Most Wanted - Black Edition (USA)")).toBe(
      "Need for Speed - Most Wanted - Black Edition"
    );
  });

  it("strips multiple region/language tags", () => {
    expect(cleanGameTitle("Naruto - The Broken Bond (USA, Europe) (En,Fr,De,Es,It)")).toBe(
      "Naruto - The Broken Bond"
    );
  });

  it("strips bracketed dump tags", () => {
    expect(cleanGameTitle("Chrono Trigger (USA) [!]")).toBe("Chrono Trigger");
  });

  it("leaves a title with no tags unchanged", () => {
    expect(cleanGameTitle("Portal 2")).toBe("Portal 2");
  });

  it("falls back to the raw title if stripping would leave nothing", () => {
    expect(cleanGameTitle("(USA)")).toBe("(USA)");
  });
});
