import { afterEach, describe, expect, it, vi } from "vitest";

import { createCloudflareRecord, createWebkuDeployment, decryptVercelToken, deleteCloudflareRecord, encryptVercelToken, ensureCloudflareRecord, parseWebkuFiles, RESERVED_SUBDOMAINS, validateSubdomain } from "@/lib/webku";
import { fromWebkuEditorFiles, inferVercelFramework, normalizeWebkuPath, toWebkuEditorFiles, WEBKU_PROJECT_FORMAT } from "@/lib/webku-project";

afterEach(() => {
  delete process.env.WEBKU_TOKEN_ENCRYPTION_KEY;
  delete process.env.CLOUDFLARE_API_TOKEN;
  delete process.env.CLOUDFLARE_ZONE_ID;
  delete process.env.NEXT_PUBLIC_APP_URL;
  vi.unstubAllGlobals();
});

describe("WebKu input validation", () => {
  it("normalizes valid subdomain labels and rejects reserved or malformed names", () => {
    expect(validateSubdomain(" My-Portfolio ")).toBe("my-portfolio");
    for (const name of RESERVED_SUBDOMAINS) expect(validateSubdomain(name)).toBeNull();
    expect(validateSubdomain("a")).toBeNull();
    expect(validateSubdomain("-portfolio")).toBeNull();
    expect(validateSubdomain("portfolio-")).toBeNull();
    expect(validateSubdomain("two.words")).toBeNull();
    expect(validateSubdomain("x".repeat(33))).toBeNull();
  });

  it("migrates old three-buffer drafts to a multi-file project manifest", () => {
    expect(parseWebkuFiles({ html: "<h1>hi</h1>", css: "h1 { color: green }", js: "" })).toEqual({
      format: WEBKU_PROJECT_FORMAT,
      files: { "index.html": "<h1>hi</h1>", "styles.css": "h1 { color: green }", "script.js": "" },
      legacy: true,
    });
    expect(parseWebkuFiles({ html: "ok", css: "", js: "", extra: "ignored legacy property" })?.files["index.html"]).toBe("ok");
    expect(parseWebkuFiles({ html: "ok", css: 4, js: "" })).toBeNull();
    expect(parseWebkuFiles({ html: "x".repeat(1_000_001), css: "", js: "" })).toBeNull();
    expect(parseWebkuFiles(null)).toBeNull();
  });

  it("round-trips an editable project tree and rejects unsafe or secret paths", () => {
    const editorFiles = { html: "<main />", css: "", js: "", "app/page.tsx": "export default function Page() { return <main /> }", "package.json": "{}" };
    const project = fromWebkuEditorFiles(editorFiles);
    expect(project?.files).toMatchObject({ "index.html": "<main />", "app/page.tsx": editorFiles["app/page.tsx"] });
    expect(toWebkuEditorFiles(project)).toEqual(editorFiles);
    expect(normalizeWebkuPath("../secret.js")).toBeNull();
    expect(normalizeWebkuPath(".env.local")).toBeNull();
    expect(normalizeWebkuPath(".env.example")).toBe(".env.example");
    expect(normalizeWebkuPath("public/logo.svg")).toBe("public/logo.svg");
    expect(fromWebkuEditorFiles({ html: "", css: "", js: "", "../../bad": "x" })).toBeNull();
  });

  it("detects Vercel-supported app frameworks from package manifests", () => {
    const project = parseWebkuFiles({ format: WEBKU_PROJECT_FORMAT, files: { "package.json": JSON.stringify({ dependencies: { next: "16.0.0" } }), "app/page.tsx": "export default function Page() {}" } });
    expect(project && inferVercelFramework(project)).toBe("nextjs");
  });
});

describe("WebKu provider boundaries", () => {
  it("sends static deployment files to the supplied student project", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: "dpl_123", url: "webku-test.vercel.app", readyState: "READY" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    process.env.NEXT_PUBLIC_APP_URL = "https://learncode.example";
    const result = await createWebkuDeployment("student-token", null, "prj_student", "webku-test", parseWebkuFiles({
      html: "<html><head></head><body><h1>Hi</h1></body></html>", css: "h1 { color: red }", js: "console.log('ready')",
    })!, "site-123");
    expect(result.id).toBe("dpl_123");
    const [input, init] = fetchMock.mock.calls[0]! as [URL, RequestInit];
    expect(input.pathname).toBe("/v13/deployments");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer student-token");
    const body = JSON.parse(String(init.body)) as { project: string; files: { file: string; data: string }[] };
    expect(body.project).toBe("prj_student");
    expect(body.files[0]!.file).toBe("index.html");
    expect(body.files[0]!.data).toContain("h1 { color: red }");
    expect(body.files[0]!.data).toContain("console.log('ready')");
    expect(body.files[0]!.data).toContain("https://learncode.example/webku/report/site-123");
  });

  it("uploads Vercel-supported full-stack project sources and binary assets without inlining them", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: "dpl_next", url: "webku-next.vercel.app", readyState: "READY" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    process.env.NEXT_PUBLIC_APP_URL = "https://learncode.example";
    const project = parseWebkuFiles({
      format: WEBKU_PROJECT_FORMAT,
      files: {
        "package.json": JSON.stringify({ dependencies: { next: "16.4.2" } }),
        "app/page.tsx": "export default function Page() { return <h1>Full stack</h1> }",
        "app/api/hello/route.ts": "export async function GET() { return Response.json({ ok: true }) }",
        "public/logo.png": "data:image/png;base64,AQID",
      },
    })!;
    await createWebkuDeployment("student-token", null, "prj_student", "webku-next", project, "site-next");
    const [, init] = fetchMock.mock.calls[0]! as [URL, RequestInit];
    const body = JSON.parse(String(init.body)) as { projectSettings: { framework: string }; files: { file: string; data: string; encoding: string }[] };
    expect(body.projectSettings.framework).toBe("nextjs");
    expect(body.files.find((file) => file.file === "app/api/hello/route.ts")?.data).toContain("Response.json");
    expect(body.files.find((file) => file.file === "public/logo.png")).toMatchObject({ data: "AQID", encoding: "base64" });
  });

  it("reuses an existing matching Cloudflare CNAME instead of creating a duplicate", async () => {
    process.env.CLOUDFLARE_API_TOKEN = "cf-limited-token";
    process.env.CLOUDFLARE_ZONE_ID = "zone-learncode";
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      success: true,
      result: [{ id: "record-existing", type: "CNAME", name: "demo.learncode.web.id", content: "CNAME.VERCEL-DNS.COM." }],
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await ensureCloudflareRecord({ type: "CNAME", name: "demo.learncode.web.id", content: "cname.vercel-dns.com", comment: "WebKu demo" });
    expect(result).toEqual({ id: "record-existing", created: false });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect((fetchMock.mock.calls[0]?.[0] as URL).searchParams.get("name")).toBe("demo.learncode.web.id");
  });

  it("does not overwrite a conflicting Cloudflare address record", async () => {
    process.env.CLOUDFLARE_API_TOKEN = "cf-limited-token";
    process.env.CLOUDFLARE_ZONE_ID = "zone-learncode";
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      success: true,
      result: [{ id: "record-address", type: "A", name: "demo.learncode.web.id", content: "192.0.2.10" }],
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(ensureCloudflareRecord({ type: "CNAME", name: "demo.learncode.web.id", content: "cname.vercel-dns.com", comment: "WebKu demo" }))
      .rejects.toThrow("The existing record was left untouched");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("creates unproxied Cloudflare CNAME records and deletes tracked records", async () => {
    process.env.CLOUDFLARE_API_TOKEN = "cf-limited-token";
    process.env.CLOUDFLARE_ZONE_ID = "zone-learncode";
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ success: true, result: { id: "record-1" } }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ success: true, result: { id: "record-1" } }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const id = await createCloudflareRecord({ type: "CNAME", name: "demo.learncode.web.id", content: "cname.vercel-dns.com", comment: "WebKu demo" });
    await deleteCloudflareRecord(id);
    expect(id).toBe("record-1");
    const create = fetchMock.mock.calls[0]! as [URL, RequestInit];
    const payload = JSON.parse(String(create[1].body)) as { type: string; name: string; proxied: boolean; content: string };
    expect(payload).toMatchObject({ type: "CNAME", name: "demo.learncode.web.id", content: "cname.vercel-dns.com", proxied: false });
    expect(new Headers(create[1].headers).get("Authorization")).toBe("Bearer cf-limited-token");
    expect(fetchMock.mock.calls[1]?.[0]).toContain("/dns_records/record-1");
  });
});

describe("Vercel credential encryption", () => {
  it("round-trips a token using authenticated encryption and unique IVs", () => {
    process.env.WEBKU_TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
    const first = encryptVercelToken("vercel-secret-token");
    const second = encryptVercelToken("vercel-secret-token");
    expect(first).not.toBe(second);
    expect(first).not.toContain("vercel-secret-token");
    expect(decryptVercelToken(first)).toBe("vercel-secret-token");
    const [iv, tag, ciphertext] = first.split(".");
    const authTag = tag!;
    const tampered = `${iv}.${authTag[0] === "A" ? "B" : "A"}${authTag.slice(1)}.${ciphertext}`;
    expect(() => decryptVercelToken(tampered)).toThrow();
  });

  it("rejects a malformed encryption key", () => {
    process.env.WEBKU_TOKEN_ENCRYPTION_KEY = "short";
    expect(() => encryptVercelToken("token")).toThrow("must be 32 bytes");
  });
});
