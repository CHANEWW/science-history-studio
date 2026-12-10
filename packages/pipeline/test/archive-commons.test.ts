import { expect, test } from "vitest";
import { searchArchives } from "../src/archive.ts";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FsAssetStore } from "../../storage/src/index.ts";

const page = (pageid: number, license: string, host = "upload.wikimedia.org", mime = "image/jpeg") => ({
  pageid, title: `File:Newton ${pageid}.jpg`,
  imageinfo: [{ thumburl: `https://${host}/wikipedia/commons/thumb/a/a1/N${pageid}.jpg/1600px-N${pageid}.jpg`, mime, descriptionurl: `https://commons.wikimedia.org/wiki/File:Newton_${pageid}.jpg`, extmetadata: { LicenseShortName: { value: license }, Artist: { value: "<a>Godfrey Kneller</a>" }, ObjectName: { value: "Isaac Newton portrait" } } }],
});

test("Commons: 퍼블릭 도메인·CC0만, 허용 호스트·이미지 형식만", async () => {
  const fetchFn = (async (url: string) => {
    if (!String(url).startsWith("https://commons.wikimedia.org/")) return Response.json({}, { status: 404 });
    return Response.json({ query: { pages: [page(1, "Public domain"), page(2, "CC BY-SA 4.0"), page(3, "CC0"), page(4, "Public domain", "evil.example.com"), page(5, "Public domain", "upload.wikimedia.org", "image/svg+xml")] } });
  }) as unknown as typeof fetch;
  const res = await searchArchives("Isaac Newton portrait", { store: new FsAssetStore(mkdtempSync(join(tmpdir(), "arc-"))), fetch: fetchFn });
  const commons = res.items.filter((i) => i.provider === "commons");
  expect(commons.map((c) => c.sourceId).sort()).toEqual(["1", "3"]);
  expect(commons[0]!.creator).toBe("Godfrey Kneller");
  expect(commons[0]!.id).toMatch(/^commons-[a-f0-9]{24}$/);
});
