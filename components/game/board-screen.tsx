"use client";

/* 시작 화면에서 들어가는 전체 순위 화면. 한 화면에 상위 10명을 보여 준다. */
import { useEffect, useState } from "react";

import { Board, type BoardState } from "@/components/game/board";
import { Button } from "@/components/ui/button";
import { cleanName, fetchBoard } from "@/lib/leaderboard";

const LIMIT = 10;

export function BoardScreen({ name, onBack }: { name: string; onBack: () => void }) {
  const [board, setBoard] = useState<BoardState>({ status: "loading" });
  const [tries, setTries] = useState(0);
  const mine = cleanName(name) ?? undefined;

  useEffect(() => {
    let alive = true;
    fetchBoard(mine, LIMIT)
      .then((b) => alive && setBoard({ status: "ready", board: b }))
      .catch(() => alive && setBoard({ status: "error" }));
    return () => { alive = false; };
  }, [tries, mine]);

  const retry = () => { setBoard({ status: "loading" }); setTries((n) => n + 1); };

  return (
    <main className="flex h-dvh w-full flex-col items-center overflow-hidden bg-[#cfe7ee] px-4 py-4">
      <div className="flex w-full max-w-md flex-1 flex-col justify-center gap-3 overflow-hidden">
        <h1 className="text-center font-heading text-3xl font-black [text-shadow:0_3px_0_#fff]">🏆 탈출 순위</h1>
        <section className="min-h-0 overflow-y-auto rounded-3xl border-2 border-foreground/80 bg-background px-3 py-2 shadow-lg">
          <Board state={board} myName={mine} limit={LIMIT} onRetry={retry} />
        </section>
        <Button size="lg" className="h-12 text-base font-extrabold" onClick={onBack}>탈출하러 가기</Button>
      </div>
    </main>
  );
}
