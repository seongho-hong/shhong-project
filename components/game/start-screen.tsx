"use client";

import { useEffect, useState } from "react";

import { Board, type BoardState } from "@/components/game/board";
import { LazyShowcase } from "@/components/game/scene-lazy";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NAME_MAX, cleanName, fetchBoard } from "@/lib/leaderboard";

const RULES = [
  { icon: "↔️", title: "차선 이동", body: "← → 키(휴대폰은 좌우 스와이프)로 3개 차선을 옮겨 장애물을 피합니다." },
  { icon: "🦘", title: "점프", body: "Space(휴대폰은 화면 탭)로 코드제로 같은 낮은 가전을 뛰어넘습니다. TV와 냉장고는 피해야 합니다." },
  { icon: "🙈", title: "일하는 척", body: "팀장이 돌아보면 ↓ 키(휴대폰은 아래 버튼)를 누르고 있어야 합니다." },
  { icon: "🧠", title: "AI 기술 습득", body: "Claude 스킬, MCP, GPU를 주우면 점수가 오릅니다. 연속으로 먹으면 콤보입니다." },
  { icon: "🚀", title: "60초 안에 탈출", body: "걸려도 시간만 늘어납니다. 늦더라도 문을 열고 창업에 성공할 수 있습니다." },
] as const;

export function StartScreen({
  name, onNameChange, onStart, onBoard,
}: { name: string; onNameChange: (v: string) => void; onStart: () => void; onBoard: () => void }) {
  const [touched, setTouched] = useState(false);
  const [board, setBoard] = useState<BoardState>({ status: "loading" });
  const [tries, setTries] = useState(0);
  const valid = cleanName(name) !== null;

  useEffect(() => {
    let alive = true;
    fetchBoard(undefined, 5)
      .then((b) => alive && setBoard({ status: "ready", board: b }))
      .catch(() => alive && setBoard({ status: "error" }));
    return () => { alive = false; };
  }, [tries]);

  const retry = () => { setBoard({ status: "loading" }); setTries((n) => n + 1); };

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6 md:py-10">
      <section className="relative overflow-hidden rounded-3xl border bg-card shadow-sm">
        <div className="h-64 w-full md:h-96" aria-hidden="true"><LazyShowcase /></div>
        <Button variant="secondary" size="sm" className="absolute right-3 top-3 z-10 shadow-sm" onClick={onBoard}>
          🏆 전체 순위
        </Button>
        <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center gap-1 px-4 pt-5 text-center">
          <p className="rounded-full bg-background/80 px-3 py-1 text-xs font-semibold tracking-widest text-muted-foreground">OFFICE ESCAPE</p>
          <h1 className="font-heading text-4xl font-extrabold tracking-tight text-foreground [text-shadow:0_3px_0_#fff] md:text-6xl">김대리의 대탈출</h1>
          <p className="rounded-full bg-background/80 px-3 py-1 text-sm font-medium md:text-base">팀장 몰래 회사를 탈출해 창업에 성공하세요</p>
        </div>
      </section>

      <section aria-label="규칙" className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {RULES.map((r) => (
          <Card key={r.title} size="sm">
            <CardHeader>
              <div className="text-3xl" aria-hidden="true">{r.icon}</div>
              <CardTitle>{r.title}</CardTitle>
              <CardDescription>{r.body}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">이름을 정하고 사직서 쾅</CardTitle>
            <CardDescription>순위에 보여 줄 이름입니다. 1자에서 {NAME_MAX}자까지 쓸 수 있습니다.</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              className="flex flex-col gap-3"
              onSubmit={(e) => { e.preventDefault(); setTouched(true); if (valid) onStart(); }}
            >
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                이름
                <Input
                  value={name}
                  maxLength={NAME_MAX + 4}
                  placeholder="예: 김대리"
                  autoComplete="off"
                  aria-invalid={touched && !valid}
                  onChange={(e) => onNameChange(e.target.value)}
                  onBlur={() => setTouched(true)}
                />
              </label>
              {touched && !valid && (
                <p role="alert" className="text-sm text-destructive">
                  {name.trim().length === 0 ? "이름을 입력해 주세요." : `이름은 ${NAME_MAX}자까지 쓸 수 있습니다.`}
                </p>
              )}
              <Button type="submit" size="lg" disabled={!valid}>탈출 시작</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">오늘의 탈출 순위</CardTitle>
            <CardDescription>가장 먼저, 가장 아슬아슬하게 회사를 탈출한 사람들입니다.</CardDescription>
          </CardHeader>
          <CardContent>
            <Board state={board} limit={5} onRetry={retry} />
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
