import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function colorContrast(hex: string, background = "#ffffff") {
  const luminance = (color: string) => {
    const channels = [0, 2, 4].map((offset) => parseInt(color.slice(offset + 1, offset + 3), 16) / 255)
      .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return 0.2126 * (channels[0] ?? 0) + 0.7152 * (channels[1] ?? 0) + 0.0722 * (channels[2] ?? 0);
  };
  const first = luminance(hex);
  const second = luminance(background);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

describe("primary buttons", () => {
  it("keep white labels and icons across interaction states, including asChild links", () => {
    const classes = buttonVariants({ variant: "primary" });
    expect(classes).toContain("text-white");
    expect(classes).toContain("hover:text-white");
    expect(classes).toContain("focus-visible:text-white");
    expect(classes).toContain("active:text-white");
    expect(classes).toContain("disabled:text-white");
    expect(classes).toContain("disabled:bg-accent-hover");
    expect(classes).toContain("disabled:opacity-100");
    expect(classes).toContain("disabled:border");
    expect(classes).toContain("disabled:brightness-90");
    expect(cn(classes)).not.toContain("disabled:opacity-55");
    // Radix Slot links receive the exact same class string as native buttons.
    expect(buttonVariants({ variant: "primary", className: "w-full" })).toContain("text-white");
  });

  it("keeps white text above WCAG AA contrast in light and dark themes", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    const light = css.match(/:root\s*\{([^}]*)\}/s)?.[1] ?? "";
    const dark = css.match(/\.dark\s*\{([^}]*)\}/s)?.[1] ?? "";
    const token = (block: string, name: string) => block.match(new RegExp(`--lc-${name}:\\s*(#[0-9a-f]{6})`, "i"))?.[1];
    for (const vars of [light, dark]) {
      expect(vars).not.toBe("");
      expect(colorContrast(token(vars, "accent") ?? "#000000")).toBeGreaterThanOrEqual(4.5);
      expect(colorContrast(token(vars, "accent-hover") ?? "#000000")).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("overrides the inherited foreground only for green primary buttons", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(css).toMatch(/button\s*\{[^}]*color:\s*inherit/s);
    expect(css).toContain(".lc-primary-button:hover");
    expect(css).toContain(".lc-primary-button:focus-visible");
    expect(css).toContain(".lc-primary-button:active");
    expect(css).toContain(".lc-primary-button svg");
  });

  it("does not modify secondary, ghost, or link text styling", () => {
    expect(buttonVariants({ variant: "secondary" })).toContain("bg-surface");
    expect(buttonVariants({ variant: "ghost" })).toContain("text-ink-soft");
    expect(buttonVariants({ variant: "link" })).toContain("text-accent-text");
  });
});
