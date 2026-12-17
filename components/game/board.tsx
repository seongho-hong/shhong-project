"use client";

/* 전체 순위 표. 시작 화면의 미리보기와 결과 화면이 같은 표를 쓴다. */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { BoardView } from "@/lib/leaderboard";

export type BoardState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; board: BoardView };

const fmt = (n: number) => n.toLocaleString("ko-KR");

export function Board({
  state, myName, limit = 10, onRetry,
}: { state: BoardState; myName?: string; limit?: number; onRetry: () => void }) {
  if (state.status === "loading") {
    return (
      <div className="flex flex-col gap-2" aria-busy="true" aria-label="순위 불러오는 중">
        {Array.from({ length: Math.min(limit, 5) }, (_, i) => <Skeleton key={i} className="h-8 w-full" />)}
      </div>
    );
  }
  if (state.status === "error") {
    return (
      <Alert variant="destructive">
        <AlertTitle>순위를 불러오지 못했습니다</AlertTitle>
        <AlertDescription>
          <p>게임은 그대로 즐길 수 있습니다. 잠시 뒤에 다시 시도해 주세요.</p>
          <Button className="mt-3" size="sm" variant="outline" onClick={onRetry}>다시 시도</Button>
        </AlertDescription>
      </Alert>
    );
  }
  const { top, me } = state.board;
  if (top.length === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">아직 기록이 없습니다. 첫 번째 창업가가 되어 보세요.</p>;
  }
  const mine = myName?.toLowerCase();
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-14">순위</TableHead>
          <TableHead>이름</TableHead>
          <TableHead className="text-right">점수</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {top.slice(0, limit).map((r) => (
          <TableRow key={r.rank} className={mine === r.player_name.toLowerCase() ? "bg-primary/10 font-semibold" : undefined}>
            <TableCell>{r.rank}</TableCell>
            <TableCell className="max-w-40 truncate">{r.player_name}</TableCell>
            <TableCell className="text-right tabular-nums">{fmt(r.best_score)}</TableCell>
          </TableRow>
        ))}
        {me && (
          <TableRow className="bg-primary/10 font-semibold">
            <TableCell>{me.rank}</TableCell>
            <TableCell className="max-w-40 truncate">{me.name} (나)</TableCell>
            <TableCell className="text-right tabular-nums">{fmt(me.score)}</TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}
