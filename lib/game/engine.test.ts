import { describe, expect, test } from "vitest";

import {
  LANES,
  RANKS,
  TUNE,
  begin,
  createGame,
  jump,
  moveLane,
  step,
  titleOf,
  type GameState,
} from "@/lib/game/engine";

// 결정적인 난수열: 항상 같은 배치와 타이밍을 만든다.
function seeded(seed = 7) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function freshRun(): GameState {
  const g = createGame(seeded());
  g.obs = []; // 장애물 영향 없이 규칙만 본다
  g.seniors = [];
  g.items = [];
  begin(g);
  return g;
}

function run(g: GameState, seconds: number, hide = false) {
  const events = [];
  for (let t = 0; t < seconds; t += 1 / 60) events.push(...step(g, 1 / 60, { hide }));
  return events;
}

describe("조작과 시작", () => {
  test("첫 입력 전에는 시간이 흐르지 않고, begin 후에는 흐른다", () => {
    const g = createGame(seeded());
    step(g, 1, { hide: false });
    expect(g.elapsed).toBe(0);
    begin(g);
    step(g, 1, { hide: false });
    expect(g.elapsed).toBeCloseTo(1);
  });

  test("차선은 0~2 안에서만 바뀌고 달리는 방향은 자동이다", () => {
    const g = freshRun();
    moveLane(g, -1);
    moveLane(g, -1);
    expect(g.lane).toBe(0);
    moveLane(g, 1);
    moveLane(g, 1);
    moveLane(g, 1);
    expect(g.lane).toBe(2);
    const before = g.p;
    run(g, 0.5);
    expect(g.p).toBeGreaterThan(before);
    expect(LANES[g.lane]).toBeDefined();
  });

  test("점프하면 공중에 떴다가 착지한다", () => {
    const g = freshRun();
    jump(g);
    run(g, 0.1);
    expect(g.y).toBeGreaterThan(0);
    run(g, 1);
    expect(g.y).toBe(0);
  });
});

describe("팀장", () => {
  test("돌아보는 동안 일하는 척을 안 하면 걸리고, 3초 벌칙이 붙지만 출발선으로 돌아가지 않는다", () => {
    const g = freshRun();
    g.p = 100;
    g.phase = "look";
    g.phaseT = 1.5;
    const events = step(g, 1 / 60, { hide: false });
    expect(g.mode).toBe("caught");
    expect(g.hits).toBe(1);
    expect(g.penalty).toBe(TUNE.PEN_CAUGHT);
    expect(events.some((e) => e.type === "sfx" && e.name === "caught")).toBe(true);
    // 멈춘 시간이 지나면 걸린 자리에서 이어 달린다.
    run(g, TUNE.CAUGHT_PAUSE + 0.2);
    expect(g.mode).toBe("run");
    expect(g.p).toBeGreaterThanOrEqual(100);
  });

  test("돌아보는 동안 일하는 척을 하고 있으면 걸리지 않고 멈춘다", () => {
    const g = freshRun();
    g.p = 100;
    g.phase = "look";
    g.phaseT = 1.5;
    run(g, 1, true);
    expect(g.mode).toBe("run");
    expect(g.hits).toBe(0);
    expect(g.p).toBe(100);
  });

  test("예고 단계 뒤에는 돌아보거나(look) 가짜 예고(away)로 이어진다", () => {
    for (const r of [0.05, 0.9]) {
      const g = createGame(() => r);
      g.obs = [];
      g.seniors = [];
      g.items = [];
      begin(g);
      g.phase = "warn";
      g.phaseT = 0.01;
      step(g, 0.02, { hide: true });
      expect(g.phase).toBe(r < TUNE.FAKE ? "away" : "look");
    }
  });

  test("돌아보기 직전 0.3초 안에 일하는 척을 시작하면 근접 회피 보너스를 받는다", () => {
    const g = freshRun();
    g.phase = "warn";
    g.phaseT = 0.2;
    step(g, 1 / 60, { hide: true });
    expect(g.bonus).toBe(TUNE.NEAR_BONUS);
  });

  test("세 번 이상 걸리면 예고가 길어진다", () => {
    const g = freshRun();
    g.hits = TUNE.MERCY_HITS;
    g.phase = "away";
    g.phaseT = 0.01;
    step(g, 0.02, { hide: false });
    expect(g.phase).toBe("warn");
    expect(g.phaseT).toBeGreaterThan(TUNE.WARN);
  });
});

describe("장애물, 선배, 아이템", () => {
  test("낮은 가전(코드제로)은 점프로 넘고, 안 넘으면 비틀거리며 콤보가 끊긴다", () => {
    const g = freshRun();
    g.combo = 5;
    g.obs = [{ z: 10, z0: 10, lane: g.lane, type: "cordzero", hit: false }];
    g.p = 9;
    step(g, 1 / 60, { hide: false });
    expect(g.stumbleT).toBeGreaterThan(0);
    expect(g.combo).toBe(0);
    expect(g.bumps).toBe(1);

    const h = freshRun();
    h.obs = [{ z: 10, z0: 10, lane: h.lane, type: "cordzero", hit: false }];
    h.p = 6;
    h.speed = TUNE.SPEED;
    jump(h);
    run(h, 0.5);
    expect(h.bumps).toBe(0);
  });

  test("일하는 척 하는 동안에는 장애물과 선배에 맞지 않는다", () => {
    const g = freshRun();
    g.obs = [{ z: 10, z0: 10, lane: g.lane, type: "tv", hit: false }];
    g.seniors = [
      { zd: 8.3, side: 1, state: "out", t: 2, x: LANES[g.lane], lane: g.lane, rank: 0, line: "", variant: 0, hitDone: false, age: 0 },
    ];
    g.p = 10;
    run(g, 0.5, true);
    expect(g.bumps).toBe(0);
    expect(g.penalty).toBe(0);
  });

  test("서 있는 선배에게 닿으면 1초 벌칙이 붙고, 에이전트 부스트 중에는 통과한다", () => {
    const mk = (): GameState => {
      const g = freshRun();
      g.p = 10;
      g.seniors = [
        { zd: 8.3, side: 1, state: "out", t: 2, x: LANES[g.lane], lane: g.lane, rank: 2, line: "잠깐 시간 돼?", variant: 0, hitDone: false, age: 0 },
      ];
      return g;
    };
    const a = mk();
    step(a, 1 / 60, { hide: false });
    expect(a.penalty).toBe(TUNE.PEN_SENIOR);
    expect(a.stumbleT).toBeGreaterThan(0);

    const b = mk();
    b.boostT = 1;
    step(b, 1 / 60, { hide: false });
    expect(b.penalty).toBe(0);
  });

  test("선배는 사원, 선임, 책임, 팀장, 실장, 담당 순으로 앞에서부터 나온다", () => {
    expect(RANKS.map((r) => r.name)).toEqual(["사원", "선임", "책임", "팀장", "실장", "담당"]);
    const g = createGame(seeded());
    expect(g.seniors.map((s) => s.rank)).toEqual([0, 1, 2, 3, 4, 5]);
    const zs = g.seniors.map((s) => s.zd);
    expect([...zs].sort((a, b) => a - b)).toEqual(zs);
  });

  test("AI 스킬은 연속으로 습득할수록 보너스가 커지고, GPU와 에이전트 모드는 각자 효과가 있다", () => {
    const g = freshRun();
    g.p = 20;
    g.items = [
      { type: "skill", label: "MCP", lane: g.lane, z: 20, got: false },
      { type: "skill", label: "RAG", lane: g.lane, z: 20.5, got: false },
      { type: "gpu", label: "GPU", lane: g.lane, z: 21, got: false },
      { type: "agent", label: "Claude Code", lane: g.lane, z: 21.2, got: false },
    ];
    step(g, 1 / 60, { hide: false });
    step(g, 1 / 60, { hide: false });
    expect(g.combo).toBe(2);
    expect(g.bonus).toBe(TUNE.CLIP * 1 + TUNE.CLIP * 2 + TUNE.MONEY);
    expect(g.boostT).toBeGreaterThan(0);
  });
});

describe("시간, 종료, 점수", () => {
  test("60초가 지나도 끝나지 않고 야근으로 이어지며, 출구에 닿으면 성공한다", () => {
    const g = freshRun();
    g.elapsed = TUNE.TIME_LIMIT + 5;
    g.phaseT = 999;
    const events = run(g, 0.5);
    expect(g.mode).toBe("run");
    expect(g.overtime).toBe(true);
    expect(events.some((e) => e.type === "finish")).toBe(false);

    g.p = TUNE.DOOR - 0.2;
    const end = run(g, 0.5);
    const finish = end.find((e) => e.type === "finish");
    expect(g.mode).toBe("done");
    expect(finish && finish.type === "finish" && finish.result.left).toBeLessThan(0);
    expect(finish && finish.type === "finish" && finish.result.score).toBe(g.bonus);
  });

  test("점수는 남은 시간×100에 보너스를 더한 값이고 벌칙은 시간에서 빠진다", () => {
    const g = freshRun();
    g.phaseT = 999;
    g.elapsed = 20;
    g.penalty = 3;
    g.bonus = 500;
    g.p = TUNE.DOOR - 0.2;
    const finish = run(g, 0.5).find((e) => e.type === "finish");
    expect(finish && finish.type === "finish").toBe(true);
    if (finish && finish.type === "finish") {
      const left = TUNE.TIME_LIMIT - g.elapsed - g.penalty;
      expect(finish.result.score).toBe(Math.round(left * 100) + 500);
      expect(finish.result.hits).toBe(0);
    }
  });

  test("복도 끝에 닿아도 끝나지 않고, 가운데 차선으로 모여 문 앞까지 가야 성공한다", () => {
    const g = freshRun();
    g.phaseT = 999;
    g.lane = 2;
    g.x = LANES[2];
    g.p = TUNE.LENGTH - 1;
    const mid = run(g, 0.3);
    expect(mid.some((e) => e.type === "finish")).toBe(false);
    expect(g.mode).toBe("run");
    expect(g.lane).toBe(1);
    run(g, 2);
    expect(g.mode).toBe("done");
    expect(g.p).toBeGreaterThanOrEqual(TUNE.DOOR - 0.01);
    expect(Math.abs(g.x)).toBeLessThan(0.5);
  });

  test("순수 주행은 약 18초 안에 끝난다(장애물 없이)", () => {
    const g = freshRun();
    g.phaseT = 999;
    run(g, 20);
    expect(g.mode).toBe("done");
  });
});

describe("칭호", () => {
  const base = { score: 0, left: 10, bonus: 0, hits: 0, bumps: 0, penalty: 0 };
  test("야근이면 야근하다 창업한 사람, 안 걸리고 높은 점수면 전설의 창업가", () => {
    expect(titleOf({ ...base, left: -3 })).toContain("야근하다 창업한 사람");
    expect(titleOf({ ...base, score: 4000 })).toContain("전설의 창업가");
    expect(titleOf({ ...base, score: 1000 })).toContain("눈치 9단");
    expect(titleOf({ ...base, hits: 1, bonus: 1500 })).toContain("투자 유치왕");
  });
});
