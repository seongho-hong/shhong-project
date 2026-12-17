"use client";

import { useCallback, useEffect, useState } from "react";

import { Board, type BoardState } from "@/components/game/board";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { titleOf, type Result } from "@/lib/game/engine";
import { fetchBoard, submitScore } from "@/lib/leaderboard";

const fmt = (n: number) => n.toLocaleString("ko-KR");

type Save = "saving" | "saved" | "failed";

export function ResultScreen({
  name, result, onAgain, onRename,
}: { name: string; result: Result; onAgain: () => void; onRename: () => void }) {
  const [save, setSave] = useState<Save>("saving");
  const [board, setBoard] = useState<BoardState>({ status: "loading" });
  
  // 점수 저장 → 순위 조회. 실패해도 게임 결과는 그대로 보여 준다.
  const run = useCallback(async (alreadySaved: boolean) => {
    try {
      if (!alreadySaved) await submitScore(name, result.score);
      setSave("saved");
      setBoard({ status: "ready", board: await fetchBoard(name, 10) });
    } catch {
      setSave((s) => (s === "saved" ? s : "failed"));
      setBoard({ status: "error" });
    }
  }, [name, result.score]);

  // 마운트 때 한 번 저장하고 순위를 불러온다. 상태 갱신은 await 이후에만 일어난다.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void run(false); }, [run]);
  const retry = (alreadySaved: boolean) => {
    if (!alreadySaved) setSave("saving");
    setBoard({ status: "loading" });
    void run(alreadySaved);
  };

  const ranked = board.status === "ready" ? board.board : null;
  const myRow = ranked?.top.find((r) => r.player_name.toLowerCase() === name.toLowerCase());
  const myRank = myRow?.rank ?? ranked?.me?.rank;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 py-8">
      <Card>
        <CardHeader className="items-center text-center">
          <CardDescription>{name}님의 오늘 퇴근 기록</CardDescription>
          <CardTitle className="font-heading text-3xl">{titleOf(result)}</CardTitle>
          <p className="font-heading text-6xl font-extrabold tabular-nums text-primary" aria-label="점수">{fmt(result.score)}점</p>
          {myRank && <p className="text-lg font-bold">지금 {myRank}위</p>}
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm md:grid-cols-4">
            <div><dt className="text-muted-foreground">{result.left >= 0 ? "남은 시간" : "야근"}</dt><dd className="font-semibold">{Math.abs(result.left).toFixed(1)}초</dd></div>
            <div><dt className="text-muted-foreground">벌칙 시간</dt><dd className="font-semibold">+{result.penalty}초</dd></div>
            <div><dt className="text-muted-foreground">보너스</dt><dd className="font-semibold">+{fmt(result.bonus)}</dd></div>
            <div><dt className="text-muted-foreground">걸림 · 부딪힘</dt><dd className="font-semibold">{result.hits} · {result.bumps}</dd></div>
          </dl>
        </CardContent>
      </Card>

      {save === "failed" && (
        <Alert variant="destructive">
          <AlertTitle>점수를 저장하지 못했습니다</AlertTitle>
          <AlertDescription>
            <p>순위 서버에 연결할 수 없었습니다. 게임 결과는 그대로입니다.</p>
            <Button className="mt-3" size="sm" variant="outline" onClick={() => retry(false)}>다시 시도</Button>
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">전체 순위</CardTitle>
          <CardDescription>같은 이름은 최고 점수 하나만 보입니다.</CardDescription>
        </CardHeader>
        <CardContent>
          {save === "failed"
            ? <p className="text-sm text-muted-foreground">저장이 끝나면 순위가 여기에 나타납니다.</p>
            : <Board state={board} myName={name} onRetry={() => retry(save === "saved")} />}
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button size="lg" className="flex-1" onClick={onAgain}>다시 하기</Button>
        <Button size="lg" variant="outline" className="flex-1" onClick={onRename}>이름 바꾸기</Button>
      </div>
    </main>
  );
}
