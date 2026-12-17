"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { LazyGameScene } from "@/components/game/scene-lazy";
import { sound } from "@/lib/game/audio";
import {
  TUNE, begin, createGame, jump, moveLane, remaining,
  type GameEvent, type GameState, type Input, type Result,
} from "@/lib/game/engine";

interface Hud {
  left: number; overtime: boolean; bonus: number; combo: number; hits: number; bumps: number;
  mode: GameState["mode"]; phase: GameState["phase"]; progress: number; boost: boolean; hiding: boolean; line: string; fake: boolean;
}
interface Pop { id: number; text: string; tone: "good" | "bad" | "info" }

const TONE = { good: "text-emerald-200", bad: "text-rose-200", info: "text-sky-100" } as const;
const FINALE_MS = 3400;

function finaleCopy(r: Result) {
  if (r.left < 0) return { big: "창업 성공!", sub: "야근 끝에 겨우 문을 열고 나왔습니다", boss: "…어디 가요? 내일 출근은요?", emoji: "🌙" };
  if (r.hits === 0) return { big: "창업 대성공!!", sub: "눈치 한 번 안 보이고 회사를 탈출했습니다", boss: "어? 언제 나갔지?! 사직서는?!", emoji: "🏆" };
  return { big: "창업 성공!!", sub: "아슬아슬하게 회사 문을 열고 나왔습니다", boss: "…잠깐, 거기 서요!", emoji: "🎉" };
}

export function PlayScreen({
  onResult, onExit,
}: { onResult: (r: Result) => void; onExit: () => void }) {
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
        mode: g.mode, phase: g.phase, progress: Math.min(1, g.p / (TUNE.LENGTH - 2)), boost: g.boostT > 0, hiding: g.hiding,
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
          className={`pointer-events-none absolute right-3 top-20 flex w-24 flex-col items-center rounded-xl border-2 px-2 py-1.5 shadow-lg transition-colors md:right-4 md:top-24 md:w-28 ${
            danger ? "border-rose-600 bg-rose-100" : hud?.phase === "warn" ? "border-amber-500 bg-amber-100" : "border-foreground/80 bg-background/90"
          }`}
          role="status"
          aria-label="팀장 캠"
        >
          <p className="text-[10px] font-bold tracking-wider text-muted-foreground">● 팀장 캠</p>
          <p className={`text-4xl leading-none ${hud?.phase === "warn" ? "animate-bounce" : ""}`} aria-hidden="true">
            {danger ? "👀" : hud?.phase === "warn" ? "❗" : "💻"}
          </p>
          <p className="mt-1 text-xs font-extrabold">
            {danger ? "보는 중!" : hud?.phase === "warn" ? "돌아본다!" : "일하는 중"}
          </p>
        </div>
      )}

      {/* 상태 배너와 팝업 */}
      {phaseBanner && (
        <div className="pointer-events-none absolute inset-x-0 top-24 flex justify-center px-4">
          <p className={`rounded-full px-5 py-2 text-lg font-extrabold text-white shadow-lg ${phaseBanner.cls}`}>{phaseBanner.text}</p>
        </div>
      )}
      {hud?.mode === "caught" && hud.line && (
        <p className="pointer-events-none absolute inset-x-0 top-40 mx-auto w-fit max-w-[90%] rounded-2xl border-2 border-foreground/80 bg-white px-4 py-2 text-center text-lg font-extrabold">
          팀장: “{hud.line}”
        </p>
      )}
      <div className="pointer-events-none absolute inset-x-0 top-1/3 flex flex-col items-center gap-1">
        {pops.map((p) => (
          <p key={p.id} className={`animate-in fade-in slide-in-from-bottom-4 text-2xl font-extrabold [text-shadow:0_2px_0_#3b2f4a] ${TONE[p.tone]}`}>{p.text}</p>
        ))}
      </div>

      {/* 시작 전 안내 */}
      {!started && (
        <div className="pointer-events-none absolute inset-x-0 top-1/2 flex flex-col items-center gap-2 px-4 text-center">
          <p className="rounded-2xl bg-background/90 px-4 py-3 text-lg font-extrabold">← → 이동 · Space 점프<br />팀장이 돌아보면 ↓ 누르고 일하는 척!</p>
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

      {/* 퇴근 연출 */}
      {finale && copy && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-4 text-center">
          <p className="animate-in zoom-in-50 text-6xl font-black text-amber-300 duration-500 [text-shadow:0_4px_0_#3b2f4a] md:text-8xl">{copy.emoji} {copy.big}</p>
          <p className="animate-in fade-in rounded-full bg-background/90 px-4 py-1 text-base font-bold delay-300 duration-500">{copy.sub}</p>
          <p className="animate-in fade-in slide-in-from-right-8 mt-6 max-w-xs rounded-3xl border-2 border-foreground/80 bg-white px-5 py-3 text-lg font-extrabold delay-700 duration-500">
            팀장: “{copy.boss}”
          </p>
          <p className="absolute bottom-6 rounded-full bg-background/80 px-3 py-1 text-sm font-semibold">화면을 누르면 결과로 넘어갑니다</p>
        </div>
      )}
    </div>
  );
}
