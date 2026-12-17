"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { BoardScreen } from "@/components/game/board-screen";
import { PlayScreen } from "@/components/game/play-screen";
import { ResultScreen } from "@/components/game/result-screen";
import { StartScreen } from "@/components/game/start-screen";
import type { Result } from "@/lib/game/engine";
import { STARTUPS, pickStartup, type Startup } from "@/lib/game/startup";
import { cleanName } from "@/lib/leaderboard";

type Screen = "start" | "play" | "result" | "board";
const NAME_KEY = "office-escape:name";

export function Game() {
  const [screen, setScreen] = useState<Screen>("start");
  const [name, setName] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [round, setRound] = useState(0);
  const [startup, setStartup] = useState<Startup>(STARTUPS[0]);
  const resultRef = useRef<Result | null>(null);

  // 같은 브라우저에서는 마지막으로 쓴 이름을 미리 채운다.
  useEffect(() => {
    const saved = localStorage.getItem(NAME_KEY);
    // 브라우저 저장소는 서버 렌더링 이후에만 읽을 수 있어 효과 안에서 채운다.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved) setName(saved);
  }, []);

  const begin = useCallback((override?: string) => {
    const clean = cleanName(override ?? name);
    if (!clean) return;
    localStorage.setItem(NAME_KEY, clean);
    setName(clean);
    resultRef.current = null;
    setResult(null);
    setStartup(pickStartup());
    setRound((n) => n + 1);
    setScreen("play");
  }, [name]);

  if (screen === "play") {
    return (
      <PlayScreen
        key={round}
        startup={startup}
        onResult={(r) => { resultRef.current = r; setResult(r); }}
        onExit={() => setScreen("result")}
      />
    );
  }
  if (screen === "result" && result) {
    return (
      <ResultScreen
        key={round}
        startup={startup}
        name={cleanName(name) ?? name}
        result={result}
        onAgain={() => begin()}
        onRename={() => setScreen("start")}
      />
    );
  }
  if (screen === "board") {
    return <BoardScreen name={name} onBack={() => setScreen("start")} />;
  }
  return <StartScreen name={name} onNameChange={setName} onStart={begin} onBoard={() => setScreen("board")} />;
}
