"use client";

import { useCallback, useEffect, useState } from "react";

import { Board, type BoardState } from "@/components/game/board";
import { Button } from "@/components/ui/button";
import { titleOf, type Result } from "@/lib/game/engine";
import { STARTUPS, shareText, type Startup } from "@/lib/game/startup";
import { fetchBoard, submitScore } from "@/lib/leaderboard";

const fmt = (n: number) => n.toLocaleString("ko-KR");

type Save = "saving" | "saved" | "failed";

export function ResultScreen({
  name, result, startup = STARTUPS[0], onAgain, onRename,
}: { name: string; result: Result; startup?: Startup; onAgain: () => void; onRename: () => void }) {
  const [save, setSave] = useState<Save>("saving");
  const [board, setBoard] = useState<BoardState>({ status: "loading" });
  const [shared, setShared] = useState<"idle" | "copied" | "failed">("idle");

  // 점수 저장 → 순위 조회. 실패해도 게임 결과는 그대로 보여 준다.
  const run = useCallback(async (alreadySaved: boolean) => {
    try {
      if (!alreadySaved) await submitScore(name, result.score);
      setSave("saved");
      setBoard({ status: "ready", board: await fetchBoard(name, 5) });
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

  // 공유: 휴대폰은 시스템 공유 창, 그 밖에는 클립보드 복사
  const share = async () => {
    const text = shareText({ name, score: result.score, title: titleOf(result), rank: myRank, startup, url: location.origin });
    try {
      if (typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setShared("copied");
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") setShared("failed");
    }
  };

  const stats = [
    { icon: "⏱️", label: result.left >= 0 ? "남은 시간" : "야근", value: `${Math.abs(result.left).toFixed(1)}초` },
    { icon: "🚨", label: "벌칙", value: `+${result.penalty}초` },
    { icon: "🧠", label: "보너스", value: `+${fmt(result.bonus)}` },
    { icon: "💥", label: "걸림·부딪힘", value: `${result.hits}·${result.bumps}` },
  ];

  return (
    <main className="flex h-dvh w-full flex-col items-center overflow-hidden bg-[#cfe7ee] px-4 py-4">
      <div className="flex w-full max-w-md flex-1 flex-col justify-center gap-3 overflow-hidden">
        {/* 성적 */}
        <section className="flex flex-col items-center rounded-3xl border-2 border-foreground/80 bg-background px-4 py-3 text-center shadow-lg">
          <p className="text-xs font-semibold text-muted-foreground">{name}님의 창업 성적표</p>
          <h1 className="font-heading text-2xl font-black">{titleOf(result)}</h1>
          <p className="font-heading text-5xl font-black tabular-nums text-primary" aria-label="점수">{fmt(result.score)}점</p>
          {myRank && <p className="mt-0.5 rounded-full bg-amber-300 px-3 py-0.5 text-sm font-extrabold">지금 {myRank}위</p>}
          <p className="mt-2 w-full rounded-xl border-2 border-dashed border-foreground/40 bg-[#fffaf0] px-2 py-1.5 text-sm">
            <span className="font-black">{startup.emoji} {startup.company}</span> 창업
            <span className="block text-xs text-muted-foreground">{startup.pitch}</span>
          </p>
          <dl className="mt-2 grid w-full grid-cols-4 gap-1.5">
            {stats.map((s) => (
              <div key={s.label} className="rounded-xl bg-muted px-1 py-1">
                <dt className="text-[10px] font-semibold text-muted-foreground"><span aria-hidden="true">{s.icon} </span>{s.label}</dt>
                <dd className="text-sm font-extrabold tabular-nums">{s.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* 순위 */}
        <section aria-label="전체 순위" className="min-h-0 overflow-y-auto rounded-3xl border-2 border-foreground/80 bg-background px-3 py-2 shadow-lg">
          <p className="pb-1 text-center text-sm font-extrabold">🏆 탈출 순위 TOP 5</p>
          {save === "failed" ? (
            <div role="alert" className="flex flex-col items-center gap-2 py-4 text-center">
              <p className="text-sm font-bold text-destructive">점수를 저장하지 못했습니다</p>
              <Button size="sm" variant="outline" onClick={() => retry(false)}>다시 시도</Button>
            </div>
          ) : (
            <Board state={board} myName={name} limit={5} onRetry={() => retry(save === "saved")} />
          )}
        </section>

        <Button
          size="lg"
          className="h-12 border-2 border-foreground/80 bg-gradient-to-r from-amber-400 to-orange-500 text-base font-extrabold text-white hover:from-amber-500 hover:to-orange-600"
          onClick={() => void share()}
        >
          <span aria-hidden="true">📣</span> 친구에게 자랑하기
        </Button>
        {shared !== "idle" && (
          <p role="status" className="-mt-1 text-center text-sm font-bold">
            {shared === "copied" ? "공유 문구를 복사했습니다. 메신저에 붙여 넣어 보세요!" : "복사하지 못했습니다. 다시 눌러 주세요."}
          </p>
        )}

        <div className="flex gap-2">
          <Button size="lg" className="h-12 flex-1 text-base font-extrabold" onClick={onAgain}>다시 하기</Button>
          <Button size="lg" variant="outline" className="h-12 flex-1 border-2 border-foreground/80 bg-background text-base" onClick={onRename}>아이디 바꾸기</Button>
        </div>
      </div>
    </main>
  );
}
