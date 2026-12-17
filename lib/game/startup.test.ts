import { describe, expect, test } from "vitest";

import { STARTUPS, pickStartup, shareText } from "@/lib/game/startup";

describe("랜덤 창업 아이템", () => {
  test("판마다 고를 수 있을 만큼 아이템이 많고, 회사 이름이 겹치지 않는다", () => {
    expect(STARTUPS.length).toBeGreaterThanOrEqual(12);
    expect(new Set(STARTUPS.map((s) => s.company)).size).toBe(STARTUPS.length);
  });

  test("난수에 따라 목록 전체에서 하나를 고른다", () => {
    expect(pickStartup(() => 0)).toBe(STARTUPS[0]);
    expect(pickStartup(() => 0.9999)).toBe(STARTUPS[STARTUPS.length - 1]);
  });
});

describe("공유 문구", () => {
  const startup = STARTUPS[0];

  test("아이디, 창업 회사, 칭호, 점수, 순위, 게임 주소가 들어간다", () => {
    const text = shareText({ name: "홍대리", score: 4310, title: "👀 눈치 9단 창업가", rank: 2, startup, url: "https://example.com" });
    for (const part of ["김대리의 대탈출", "홍대리", startup.company, "👀 눈치 9단 창업가", "4,310점", "2위", "https://example.com"]) {
      expect(text).toContain(part);
    }
  });

  test("순위를 모르면 순위 없이 만든다", () => {
    const text = shareText({ name: "홍대리", score: 500, title: "🌙 야근하다 창업한 사람", startup, url: "https://example.com" });
    expect(text).not.toMatch(/\d+위/);
    expect(text).toContain("500점");
  });
});
