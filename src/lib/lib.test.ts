import { describe, expect, it } from "vitest";
import { cardUrl, extractTokenFromScan, formatManualCode, normalizeManualCode } from "./codes";
import { contrastRatio, readableTextColor } from "./contrast";
import { detectImageMime } from "./image";

const TOKEN = "a".repeat(40) + "_-Z";

describe("codes", () => {
  it("extracts tokens from card URLs and bare tokens", () => {
    expect(extractTokenFromScan(cardUrl("https://example.test/", TOKEN))).toBe(TOKEN);
    expect(extractTokenFromScan(`  ${TOKEN}\n`)).toBe(TOKEN);
  });

  it.each(["", "https://example.test/r/cafe", "#short", "a".repeat(44), "a".repeat(42) + "!", "javascript:alert(1)#x"])(
    "rejects %j",
    (input) => expect(extractTokenFromScan(input)).toBeNull(),
  );

  it("normalizes manual codes", () => {
    expect(normalizeManualCode("abcd-efgh")).toBe("ABCDEFGH");
    expect(normalizeManualCode(" 2345 6789 ")).toBe("23456789");
    expect(formatManualCode("ABCDEFGH")).toBe("ABCD-EFGH");
  });

  it.each(["ABCDEFG", "ABCDEFGHJ", "ABCDEFG0", "ABCDEFGI", "ABCDEFGL", "ABCDEFGO", "ABCDEFG1"])(
    "rejects manual code %s",
    (c) => expect(normalizeManualCode(c)).toBeNull(),
  );
});

describe("contrast", () => {
  it("computes WCAG ratios", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 1);
  });
  it("picks readable text colours", () => {
    expect(readableTextColor("#ffffff")).toBe("#111111");
    expect(readableTextColor("#1f2937")).toBe("#ffffff");
  });
});

describe("image sniffing", () => {
  it("accepts png, jpeg and webp by magic bytes", () => {
    expect(detectImageMime(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("image/png");
    expect(detectImageMime(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(detectImageMime(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 "))).toBe("image/webp");
  });
  it("rejects svg, gif and html even if named .png", () => {
    expect(detectImageMime(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'><script/></svg>"))).toBeNull();
    expect(detectImageMime(new TextEncoder().encode("GIF89a"))).toBeNull();
    expect(detectImageMime(new TextEncoder().encode("<html>"))).toBeNull();
  });
});
