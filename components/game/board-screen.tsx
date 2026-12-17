"use client";

/* 시작 화면에서 들어가는 전체 순위 화면. 이름 입력이나 플레이 없이 순위만 본다. */
import { useEffect, useState } from "react";

import { Board, type BoardState } from "@/components/game/board";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cleanName, fetchBoard } from "@/lib/leaderboard";

const LIMIT = 20;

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
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 py-6 md:py-10">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">🏆 전체 탈출 순위</CardTitle>
          <CardDescription>이름별 최고 점수 상위 {LIMIT}명입니다.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Board state={board} myName={mine} limit={LIMIT} onRetry={retry} />
          <Button size="lg" onClick={onBack}>탈출하러 가기</Button>
        </CardContent>
      </Card>
    </main>
  );
}
