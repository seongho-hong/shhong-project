import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { Board } from "@/components/game/board";
import { BoardScreen } from "@/components/game/board-screen";
import { ResultScreen } from "@/components/game/result-screen";
import { StartScreen } from "@/components/game/start-screen";
import { STARTUPS } from "@/lib/game/startup";

// 3D 장면은 WebGL이 필요하므로 테스트에서는 자리 표시자로 바꾼다.
vi.mock("@/components/game/scene-lazy", () => ({
  LazyShowcase: () => <div data-testid="showcase" />,
  LazyGameScene: () => <div data-testid="scene" />,
}));

const fetchBoard = vi.fn();
const submitScore = vi.fn();
vi.mock("@/lib/leaderboard", async (orig) => ({
  ...(await orig<typeof import("@/lib/leaderboard")>()),
  fetchBoard: (...a: unknown[]) => fetchBoard(...a),
  submitScore: (...a: unknown[]) => submitScore(...a),
}));

const board = (names: [string, number][]) => ({
  top: names.map(([player_name, best_score], i) => ({ player_name, best_score, rank: i + 1 })),
  me: null,
});

beforeEach(() => {
  fetchBoard.mockReset();
  submitScore.mockReset();
  fetchBoard.mockResolvedValue(board([]));
});

describe("시작 화면", () => {
  test("한 화면에 제목, 규칙 아이콘 5개, 아이디 입력칸, 시작 버튼, 순위 버튼, 현재 1등이 보인다", async () => {
    fetchBoard.mockResolvedValue(board([["정시퇴근러", 4870]]));
    render(<StartScreen name="" onNameChange={() => {}} onStart={() => {}} onBoard={() => {}} />);
    expect(screen.getByRole("heading", { level: 1, name: "김대리의 대탈출" })).toBeInTheDocument();
    expect(screen.getByTestId("showcase")).toBeInTheDocument();
    for (const t of ["차선 이동", "점프", "일하는 척", "AI 기술 습득", "60초 안에 탈출"]) expect(screen.getByText(t)).toBeInTheDocument();
    expect(screen.getByLabelText("아이디")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "탈출 시작" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /전체 순위/ })).toBeInTheDocument();
    expect(await screen.findByText("정시퇴근러")).toBeInTheDocument();
    expect(fetchBoard).toHaveBeenCalledWith(undefined, 1);
  });

  test("1등을 불러오지 못해도 시작 화면은 그대로 쓸 수 있다", async () => {
    fetchBoard.mockRejectedValue(new Error("network"));
    render(<StartScreen name="김대리" onNameChange={() => {}} onStart={() => {}} onBoard={() => {}} />);
    await waitFor(() => expect(fetchBoard).toHaveBeenCalled());
    expect(screen.queryByText(/현재 1등/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "탈출 시작" })).toBeEnabled();
  });

  test("아이디 안내 문구가 보이고, 입력한 아이디로 시작된다", async () => {
    const onStart = vi.fn();
    render(<StartScreen name="김대리" onNameChange={() => {}} onStart={onStart} onBoard={() => {}} />);
    expect(screen.getByPlaceholderText(/아이디를 입력하세요/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "탈출 시작" }));
    expect(onStart).toHaveBeenCalledWith();
  });

  test("아이디를 비워 두면 새 아이디를 만들어 채우고 그 아이디로 시작된다", async () => {
    const onStart = vi.fn();
    const onNameChange = vi.fn();
    render(<StartScreen name="  " onNameChange={onNameChange} onStart={onStart} onBoard={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "탈출 시작" }));
    await waitFor(() => expect(onStart).toHaveBeenCalledTimes(1));
    const fresh = onStart.mock.calls[0][0] as string;
    expect(fresh).toMatch(/^\D+\d{4}$/);
    expect(fresh.length).toBeLessThanOrEqual(12);
    expect(onNameChange).toHaveBeenCalledWith(fresh);
  });

  test("13자 이름은 시작할 수 없다", () => {
    fetchBoard.mockResolvedValue(board([]));
    render(<StartScreen name="가나다라마바사아자차카타파" onNameChange={() => {}} onStart={() => {}} onBoard={() => {}} />);
    expect(screen.getByRole("button", { name: "탈출 시작" })).toBeDisabled();
  });

});

describe("전체 순위 화면", () => {
  test("상위 10명을 불러와 보여 주고, 돌아가기 버튼이 동작한다", async () => {
    fetchBoard.mockResolvedValue(board([["정시퇴근러", 4870]]));
    const onBack = vi.fn();
    render(<BoardScreen name="김대리" onBack={onBack} />);
    expect(await screen.findByText("정시퇴근러")).toBeInTheDocument();
    expect(fetchBoard).toHaveBeenCalledWith("김대리", 10);
    await userEvent.click(screen.getByRole("button", { name: "탈출하러 가기" }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  test("순위 서버에 연결할 수 없으면 오류 안내와 다시 시도가 나온다", async () => {
    fetchBoard.mockRejectedValueOnce(new Error("network"));
    render(<BoardScreen name="김대리" onBack={() => {}} />);
    expect(await screen.findByText("순위를 불러오지 못했습니다")).toBeInTheDocument();
    fetchBoard.mockResolvedValueOnce(board([["월요병", 4105]]));
    await userEvent.click(screen.getByRole("button", { name: "다시 시도" }));
    expect(await screen.findByText("월요병")).toBeInTheDocument();
  });
});

describe("순위 표", () => {
  test("내 이름은 강조하고, 10위 밖이면 내 순위를 따로 보여 준다", () => {
    render(
      <Board
        myName="나야나"
        onRetry={() => {}}
        state={{ status: "ready", board: { ...board([["A", 900], ["B", 800]]), me: { rank: 31, name: "나야나", score: 120 } } }}
      />,
    );
    expect(screen.getByText("나야나 (나)")).toBeInTheDocument();
    expect(screen.getByText("31")).toBeInTheDocument();
    expect(screen.getByText("900")).toBeInTheDocument();
  });
});

describe("결과 화면", () => {
  const result = { score: 4310, left: 38.1, bonus: 500, hits: 0, bumps: 1, penalty: 2 };

  test("점수를 저장한 뒤 전체 순위와 내 순위를 보여 준다", async () => {
    submitScore.mockResolvedValue(undefined);
    fetchBoard.mockResolvedValue(board([["정시퇴근러", 4870], ["김대리", 4310]]));
    render(<ResultScreen name="김대리" result={result} onAgain={() => {}} onRename={() => {}} />);
    expect(await screen.findByText("지금 2위")).toBeInTheDocument();
    expect(submitScore).toHaveBeenCalledWith("김대리", 4310);
    expect(screen.getByText("4,310점")).toBeInTheDocument();
    expect(screen.getByText(/전설의 창업가|눈치 9단 창업가/)).toBeInTheDocument();
  });

  test("야근으로 들어오면 야근 시간이 표시되고 야근 장인 칭호가 붙는다", async () => {
    submitScore.mockResolvedValue(undefined);
    fetchBoard.mockResolvedValue(board([]));
    render(<ResultScreen name="김대리" result={{ ...result, left: -7.3, score: 500 }} onAgain={() => {}} onRename={() => {}} />);
    expect(screen.getByText("야근")).toBeInTheDocument();
    expect(screen.getByText("🌙 야근하다 창업한 사람")).toBeInTheDocument();
    await waitFor(() => expect(submitScore).toHaveBeenCalled());
  });

  test("저장에 실패해도 결과는 보이고, 다시 시도하면 저장되어 순위가 나타난다", async () => {
    submitScore.mockRejectedValueOnce(new Error("offline"));
    render(<ResultScreen name="김대리" result={result} onAgain={() => {}} onRename={() => {}} />);
    expect(await screen.findByText("점수를 저장하지 못했습니다")).toBeInTheDocument();
    expect(screen.getByText("4,310점")).toBeInTheDocument();
    submitScore.mockResolvedValueOnce(undefined);
    fetchBoard.mockResolvedValueOnce(board([["김대리", 4310]]));
    await userEvent.click(screen.getByRole("button", { name: "다시 시도" }));
    expect(await screen.findByText("지금 1위")).toBeInTheDocument();
    expect(screen.queryByText("점수를 저장하지 못했습니다")).not.toBeInTheDocument();
  });

  test("다시 하기와 이름 바꾸기 버튼이 동작한다", async () => {
    submitScore.mockResolvedValue(undefined);
    fetchBoard.mockResolvedValue(board([]));
    const onAgain = vi.fn();
    const onRename = vi.fn();
    render(<ResultScreen name="김대리" result={result} onAgain={onAgain} onRename={onRename} />);
    await userEvent.click(screen.getByRole("button", { name: "다시 하기" }));
    await userEvent.click(screen.getByRole("button", { name: "아이디 바꾸기" }));
    expect(onAgain).toHaveBeenCalled();
    expect(onRename).toHaveBeenCalled();
  });

  test("이번 판에 창업한 회사가 보이고, 자랑하기를 누르면 점수와 순위가 담긴 공유 문구가 복사된다", async () => {
    const user = userEvent.setup();
    submitScore.mockResolvedValue(undefined);
    fetchBoard.mockResolvedValue(board([["정시퇴근러", 4870], ["김대리", 4310]]));
    const startup = STARTUPS[3];
    render(<ResultScreen name="김대리" result={result} startup={startup} onAgain={() => {}} onRename={() => {}} />);
    expect(screen.getByText(new RegExp(startup.company.replace(/[()]/g, "\\$&")))).toBeInTheDocument();
    expect(await screen.findByText("지금 2위")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /자랑하기/ }));
    const copied = await navigator.clipboard.readText();
    for (const part of [startup.company, "4,310점", "2위", "김대리의 대탈출"]) expect(copied).toContain(part);
    expect(await screen.findByText(/복사했습니다/)).toBeInTheDocument();
  });
});

describe("전체 순위 화면 진입", () => {
  test("시작 화면의 전체 순위 버튼을 누르면 진입 동작이 호출된다", async () => {
    fetchBoard.mockResolvedValue(board([]));
    const onBoard = vi.fn();
    render(<StartScreen name="" onNameChange={() => {}} onStart={() => {}} onBoard={onBoard} />);
    await userEvent.click(screen.getByRole("button", { name: /전체 순위/ }));
    expect(onBoard).toHaveBeenCalledTimes(1);
  });
});
