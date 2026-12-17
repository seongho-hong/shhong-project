-- 보너스(클립, 월급봉투, 근접 회피)가 더해져 점수가 6000을 넘을 수 있으므로 상한을 올린다.
alter table public.scores drop constraint scores_score_check;
alter table public.scores add constraint scores_score_check check (score between 0 and 20000);
