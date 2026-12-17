"use client";

import { useState } from "react";

import { LazyShowcase } from "@/components/game/scene-lazy";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NAME_MAX, cleanName, makeFreshName } from "@/lib/leaderboard";

/* 규칙은 아이콘과 짧은 말 한 줄씩만 보여 준다. 자세한 조작은 플레이 화면 시작 안내가 맡는다. */
const RULES = [
  { icon: "↔️", title: "차선 이동", key: "← →" },
  { icon: "🦘", title: "점프", key: "↑ (Space)" },
  { icon: "🙈", title: "일하는 척", key: "↓ 꾹" },
  { icon: "🧠", title: "AI 기술 습득", key: "+점수" },
  { icon: "🚀", title: "60초 안에 탈출", key: "창업!" },
] as const;

export function StartScreen({
  name, onNameChange, onStart, onBoard,
}: { name: string; onNameChange: (v: string) => void; onStart: (name?: string) => void; onBoard: () => void }) {
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const empty = name.trim().length === 0;
  // 비워 두면 자동으로 아이디를 만들어 주므로, 막는 경우는 너무 긴 아이디뿐이다.
  const valid = empty || cleanName(name) !== null;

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

      <Button variant="secondary" size="sm" className="absolute right-3 top-3 z-10 shadow-md" onClick={onBoard}>
        🏆 전체 순위
      </Button>

      {/* 제목 */}
      <header className="pointer-events-none relative flex flex-col items-center gap-1 px-4 pt-10 text-center md:pt-14">
        <p className="rounded-full bg-background/80 px-3 py-0.5 text-xs font-bold tracking-widest text-muted-foreground">OFFICE ESCAPE</p>
        <h1 className="font-heading text-5xl font-black tracking-tight text-foreground [text-shadow:0_4px_0_#fff] md:text-7xl">김대리의 대탈출</h1>
        <p className="rounded-full bg-background/80 px-3 py-1 text-sm font-bold md:text-base">팀장 몰래 탈출하면 창업 성공!</p>
      </header>

      <div className="flex-1" />

      {/* 규칙 아이콘 줄 */}
      <section aria-label="규칙" className="relative flex justify-center gap-2 px-3 pb-3">
        {RULES.map((r) => (
          <div key={r.title} className="flex w-16 flex-col items-center rounded-2xl border-2 border-foreground/80 bg-background/90 px-1 py-1.5 text-center shadow-md md:w-24">
            <span className="text-2xl md:text-3xl" aria-hidden="true">{r.icon}</span>
            <span className="text-[10px] font-extrabold leading-tight md:text-xs">{r.title}</span>
            <span className="text-[10px] font-semibold text-muted-foreground md:text-xs">{r.key}</span>
          </div>
        ))}
      </section>

      {/* 이름과 시작 */}
      <form
        className="relative mx-auto mb-5 flex w-full max-w-md flex-col gap-1.5 px-4"
        onSubmit={(e) => { e.preventDefault(); void submit(); }}
      >
        <div className="flex gap-2 rounded-2xl border-2 border-foreground/80 bg-background/95 p-2 shadow-lg">
          <label className="sr-only" htmlFor="player-name">아이디</label>
          <Input
            id="player-name"
            className="h-11 flex-1 text-base"
            value={name}
            maxLength={NAME_MAX + 4}
            placeholder="아이디를 입력하세요 (비우면 자동 생성)"
            autoComplete="off"
            aria-invalid={touched && !valid}
            onChange={(e) => onNameChange(e.target.value)}
            onBlur={() => setTouched(true)}
          />
          <Button type="submit" size="lg" className="h-11 px-5 text-base font-extrabold" disabled={!valid || busy}>탈출 시작</Button>
        </div>
        {touched && !valid && (
          <p role="alert" className="rounded-full bg-background/90 px-3 py-0.5 text-center text-sm font-semibold text-destructive">
            아이디는 {NAME_MAX}자까지 쓸 수 있습니다.
          </p>
        )}
      </form>
    </main>
  );
}
