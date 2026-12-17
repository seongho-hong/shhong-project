-- 퇴근 눈치 게임 점수 저장소
-- 로그인 없이 이름과 점수만 저장하므로 anon 역할에 읽기와 추가만 허용한다.
-- 수정과 삭제는 허용하지 않는다.

create table public.scores (
  id bigint generated always as identity primary key,
  player_name text not null
    check (player_name = btrim(player_name) and char_length(player_name) between 1 and 12),
  score integer not null check (score between 0 and 6000),
  created_at timestamptz not null default now()
);

-- 이름별 최고 점수 집계와 순위 조회를 빠르게 한다.
create index scores_name_score_idx on public.scores (lower(player_name), score desc);
create index scores_score_idx on public.scores (score desc);

alter table public.scores enable row level security;

create policy scores_select_public on public.scores
  for select to anon, authenticated
  using (true);

create policy scores_insert_public on public.scores
  for insert to anon, authenticated
  with check (true);

grant select, insert on public.scores to anon, authenticated;

-- 이름(대소문자 무시)별 최고 점수 하나만 보여 주는 순위 뷰.
-- security_invoker로 호출자의 RLS를 그대로 적용한다.
create view public.leaderboard
  with (security_invoker = true) as
select
  (array_agg(player_name order by score desc, created_at asc))[1] as player_name,
  max(score) as best_score
from public.scores
group by lower(player_name);

grant select on public.leaderboard to anon, authenticated;
