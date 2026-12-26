import { afterEach, describe, expect, it, vi } from "vitest";

import { acquireBodyScrollLock } from "@/lib/scroll-lock";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("body scroll lock", () => {
  it("restores the original overflow after the final lock is released", () => {
    const body = { style: { overflow: "auto" } };
    vi.stubGlobal("document", { body });

    const release = acquireBodyScrollLock();
    expect(body.style.overflow).toBe("hidden");

    release();
    expect(body.style.overflow).toBe("auto");
  });

  it("keeps scrolling locked until every overlapping overlay closes", () => {
    const body = { style: { overflow: "scroll" } };
    vi.stubGlobal("document", { body });

    const releaseIntro = acquireBodyScrollLock();
    const releasePromotion = acquireBodyScrollLock();
    releaseIntro();

    expect(body.style.overflow).toBe("hidden");

    releasePromotion();
    expect(body.style.overflow).toBe("scroll");
  });

  it("makes each release idempotent", () => {
    const body = { style: { overflow: "" } };
    vi.stubGlobal("document", { body });

    const releaseFirst = acquireBodyScrollLock();
    const releaseSecond = acquireBodyScrollLock();
    releaseFirst();
    releaseFirst();

    expect(body.style.overflow).toBe("hidden");

    releaseSecond();
    expect(body.style.overflow).toBe("");
  });
});
