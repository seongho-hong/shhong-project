"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { LazyBossCam, LazyGameScene } from "@/components/game/scene-lazy";
import { sound } from "@/lib/game/audio";
import {
  TUNE, begin, createGame, jump, moveLane, remaining,
  type GameEvent, type GameState, type Input, type Result,
} from "@/lib/game/engine";
import { STARTUPS, type Startup } from "@/lib/game/startup";

interface Hud {
  left: number; overtime: boolean; bonus: number; combo: number; hits: number; bumps: number;
  mode: GameState["mode"]; phase: GameState["phase"]; progress: number; boost: boolean; hiding: boolean; line: string; fake: boolean;
}
interface Pop { id: number; text: string; tone: "good" | "bad" | "info" }

const TONE = { good: "text-emerald-200", bad: "text-rose-200", info: "text-sky-100" } as const;
const FINALE_MS = 4200;

/* 창업 성공 연출에 쏟아지는 그림. 위치와 박자는 매번 같게 고정해 둔다. */
const RAIN_EMOJI = ["💸", "💰", "🚀", "🦄", "📈", "💎", "🎉", "🏆"];
const RAIN = Array.from({ length: 22 }, (_, i) => ({
  emoji: RAIN_EMOJI[i % RAIN_EMOJI.length],
  left: (i * 37) % 96,
  delay: ((i * 7) % 11) * 0.12,
  dur: 2.2 + ((i * 5) % 7) * 0.18,
}));

function finaleCopy(r: Result) {
  if (r.left < 0) return { big: "창업 성공!", sub: "야근 끝에 겨우 문을 열고 나왔습니다", boss: "…어디 가요? 내일 출근은요?", emoji: "🌙" };
  if (r.hits === 0) return { big: "창업 대성공!!", sub: "눈치 한 번 안 보이고 회사를 탈출했습니다", boss: "어? 언제 나갔지?! 사직서는?!", emoji: "🏆" };
  return { big: "창업 성공!!", sub: "아슬아슬하게 회사 문을 열고 나왔습니다", boss: "…잠깐, 거기 서요!", emoji: "🎉" };
}

export function PlayScreen({
  startup = STARTUPS[0], onResult, onExit,
}: { startup?: Startup; onResult: (r: Result) => void; onExit: () => void }) {
  const [game] = useState<GameState>(() => createGame());
  const inputRef = useRef<Input>({ hide: false });
  const [started, setStarted] = useState(false);
  const [muted, setMuted] = useState(() => sound.isMuted());
  const [hud, setHud] = useState<Hud | null>(null);
  const [pops, setPops] = useState<Pop[]>([]);
  const [finale, setFinale] = useState<Result | null>(null);
  const popId = useRef(0);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const exited = useRef(false);

  const exit = useCallback(() => {
    if (exited.current) return;
    exited.current = true;
    onExit();
  }, [onExit]);

  const start = useCallback(() => {
    if (begin(game)) {
      sound.unlock();
      sound.startBgm();
      setStarted(true);
    }
  }, [game]);

  const onEvents = useCallback((events: GameEvent[]) => {
    for (const e of events) {
      if (e.type === "sfx") sound.sfx(e.name, e.arg);
      else if (e.type === "tension") sound.tension(e.on);
      else if (e.type === "pop") {
        const id = ++popId.current;
        setPops((p) => [...p.slice(-3), { id, text: e.text, tone: e.tone }]);
        setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 1300);
      } else if (e.type === "finish") {
        sound.stopBgm();
        setFinale(e.result);
        onResult(e.result);
      }
    }
  }, [onResult]);

  // 자동화 검증용 읽기 전용 접근점. 개발 서버에서만 노출한다.
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    (window as unknown as { __oeg?: GameState }).__oeg = game;
  }, [game]);

  // 화면 상태(HUD)는 0.08초마다 읽어 온다. 장면은 React와 무관하게 매 프레임 그려진다.
  useEffect(() => {
    const id = setInterval(() => {
      const g = game;
      setHud({
        left: remaining(g), overtime: g.overtime, bonus: g.bonus, combo: g.combo, hits: g.hits, bumps: g.bumps,
        mode: g.mode, phase: g.phase, progress: Math.min(1, g.p / TUNE.DOOR), boost: g.boostT > 0, hiding: g.hiding,
        line: g.line, fake: g.fakeT > 0,
      });
    }, 80);
    return () => { clearInterval(id); sound.stopBgm(); };
  }, [game]);

  // 퇴근 연출이 끝나면 결과 화면으로 넘어간다
  useEffect(() => {
    if (!finale) return;
    const id = setTimeout(exit, FINALE_MS);
    return () => clearTimeout(id);
  }, [finale, exit]);

  const setHide = useCallback((v: boolean) => {
    inputRef.current.hide = v;
    if (v) start();
  }, [start]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)) return;
      if (game.won) { if (!e.repeat) exit(); return; }
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      if (e.code === "ArrowLeft" || e.code === "KeyA") { start(); moveLane(game, 1); }
      else if (e.code === "ArrowRight" || e.code === "KeyD") { start(); moveLane(game, -1); }
      else if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") { start(); jump(game); }
      else if (e.code === "ArrowDown" || e.code === "KeyS") setHide(true);
    };
    const up = (e: KeyboardEvent) => { if (e.code === "ArrowDown" || e.code === "KeyS") setHide(false); };
    const blur = () => setHide(false);
    const vis = () => sound.suspend(document.hidden);
    addEventListener("keydown", down);
    addEventListener("keyup", up);
    addEventListener("blur", blur);
    document.addEventListener("visibilitychange", vis);
    return () => {
      removeEventListener("keydown", down);
      removeEventListener("keyup", up);
      removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [game, start, setHide, exit]);

  const copy = finale ? finaleCopy(finale) : null;
  const phaseBanner =
    hud?.mode === "caught" ? { text: `걸렸다! 벌칙 +${TUNE.PEN_CAUGHT}초`, cls: "bg-rose-600" }
    : hud?.mode === "run" && hud.phase === "look" ? { text: hud.hiding ? "일하는 척 성공…" : "보고 있다! ↓ 일하는 척!", cls: hud.hiding ? "bg-emerald-600" : "bg-rose-600" }
    : hud?.mode === "run" && hud.phase === "warn" ? { text: "돌아본다! ↓ 눌러!", cls: "bg-amber-500 text-black" }
    : hud?.mode === "run" && hud.fake ? { text: "낚시~ 😏", cls: "bg-slate-600" }
    : null;
  const danger = hud?.mode === "caught" || (hud?.mode === "run" && hud.phase === "look");

  return (
    <div
      className="relative flex h-dvh w-full touch-none flex-col overflow-hidden bg-[#cfe7ee] select-none"
      onPointerDown={(e) => { swipe.current = { x: e.clientX, y: e.clientY }; }}
      onPointerUp={(e) => {
        const s = swipe.current;
        swipe.current = null;
        if (!s) return;
        if (game.won) { exit(); return; }
        const dx = e.clientX - s.x;
        const dy = e.clientY - s.y;
        if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) { start(); moveLane(game, dx > 0 ? -1 : 1); }
        else if (Math.abs(dx) < 20 && Math.abs(dy) < 20) { start(); jump(game); }
      }}
    >
      <div className="absolute inset-0"><LazyGameScene game={game} inputRef={inputRef} onEvents={onEvents} /></div>

      {/* 위험 테두리: 팀장이 돌아보면 붉게 */}
      <div
        className={`pointer-events-none absolute inset-0 transition-opacity duration-150 ${danger ? "opacity-100" : "opacity-0"}`}
        style={{ boxShadow: "inset 0 0 120px 40px rgba(220,38,38,.55)" }}
      />
      {hud?.mode === "run" && hud.phase === "warn" && (
        <div className="pointer-events-none absolute inset-0" style={{ boxShadow: "inset 0 0 90px 24px rgba(250,204,21,.6)" }} />
      )}

      {/* HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center gap-3 p-3 md:p-4">
        <div
          className={`min-w-24 rounded-2xl border-2 border-foreground/80 bg-background/90 px-3 py-1 text-center font-heading text-3xl font-extrabold tabular-nums ${hud && hud.left < 10 ? "text-rose-600" : ""}`}
          aria-label="남은 시간"
        >
          {hud ? (hud.left >= 0 ? hud.left.toFixed(1) : `야근 +${(-hud.left).toFixed(1)}`) : TUNE.TIME_LIMIT.toFixed(1)}
        </div>
        <div className="flex flex-1 flex-col gap-1">
          <div className="h-3 overflow-hidden rounded-full border-2 border-foreground/80 bg-background/80" role="progressbar" aria-label="출구까지의 거리" aria-valuenow={Math.round((hud?.progress ?? 0) * 100)}>
            <div className="h-full bg-primary" style={{ width: `${(hud?.progress ?? 0) * 100}%` }} />
          </div>
          <p className="text-xs font-semibold text-foreground [text-shadow:0_1px_0_#fff]">
            보너스 +{hud?.bonus ?? 0}{hud && hud.combo > 1 ? ` · 콤보 x${hud.combo}` : ""}{hud?.boost ? " · 🤖" : ""} · 걸림 {hud?.hits ?? 0} · 부딪힘 {hud?.bumps ?? 0}
          </p>
        </div>
        <button
          type="button"
          className="pointer-events-auto rounded-full border-2 border-foreground/80 bg-background/90 px-3 py-2 text-lg"
          aria-label="소리 켜기/끄기"
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          onClick={() => setMuted(sound.toggleMute())}
        >
          {muted ? "🔇" : "🔊"}
        </button>
      </div>

      {/* 팀장 캠: 멀리 있는 팀장의 상태를 구석 작은 창으로 보여 준다 */}
      {!finale && (
        <div
          className={`pointer-events-none absolute left-1/2 top-20 flex w-32 -translate-x-1/2 flex-col items-center overflow-hidden rounded-xl border-2 shadow-lg transition-colors md:top-24 md:w-44 ${
            danger ? "border-rose-600 bg-rose-100" : hud?.phase === "warn" ? "border-amber-500 bg-amber-100" : "border-foreground/80 bg-background/90"
          }`}
          role="status"
          aria-label="팀장 캠"
        >
          <p className="w-full bg-foreground/80 px-2 py-0.5 text-[10px] font-bold tracking-wider text-background">● 팀장 캠</p>
          <div className="h-24 w-full md:h-32" aria-hidden="true"><LazyBossCam game={game} /></div>
          <p className="w-full py-1 text-center text-xs font-extrabold">
            {danger ? "보는 중!" : hud?.phase === "warn" ? "돌아본다!" : "일하는 중"}
          </p>
        </div>
      )}

      {/* 상태 배너와 팝업 */}
      {phaseBanner && (
        <div className="pointer-events-none absolute inset-x-0 top-[15.5rem] flex justify-center px-4 md:top-[18.5rem]">
          <p className={`rounded-full px-5 py-2 text-lg font-extrabold text-white shadow-lg ${phaseBanner.cls}`}>{phaseBanner.text}</p>
        </div>
      )}
      {hud?.mode === "caught" && hud.line && (
        <p className="pointer-events-none absolute inset-x-0 top-[19rem] mx-auto w-fit md:top-[22rem] max-w-[90%] rounded-2xl border-2 border-foreground/80 bg-white px-4 py-2 text-center text-lg font-extrabold">
          팀장: “{hud.line}”
        </p>
      )}
      <div className="pointer-events-none absolute inset-x-0 top-[58%] flex flex-col items-center gap-1">
        {pops.map((p) => (
          <p key={p.id} className={`animate-in fade-in slide-in-from-bottom-4 text-2xl font-extrabold [text-shadow:0_2px_0_#3b2f4a] ${TONE[p.tone]}`}>{p.text}</p>
        ))}
      </div>

      {/* 시작 전 안내 */}
      {!started && (
        <div className="pointer-events-none absolute inset-x-0 top-1/2 flex flex-col items-center gap-2 px-4 text-center">
          <p className="rounded-2xl bg-background/90 px-4 py-3 text-lg font-extrabold">← → 이동 · ↑ 점프 (Space)<br />팀장이 돌아보면 ↓ 누르고 일하는 척!</p>
          <p className="animate-pulse text-base font-bold [text-shadow:0_1px_0_#fff]">아무 키나 누르면 시작합니다</p>
        </div>
      )}

      {/* 일하는 척 버튼(휴대폰 겸용) */}
      <div className={`absolute inset-x-0 bottom-0 flex justify-center p-4 ${finale ? "hidden" : ""}`}>
        <button
          type="button"
          className={`pointer-events-auto w-full max-w-md rounded-2xl border-2 border-foreground/80 px-4 py-5 text-lg font-extrabold shadow-lg transition-colors ${hud?.hiding ? "bg-emerald-500 text-white" : "bg-background/90"}`}
          onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); setHide(true); }}
          onPointerUp={(e) => { e.stopPropagation(); setHide(false); }}
          onPointerCancel={() => setHide(false)}
          onPointerLeave={() => setHide(false)}
        >
          🙈 꾹 눌러서 일하는 척 (↓)
        </button>
      </div>

      {/* 창업 성공 연출 */}
      {finale && copy && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {/* 투자금, 로켓, 유니콘이 쏟아진다 */}
          {RAIN.map((r, i) => (
            <span
              key={i}
              className="absolute top-0 text-3xl md:text-4xl"
              style={{ left: `${r.left}%`, animation: `oeg-fall ${r.dur}s linear ${r.delay}s infinite backwards` }}
              aria-hidden="true"
            >
              {r.emoji}
            </span>
          ))}
          <span className="absolute left-0 top-0 text-6xl" style={{ animation: "oeg-fly 1.6s ease-in 0.3s backwards" }} aria-hidden="true">🚀</span>

          {/* 속보 기사 */}
          <div className="animate-in slide-in-from-top-12 fill-mode-backwards absolute inset-x-3 top-4 mx-auto max-w-md rounded-2xl border-2 border-foreground/80 bg-white px-4 py-2 text-left shadow-xl delay-200 duration-500">
            <p className="text-[11px] font-black tracking-widest text-rose-600">📰 속보 · 사내 뉴스</p>
            <p className="text-sm font-black leading-snug sm:text-base md:text-lg">김대리, 퇴사 3초 만에 {startup.company} 창업 {startup.emoji}</p>
            <p className="hidden text-xs font-semibold text-muted-foreground sm:block">“{startup.pitch}”로 유니콘 등극 🦄</p>
          </div>

          <div className="absolute inset-x-0 top-28 flex flex-col items-center gap-2 px-4 text-center sm:top-24 md:top-28">
            <p className="animate-in zoom-in-50 whitespace-nowrap text-4xl font-black text-amber-300 duration-500 [text-shadow:0_4px_0_#3b2f4a] sm:text-6xl md:text-8xl">{copy.emoji} {copy.big}</p>
            <p className="animate-in fade-in fill-mode-backwards rounded-full bg-background/90 px-4 py-1 text-base font-bold delay-300 duration-500">{copy.sub}</p>
            <p className="animate-in fade-in slide-in-from-right-8 fill-mode-backwards mt-1 max-w-xs rounded-3xl border-2 border-foreground/80 bg-white px-4 py-2 text-base font-extrabold delay-1000 duration-500">
              팀장: “{copy.boss}”
            </p>
          </div>

          {/* 투자 유치 도장과 대표이사 명함 */}
          <div
            className="absolute bottom-28 right-4 whitespace-pre-line rounded-xl border-4 bg-white/80 border-rose-600 px-3 py-1 text-xl font-black text-rose-600 md:right-10 md:text-3xl"
            style={{ animation: "oeg-stamp 0.45s ease-out 0.9s backwards", transform: "rotate(-12deg)" }}
          >
            {startup.funding}
          </div>
          <div className="animate-in slide-in-from-left-16 fill-mode-backwards absolute bottom-16 left-4 w-44 rounded-lg border-2 border-foreground/80 bg-[#fffaf0] px-3 py-2 text-left shadow-xl delay-700 duration-500 md:left-10 md:w-56">
            <p className="text-[10px] font-bold text-muted-foreground">{startup.emoji} {startup.company}</p>
            <p className="text-lg font-black">대표이사 김대리</p>
            <p className="text-[10px] font-semibold text-muted-foreground">{startup.perk}</p>
          </div>

          <p className="absolute inset-x-0 bottom-5 mx-auto w-fit rounded-full bg-background/80 px-3 py-1 text-sm font-semibold">화면을 누르면 결과로 넘어갑니다</p>
        </div>
      )}
    </div>
  );
}
