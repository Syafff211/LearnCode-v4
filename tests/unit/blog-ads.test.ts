import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockPathname } = vi.hoisted(() => ({
  mockPathname: vi.fn<() => string>(() => "/blog"),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname(),
}));

import nextConfig from "../../next.config";
import BlogLayout, {
  metadata as blogLayoutMetadata,
} from "@/app/(marketing)/blog/layout";
import { BlogAds } from "@/components/blog/blog-ads";
import { BlogDirectLink } from "@/components/blog/blog-direct-link";
import { BlogReferralBanner } from "@/components/blog/blog-referral-banner";
import {
  HILLTOPADS_BLOG_SCRIPT_SRC,
  HILLTOPADS_BLOG_ZONES,
  HILLTOPADS_BLOG_ZONE_ID,
  HILLTOPADS_DIRECT_LINK_COOLDOWN_MS,
  HILLTOPADS_DIRECT_LINK_URL,
  HILLTOPADS_DIRECT_LINK_ZONE_ID,
  HILLTOPADS_POPUNDER_SCRIPT_SRC,
  HILLTOPADS_POPUNDER_ZONE_ID,
  HILLTOPADS_REFERRAL_BANNERS,
  HILLTOPADS_REFERRAL_BANNER_HEIGHT,
  HILLTOPADS_REFERRAL_BANNER_WIDTH,
  HILLTOPADS_REFERRAL_URL,
  HILLTOPADS_REFERRER_POLICY,
  createHilltopAdsScript,
  isBlogAdsRoute,
  normalizeBlogAdsPathname,
  triggerHilltopAdsDirectLink,
  type HilltopAdsScriptElement,
} from "@/lib/blog-ads";

describe("blog ads route matching", () => {
  beforeEach(() => {
    mockPathname.mockReturnValue("/blog");
  });

  it("matches only public /blog routes", () => {
    expect(isBlogAdsRoute("/blog")).toBe(true);
    expect(isBlogAdsRoute("/blog/")).toBe(true);
    expect(isBlogAdsRoute("/blog/panduan-html")).toBe(true);
    expect(isBlogAdsRoute("/blog/category/javascript")).toBe(true);
    expect(isBlogAdsRoute("/blog?utm_source=test#toc")).toBe(true);
  });

  it("rejects all non-blog routes including /admin/blog and prefix lookalikes", () => {
    const nonBlogPaths = [
      "/",
      "/courses",
      "/courses/html-dasar",
      "/learn/pengenalan-html",
      "/playground",
      "/ai-tutor",
      "/dashboard",
      "/settings",
      "/about",
      "/privacy",
      "/login",
      "/register",
      "/admin",
      "/admin/blog",
      "/admin/blog/new",
      "/blogger",
      "/blog-preview",
      "",
      null,
      undefined,
    ];

    for (const path of nonBlogPaths) {
      expect(isBlogAdsRoute(path), `expected ${String(path)} to be false`).toBe(false);
    }
  });

  it("normalizes trailing slashes and query/hash fragments", () => {
    expect(normalizeBlogAdsPathname("/blog/?ref=1#section")).toBe("/blog");
    expect(normalizeBlogAdsPathname("/")).toBe("/");
    expect(normalizeBlogAdsPathname("relative/blog")).toBe("/");
  });
});

describe("HilltopAds script builder and blog-only rendering", () => {
  it("builds the exact HilltopAds script attributes for zone 7655493", () => {
    const fakeScript = {
      dataset: {} as DOMStringMap,
      src: "",
      async: false,
      referrerPolicy: "",
    } as unknown as HilltopAdsScriptElement;

    const fakeDoc = {
      createElement: vi.fn((tag: string) => {
        expect(tag).toBe("script");
        return fakeScript;
      }),
    } as unknown as Document;

    const script = createHilltopAdsScript(fakeDoc);
    expect(script.settings).toEqual({});
    expect(script.src).toBe(
      "//quarrelsomebitter.com/baXjVMsqd.GFlI0KYkWdcK/deImh9qu/ZrUJlckYP/TYc_2yNnTnU/0SOmTRMAtTNOzJYV1pN_T-Qv5yNtwv",
    );
    expect(script.src).toBe(HILLTOPADS_BLOG_SCRIPT_SRC);
    expect(script.async).toBe(true);
    expect(script.referrerPolicy).toBe("no-referrer-when-downgrade");
    expect(script.dataset.hilltopadsZone).toBe(HILLTOPADS_BLOG_ZONE_ID);
  });

  it("builds the exact HilltopAds popunder script attributes for zone 7655861", () => {
    const fakeScript = {
      dataset: {} as DOMStringMap,
      src: "",
      async: false,
      referrerPolicy: "",
    } as unknown as HilltopAdsScriptElement;

    const fakeDoc = {
      createElement: vi.fn((tag: string) => {
        expect(tag).toBe("script");
        return fakeScript;
      }),
    } as unknown as Document;

    const popunderZone = HILLTOPADS_BLOG_ZONES.find(
      (zone) => zone.zoneId === HILLTOPADS_POPUNDER_ZONE_ID,
    );
    expect(popunderZone).toBeDefined();

    const script = createHilltopAdsScript(fakeDoc, {}, popunderZone);
    expect(script.settings).toEqual({});
    expect(script.src).toBe(
      "//faithfuloccasion.com/chDg9a6.bV2k5dlmSaW/Q/9HNKzxY/1/NHTTgc2/MBSn0-3tN/jpU/1HODDVY/1D",
    );
    expect(script.src).toBe(HILLTOPADS_POPUNDER_SCRIPT_SRC);
    expect(script.async).toBe(true);
    expect(script.referrerPolicy).toBe("no-referrer-when-downgrade");
    expect(script.dataset.hilltopadsZone).toBe(HILLTOPADS_POPUNDER_ZONE_ID);
  });

  it("renders BlogAds container with both zones on /blog routes and stays empty elsewhere", () => {
    mockPathname.mockReturnValue("/blog");
    const blogMarkup = renderToStaticMarkup(React.createElement(BlogAds));
    expect(blogMarkup).toContain(`data-hilltopads-host="${HILLTOPADS_BLOG_ZONE_ID}"`);
    expect(blogMarkup).toContain(
      `data-hilltopads-zones="${HILLTOPADS_BLOG_ZONE_ID},${HILLTOPADS_POPUNDER_ZONE_ID}"`,
    );

    mockPathname.mockReturnValue("/blog/tutorial-css");
    const postMarkup = renderToStaticMarkup(React.createElement(BlogAds));
    expect(postMarkup).toContain(`data-hilltopads-host="${HILLTOPADS_BLOG_ZONE_ID}"`);
    expect(postMarkup).toContain(
      `data-hilltopads-zones="${HILLTOPADS_BLOG_ZONE_ID},${HILLTOPADS_POPUNDER_ZONE_ID}"`,
    );

    for (const path of ["/", "/courses", "/ai-tutor", "/playground", "/admin/blog"]) {
      mockPathname.mockReturnValue(path);
      expect(renderToStaticMarkup(React.createElement(BlogAds))).toBe("");
    }
  });

  it("configures no-referrer-when-downgrade metadata and wraps children in BlogLayout", () => {
    expect(blogLayoutMetadata.referrer).toBe(HILLTOPADS_REFERRER_POLICY);

    mockPathname.mockReturnValue("/blog");
    const html = renderToStaticMarkup(
      React.createElement(
        BlogLayout,
        null,
        React.createElement("article", null, "Konten artikel"),
      ),
    );
    expect(html).toContain("<article>Konten artikel</article>");
    expect(html).toContain(`data-hilltopads-host="${HILLTOPADS_BLOG_ZONE_ID}"`);
    expect(html).toContain(`data-hilltopads-direct-link="${HILLTOPADS_DIRECT_LINK_ZONE_ID}"`);
    expect(html).not.toContain("data-hilltopads-side-slot");
    expect(html).not.toContain("Sponsor");
  });

  it("sets Referrer-Policy to no-referrer-when-downgrade only for /blog headers in next.config.ts", async () => {
    const headerRules = (await nextConfig.headers?.()) ?? [];

    const globalRule = headerRules.find((rule) => rule.source === "/:path*");
    expect(globalRule?.headers).toContainEqual({
      key: "Referrer-Policy",
      value: "strict-origin-when-cross-origin",
    });

    const blogIndexRule = headerRules.find((rule) => rule.source === "/blog");
    expect(blogIndexRule?.headers).toContainEqual({
      key: "Referrer-Policy",
      value: "no-referrer-when-downgrade",
    });

    const blogSubpathRule = headerRules.find((rule) => rule.source === "/blog/:path*");
    expect(blogSubpathRule?.headers).toContainEqual({
      key: "Referrer-Policy",
      value: "no-referrer-when-downgrade",
    });
  });
});

describe("HilltopAds 728x90 referral banner", () => {
  beforeEach(() => {
    mockPathname.mockReturnValue("/blog");
  });

  it("defines all three 728x90 referral banners pointing to ref=415472", () => {
    expect(HILLTOPADS_REFERRAL_URL).toBe("https://hilltopads.com/id?ref=415472");
    expect(HILLTOPADS_REFERRAL_BANNER_WIDTH).toBe(728);
    expect(HILLTOPADS_REFERRAL_BANNER_HEIGHT).toBe(90);
    expect(HILLTOPADS_REFERRAL_BANNERS.map((banner) => banner.src)).toEqual([
      "https://static.hilltopads.com/other/banners/pub/huge_income/728x90.gif?v=1795523369",
      "https://static.hilltopads.com/other/banners/pub/get_high_ecpm/728x90.gif?v=1795523369",
      "https://static.hilltopads.com/other/banners/pub/make_big_money/728x90.gif?v=1795523369",
    ]);
  });

  it("renders BlogReferralBanner only on public /blog routes with no-referrer-when-downgrade", () => {
    mockPathname.mockReturnValue("/blog");
    const blogHtml = renderToStaticMarkup(React.createElement(BlogReferralBanner));
    expect(blogHtml).toContain('data-hilltopads-referral-slot="728x90"');
    expect(blogHtml).toContain(`href="${HILLTOPADS_REFERRAL_URL}"`);
    expect(blogHtml).toContain('rel="noopener sponsored"');
    expect(blogHtml).toContain('referrerPolicy="no-referrer-when-downgrade"');
    expect(blogHtml).toContain(
      "https://static.hilltopads.com/other/banners/pub/huge_income/728x90.gif?v=1795523369",
    );
    expect(blogHtml).toContain('width="728"');
    expect(blogHtml).toContain('height="90"');

    mockPathname.mockReturnValue("/blog/category/html");
    expect(renderToStaticMarkup(React.createElement(BlogReferralBanner))).toContain(
      'data-hilltopads-referral-slot="728x90"',
    );

    for (const path of ["/", "/courses", "/ai-tutor", "/playground", "/admin/blog"]) {
      mockPathname.mockReturnValue(path);
      expect(renderToStaticMarkup(React.createElement(BlogReferralBanner))).toBe("");
    }
  });
});

describe("HilltopAds Direct Link zone 7709565", () => {
  beforeEach(() => {
    mockPathname.mockReturnValue("/blog");
    vi.unstubAllGlobals();
  });

  it("defines the exact Direct Link URL and zone ID", () => {
    expect(HILLTOPADS_DIRECT_LINK_ZONE_ID).toBe("7709565");
    expect(HILLTOPADS_DIRECT_LINK_URL).toBe("https://motionless-bus.com/EIJSr8");
    expect(HILLTOPADS_DIRECT_LINK_COOLDOWN_MS).toBe(60_000);
  });

  it("renders transparent BlogDirectLink wrapper only on /blog without visible sponsor chrome", () => {
    mockPathname.mockReturnValue("/blog");
    const blogHtml = renderToStaticMarkup(
      React.createElement(
        BlogDirectLink,
        null,
        React.createElement("p", null, "Artikel blog"),
      ),
    );
    expect(blogHtml).toContain('data-hilltopads-direct-link="7709565"');
    expect(blogHtml).toContain("<p>Artikel blog</p>");
    expect(blogHtml).not.toContain("Sponsor");
    expect(blogHtml).not.toContain("Buka Penawaran");

    for (const path of ["/", "/courses", "/ai-tutor", "/playground", "/admin/blog"]) {
      mockPathname.mockReturnValue(path);
      expect(renderToStaticMarkup(React.createElement(BlogDirectLink))).toBe("");
    }
  });

  it("triggers Direct Link on /blog click with cooldown and ignores non-blog/header/footer clicks", () => {
    const popupWindow = { opener: {} as unknown };
    const openSpy = vi.fn(() => popupWindow);
    const assignSpy = vi.fn();

    vi.stubGlobal("window", {
      location: { pathname: "/blog", assign: assignSpy },
      open: openSpy,
    });

    // Click inside /blog opens Direct Link in new tab and clears opener
    expect(triggerHilltopAdsDirectLink({ now: 1_000 })).toBe(true);
    expect(openSpy).toHaveBeenCalledTimes(1);
    expect(openSpy).toHaveBeenCalledWith("https://motionless-bus.com/EIJSr8", "_blank");
    expect(popupWindow.opener).toBeNull();

    // Immediate second click is debounced by cooldown
    expect(triggerHilltopAdsDirectLink({ now: 5_000 })).toBe(false);
    expect(openSpy).toHaveBeenCalledTimes(1);

    // Header / footer / referral banner clicks are ignored
    const headerTarget = {
      closest: vi.fn((selector: string) =>
        selector.includes("header") ? {} : null,
      ),
    } as unknown as EventTarget;
    expect(
      triggerHilltopAdsDirectLink({ target: headerTarget, now: 100_000 }),
    ).toBe(false);
    expect(openSpy).toHaveBeenCalledTimes(1);

    // Click after cooldown triggers again
    expect(triggerHilltopAdsDirectLink({ now: 100_000 })).toBe(true);
    expect(openSpy).toHaveBeenCalledTimes(2);

    // Non-blog path never triggers
    vi.stubGlobal("window", {
      location: { pathname: "/courses", assign: assignSpy },
      open: openSpy,
    });
    expect(triggerHilltopAdsDirectLink({ now: 200_000 })).toBe(false);
    expect(openSpy).toHaveBeenCalledTimes(2);
    expect(assignSpy).not.toHaveBeenCalled();

    // Popup blocked on non-interactive /blog area falls back to same-tab redirect
    const blockedOpenSpy = vi.fn(() => null);
    vi.stubGlobal("window", {
      location: { pathname: "/blog/artikel-pertama", assign: assignSpy },
      open: blockedOpenSpy,
    });
    expect(triggerHilltopAdsDirectLink({ now: 300_000 })).toBe(true);
    expect(assignSpy).toHaveBeenCalledWith("https://motionless-bus.com/EIJSr8");
  });
});
