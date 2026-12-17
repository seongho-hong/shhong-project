"use client";

/* three.js는 브라우저에서만 실행되므로 서버 렌더링 없이 필요할 때 불러온다. */
import dynamic from "next/dynamic";

import { Skeleton } from "@/components/ui/skeleton";

const loading = () => <Skeleton className="size-full" />;

export const LazyGameScene = dynamic(() => import("@/components/game/scene"), { ssr: false, loading });
export const LazyBossCam = dynamic(() => import("@/components/game/scene").then((m) => m.BossCam), {
  ssr: false,
  loading,
});
export const LazyShowcase = dynamic(() => import("@/components/game/scene").then((m) => m.Showcase), {
  ssr: false,
  loading,
});
