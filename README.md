# 김대리의 대탈출

[![Play](https://img.shields.io/badge/▶_지금_플레이-shhong--project--mkf6.vercel.app-f97316)](https://shhong-project-mkf6.vercel.app)
[![Claude Hunt](https://img.shields.io/badge/Claude_Hunt-강의-000000)](https://www.claude-hunt.com)

> 팀장 몰래 회사를 탈출하면 창업 성공!
> LG전자 가전이 늘어선 3D 사무실 복도를 달려, 팀장이 돌아볼 때는 일하는 척하고, 출구 문을 열고 나가 창업하는 웹 러너 게임입니다.

**▶ 플레이: https://shhong-project-mkf6.vercel.app**

![시작 화면](docs/images/start.png)

| 플레이 | 창업 성공 |
|---|---|
| ![플레이 화면](docs/images/play.png) | ![창업 성공 연출](docs/images/finale.png) |

## 어떻게 하나요

아이디를 입력하고(비워 두면 `칼퇴요정4821`처럼 자동으로 만들어 줍니다) **탈출 시작**을 누르면 캐릭터가 자동으로 달립니다.

| 동작 | 키보드 | 휴대폰 |
|---|---|---|
| 차선 이동 | `←` `→` (또는 `A` `D`) | 좌우 스와이프 |
| 점프 | `↑` (또는 `Space`, `W`) | 화면 탭 |
| 일하는 척 | `↓` 누르고 있기 (또는 `S`) | 아래 버튼 꾹 누르기 |

## 규칙

- **팀장:** 출구 옆 책상에 앉아 있습니다. 등을 돌리고 있다가 "끼익" 소리와 함께 돌아보려 하고(노란 경고), 실제로 돌아보면(붉은 경고) 일하는 척을 하고 있어야 합니다. 걸리면 제자리에서 1초 멈추고 **+3초 벌칙**이 붙습니다. 가끔 돌아보는 척만 하는 낚시도 있습니다. 화면 위 가운데 **팀장 캠**으로 팀장이 지금 어디를 보는지 확인할 수 있습니다.
- **선배:** 사원, 선임, 책임, 팀장, 실장, 담당 순으로 복도 옆 문에서 나와 붙잡습니다. 닿으면 **+1초 벌칙**입니다.
- **LG전자 가전:** 코드제로와 스탠바이미는 점프로 넘고, 올레드 TV, 디오스 냉장고, 워시타워, 스타일러는 차선을 바꿔 피합니다.
- **AI 기술 아이템:** Claude, MCP, RAG, Agent 같은 스킬 카드는 연속으로 먹을수록 콤보 점수가 오르고, GPU는 +300점, Claude Code는 2초 동안 1.5배 속도로 가전과 선배를 뚫고 지나갑니다.
- **탈출:** 복도 끝을 지나 출구 문 바로 앞까지 가면 창업 성공입니다. 60초는 기준 시간일 뿐이라 넘겨도 실패하지 않고 "야근 +N초"로 이어지므로, 누구나 끝까지 완주할 수 있습니다.

**점수** = 남은 시간 × 100 + 보너스(아이템, 아슬아슬하게 숨기). 결과 화면에서 칭호(🏆 전설의 창업가, 👀 눈치 9단 창업가, 🌙 야근하다 창업한 사람 등)와 전체 순위를 보여 줍니다. 순위는 아이디별 최고 점수 하나만 남습니다.

## 기술 스택

Next.js 16 (App Router, Turbopack) · React 19 · three.js + React Three Fiber · Tailwind CSS 4 · shadcn/ui · Supabase · Bun · Vitest · Playwright · Vercel

- 3D 그래픽은 외부 에셋 없이 three.js 기본 도형과 툰 셰이딩, 만화풍 외곽선으로 그렸습니다.
- 효과음과 배경음은 음원 파일 없이 Web Audio로 합성합니다.
- 게임 규칙은 화면과 분리된 순수 로직(`lib/game/engine.ts`)이라 단위 테스트로 고정되어 있습니다.

## 로컬에서 실행하기

```bash
bun install
bun dev
```

[http://localhost:3000](http://localhost:3000)에서 확인합니다. 점수 저장과 순위에는 Supabase 연결 정보가 필요합니다. 프로젝트 루트의 `.env.local`에 아래 두 값을 넣습니다(값은 Supabase 대시보드의 Project URL과 publishable key). 연결 정보가 없어도 게임은 끝까지 할 수 있고, 저장과 순위 자리에 오류 안내만 나옵니다.

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

점수 테이블(`public.scores`)과 순위 뷰(`public.leaderboard`)는 `supabase/migrations/`에 있고, Supabase CLI로 적용합니다. 로그인이 없으므로 publishable key로 점수 추가와 조회만 허용하도록 RLS를 걸어 두었습니다.

## 프로젝트 구조

| 경로 | 내용 |
|---|---|
| `lib/game/engine.ts` | 게임 규칙(팀장, 선배, 가전, 아이템, 벌칙, 점수, 칭호) |
| `lib/game/audio.ts` | Web Audio 효과음과 배경음 |
| `lib/leaderboard.ts` | 점수 저장, 순위 조회, 아이디 자동 생성 |
| `components/game/scene.tsx` | 3D 장면(복도, 캐릭터, 팀장, 가전, 파티클, 시작 화면 장면, 팀장 캠) |
| `components/game/*-screen.tsx` | 시작, 플레이(HUD와 창업 연출), 결과, 순위 화면 |
| `docs/specs/office-escape-game/spec.md` | 제품 스펙과 인수 기준 |
| `PRODUCT.md` | 제품 정의 |

## 스크립트

| 명령어 | 설명 |
|---|---|
| `bun dev` | 개발 서버 실행 |
| `bun run build` | 프로덕션 빌드 |
| `bun start` | 프로덕션 서버 실행 |
| `bun run lint` | ESLint 실행 |
| `bun run typecheck` | `tsc --noEmit` 타입 검사 |
| `bun run test` | Vitest 단위/컴포넌트 테스트 1회 실행 |
| `bun run test:watch` | Vitest watch 모드 |
| `bun run test:e2e` | Playwright E2E 테스트 실행 |

## 테스트

- **단위·컴포넌트:** Vitest + Testing Library. 게임 규칙(`lib/game/engine.test.ts`)과 화면 흐름(`components/game/game.test.tsx`)을 검증합니다. 3D 장면은 WebGL이 필요하므로 컴포넌트 테스트에서는 자리 표시자로 바꿉니다.
- **E2E:** Playwright. 설정은 `playwright.config.ts`, 테스트는 `e2e/*.spec.ts`에 둡니다. `webServer`가 `bun run dev`를 자동으로 띄웁니다. E2E용 Chromium은 `bun install`의 `postinstall`이 함께 내려받고, 실패하면 `bunx playwright install chromium`으로 직접 받습니다.
- **런타임 검증(에이전트용):** [agent-browser](https://github.com/vercel-labs/agent-browser). 에이전트가 `next-dev-loop` 스킬로 실행 중인 앱을 직접 조작해 변경을 확인할 때 씁니다(`npm i -g agent-browser`).

## Claude Code로 만든 과정

[Claude Hunt](https://www.claude-hunt.com) 강의의 Claude Code 워크플로우로 만들었습니다. 제품 정의(`PRODUCT.md`)에서 시작해 프로토타입으로 규칙과 난이도를 직접 플레이하며 정하고, 스펙을 쓴 뒤 테스트 우선으로 구현했습니다.

```mermaid
flowchart LR
    DP["define-product"] --> PRODUCT[/"PRODUCT.md"/]
    PRODUCT --> SI["shape-idea + build-prototype"]
    SI --> SPEC[/"docs/specs/office-escape-game/spec.md"/]
    SPEC --> IMP["implement"]
    IMP --> PR["pr"]
    PR --> V["Vercel 배포"]
```
