/* 퇴근 눈치 게임의 규칙. 화면, 소리, 브라우저와 무관한 순수 로직이라 테스트로 규칙을 고정한다.
   튜닝 값은 TUNE에 모았다. 프로토타입(docs/specs/office-escape-game/prototype.html)의 값에서 시작했다. */

export const TUNE = {
  PEN_CAUGHT: 3, // 팀장에게 걸리면 가산되는 벌칙 시간(초)
  PEN_SENIOR: 1, // 선배에게 붙잡히면 가산되는 벌칙 시간(초)
  MERCY_HITS: 3, // 이 횟수 이상 걸리면 예고를 늘려 준다
  MERCY_WARN: 0.4,
  TIME_LIMIT: 60, // 기준 시간(초). 넘겨도 끝나지 않고 야근으로 이어진다.
  LENGTH: 260, // 장애물이 놓이는 복도 끝. 여기부터는 가운데 차선으로 모여 문으로 간다.
  DOOR: 272.5, // 출구 문 바로 앞. 여기에 닿아야 탈출 성공이다.
  SPEED: 15, // 달리는 속도(거리/초): 쉬지 않고 달리면 약 17초
  ACCEL: 70,
  JUMP_V: 13.5,
  GRAV: 36,
  AWAY_MIN: 3.0,
  AWAY_MAX: 5.2, // 팀장이 등 돌린 시간
  WARN: 0.8, // 돌아보기 직전 예고
  LOOK_MIN: 1.1,
  LOOK_MAX: 1.7, // 돌아본 시간
  FIRST_AWAY: 3.2,
  CAUGHT_PAUSE: 1.0, // 걸린 뒤 멈춰 있는 시간(시간은 계속 흐름)
  STUMBLE: 0.8, // 장애물에 부딪혀 넘어진 시간
  SENIOR_STUMBLE: 1.5,
  FAKE: 0.25, // 팀장이 예고만 하고 돌아보지 않을 확률(낚시)
  NEAR: 0.3, // 돌아보기 이 시간(초) 안에 숨으면 아슬아슬 보너스
  NEAR_BONUS: 200,
  COFFEE_T: 2.0,
  BOOST: 1.5, // 커피 효과 시간과 속도 배율
  MONEY: 300,
  CLIP: 20, // 월급봉투 점수, 클립 기본 점수(콤보 배수)
} as const;

export const LANES = [-3.6, 0, 3.6] as const;

export const LINES = [
  "어디 가세요?",
  "벌써 퇴근해요?",
  "잠깐 이리 와 볼까?",
  "그 가방은 뭐죠?",
  "지금 뛰었죠?",
  "아, 마침 잘 만났네.",
  "퇴근 시간은 내가 정해요.",
];
export const ESC_LINES = [
  "또 뛰어요?",
  "제가 지켜보고 있다고 했죠?",
  "이 정도면 취미 아닌가요?",
  "일단 앉아 봐요, 일단.",
  "오늘 안 가고 싶은가 봐요?",
];

/** 선배 직급. 뒤로 갈수록 높다: 사원 < 선임 < 책임 < 팀장 < 실장 < 담당 */
export const RANKS = [
  { name: "사원", lines: ["저 오늘 칼퇴 하세요?", "같이 점심 드실래요?", "이거 한 번만 봐주세요!"] },
  { name: "선임", lines: ["이거 잠깐만 봐줄래?", "벌써 가게?", "커피 한잔 하고 가!"] },
  { name: "책임", lines: ["어디 가? 벌써 퇴근해?", "자료 검토 좀 부탁해.", "잠깐 시간 돼?"] },
  { name: "팀장", lines: ["오늘 회식 알지?", "나 때는 말이야…", "일은 다 끝낸 거지?"] },
  { name: "실장", lines: ["요즘 분위기 어때?", "잠깐 면담 좀 하지.", "내일 보고 준비됐지?"] },
  { name: "담당", lines: ["자네, 잠깐 보지.", "이 시간에 어딜 가나?", "임원 보고 자료 필요해."] },
] as const;

export type Phase = "away" | "warn" | "look";
export type Mode = "ready" | "run" | "caught" | "done";
export type SfxName =
  | "jump" | "land" | "clip" | "money" | "coffee" | "bump" | "smash" | "squeak" | "look"
  | "hide" | "near" | "caught" | "fake" | "fanfare" | "door" | "senior" | "sad";

/** LG전자 가전 장애물. 낮은 것은 점프로 넘고, 높은 것은 차선을 바꿔 피한다. */
export type ObstacleType = "cordzero" | "standbyme" | "tv" | "fridge" | "washer" | "styler";
export const LOW_OBSTACLES: readonly ObstacleType[] = ["cordzero", "standbyme"];
export const OBSTACLE_NAME: Record<ObstacleType, string> = {
  cordzero: "코드제로", standbyme: "스탠바이미", tv: "올레드 TV", fridge: "디오스 냉장고", washer: "워시타워", styler: "스타일러",
};
export interface Obstacle { z: number; z0: number; lane: number; type: ObstacleType; hit: boolean }
/** 아이템: AI 기술을 습득해 점수를 올린다. skill은 연속 습득 콤보, gpu는 큰 점수, agent는 잠깐 무적 부스트. */
export type ItemType = "skill" | "gpu" | "agent";
export const SKILL_NAMES = ["Claude", "Skills", "MCP", "RAG", "프롬프트", "Agent", "Hooks", "LLM", "서브에이전트", "Plan 모드"] as const;
export interface Item { type: ItemType; label: string; lane: number; z: number; got: boolean }
export interface Senior {
  zd: number; side: -1 | 1; state: "idle" | "warn" | "out" | "back" | "done";
  t: number; age: number; x: number; lane: number; rank: number; line: string; variant: number; hitDone: boolean;
}
export interface Result {
  score: number; left: number; bonus: number; hits: number; bumps: number; penalty: number;
}
export type GameEvent =
  | { type: "sfx"; name: SfxName; arg?: number }
  | { type: "pop"; text: string; tone: "good" | "bad" | "info" }
  | { type: "tension"; on: boolean }
  | { type: "finish"; result: Result };

export interface GameState {
  rng: () => number;
  mode: Mode;
  p: number; speed: number; t: number; elapsed: number; penalty: number; hits: number; bumps: number;
  lane: number; x: number; y: number; vy: number; jumpBuf: number; stumbleT: number; hiding: boolean;
  phase: Phase; phaseT: number; caughtT: number; line: string; fakeT: number;
  bonus: number; combo: number; boostT: number; overtime: boolean; won: boolean; endT: number;
  obs: Obstacle[]; items: Item[]; seniors: Senior[];
}
export interface Input { hide: boolean }

const rnd = (g: { rng: () => number }, a: number, b: number) => a + g.rng() * (b - a);
const pick = <T,>(g: { rng: () => number }, arr: readonly T[]): T => arr[Math.floor(g.rng() * arr.length)];

function laneFree(obs: Obstacle[], lane: number, z0: number, z1: number) {
  return !obs.some((o) => o.lane === lane && o.z0 > z0 - 2 && o.z0 < z1 + 2);
}

function makeObstacles(g: { rng: () => number }): Obstacle[] {
  const arr: Obstacle[] = [];
  let z = 32;
  while (z < TUNE.LENGTH - 24) {
    const lane = Math.floor(g.rng() * 3);
    arr.push({ z, z0: z, lane, type: pick(g, ["cordzero", "cordzero", "standbyme", "standbyme", "tv", "fridge", "washer", "styler"] as const), hit: false });
    if (g.rng() < 0.22) {
      const lane2 = (lane + 1 + Math.floor(g.rng() * 2)) % 3;
      arr.push({ z, z0: z, lane: lane2, type: pick(g, ["cordzero", "tv", "washer"] as const), hit: false });
    }
    z += rnd(g, 17, 25);
  }
  return arr;
}

function makeSeniors(g: { rng: () => number }, obs: Obstacle[]): Senior[] {
  return RANKS.map((r, i) => {
    const zd = 52 + i * 31 + rnd(g, -4, 4);
    const side: -1 | 1 = g.rng() < 0.5 ? -1 : 1;
    const free = [0, 1, 2].filter((l) => laneFree(obs, l, zd - 1, zd + 4));
    return {
      zd, side, state: "idle", t: 0, age: 0, x: side * 8, lane: free.length ? pick(g, free) : 1,
      rank: i, line: pick(g, r.lines), variant: i, hitDone: false,
    };
  });
}

function makeItems(g: { rng: () => number }, obs: Obstacle[]): Item[] {
  const items: Item[] = [];
  // 월급봉투: 장애물 옆 차선(위험과 보상)
  for (const o of obs) {
    if (o.z0 > 40 && g.rng() < 0.38) {
      const lanes = [0, 1, 2].filter((l) => l !== o.lane && laneFree(obs, l, o.z0 - 1, o.z0 + 1));
      if (lanes.length) items.push({ type: "gpu", label: "GPU", lane: pick(g, lanes), z: o.z0 + 0.4, got: false });
    }
  }
  // 클립 줄: 한 차선에 4개
  for (let z = 50; z < TUNE.LENGTH - 30; z += rnd(g, 26, 38)) {
    const lanes = [0, 1, 2].filter((l) => laneFree(obs, l, z, z + 8));
    if (!lanes.length) continue;
    const l = pick(g, lanes);
    for (let k = 0; k < 4; k++) items.push({ type: "skill", label: pick(g, SKILL_NAMES), lane: l, z: z + k * 2.4, got: false });
  }
  // 커피: 3개
  for (let k = 0; k < 3; k++) {
    const z = rnd(g, 70, TUNE.LENGTH - 50);
    const lanes = [0, 1, 2].filter((l) => laneFree(obs, l, z - 1, z + 1));
    if (lanes.length) items.push({ type: "agent", label: "Claude Code", lane: pick(g, lanes), z, got: false });
  }
  return items;
}

export function createGame(rng: () => number = Math.random): GameState {
  const obs = makeObstacles({ rng });
  return {
    rng, mode: "ready",
    p: 0, speed: 0, t: 0, elapsed: 0, penalty: 0, hits: 0, bumps: 0,
    lane: 1, x: 0, y: 0, vy: 0, jumpBuf: 0, stumbleT: 0, hiding: false,
    phase: "away", phaseT: TUNE.FIRST_AWAY, caughtT: 0, line: "", fakeT: 0,
    bonus: 0, combo: 0, boostT: 0, overtime: false, won: false, endT: 0,
    obs, items: makeItems({ rng }, obs), seniors: makeSeniors({ rng }, obs),
  };
}

/** 첫 입력: 이때부터 시간이 흐른다. 시작했으면 true. */
export function begin(g: GameState): boolean {
  if (g.mode !== "ready") return false;
  g.mode = "run";
  return true;
}
export function moveLane(g: GameState, d: -1 | 1) {
  begin(g);
  if (g.mode !== "run" || g.hiding || g.stumbleT > 0) return;
  g.lane = Math.max(0, Math.min(2, g.lane + d));
}
export function jump(g: GameState) {
  begin(g);
  g.jumpBuf = 0.16;
}

export function remaining(g: GameState) {
  return TUNE.TIME_LIMIT - g.elapsed - g.penalty;
}

/** 남은 시간(야근이면 음수)과 보너스로 점수를 계산한다. */
export function scoreOf(left: number, bonus: number) {
  return Math.max(0, Math.round(left * 100)) + bonus;
}

export function titleOf(r: Result): string {
  if (r.left < 0) return "🌙 야근하다 창업한 사람";
  if (r.hits === 0 && r.score >= 3500) return "🏆 전설의 창업가";
  if (r.hits === 0) return "👀 눈치 9단 창업가";
  if (r.bonus >= 1200) return "💰 투자 유치왕";
  if (r.bumps >= 4) return "🧊 가전 폭격 생존자";
  if (r.hits >= 4) return "🚨 단골 지적 대상";
  if (r.score < 1500) return "😮‍💨 겨우 탈출한 사람";
  return "🙂 평범한 예비 창업가";
}

function nextPhase(g: GameState, ev: GameEvent[]) {
  if (g.phase === "away") {
    g.phase = "warn";
    g.phaseT = TUNE.WARN + (g.hits >= TUNE.MERCY_HITS ? TUNE.MERCY_WARN : 0);
    ev.push({ type: "sfx", name: "squeak" });
  } else if (g.phase === "warn") {
    if (g.rng() < TUNE.FAKE) {
      // 낚시: 예고만 하고 돌아보지 않는다
      g.phase = "away";
      g.phaseT = rnd(g, 1.4, 2.4);
      g.fakeT = 1.0;
      ev.push({ type: "sfx", name: "fake" });
      if (g.hiding) ev.push({ type: "pop", text: "낚시였다 😏", tone: "info" });
    } else {
      g.phase = "look";
      g.phaseT = rnd(g, TUNE.LOOK_MIN, TUNE.LOOK_MAX);
      ev.push({ type: "sfx", name: "look" }, { type: "tension", on: true });
    }
  } else {
    g.phase = "away";
    g.phaseT = rnd(g, TUNE.AWAY_MIN, TUNE.AWAY_MAX);
    ev.push({ type: "tension", on: false });
  }
}

/** 한 프레임을 진행하고, 그 프레임에 일어난 일(소리, 팝업, 종료)을 돌려준다. */
export function step(g: GameState, dt: number, input: Input): GameEvent[] {
  const ev: GameEvent[] = [];
  g.t += dt;
  if (g.mode === "done") {
    g.endT += dt;
    return ev;
  }
  if (g.mode === "ready") return ev;

  g.elapsed += dt;
  g.fakeT = Math.max(0, g.fakeT - dt);
  g.boostT = Math.max(0, g.boostT - dt);
  if (!g.overtime && remaining(g) <= 0) {
    g.overtime = true;
    ev.push({ type: "pop", text: "야근 시작…", tone: "bad" }, { type: "sfx", name: "sad" });
  }

  // 팀장
  if (g.mode === "run") {
    g.phaseT -= dt;
    if (g.phaseT <= 0) nextPhase(g, ev);
  }

  // 선배: 문 → 예고 → 차선에 서서 손 흔들기 → 복귀
  for (const s of g.seniors) {
    s.t -= dt;
    if (s.state === "idle") {
      if (g.p > s.zd - 30 && g.p < s.zd + 2) {
        s.state = "warn";
        s.t = 0.9;
        ev.push({ type: "sfx", name: "door" });
      }
    } else if (s.state === "warn") {
      if (s.t <= 0) {
        s.state = "out";
        s.t = 2.6;
        s.age = 0;
        ev.push({ type: "sfx", name: "senior" });
      }
    } else if (s.state === "out") {
      s.age += dt;
      s.x += (LANES[s.lane] - s.x) * Math.min(1, dt * 9);
      if (s.t <= 0) { s.state = "back"; s.t = 0.5; }
    } else if (s.state === "back") {
      s.x += (s.side * 8 - s.x) * Math.min(1, dt * 9);
      if (s.t <= 0) s.state = "done";
    }
  }

  // 걸린 뒤 잠깐 멈춤. 출발선으로 돌아가지 않고 그 자리에서 이어 달린다.
  if (g.mode === "caught") {
    g.caughtT -= dt;
    g.speed = 0;
    g.hiding = false;
    if (g.caughtT <= 0) {
      g.mode = "run";
      g.y = 0;
      g.vy = 0;
      g.stumbleT = 0;
      g.phase = "away";
      g.phaseT = rnd(g, TUNE.AWAY_MIN, TUNE.AWAY_MAX) + 0.8;
      ev.push({ type: "tension", on: false });
    }
    return ev;
  }

  const grounded = g.y <= 0 && g.vy <= 0;
  const wasHiding = g.hiding;
  g.hiding = input.hide && grounded && g.stumbleT <= 0;
  if (g.hiding && !wasHiding) ev.push({ type: "sfx", name: "hide" });
  // 아슬아슬: 돌아보기 직전에 숨기 시작
  if (g.hiding && !wasHiding && g.phase === "warn" && g.phaseT < TUNE.NEAR && g.phaseT > 0) {
    g.bonus += TUNE.NEAR_BONUS;
    ev.push({ type: "sfx", name: "near" }, { type: "pop", text: `아슬아슬! +${TUNE.NEAR_BONUS}`, tone: "good" });
  }
  g.stumbleT = Math.max(0, g.stumbleT - dt);

  // 점프
  g.jumpBuf = Math.max(0, g.jumpBuf - dt);
  if (g.jumpBuf > 0 && grounded && !g.hiding && g.stumbleT <= 0) {
    g.vy = TUNE.JUMP_V;
    g.jumpBuf = 0;
    ev.push({ type: "sfx", name: "jump" });
  }
  if (!grounded || g.vy > 0) {
    g.vy -= TUNE.GRAV * dt;
    g.y += g.vy * dt;
    if (g.y <= 0) { g.y = 0; g.vy = 0; ev.push({ type: "sfx", name: "land" }); }
  }
  // 좌우. 복도 끝을 지나면 문이 있는 가운데 차선으로 모인다.
  if (g.p >= TUNE.LENGTH - 2) g.lane = 1;
  g.x += (LANES[g.lane] - g.x) * Math.min(1, dt * 14);

  // 전진: 일하는 척, 비틀거림 중에는 멈춘다
  const target = g.hiding || g.stumbleT > 0 ? 0 : TUNE.SPEED * (g.boostT > 0 ? TUNE.BOOST : 1);
  g.speed = target === 0 ? 0 : Math.min(target, g.speed + TUNE.ACCEL * dt);
  g.p += g.speed * dt;

  // 장애물 충돌(숨는 동안은 부딪히지 않는다)
  for (const o of g.obs) {
    if (o.hit || g.hiding || Math.abs(o.z - g.p) > 1.35) continue;
    if (Math.abs(LANES[o.lane] - g.x) > 1.7) continue;
    const h = LOW_OBSTACLES.includes(o.type) ? 1.3 : 4.0;
    if (g.y >= h) continue;
    o.hit = true;
    if (g.boostT > 0) {
      ev.push({ type: "sfx", name: "smash" }, { type: "pop", text: "통과!", tone: "info" });
    } else {
      g.bumps++;
      g.combo = 0;
      g.stumbleT = TUNE.STUMBLE;
      g.speed = 0;
      ev.push({ type: "sfx", name: "bump" });
    }
  }

  // 선배에게 붙잡힘
  for (const s of g.seniors) {
    if (s.state !== "out" || s.hitDone || g.hiding) continue;
    if (Math.abs(s.zd + 1.7 - g.p) > 1.5 || Math.abs(s.x - g.x) > 1.9) continue;
    s.hitDone = true;
    if (g.boostT > 0) {
      ev.push({ type: "sfx", name: "smash" }, { type: "pop", text: "선배 통과!", tone: "info" });
      continue;
    }
    g.bumps++;
    g.combo = 0;
    g.stumbleT = TUNE.SENIOR_STUMBLE;
    g.speed = 0;
    g.penalty += TUNE.PEN_SENIOR;
    ev.push(
      { type: "sfx", name: "bump" },
      { type: "pop", text: `+${TUNE.PEN_SENIOR}초 벌칙`, tone: "bad" },
      { type: "pop", text: `붙잡혔다! ${s.line}`, tone: "bad" },
    );
  }

  // 아이템
  for (const it of g.items) {
    if (it.got || Math.abs(it.z - g.p) > 1.4) continue;
    if (Math.abs(LANES[it.lane] - g.x) > 1.7 || g.y > 3.2) continue;
    it.got = true;
    if (it.type === "gpu") {
      g.bonus += TUNE.MONEY;
      ev.push({ type: "sfx", name: "money" }, { type: "pop", text: `GPU 확보 +${TUNE.MONEY}`, tone: "good" });
    } else if (it.type === "agent") {
      g.boostT = TUNE.COFFEE_T;
      ev.push({ type: "sfx", name: "coffee" }, { type: "pop", text: "🤖 Claude Code 에이전트 모드!", tone: "good" });
    } else {
      g.combo++;
      const v = TUNE.CLIP * Math.min(g.combo, 10);
      g.bonus += v;
      ev.push({ type: "sfx", name: "clip", arg: g.combo }, { type: "pop", text: `+${v} ${it.label} 습득${g.combo > 1 ? ` x${g.combo}` : ""}`, tone: "good" });
    }
  }

  // 팀장에게 걸림
  if (g.phase === "look" && !g.hiding) {
    g.mode = "caught";
    g.caughtT = TUNE.CAUGHT_PAUSE;
    g.hits++;
    g.combo = 0;
    g.boostT = 0;
    g.speed = 0;
    g.penalty += TUNE.PEN_CAUGHT;
    g.line = g.hits >= 3 ? pick(g, ESC_LINES) : pick(g, LINES);
    ev.push({ type: "sfx", name: "caught" }, { type: "pop", text: `+${TUNE.PEN_CAUGHT}초 벌칙`, tone: "bad" });
    return ev;
  }

  // 도착
  if (g.p >= TUNE.DOOR) {
    g.p = TUNE.DOOR;
    g.mode = "done";
    g.won = true;
    g.endT = 0;
    const left = remaining(g);
    const result: Result = {
      score: scoreOf(left, g.bonus), left, bonus: g.bonus, hits: g.hits, bumps: g.bumps, penalty: g.penalty,
    };
    ev.push({ type: "sfx", name: "fanfare" }, { type: "finish", result });
  }
  return ev;
}
