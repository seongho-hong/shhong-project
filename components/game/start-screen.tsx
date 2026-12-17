"use client";

import { useEffect, useState } from "react";

import { LazyShowcase } from "@/components/game/scene-lazy";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NAME_MAX, cleanName, fetchBoard, makeFreshName } from "@/lib/leaderboard";

/* 규칙은 아이콘과 짧은 말 한 줄씩만 보여 준다. 자세한 조작은 플레이 화면 시작 안내가 맡는다. */
const RULES = [
  { icon: "↔️", title: "차선 이동", key: "← →", tone: "from-sky-200 to-sky-50" },
  { icon: "🦘", title: "점프", key: "↑ (Space)", tone: "from-lime-200 to-lime-50" },
  { icon: "🙈", title: "일하는 척", key: "↓ 꾹", tone: "from-rose-200 to-rose-50" },
  { icon: "🧠", title: "AI 기술 습득", key: "+점수", tone: "from-orange-200 to-orange-50" },
  { icon: "🚀", title: "60초 안에 탈출", key: "창업!", tone: "from-violet-200 to-violet-50" },
] as const;

/* 제목 주변을 떠다니는 장식 */
const FLOATERS = [
  { e: "💼", c: "left-[6%] top-[14%]", d: "0s" },
  { e: "💸", c: "right-[8%] top-[12%]", d: "0.6s" },
  { e: "🦄", c: "left-[12%] top-[36%]", d: "1.1s" },
  { e: "🚀", c: "right-[12%] top-[34%]", d: "0.3s" },
  { e: "☕", c: "left-[30%] top-[6%]", d: "1.5s" },
  { e: "📈", c: "right-[28%] top-[5%]", d: "0.9s" },
];

const OUTLINE =
  "[filter:drop-shadow(3px_0_0_#3b2f4a)_drop-shadow(-3px_0_0_#3b2f4a)_drop-shadow(0_3px_0_#3b2f4a)_drop-shadow(0_-3px_0_#3b2f4a)_drop-shadow(0_7px_0_#3b2f4a)]";

export function StartScreen({
  name, onNameChange, onStart, onBoard,
}: { name: string; onNameChange: (v: string) => void; onStart: (name?: string) => void; onBoard: () => void }) {
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [champ, setChamp] = useState<{ name: string; score: number } | null>(null);
  const empty = name.trim().length === 0;
  // 비워 두면 자동으로 아이디를 만들어 주므로, 막는 경우는 너무 긴 아이디뿐이다.
  const valid = empty || cleanName(name) !== null;

  // 현재 1등을 배지로 보여 준다. 불러오지 못하면 배지만 숨긴다.
  useEffect(() => {
    let alive = true;
    fetchBoard(undefined, 1)
      .then((b) => { if (alive && b.top[0]) setChamp({ name: b.top[0].player_name, score: b.top[0].best_score }); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const submit = async () => {
    setTouched(true);
    if (!valid || busy) return;
    if (!empty) { onStart(); return; }
    setBusy(true);
    const fresh = await makeFreshName();
    onNameChange(fresh);
    onStart(fresh);
  };

  return (
    <main className="relative flex h-dvh w-full flex-col overflow-hidden bg-[#cfe7ee]">
      <div className="absolute inset-0" aria-hidden="true"><LazyShowcase /></div>
      {/* 퇴근 시간 노을빛 */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-2/3 bg-gradient-to-b from-orange-300/60 via-pink-200/30 to-transparent" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#3b2f4a]/35 to-transparent" aria-hidden="true" />

      {FLOATERS.map((f) => (
        <span
          key={f.e}
          className={`pointer-events-none absolute text-3xl md:text-5xl ${f.c}`}
          style={{ animation: `oeg-bob 3.2s ease-in-out ${f.d} infinite` }}
          aria-hidden="true"
        >
          {f.e}
        </span>
      ))}

      {/* 제목 */}
      <header className="pointer-events-none relative flex flex-col items-center px-4 pt-8 text-center md:pt-12">
        <p className="rounded-full border-2 border-[#3b2f4a] bg-amber-300 px-3 py-0.5 text-[11px] font-black tracking-[0.3em] text-[#3b2f4a] shadow-[0_3px_0_#3b2f4a]">
          OFFICE ESCAPE RUNNER
        </p>
        <h1 className="mt-2 flex flex-col items-center leading-none" aria-label="김대리의 대탈출">
          <span className={`font-heading text-3xl font-black text-white md:text-5xl ${OUTLINE}`}>김대리의</span>
          <span
            className={`-rotate-2 bg-gradient-to-b from-yellow-200 via-amber-400 to-orange-500 bg-clip-text font-heading text-7xl font-black tracking-tight text-transparent md:text-9xl ${OUTLINE}`}
            style={{ animation: "oeg-pulse 2.4s ease-in-out infinite" }}
          >
            대탈출
          </span>
        </h1>
        <p className="mt-3 rounded-full border-2 border-[#3b2f4a] bg-white px-4 py-1 text-sm font-extrabold text-[#3b2f4a] shadow-[0_3px_0_#3b2f4a] md:text-base">
          팀장 몰래 회사를 탈출하면 <span className="text-orange-600">창업 성공!</span> 🚪✨
        </p>
        {champ && (
          <p className="mt-2 rounded-full bg-[#3b2f4a]/85 px-3 py-1 text-xs font-bold text-amber-200 md:text-sm">
            👑 현재 1등 <span className="text-white">{champ.name}</span> · {champ.score.toLocaleString("ko-KR")}점
          </p>
        )}
      </header>

      <div className="flex-1" />

      {/* 규칙 아이콘 줄 */}
      <section aria-label="규칙" className="relative flex justify-center gap-1.5 px-3 pb-3 md:gap-2.5">
        {RULES.map((r, i) => (
          <div
            key={r.title}
            className={`flex w-[4.2rem] flex-col items-center rounded-2xl border-2 border-[#3b2f4a] bg-gradient-to-b ${r.tone} px-1 py-1.5 text-center shadow-[0_4px_0_#3b2f4a] md:w-24`}
            style={{ animation: `oeg-bob 3s ease-in-out ${i * 0.2}s infinite` }}
          >
            <span className="text-2xl md:text-3xl" aria-hidden="true">{r.icon}</span>
            <span className="text-[10px] font-extrabold leading-tight text-[#3b2f4a] md:text-xs">{r.title}</span>
            <span className="text-[10px] font-bold text-[#3b2f4a]/60 md:text-xs">{r.key}</span>
          </div>
        ))}
      </section>

      {/* 아이디, 시작, 순위 */}
      <form
        className="relative mx-auto mb-5 flex w-full max-w-md flex-col gap-2 px-4"
        onSubmit={(e) => { e.preventDefault(); void submit(); }}
      >
        <div className="flex gap-2 rounded-2xl border-2 border-[#3b2f4a] bg-white p-2 shadow-[0_5px_0_#3b2f4a]">
          <label className="sr-only" htmlFor="player-name">아이디</label>
          <Input
            id="player-name"
            className="h-12 flex-1 text-base"
            value={name}
            maxLength={NAME_MAX + 4}
            placeholder="아이디를 입력하세요 (비우면 자동 생성)"
            autoComplete="off"
            aria-invalid={touched && !valid}
            onChange={(e) => onNameChange(e.target.value)}
            onBlur={() => setTouched(true)}
          />
          <Button
            type="submit"
            size="lg"
            className="h-12 border-2 border-[#3b2f4a] bg-gradient-to-b from-amber-300 to-orange-500 px-5 text-base font-black text-[#3b2f4a] shadow-[0_3px_0_#3b2f4a] hover:from-amber-200 hover:to-orange-400"
            disabled={!valid || busy}
          >
            <span aria-hidden="true">🚪</span>탈출 시작
          </Button>
        </div>
        {touched && !valid && (
          <p role="alert" className="rounded-full bg-background/90 px-3 py-0.5 text-center text-sm font-semibold text-destructive">
            아이디는 {NAME_MAX}자까지 쓸 수 있습니다.
          </p>
        )}
        <Button
          type="button"
          size="lg"
          className="h-11 border-2 border-[#3b2f4a] bg-[#3b2f4a] text-base font-extrabold text-amber-200 shadow-[0_4px_0_#1e1726] hover:bg-[#4a3b5c]"
          onClick={onBoard}
        >
          <span aria-hidden="true">🏆</span>전체 순위 보기
        </Button>
      </form>
    </main>
  );
}
