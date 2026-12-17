/* 점수 저장과 전체 순위. Supabase의 scores 테이블과 leaderboard 뷰를 쓴다.
   로그인이 없으므로 publishable key만 사용한다(읽기와 추가만 허용된 테이블). */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export interface BoardRow {
  player_name: string;
  best_score: number;
}
export interface BoardView {
  top: (BoardRow & { rank: number })[];
  me: { rank: number; name: string; score: number } | null;
}

export const NAME_MAX = 12;

let client: SupabaseClient | null = null;
function db(): SupabaseClient {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Supabase 환경 변수가 없습니다");
  client = createClient(url, key, { auth: { persistSession: false } });
  return client;
}

/** 앞뒤 공백을 지운 1~12자 이름만 허용한다. 유효하지 않으면 null. */
export function cleanName(raw: string): string | null {
  const v = raw.trim();
  return v.length >= 1 && v.length <= NAME_MAX ? v : null;
}

const NAME_PREFIX = ["칼퇴요정", "탈출러", "예비창업가", "월급루팡", "퇴사각", "도망자"] as const;

/** 아이디를 비워 두면 쓸 이름. "칼퇴요정4821"처럼 접두어와 네 자리 숫자로 만든다. */
export function randomName(rng: () => number = Math.random): string {
  const prefix = NAME_PREFIX[Math.floor(rng() * NAME_PREFIX.length)];
  const num = String(Math.floor(rng() * 10000)).padStart(4, "0");
  return `${prefix}${num}`;
}

/** 순위에 같은 이름(대소문자 무시)이 이미 있는지 확인한다. */
async function nameTaken(name: string): Promise<boolean> {
  const { count, error } = await db()
    .from("leaderboard")
    .select("player_name", { count: "exact", head: true })
    .ilike("player_name", name.replace(/[%_\\]/g, "\\$&"));
  if (error) throw new Error(error.message);
  return (count ?? 0) > 0;
}

/** 기존 순위와 겹치지 않는 새 아이디를 만든다. 서버에 닿지 않으면 확인 없이 만든 이름을 쓴다. */
export async function makeFreshName(rng: () => number = Math.random): Promise<string> {
  let name = randomName(rng);
  try {
    for (let i = 0; i < 5 && (await nameTaken(name)); i++) name = randomName(rng);
  } catch {
    // 확인할 수 없어도 게임은 시작한다. 네 자리 숫자라 겹칠 일은 드물다.
  }
  return name;
}

export async function submitScore(name: string, score: number): Promise<void> {
  const player_name = cleanName(name);
  if (!player_name) throw new Error("이름이 올바르지 않습니다");
  const { error } = await db().from("scores").insert({ player_name, score: Math.max(0, Math.round(score)) });
  if (error) throw new Error(error.message);
}

/** 상위 limit명과, 내가 그 밖이면 내 순위를 함께 돌려준다. */
export async function fetchBoard(myName?: string, limit = 10): Promise<BoardView> {
  const { data, error } = await db()
    .from("leaderboard")
    .select("player_name,best_score")
    .order("best_score", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  const top = (data as BoardRow[]).map((r, i) => ({ ...r, rank: i + 1 }));
  let me: BoardView["me"] = null;
  const mine = myName ? cleanName(myName) : null;
  if (mine && !top.some((r) => r.player_name.toLowerCase() === mine.toLowerCase())) {
    const { data: row } = await db()
      .from("leaderboard")
      .select("player_name,best_score")
      .ilike("player_name", mine.replace(/[%_\\]/g, "\\$&"))
      .maybeSingle();
    if (row) {
      const { count } = await db()
        .from("leaderboard")
        .select("player_name", { count: "exact", head: true })
        .gt("best_score", (row as BoardRow).best_score);
      me = { rank: (count ?? 0) + 1, name: (row as BoardRow).player_name, score: (row as BoardRow).best_score };
    }
  }
  return { top, me };
}
