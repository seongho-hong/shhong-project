"use client";

/* 3D 사무실 장면. 외부 에셋 없이 three.js 기본 도형만 쓴다.
   게임 규칙은 lib/game/engine.ts가 맡고, 이 파일은 그 상태를 그리기만 한다. */
import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import * as THREE from "three";

import {
  LANES,
  RANKS,
  TUNE,
  step,
  type GameEvent,
  type GameState,
  type Input,
  LOW_OBSTACLES,
  OBSTACLE_NAME,
  type ObstacleType,
  type Senior,
} from "@/lib/game/engine";

const L = TUNE.LENGTH;
const WALL_X = 9;
const END_Z = L + 14;
const BOSS_X = 5.2;
const BOSS_Z = L + 6;
const SKY = "#cfe7ee";

/* ───────── 공통 재질: 3단계 툰 셰이딩 ───────── */
let gradient: THREE.DataTexture | null = null;
function grad() {
  if (!gradient) {
    gradient = new THREE.DataTexture(new Uint8Array([110, 190, 255]), 3, 1, THREE.RedFormat);
    gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
    gradient.needsUpdate = true;
  }
  return gradient;
}
function Toon({ color, emissive, opacity }: { color: string; emissive?: string; opacity?: number }) {
  return (
    <meshToonMaterial
      color={color}
      gradientMap={grad()}
      emissive={emissive ?? "#000000"}
      transparent={opacity !== undefined}
      opacity={opacity ?? 1}
    />
  );
}

/* ───────── 글자 스프라이트(직급 이름표, 대사, 느낌표) ───────── */
interface TextLine { text: string; color: string; px: number }
function makeTextTexture(lines: TextLine[]) {
  const font = (px: number) => `800 ${px}px "Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif`;
  const probe = document.createElement("canvas").getContext("2d")!;
  const pad = 22;
  let w = 0;
  let h = pad * 2;
  for (const ln of lines) {
    probe.font = font(ln.px);
    w = Math.max(w, probe.measureText(ln.text).width);
    h += ln.px * 1.35;
  }
  const c = document.createElement("canvas");
  c.width = Math.ceil(w + pad * 2);
  c.height = Math.ceil(h);
  const ctx = c.getContext("2d")!;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  let y = pad;
  for (const ln of lines) {
    ctx.font = font(ln.px);
    y += ln.px * 0.675;
    ctx.lineWidth = ln.px * 0.26;
    ctx.strokeStyle = "#3b2f4a";
    ctx.strokeText(ln.text, c.width / 2, y);
    ctx.fillStyle = ln.color;
    ctx.fillText(ln.text, c.width / 2, y);
    y += ln.px * 0.675;
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { tex, aspect: c.width / c.height };
}
function TextSprite({ lines, height, position }: { lines: TextLine[]; height: number; position: [number, number, number] }) {
  const { tex, aspect } = useMemo(() => makeTextTexture(lines), [lines]);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <sprite position={position} scale={[height * aspect, height, 1]}>
      <spriteMaterial map={tex} transparent depthTest={false} />
    </sprite>
  );
}

/* ───────── 캐릭터(플레이어와 선배 공통) ───────── */
interface CharAnim { phase: number; speed: number; hiding: boolean; stumble: boolean; wave: boolean; cheer: boolean }
function Character({
  shirt, hair, pants = "#4a5a78", glasses = false, tie = "#ef5350", anim,
}: { shirt: string; hair: string; pants?: string; glasses?: boolean; tie?: string; anim: MutableRefObject<CharAnim> }) {
  const root = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const laptop = useRef<THREE.Mesh>(null);

  useFrame(() => {
    const a = anim.current;
    const run = Math.min(1, a.speed / 8);
    const sw = Math.sin(a.phase) * 0.9 * run;
    if (legL.current) legL.current.rotation.x = sw;
    if (legR.current) legR.current.rotation.x = -sw;
    if (armL.current) armL.current.rotation.x = a.cheer ? -2.9 : -sw * 0.9;
    if (armR.current) {
      armR.current.rotation.x = a.cheer ? -2.9 : sw * 0.9;
      if (a.wave) armR.current.rotation.z = -2.2 + Math.sin(a.phase * 1.4) * 0.5;
      else armR.current.rotation.z = 0;
      if (a.wave) armR.current.rotation.x = 0;
    }
    if (root.current) {
      const sy = a.hiding ? 0.72 : 1;
      root.current.scale.y += (sy - root.current.scale.y) * 0.3;
      root.current.rotation.z = a.stumble ? Math.sin(a.phase * 3) * 0.18 : 0;
      root.current.position.y = run > 0 && !a.hiding ? Math.abs(Math.sin(a.phase)) * 0.14 : 0;
    }
    if (laptop.current) laptop.current.visible = a.hiding;
  });

  return (
    <Outlined width={0.045}>
    <group ref={root}>
      {/* 다리 */}
      <group ref={legL} position={[-0.3, 1.0, 0]}>
        <mesh position={[0, -0.5, 0]}><cylinderGeometry args={[0.24, 0.22, 1.0, 10]} /><Toon color={pants} /></mesh>
        <mesh position={[0, -1.0, 0.1]}><boxGeometry args={[0.42, 0.2, 0.6]} /><Toon color="#5d4037" /></mesh>
      </group>
      <group ref={legR} position={[0.3, 1.0, 0]}>
        <mesh position={[0, -0.5, 0]}><cylinderGeometry args={[0.24, 0.22, 1.0, 10]} /><Toon color={pants} /></mesh>
        <mesh position={[0, -1.0, 0.1]}><boxGeometry args={[0.42, 0.2, 0.6]} /><Toon color="#5d4037" /></mesh>
      </group>
      {/* 몸통과 넥타이 */}
      <mesh position={[0, 1.55, 0]}><capsuleGeometry args={[0.55, 0.6, 6, 14]} /><Toon color={shirt} /></mesh>
      <mesh position={[0, 1.7, 0.52]} rotation={[0.1, 0, 0]}><boxGeometry args={[0.2, 0.7, 0.06]} /><Toon color={tie} /></mesh>
      {/* 가방(뒤에서 보이는 귀여운 포인트) */}
      <mesh position={[0, 1.6, -0.62]}><boxGeometry args={[0.9, 1.0, 0.4]} /><Toon color="#ffb74d" /></mesh>
      {/* 팔 */}
      <group ref={armL} position={[-0.72, 1.95, 0]}>
        <mesh position={[0, -0.45, 0]}><capsuleGeometry args={[0.16, 0.6, 4, 8]} /><Toon color={shirt} /></mesh>
        <mesh position={[0, -0.95, 0]}><sphereGeometry args={[0.18, 10, 10]} /><Toon color="#ffcc99" /></mesh>
      </group>
      <group ref={armR} position={[0.72, 1.95, 0]}>
        <mesh position={[0, -0.45, 0]}><capsuleGeometry args={[0.16, 0.6, 4, 8]} /><Toon color={shirt} /></mesh>
        <mesh position={[0, -0.95, 0]}><sphereGeometry args={[0.18, 10, 10]} /><Toon color="#ffcc99" /></mesh>
      </group>
      {/* 머리 */}
      <group position={[0, 2.75, 0]}>
        <mesh><sphereGeometry args={[0.78, 20, 16]} /><Toon color="#ffcc99" /></mesh>
        <mesh position={[0, 0.08, -0.06]} scale={[1.04, 1.0, 1.02]}>
          <sphereGeometry args={[0.8, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.56]} /><Toon color={hair} />
        </mesh>
        <mesh position={[-0.27, 0.0, 0.7]}><sphereGeometry args={[0.1, 8, 8]} /><meshBasicMaterial color="#222" /></mesh>
        <mesh position={[0.27, 0.0, 0.7]}><sphereGeometry args={[0.1, 8, 8]} /><meshBasicMaterial color="#222" /></mesh>
        <mesh position={[0, -0.28, 0.72]} rotation={[0, 0, Math.PI]}><torusGeometry args={[0.12, 0.03, 6, 12, Math.PI]} /><meshBasicMaterial color="#8d3a3a" /></mesh>
        {glasses && (
          <group position={[0, 0.0, 0.74]}>
            <mesh position={[-0.27, 0, 0]}><torusGeometry args={[0.18, 0.03, 6, 16]} /><meshBasicMaterial color="#263238" /></mesh>
            <mesh position={[0.27, 0, 0]}><torusGeometry args={[0.18, 0.03, 6, 16]} /><meshBasicMaterial color="#263238" /></mesh>
          </group>
        )}
        <mesh position={[0, 0.0, 0.62]} visible={false} />
      </group>
      {/* 일하는 척: 앞에 노트북 */}
      <mesh ref={laptop} position={[0, 1.2, 1.0]} visible={false} rotation={[-0.3, 0, 0]}>
        <boxGeometry args={[1.5, 0.9, 0.08]} /><Toon color="#90a4ae" />
      </mesh>
    </group>
    </Outlined>
  );
}

/* ───────── 만화풍 외곽선 ─────────
   툰 재질 메시마다 살짝 큰 뒷면 껍데기를 붙인다. 축마다 키우는 비율을 따로 잡아
   크기가 다른 도형도 비슷한 두께의 테두리가 생긴다. */
const OUTLINE_MAT = new THREE.MeshBasicMaterial({ color: "#2b2238", side: THREE.BackSide });
const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();
function useOutline(ref: MutableRefObject<THREE.Object3D | null>, width = 0.05) {
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const targets: THREE.Mesh[] = [];
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || o.userData.outline || o.userData.hasOutline) return;
      if (!(o.material instanceof THREE.MeshToonMaterial) || o.material.transparent) return;
      targets.push(o);
    });
    const hulls: THREE.Mesh[] = [];
    for (const m of targets) {
      m.geometry.computeBoundingBox();
      _box.copy(m.geometry.boundingBox!);
      _box.getSize(_size);
      _box.getCenter(_center);
      const hull = new THREE.Mesh(m.geometry, OUTLINE_MAT);
      const s = (v: number) => (v + width * 2) / Math.max(v, 0.04);
      hull.scale.set(s(_size.x), s(_size.y), s(_size.z));
      hull.position.set(_center.x * (1 - hull.scale.x), _center.y * (1 - hull.scale.y), _center.z * (1 - hull.scale.z));
      hull.userData.outline = true;
      hull.raycast = () => {};
      m.userData.hasOutline = true;
      m.add(hull);
      hulls.push(hull);
    }
    return () => {
      for (const h of hulls) { h.parent!.userData.hasOutline = false; h.removeFromParent(); }
    };
  }, [ref, width]);
}
function Outlined({ width, children }: { width?: number; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useOutline(ref, width);
  return <group ref={ref}>{children}</group>;
}

function BlobShadow({ scale = 1 }: { scale?: number }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} scale={[scale, scale, scale]}>
      <circleGeometry args={[1.1, 20]} /><meshBasicMaterial color="#3b2f4a" transparent opacity={0.22} />
    </mesh>
  );
}

/* ───────── 팀장(출구 옆 책상) ───────── */
function Boss({ game, size = 1.55, compact = false }: { game: GameState; size?: number; compact?: boolean }) {
  const body = useRef<THREE.Group>(null);
  const bang = useRef<THREE.Group>(null);
  const fan = useRef<THREE.Mesh>(null);
  const fanMat = useRef<THREE.MeshBasicMaterial>(null);
  const face = useRef<THREE.Group>(null);
  const turn = useRef(0);
  const marks = useRef<(THREE.Sprite | null)[]>([null, null, null]);
  const away = cachedLabel("팀장 💤", "#ffffff");
  const warnT = cachedLabel("팀장 ❗", "#ffee58");
  const look = cachedLabel("팀장 👀", "#ff8a80");

  useFrame((s, dt) => {
    const g = game;
    const state = g.phase === "look" || g.mode === "caught" ? 2 : g.phase === "warn" ? 1 : 0;
    marks.current.forEach((m, i) => { if (m) m.visible = i === state; });
    const looking = g.phase === "look" || g.mode === "caught";
    const warn = g.phase === "warn";
    const target = looking ? Math.PI : warn ? Math.PI * 0.55 + Math.sin(s.clock.elapsedTime * 22) * 0.12 : g.won ? Math.PI : 0;
    turn.current += (target - turn.current) * Math.min(1, dt * 14);
    if (body.current) body.current.rotation.y = turn.current;
    if (bang.current) {
      bang.current.visible = warn;
      bang.current.scale.setScalar(1 + Math.abs(Math.sin(s.clock.elapsedTime * 16)) * 0.25);
    }
    if (fan.current && fanMat.current) {
      fan.current.visible = looking && g.mode !== "done";
      fanMat.current.opacity = 0.2 + Math.sin(s.clock.elapsedTime * 10) * 0.05;
    }
    if (face.current) face.current.visible = turn.current > 1.3;
  });

  return (
    <Outlined width={0.035}>
    <group position={[BOSS_X, 0, BOSS_Z]} scale={size}>
      {/* 멀리서도 상태가 읽히는 표식(화면 크기 고정) */}
      {!compact && [away, warnT, look].map((t, i) => (
        <sprite key={i} ref={(el) => { marks.current[i] = el; }} position={[0, 7.2, 0]} scale={[0.075 * t.aspect / size, 0.075 / size, 1]}>
          <spriteMaterial map={t.tex} transparent depthTest={false} sizeAttenuation={false} fog={false} />
        </sprite>
      ))}
      {/* 시야 부채꼴(바닥) */}
      {!compact && (
        <mesh ref={fan} position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
          <circleGeometry args={[60, 28, Math.PI / 2 - 0.42, 0.84]} />
          <meshBasicMaterial ref={fanMat} color="#ff4d4d" transparent opacity={0.2} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      )}
      {/* 책상 */}
      <mesh position={[0, 1.2, 1.9]}><boxGeometry args={[4.0, 0.25, 1.8]} /><Toon color="#a1887f" /></mesh>
      <mesh position={[-1.7, 0.6, 1.9]}><boxGeometry args={[0.3, 1.2, 1.6]} /><Toon color="#8d6e63" /></mesh>
      <mesh position={[1.7, 0.6, 1.9]}><boxGeometry args={[0.3, 1.2, 1.6]} /><Toon color="#8d6e63" /></mesh>
      <mesh position={[0, 2.05, 2.1]}><boxGeometry args={[1.6, 1.0, 0.12]} /><Toon color="#37474f" /></mesh>
      <mesh position={[0, 2.05, 2.03]}><boxGeometry args={[1.4, 0.8, 0.05]} /><meshBasicMaterial color="#80deea" /></mesh>
      {/* 의자와 사람(앞면이 +z가 아니라 회전으로 돌아봄) */}
      <group ref={body} position={[0, 0, 0]}>
        <mesh position={[0, 0.9, 0]}><boxGeometry args={[1.5, 0.2, 1.4]} /><Toon color="#455a64" /></mesh>
        <mesh position={[0, 1.7, -0.6]}><boxGeometry args={[1.5, 1.5, 0.2]} /><Toon color="#455a64" /></mesh>
        <mesh position={[0, 1.55, 0]}><capsuleGeometry args={[0.6, 0.7, 6, 14]} /><Toon color="#ffffff" /></mesh>
        <mesh position={[0, 1.65, 0.58]}><boxGeometry args={[0.22, 0.9, 0.06]} /><Toon color="#c62828" /></mesh>
        <group position={[0, 2.75, 0]}>
          <mesh><sphereGeometry args={[0.82, 20, 16]} /><Toon color="#ffcc99" /></mesh>
          <mesh position={[0, 0.1, -0.06]} scale={[1.04, 1, 1.02]}>
            <sphereGeometry args={[0.84, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.55]} /><Toon color="#3e2723" />
          </mesh>
          <group ref={face}>
            <mesh position={[-0.28, 0.02, 0.72]}><sphereGeometry args={[0.14, 8, 8]} /><meshBasicMaterial color="#fff" /></mesh>
            <mesh position={[0.28, 0.02, 0.72]}><sphereGeometry args={[0.14, 8, 8]} /><meshBasicMaterial color="#fff" /></mesh>
            <mesh position={[-0.28, 0.0, 0.84]}><sphereGeometry args={[0.07, 8, 8]} /><meshBasicMaterial color="#b71c1c" /></mesh>
            <mesh position={[0.28, 0.0, 0.84]}><sphereGeometry args={[0.07, 8, 8]} /><meshBasicMaterial color="#b71c1c" /></mesh>
            <mesh position={[-0.28, 0.24, 0.8]} rotation={[0, 0, -0.5]}><boxGeometry args={[0.4, 0.07, 0.05]} /><meshBasicMaterial color="#222" /></mesh>
            <mesh position={[0.28, 0.24, 0.8]} rotation={[0, 0, 0.5]}><boxGeometry args={[0.4, 0.07, 0.05]} /><meshBasicMaterial color="#222" /></mesh>
            <mesh position={[0, -0.32, 0.78]}><boxGeometry args={[0.36, 0.07, 0.05]} /><meshBasicMaterial color="#7f1d1d" /></mesh>
          </group>
        </group>
        <group ref={bang} position={[0, 4.4, 0]} visible={false}>
          <mesh><coneGeometry args={[0.3, 0.9, 8]} /><meshBasicMaterial color="#ffd600" /></mesh>
          <mesh position={[0, -0.75, 0]}><sphereGeometry args={[0.16, 8, 8]} /><meshBasicMaterial color="#ffd600" /></mesh>
        </group>
      </group>
    </group>
    </Outlined>
  );
}

/* ───────── 벽 포스터: 직장인이 웃을 만한 사내 표어 ───────── */
const POSTERS = [
  { emoji: "🏃", lines: ["칼퇴는", "죄가 아닙니다"], bg: "#ffe082", fg: "#3b2f4a" },
  { emoji: "📄", lines: ["보고서는", "내일의 나에게"], bg: "#b3e5fc", fg: "#0d47a1" },
  { emoji: "⏰", lines: ["회의는 짧게", "퇴근은 빠르게"], bg: "#c8e6c9", fg: "#1b5e20" },
  { emoji: "👀", lines: ["팀장님", "뒤를 조심하라"], bg: "#ffcdd2", fg: "#b71c1c" },
  { emoji: "💡", lines: ["꿈은 창업", "현실은 야근"], bg: "#e1bee7", fg: "#4a148c" },
  { emoji: "🤖", lines: ["AI가 대신", "일해 줄 거야"], bg: "#ffccbc", fg: "#bf360c" },
  { emoji: "✉️", lines: ["사직서 양식", "3층에 비치"], bg: "#fff9c4", fg: "#5d4037" },
  { emoji: "☕", lines: ["오늘도", "무사히 퇴근"], bg: "#d7ccc8", fg: "#3e2723" },
] as const;
const posterCache = new Map<number, THREE.CanvasTexture>();
function posterTexture(i: number) {
  let tex = posterCache.get(i);
  if (tex) return tex;
  const p = POSTERS[i];
  const c = document.createElement("canvas");
  c.width = 384;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = p.fg;
  ctx.lineWidth = 14;
  ctx.strokeRect(14, 14, c.width - 28, c.height - 28);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `150px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`;
  ctx.fillText(p.emoji, c.width / 2, 160);
  ctx.fillStyle = p.fg;
  ctx.font = `900 52px "Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif`;
  p.lines.forEach((ln, k) => ctx.fillText(ln, c.width / 2, 320 + k * 70));
  tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  posterCache.set(i, tex);
  return tex;
}
function Posters({ seniors }: { seniors: Senior[] }) {
  // 창문 사이 빈 벽(z = 20, 36, ...)에 붙이고, 선배가 나오는 문 자리는 피한다.
  const spots = useMemo(() => {
    const out: { side: number; z: number; i: number }[] = [];
    let i = 0;
    for (let z = 20; z < L; z += 16) {
      for (const side of [-1, 1]) {
        if (seniors.some((s) => s.side === side && Math.abs(s.zd + 1.7 - z) < 4)) continue;
        out.push({ side, z, i: i++ % POSTERS.length });
      }
    }
    return out;
  }, [seniors]);
  return (
    <group>
      {spots.map(({ side, z, i }) => (
        <group key={`${side}-${z}`} position={[side * (WALL_X - 0.08), 4.6, z]} rotation={[0, (-side * Math.PI) / 2, 0]}>
          <mesh position={[0, 0, -0.03]}><planeGeometry args={[3.3, 4.3]} /><meshBasicMaterial color="#3b2f4a" /></mesh>
          <mesh><planeGeometry args={[3.0, 4.0]} /><meshBasicMaterial map={posterTexture(i)} toneMapped={false} /></mesh>
        </group>
      ))}
    </group>
  );
}

/* ───────── 복도 ───────── */
function Corridor({ seniors }: { seniors: Senior[] }) {
  const stripes = useRef<THREE.InstancedMesh>(null);
  const lights = useRef<THREE.InstancedMesh>(null);
  const windows = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const m = new THREE.Matrix4();
    if (stripes.current) {
      let i = 0;
      for (const x of [-1.8, 1.8]) {
        for (let z = 0; z < L + 14; z += 7) {
          m.makeTranslation(x, 0.02, z + 2);
          stripes.current.setMatrixAt(i++, m);
        }
      }
      stripes.current.instanceMatrix.needsUpdate = true;
    }
    if (lights.current) {
      let i = 0;
      for (let z = 6; z < L + 14; z += 14) {
        m.makeTranslation(0, 9.9, z);
        lights.current.setMatrixAt(i++, m);
      }
      lights.current.instanceMatrix.needsUpdate = true;
    }
    if (windows.current) {
      let i = 0;
      for (const side of [-1, 1]) {
        for (let z = 12; z < L + 8; z += 16) {
          m.makeTranslation(side * (WALL_X - 0.05), 5.4, z);
          windows.current.setMatrixAt(i++, m);
        }
      }
      windows.current.instanceMatrix.needsUpdate = true;
    }
  }, []);

  const deskZs = useMemo(() => {
    const zs: number[] = [];
    for (let z = 10; z < L; z += 14) {
      if (!seniors.some((s) => Math.abs(s.zd + 1.7 - z) < 6)) zs.push(z);
    }
    return zs;
  }, [seniors]);

  const stripeCount = 2 * Math.ceil((L + 14) / 7);
  const lightCount = Math.ceil((L + 14 - 6) / 14);
  const winCount = 2 * Math.ceil((L + 8 - 12) / 16);

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, L / 2 + 7]}>
        <planeGeometry args={[WALL_X * 2, L + 60]} /><Toon color="#f3d9b1" />
      </mesh>
      <instancedMesh ref={stripes} args={[undefined, undefined, stripeCount]} >
        <boxGeometry args={[0.18, 0.02, 3.4]} /><meshBasicMaterial color="#fff8e1" />
      </instancedMesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * WALL_X, 5, L / 2 + 7]} rotation={[0, (-s * Math.PI) / 2, 0]}>
          <planeGeometry args={[L + 60, 10]} /><Toon color="#b9e3dc" />
        </mesh>
      ))}
      <mesh position={[0, 10, L / 2 + 7]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[WALL_X * 2, L + 60]} /><Toon color="#fff6e5" />
      </mesh>
      <instancedMesh ref={lights} args={[undefined, undefined, lightCount]}>
        <boxGeometry args={[5, 0.1, 1.6]} /><meshBasicMaterial color="#fffde7" />
      </instancedMesh>
      <instancedMesh ref={windows} args={[undefined, undefined, winCount]}>
        <boxGeometry args={[0.1, 3.4, 9]} /><meshBasicMaterial color="#8fd3f4" />
      </instancedMesh>
      {/* 칸막이 책상 장식 */}
      {deskZs.flatMap((z) =>
        [-1, 1].map((s) => (
          <group key={`${z}-${s}`} position={[s * 7.3, 0, z]}>
            <mesh position={[0, 0.9, 0]}><boxGeometry args={[2.6, 0.2, 3.4]} /><Toon color="#d7b98e" /></mesh>
            <mesh position={[s * -1.0, 0.45, 0]}><boxGeometry args={[0.2, 0.9, 3.2]} /><Toon color="#b89a6e" /></mesh>
            <mesh position={[s * 0.5, 1.5, 0]} rotation={[0, s * 0.3, 0]}><boxGeometry args={[0.15, 1.0, 1.4]} /><Toon color="#455a64" /></mesh>
            <mesh position={[0, 1.2, 1.2]}><boxGeometry args={[0.5, 0.4, 0.5]} /><Toon color="#ffffff" /></mesh>
          </group>
        )),
      )}
      <Posters seniors={seniors} />
      {/* 출구 쪽 마감 벽 */}
      <mesh position={[0, 5, END_Z]}><planeGeometry args={[WALL_X * 2, 10]} /><Toon color="#b9e3dc" /></mesh>
    </group>
  );
}

/* ───────── 출구 문 ───────── */
function ExitDoor({ game }: { game: GameState }) {
  const leaf = useRef<THREE.Group>(null);
  const glow = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const g = game;
    const open = g.won ? Math.min(1, g.endT / 0.6) : 0;
    if (leaf.current) leaf.current.rotation.y = -open * 1.9;
    if (glow.current) glow.current.visible = g.won;
  });
  return (
    <group position={[0, 0, END_Z - 0.2]}>
      <mesh ref={glow} position={[0, 3.2, 0.1]} visible={false}>
        <planeGeometry args={[4.6, 6.4]} /><meshBasicMaterial color="#ffffff" />
      </mesh>
      <mesh position={[-2.6, 3.4, 0]}><boxGeometry args={[0.5, 7, 0.6]} /><Toon color="#5d4037" /></mesh>
      <mesh position={[2.6, 3.4, 0]}><boxGeometry args={[0.5, 7, 0.6]} /><Toon color="#5d4037" /></mesh>
      <mesh position={[0, 7, 0]}><boxGeometry args={[5.7, 0.5, 0.6]} /><Toon color="#5d4037" /></mesh>
      <group ref={leaf} position={[-2.3, 0, -0.1]}>
        <mesh position={[2.3, 3.2, 0]}><boxGeometry args={[4.6, 6.4, 0.25]} /><Toon color="#ffd180" /></mesh>
        <mesh position={[3.6, 3.2, -0.2]}><sphereGeometry args={[0.18, 10, 10]} /><Toon color="#ffd54f" /></mesh>
      </group>
      <mesh position={[0, 8.2, -0.1]}><boxGeometry args={[3.6, 1.1, 0.3]} /><meshBasicMaterial color="#2e7d32" /></mesh>
      <TextSprite lines={[{ text: "EXIT 창업", color: "#ffffff", px: 46 }]} height={1.0} position={[0, 8.2, -0.5]} />
    </group>
  );
}

/* ───────── 장애물, 아이템 ───────── */
function ApplianceModel({ type }: { type: ObstacleType }) {
  switch (type) {
    case "cordzero": // 코드제로 청소기: 눕혀 놓은 스틱형(낮음)
      return (
        <group>
          <mesh position={[0, 0.35, 0.2]}><boxGeometry args={[2.0, 0.5, 1.1]} /><Toon color="#b0bec5" /></mesh>
          <mesh position={[0.2, 0.8, 0]} rotation={[0, 0, 0.45]}><cylinderGeometry args={[0.16, 0.16, 2.2, 10]} /><Toon color="#cfd8dc" /></mesh>
          <mesh position={[-0.7, 1.2, 0]}><cylinderGeometry args={[0.38, 0.38, 0.9, 14]} /><Toon color="#a1002f" /></mesh>
          <mesh position={[-0.7, 1.7, 0]}><sphereGeometry args={[0.2, 10, 10]} /><meshBasicMaterial color="#ff5252" /></mesh>
        </group>
      );
    case "standbyme": // 스탠바이미: 바퀴 달린 이동식 스크린(낮음)
      return (
        <group>
          <mesh position={[0, 0.2, 0]}><boxGeometry args={[1.8, 0.2, 1.2]} /><Toon color="#eceff1" /></mesh>
          <mesh position={[0, 0.7, -0.1]}><boxGeometry args={[0.2, 0.9, 0.2]} /><Toon color="#cfd8dc" /></mesh>
          <mesh position={[0, 1.0, 0]}><boxGeometry args={[2.3, 1.1, 0.12]} /><Toon color="#263238" /></mesh>
          <mesh position={[0, 1.0, 0.07]}><boxGeometry args={[2.1, 0.9, 0.04]} /><meshBasicMaterial color="#ff8a65" /></mesh>
        </group>
      );
    case "tv": // 올레드 TV
      return (
        <group>
          <mesh position={[0, 0.7, 0]}><boxGeometry args={[3.0, 1.4, 1.2]} /><Toon color="#8d6e63" /></mesh>
          <mesh position={[0, 2.5, 0]}><boxGeometry args={[3.3, 2.0, 0.18]} /><Toon color="#111418" /></mesh>
          <mesh position={[0, 2.5, 0.1]}><boxGeometry args={[3.1, 1.8, 0.04]} /><meshBasicMaterial color="#42a5f5" /></mesh>
          <mesh position={[-0.6, 2.7, 0.13]}><boxGeometry args={[1.2, 0.5, 0.02]} /><meshBasicMaterial color="#ffee58" /></mesh>
          <mesh position={[0.5, 2.2, 0.13]}><boxGeometry args={[1.4, 0.7, 0.02]} /><meshBasicMaterial color="#ef5350" /></mesh>
          <mesh position={[0, 3.7, 0]}><boxGeometry args={[0.2, 0.5, 0.2]} /><Toon color="#111418" /></mesh>
        </group>
      );
    case "fridge": // 디오스 냉장고
      return (
        <group>
          <mesh position={[0, 1.9, 0]}><boxGeometry args={[2.7, 3.8, 2.1]} /><Toon color="#cfd8dc" /></mesh>
          <mesh position={[0, 1.2, 1.07]}><boxGeometry args={[2.6, 0.06, 0.04]} /><Toon color="#78909c" /></mesh>
          <mesh position={[-0.9, 2.6, 1.1]}><boxGeometry args={[0.12, 1.4, 0.1]} /><Toon color="#546e7a" /></mesh>
          <mesh position={[0.9, 2.6, 1.1]}><boxGeometry args={[0.12, 1.4, 0.1]} /><Toon color="#546e7a" /></mesh>
          <mesh position={[0, 3.2, 1.08]}><boxGeometry args={[0.9, 0.45, 0.04]} /><meshBasicMaterial color="#80deea" /></mesh>
        </group>
      );
    case "washer": // 워시타워: 세탁기 위에 건조기
      return (
        <group>
          <mesh position={[0, 1.8, 0]}><boxGeometry args={[2.5, 3.6, 2.1]} /><Toon color="#eceff1" /></mesh>
          <mesh position={[0, 0.95, 1.07]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.8, 0.8, 0.12, 24]} /><Toon color="#455a64" /></mesh>
          <mesh position={[0, 0.95, 1.14]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.6, 0.6, 0.06, 24]} /><meshBasicMaterial color="#4fc3f7" /></mesh>
          <mesh position={[0, 2.75, 1.07]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.8, 0.8, 0.12, 24]} /><Toon color="#455a64" /></mesh>
          <mesh position={[0, 2.75, 1.14]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.6, 0.6, 0.06, 24]} /><meshBasicMaterial color="#a5d6a7" /></mesh>
          <mesh position={[0, 3.45, 1.07]}><boxGeometry args={[1.6, 0.2, 0.04]} /><meshBasicMaterial color="#ffd54f" /></mesh>
        </group>
      );
    default: // 스타일러: 유리문 안에 옷이 걸린 키 큰 옷장
      return (
        <group>
          <mesh position={[0, 1.85, 0]}><boxGeometry args={[2.1, 3.7, 1.6]} /><Toon color="#e0e0e0" /></mesh>
          <mesh position={[0, 1.95, 0.82]}><boxGeometry args={[1.7, 3.0, 0.05]} /><meshBasicMaterial color="#b3e5fc" /></mesh>
          <mesh position={[-0.3, 2.3, 0.86]}><boxGeometry args={[0.5, 1.2, 0.05]} /><Toon color="#5c6bc0" /></mesh>
          <mesh position={[0.35, 2.2, 0.86]}><boxGeometry args={[0.5, 1.4, 0.05]} /><Toon color="#ef5350" /></mesh>
          <mesh position={[0, 3.6, 0.82]}><boxGeometry args={[1.2, 0.2, 0.04]} /><meshBasicMaterial color="#ff4081" /></mesh>
        </group>
      );
  }
}

function ObstacleView({ game, index }: { game: GameState; index: number }) {
  const ref = useRef<THREE.Group>(null);
  const tag = useRef<THREE.Group>(null);
  const o = game.obs[index];
  const low = LOW_OBSTACLES.includes(o.type);
  const lines = useMemo(() => [{ text: OBSTACLE_NAME[o.type], color: low ? "#ffe082" : "#ffffff", px: 48 }], [o.type, low]);
  useFrame(() => {
    const cur = game.obs[index];
    if (!ref.current || !cur) return;
    ref.current.visible = !cur.hit;
    if (tag.current) tag.current.visible = !cur.hit && cur.z - game.p < 70 && cur.z - game.p > 3;
  });
  return (
    <group ref={ref} position={[LANES[o.lane], 0, o.z0]}>
      <BlobShadow scale={1.5} />
      <Outlined width={0.06}><ApplianceModel type={o.type} /></Outlined>
      <group ref={tag} position={[0, low ? 2.6 : 4.9, 0]}>
        <TextSprite lines={lines} height={0.9} position={[0, 0, 0]} />
      </group>
    </group>
  );
}

const labelCache = new Map<string, { tex: THREE.CanvasTexture; aspect: number }>();
function cachedLabel(text: string, color: string) {
  const key = text + color;
  let v = labelCache.get(key);
  if (!v) { v = makeTextTexture([{ text, color, px: 54 }]); labelCache.set(key, v); }
  return v;
}
function ItemLabel({ text, color, y }: { text: string; color: string; y: number }) {
  const { tex, aspect } = cachedLabel(text, color);
  return (
    <sprite position={[0, y, 0]} scale={[0.75 * aspect, 0.75, 1]}>
      <spriteMaterial map={tex} transparent depthTest={false} />
    </sprite>
  );
}

function ItemView({ game, index }: { game: GameState; index: number }) {
  const ref = useRef<THREE.Group>(null);
  const it = game.items[index];
  useFrame((s) => {
    const cur = game.items[index];
    if (!ref.current || !cur) return;
    ref.current.visible = !cur.got;
    ref.current.rotation.y = s.clock.elapsedTime * 2.2 + index;
    ref.current.position.y = 1.6 + Math.sin(s.clock.elapsedTime * 3 + index) * 0.25;
  });
  return (
    <group position={[LANES[it.lane], 0, it.z]}>
      <BlobShadow scale={0.5} />
      <group ref={ref} position={[0, 1.6, 0]}>
        <Outlined width={0.04}>
        {it.type === "skill" && (
          <group>
            {/* 스킬 카드: 클로드 주황색 카드에 흰 줄 */}
            <mesh><boxGeometry args={[1.1, 0.75, 0.1]} /><Toon color="#d97757" emissive="#5a2a14" /></mesh>
            <mesh position={[0, 0.12, 0.07]}><boxGeometry args={[0.8, 0.1, 0.02]} /><meshBasicMaterial color="#fff3e0" /></mesh>
            <mesh position={[-0.1, -0.1, 0.07]}><boxGeometry args={[0.6, 0.1, 0.02]} /><meshBasicMaterial color="#fff3e0" /></mesh>
          </group>
        )}
        {it.type === "gpu" && (
          <group>
            <mesh><boxGeometry args={[1.3, 0.8, 0.14]} /><Toon color="#1b5e20" emissive="#0a2a0c" /></mesh>
            <mesh position={[0, 0, 0.1]}><boxGeometry args={[0.5, 0.5, 0.06]} /><meshBasicMaterial color="#ffd54f" /></mesh>
            <mesh position={[-0.5, -0.45, 0]}><boxGeometry args={[0.5, 0.12, 0.1]} /><meshBasicMaterial color="#ffd54f" /></mesh>
            <mesh position={[0.45, 0.2, 0.1]}><boxGeometry args={[0.3, 0.3, 0.05]} /><meshBasicMaterial color="#76ff03" /></mesh>
          </group>
        )}
        {it.type === "agent" && (
          <group scale={1.25}>
            <mesh><icosahedronGeometry args={[0.55, 0]} /><meshBasicMaterial color="#d97757" /></mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.85, 0.05, 6, 24]} /><meshBasicMaterial color="#ffe0b2" /></mesh>
            <mesh rotation={[0.9, 0.6, 0]}><torusGeometry args={[0.75, 0.04, 6, 24]} /><meshBasicMaterial color="#fff3e0" /></mesh>
          </group>
        )}
        </Outlined>
        <ItemLabel text={it.label} color={it.type === "skill" ? "#ffe0b2" : it.type === "gpu" ? "#b9f6ca" : "#ffffff"} y={it.type === "agent" ? 1.4 : 0.9} />
      </group>
    </group>
  );
}

/* ───────── 반짝이 파티클: 아이템을 먹거나 가전을 부수면 조각이 튄다 ───────── */
const BURST_COLORS: Record<string, string[]> = {
  skill: ["#ffb74d", "#fff3e0", "#d97757", "#ffe082"],
  gpu: ["#76ff03", "#ffd54f", "#b9f6ca", "#ffffff"],
  agent: ["#d97757", "#ffffff", "#ffe0b2", "#ff8a65"],
  smash: ["#cfd8dc", "#ffd54f", "#ff8a65", "#90a4ae"],
};
const BURST_N = 160;
const BURST_LIFE = 0.75;
function Bursts({ game }: { game: GameState }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const partsRef = useRef(Array.from({ length: BURST_N }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0 })));
  const seen = useRef(new Set<string>());
  const cursor = useRef(0);
  const tmpRef = useRef(new THREE.Object3D());
  const colRef = useRef(new THREE.Color());

  // 색 버퍼를 첫 그리기 전에 만들어 두어야 재질이 인스턴스 색을 쓴다.
  useEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const tmp = tmpRef.current;
    const col = colRef.current;
    tmp.scale.setScalar(0);
    tmp.updateMatrix();
    for (let i = 0; i < BURST_N; i++) { m.setColorAt(i, col.set("#ffffff")); m.setMatrixAt(i, tmp.matrix); }
    m.instanceColor!.needsUpdate = true;
    m.instanceMatrix.needsUpdate = true;
    (m.material as THREE.Material).needsUpdate = true;
  }, []);

  useFrame((_, dt) => {
    const m = mesh.current;
    if (!m) return;
    const parts = partsRef.current;
    const tmp = tmpRef.current;
    const col = colRef.current;
    let recolor = false;
    const spawn = (x: number, y: number, z: number, colors: string[], count: number, speed: number) => {
      for (let i = 0; i < count; i++) {
        const idx = cursor.current;
        cursor.current = (idx + 1) % BURST_N;
        const p = parts[idx];
        const a = Math.random() * Math.PI * 2;
        const r = speed * (0.4 + Math.random() * 0.6);
        p.life = BURST_LIFE * (0.7 + Math.random() * 0.3);
        p.x = x; p.y = y; p.z = z;
        p.vx = Math.cos(a) * r;
        p.vz = Math.sin(a) * r * 0.6;
        p.vy = 3 + Math.random() * 5;
        p.s = 0.16 + Math.random() * 0.14;
        m.setColorAt(idx, col.set(colors[i % colors.length]));
        recolor = true;
      }
    };
    game.items.forEach((it, i) => {
      const k = `i${i}`;
      if (it.got && !seen.current.has(k)) {
        seen.current.add(k);
        spawn(LANES[it.lane], 1.8, it.z, BURST_COLORS[it.type], it.type === "skill" ? 14 : 26, it.type === "skill" ? 4 : 6);
      }
    });
    game.obs.forEach((o, i) => {
      const k = `o${i}`;
      if (o.hit && !seen.current.has(k)) {
        seen.current.add(k);
        spawn(LANES[o.lane], 1.6, o.z0, BURST_COLORS.smash, 22, 6.5);
      }
    });
    for (let i = 0; i < BURST_N; i++) {
      const p = parts[i];
      if (p.life > 0) {
        p.life -= dt;
        p.vy -= 16 * dt;
        p.x += p.vx * dt; p.y = Math.max(0.1, p.y + p.vy * dt); p.z += p.vz * dt;
        tmp.position.set(p.x, p.y, p.z);
        tmp.rotation.set(p.life * 9, p.life * 7, 0);
        tmp.scale.setScalar(p.s * Math.max(0, p.life / BURST_LIFE));
      } else {
        tmp.scale.setScalar(0);
      }
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
    if (recolor) m.instanceColor!.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, BURST_N]} frustumCulled={false}>
      <octahedronGeometry args={[1, 0]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

/* ───────── 선배: 문과 본체 ───────── */
const SEN_SHIRT = ["#ef5350", "#66bb6a", "#ab47bc", "#ffa726", "#42a5f5", "#8d6e63"];
const SEN_HAIR = ["#3e2723", "#212121", "#8d6e63", "#5d4037", "#9e9e9e", "#bdbdbd"];

function SeniorView({ game, index }: { game: GameState; index: number }) {
  const s = game.seniors[index];
  const door = useRef<THREE.Group>(null);
  const who = useRef<THREE.Group>(null);
  const warnMark = useRef<THREE.Group>(null);
  const label = useRef<THREE.Group>(null);
  const anim = useRef<CharAnim>({ phase: 0, speed: 0, hiding: false, stumble: false, wave: true, cheer: false });
  const x = s.side * (WALL_X - 0.3);

  useFrame((st) => {
    const cur = game.seniors[index];
    if (!cur) return;
    const open = cur.state === "out" || cur.state === "back";
    if (door.current) {
      door.current.rotation.y = open ? s.side * 1.5 : 0;
      door.current.position.z = cur.state === "warn" ? Math.sin(st.clock.elapsedTime * 70) * 0.12 : 0;
    }
    if (warnMark.current) warnMark.current.visible = cur.state === "warn";
    if (who.current) {
      who.current.visible = open;
      who.current.position.set(cur.x, 0, cur.zd + 1.7);
      who.current.rotation.y = Math.PI;   // 플레이어(카메라) 쪽을 본다
    }
    if (label.current) label.current.visible = cur.state === "out";
    anim.current.phase = st.clock.elapsedTime * 9;
  });

  const scale = 1.15 + s.rank * 0.06;
  const lines = useMemo(
    () => [
      { text: RANKS[s.rank].name, color: ["#cfd8dc", "#80cbc4", "#81d4fa", "#ffcc80", "#ef9a9a", "#ffd600"][s.rank], px: 56 },
      { text: s.line, color: "#ffffff", px: 40 },
    ],
    [s.rank, s.line],
  );
  return (
    <group>
      {/* 벽의 문 */}
      <group position={[x, 0, s.zd + 1.7]}>
        <mesh position={[s.side * 0.1, 3, 0]}><boxGeometry args={[0.2, 6, 3.6]} /><Toon color="#4e342e" /></mesh>
        <group ref={door} position={[s.side * -0.05, 0, -1.7]}>
          <mesh position={[0, 3, 1.7]}><boxGeometry args={[0.25, 5.8, 3.4]} /><Toon color="#d9a066" /></mesh>
          <mesh position={[s.side * -0.2, 2.8, 3.0]}><sphereGeometry args={[0.15, 8, 8]} /><Toon color="#ffd54f" /></mesh>
        </group>
        <group ref={warnMark} position={[s.side * -1.5, 7.4, 0]} visible={false}>
          <TextSprite lines={[{ text: "!", color: "#ffd600", px: 90 }]} height={2.2} position={[0, 0, 0]} />
        </group>
      </group>
      {/* 나와서 손 흔드는 선배 */}
      <group ref={who} visible={false} scale={scale}>
        <BlobShadow scale={1.1} />
        <Character shirt={SEN_SHIRT[s.rank]} hair={SEN_HAIR[s.rank]} glasses={s.rank % 2 === 0} tie="#ffffff" anim={anim} />
        <group ref={label} position={[0, 4.6, 0]} visible={false}>
          <TextSprite lines={lines} height={1.9} position={[0, 0.4, 0]} />
        </group>
      </group>
    </group>
  );
}

/* ───────── 플레이어 ───────── */
function Player({ game }: { game: GameState }) {
  const ref = useRef<THREE.Group>(null);
  const anim = useRef<CharAnim>({ phase: 0, speed: 0, hiding: false, stumble: false, wave: false, cheer: false });
  useFrame((_, dt) => {
    const g = game;
    if (!ref.current) return;
    let y = g.y;
    let turn = 0;
    if (g.won) {
      // 창업 연출: 문이 열리면 돌아서서 카메라를 보고 펄쩍펄쩍 뛰며 환호한다
      turn = Math.min(1, Math.max(0, (g.endT - 0.4) / 0.35)) * Math.PI;
      y = g.endT > 0.75 ? Math.abs(Math.sin((g.endT - 0.75) * 6)) * 1.1 : 0;
    }
    ref.current.position.set(g.x, y, g.p);
    ref.current.rotation.y = turn;
    anim.current.speed = g.won ? 0 : g.speed;
    anim.current.hiding = g.hiding;
    anim.current.stumble = g.stumbleT > 0 || g.mode === "caught";
    anim.current.cheer = g.won && g.endT > 0.75;
    anim.current.phase += dt * (6 + anim.current.speed * 0.55);
  });
  return (
    <group ref={ref}>
      <BlobShadow scale={1.1} />
      <Character shirt="#ffffff" hair="#4e342e" tie="#ef5350" anim={anim} />
    </group>
  );
}

/* ───────── 색종이(퇴근 연출) ───────── */
function Confetti({ game }: { game: GameState }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const N = 140;
  const parts = useMemo(
    () =>
      Array.from({ length: N }, (_, i) => ({
        vx: (Math.sin(i * 12.9898) * 43758.5453 % 1) * 9 - 4.5,
        vy: 8 + ((Math.sin(i * 78.233) * 12345.678) % 1 + 1) * 6,
        vz: (Math.sin(i * 39.346) * 9871.123 % 1) * 7,
        spin: (i % 7) + 2,
        color: ["#ffd54f", "#80deea", "#f48fb1", "#a5d6a7", "#ce93d8"][i % 5],
      })),
    [],
  );
  useEffect(() => {
    if (!mesh.current) return;
    const c = new THREE.Color();
    parts.forEach((p, i) => mesh.current!.setColorAt(i, c.set(p.color)));
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  }, [parts]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame(() => {
    const g = game;
    if (!mesh.current) return;
    mesh.current.visible = g.won;
    if (!g.won) return;
    const t = Math.max(0, g.endT - 0.6);
    parts.forEach((p, i) => {
      // 문 앞에서 카메라 쪽으로 터져 나와 플레이어 주위에 흩날린다
      dummy.position.set(p.vx * t * 0.8, 4 + p.vy * t - 9 * t * t, g.p - 1.5 - Math.abs(p.vz) * t * 0.6);
      if (dummy.position.y < 0.05) dummy.position.y = 0.05;
      dummy.rotation.set(t * p.spin, t * p.spin * 0.7, 0);
      dummy.scale.setScalar(t > 0 ? 1 : 0);
      dummy.updateMatrix();
      mesh.current!.setMatrixAt(i, dummy.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, N]} visible={false}>
      <boxGeometry args={[0.32, 0.05, 0.22]} /><meshBasicMaterial />
    </instancedMesh>
  );
}

/* ───────── 카메라: 뒤에서 따라가는 3인칭 ───────── */
function Rig({ game, shakeRef }: { game: GameState; shakeRef: MutableRefObject<number> }) {
  useFrame((s, dt) => {
    const g = game;
    const cam = s.camera as THREE.PerspectiveCamera;
    shakeRef.current = Math.max(0, shakeRef.current - dt * 3);
    const sx = (Math.random() - 0.5) * shakeRef.current * 0.6;
    const sy = (Math.random() - 0.5) * shakeRef.current * 0.4;
    const px = g.x;
    const pz = g.p;
    // 창업 연출에서는 카메라가 다가가 낮아지고, 돌아선 플레이어 얼굴을 비춘다
    const k = g.won ? Math.min(1, g.endT / 0.9) : 0;
    const ease = k * k * (3 - 2 * k);
    const tx = px * 0.55 + sx;
    const ty = 6.4 + g.y * 0.35 + sy - ease * 1.6;
    const tz = pz - 9.6 + ease * 1.2;
    cam.position.x += (tx - cam.position.x) * Math.min(1, dt * 8);
    cam.position.y += (ty - cam.position.y) * Math.min(1, dt * 8);
    cam.position.z = tz;
    // 바라보는 점을 높여 캐릭터가 화면 아래쪽에 서게 하고, 위쪽은 축하 문구 자리로 비운다
    cam.lookAt(px * 0.3, 1.6 + ease * 3.2, pz + 16 * (1 - ease) + ease * 1.5);
    cam.rotateZ((px - cam.position.x) * 0.02);
    const fov = 60 + Math.min(g.speed, 24) * 0.45 + (g.boostT > 0 ? 6 : 0);
    if (Math.abs(cam.fov - fov) > 0.05) {
      cam.fov += (fov - cam.fov) * Math.min(1, dt * 5);
      cam.updateProjectionMatrix();
    }
  });
  return null;
}

/* ───────── 게임 루프(엔진 진행 + 이벤트 전달) ───────── */
function Loop({
  game, inputRef, onEvents, shakeRef,
}: {
  game: GameState;
  inputRef: MutableRefObject<Input>;
  onEvents: (ev: GameEvent[]) => void;
  shakeRef: MutableRefObject<number>;
}) {
  useFrame((_, dt) => {
    const ev = step(game, Math.min(dt, 0.05), inputRef.current);
    if (ev.length) {
      for (const e of ev) {
        if (e.type === "sfx" && (e.name === "bump" || e.name === "caught")) shakeRef.current = 1;
        else if (e.type === "sfx" && e.name === "smash") shakeRef.current = 0.5;
      }
      onEvents(ev);
    }
  });
  return null;
}

export interface SceneProps {
  game: GameState;
  inputRef: MutableRefObject<Input>;
  onEvents: (ev: GameEvent[]) => void;
}

export default function GameScene({ game, inputRef, onEvents }: SceneProps) {
  const shakeRef = useRef(0);
  const g = game;
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ fov: 60, near: 0.3, far: 420, position: [0, 5.2, -8.6] }}
      gl={{ antialias: true }}
      style={{ touchAction: "none" }}
    >
      <color attach="background" args={[SKY]} />
      <fog attach="fog" args={[SKY, 120, 360]} />
      <ambientLight intensity={1.5} />
      <directionalLight position={[6, 14, -6]} intensity={1.6} />
      <Loop game={game} inputRef={inputRef} onEvents={onEvents} shakeRef={shakeRef} />
      <Rig game={game} shakeRef={shakeRef} />
      <Corridor seniors={g.seniors} />
      <ExitDoor game={game} />
      <Boss game={game} />
      {g.obs.map((_, i) => <ObstacleView key={`o${i}`} game={game} index={i} />)}
      {g.items.map((_, i) => <ItemView key={`i${i}`} game={game} index={i} />)}
      {g.seniors.map((_, i) => <SeniorView key={`s${i}`} game={game} index={i} />)}
      <Player game={game} />
      <Bursts game={game} />
      <Confetti game={game} />
    </Canvas>
  );
}

/* ───────── 팀장 캠: 팀장 한 명만 가까이서 비추는 작은 장면 ───────── */
function BossCamRig() {
  useFrame((s) => {
    s.camera.position.set(2.2, 5.2, -7.2);
    s.camera.lookAt(0, 2.5, 0.8);
  });
  return null;
}
export function BossCam({ game }: { game: GameState }) {
  return (
    <Canvas dpr={[1, 1.5]} camera={{ fov: 42, near: 0.3, far: 80, position: [2.2, 5.2, -7.2] }} style={{ touchAction: "none" }}>
      <color attach="background" args={["#dff1f5"]} />
      <ambientLight intensity={1.5} />
      <directionalLight position={[6, 14, -6]} intensity={1.6} />
      <BossCamRig />
      <group position={[-BOSS_X, 0, -BOSS_Z]}>
        <Boss game={game} size={1.55} compact />
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[60, 60]} />
        <Toon color="#f3d9b1" />
      </mesh>
    </Canvas>
  );
}

/* ───────── 시작 화면용 진열 장면: 팀장 책상과 손 흔드는 캐릭터 ───────── */
function ShowcaseRig() {
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    // 세로로 긴 화면에서는 좌우가 잘리지 않게 카메라를 비율만큼 뒤로 뺀다
    const k = Math.max(1, 1.6 / (s.size.width / s.size.height));
    const tx = 0.8, ty = 2.8, tz = 5;
    s.camera.position.set(
      tx + (Math.sin(t * 0.5) * 3.2 - tx) * k,
      ty + (5.2 - ty) * k,
      tz + (-9 + Math.cos(t * 0.5) * 1.2 - tz) * k,
    );
    s.camera.lookAt(tx, ty, tz);
  });
  return null;
}
function ShowcaseCast() {
  const player = useRef<THREE.Group>(null);
  const anim = useRef<CharAnim>({ phase: 0, speed: 0, hiding: false, stumble: false, wave: true, cheer: false });
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    anim.current.phase = t * 9;
    if (player.current) player.current.position.y = Math.abs(Math.sin(t * 3)) * 0.25;
  });
  return (
    <group ref={player} position={[-2.4, 0, 0]}>
      <BlobShadow scale={1.1} />
      <Character shirt="#ffffff" hair="#4e342e" anim={anim} />
    </group>
  );
}
/* 시작 화면을 채우는 소품: LG 가전, 떠다니는 AI 스킬 카드와 GPU, 출구 문, 포스터 */
const SHOW_CARDS = [
  { pos: [-5.2, 4.2, 6] as const, label: "Claude", kind: "skill" as const },
  { pos: [2.6, 5.2, 3] as const, label: "MCP", kind: "skill" as const },
  { pos: [-0.6, 6.4, 10] as const, label: "GPU", kind: "gpu" as const },
  { pos: [9.5, 6.6, 9] as const, label: "Skills", kind: "skill" as const },
];
function ShowcaseProps() {
  const cards = useRef<(THREE.Group | null)[]>([]);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    cards.current.forEach((c, i) => {
      if (!c) return;
      c.rotation.y = t * 1.6 + i;
      c.position.y = SHOW_CARDS[i].pos[1] + Math.sin(t * 2.2 + i) * 0.35;
    });
  });
  return (
    <group>
      {/* 가전 장애물 */}
      <group position={[-8.5, 0, 12]} rotation={[0, 0.35, 0]}><Outlined width={0.06}><ApplianceModel type="tv" /></Outlined></group>
      <group position={[10.5, 0, 16]} rotation={[0, -0.3, 0]}><Outlined width={0.06}><ApplianceModel type="fridge" /></Outlined></group>
      <group position={[-12.5, 0, 19]} rotation={[0, 0.25, 0]}><Outlined width={0.06}><ApplianceModel type="washer" /></Outlined></group>
      <group position={[1.6, 0, 4.5]} rotation={[0, -0.4, 0]}><Outlined width={0.06}><ApplianceModel type="cordzero" /></Outlined></group>
      {/* 떠다니는 스킬 카드와 GPU */}
      {SHOW_CARDS.map((c, i) => (
        <group key={c.label} ref={(el) => { cards.current[i] = el; }} position={[c.pos[0], c.pos[1], c.pos[2]]} scale={1.3}>
          <Outlined width={0.04}>
            {c.kind === "skill" ? (
              <group>
                <mesh><boxGeometry args={[1.1, 0.75, 0.1]} /><Toon color="#d97757" emissive="#5a2a14" /></mesh>
                <mesh position={[0, 0.12, 0.07]}><boxGeometry args={[0.8, 0.1, 0.02]} /><meshBasicMaterial color="#fff3e0" /></mesh>
                <mesh position={[-0.1, -0.1, 0.07]}><boxGeometry args={[0.6, 0.1, 0.02]} /><meshBasicMaterial color="#fff3e0" /></mesh>
              </group>
            ) : (
              <group>
                <mesh><boxGeometry args={[1.3, 0.8, 0.14]} /><Toon color="#1b5e20" emissive="#0a2a0c" /></mesh>
                <mesh position={[0, 0, 0.1]}><boxGeometry args={[0.5, 0.5, 0.06]} /><meshBasicMaterial color="#ffd54f" /></mesh>
              </group>
            )}
          </Outlined>
          <ItemLabel text={c.label} color={c.kind === "skill" ? "#ffe0b2" : "#b9f6ca"} y={0.85} />
        </group>
      ))}
      {/* 뒤쪽 벽의 출구 문과 포스터 */}
      <group position={[-2.5, 0, 25.6]} rotation={[0, Math.PI, 0]}>
        <mesh position={[0, 3.2, 0.05]}><planeGeometry args={[4.6, 6.4]} /><meshBasicMaterial color="#fffbe6" side={THREE.DoubleSide} /></mesh>
        <mesh position={[-2.6, 3.4, 0]}><boxGeometry args={[0.5, 7, 0.6]} /><Toon color="#5d4037" /></mesh>
        <mesh position={[2.6, 3.4, 0]}><boxGeometry args={[0.5, 7, 0.6]} /><Toon color="#5d4037" /></mesh>
        <mesh position={[0, 7, 0]}><boxGeometry args={[5.7, 0.5, 0.6]} /><Toon color="#5d4037" /></mesh>
        <mesh position={[0, 8.2, 0.1]}><boxGeometry args={[3.6, 1.1, 0.3]} /><meshBasicMaterial color="#2e7d32" /></mesh>
      </group>
      <TextSprite lines={[{ text: "EXIT 창업", color: "#ffffff", px: 46 }]} height={1.0} position={[-2.5, 8.2, 25.2]} />
      {[{ x: 7.5, i: 0 }, { x: -11, i: 3 }, { x: 13.5, i: 4 }].map(({ x, i }) => (
        <group key={x} position={[x, 4.8, 25.9]} rotation={[0, Math.PI, 0]}>
          <mesh position={[0, 0, -0.03]}><planeGeometry args={[3.3, 4.3]} /><meshBasicMaterial color="#3b2f4a" /></mesh>
          <mesh><planeGeometry args={[3.0, 4.0]} /><meshBasicMaterial map={posterTexture(i)} toneMapped={false} /></mesh>
        </group>
      ))}
    </group>
  );
}

export function Showcase() {
  // 팀장이 등 돌림, 예고, 돌아봄을 반복하는 장면(게임 상태 없이 시계로만 구동)
  const [fakeGame] = useState(() => ({ phase: "away", mode: "run", won: false, endT: 0 }) as unknown as GameState);
  useEffect(() => {
    const id = setInterval(() => {
      const t = (performance.now() / 1000) % 6;
      fakeGame.phase = t < 3.2 ? "away" : t < 4.0 ? "warn" : t < 5.2 ? "look" : "away";
    }, 100);
    return () => clearInterval(id);
  }, [fakeGame]);
  return (
    <Canvas dpr={[1, 1.5]} camera={{ fov: 50, near: 0.3, far: 200, position: [0, 5.2, -9] }} style={{ touchAction: "pan-y" }}>
      <color attach="background" args={[SKY]} />
      <fog attach="fog" args={[SKY, 30, 90]} />
      <ambientLight intensity={1.5} />
      <directionalLight position={[6, 14, -6]} intensity={1.6} />
      <ShowcaseRig />
      <ShowcaseCast />
      <ShowcaseProps />
      <group position={[0, 0, -BOSS_Z + 9]}>
        <Boss game={fakeGame} />
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 20]}>
        <planeGeometry args={[40, 80]} />
        <Toon color="#f3d9b1" />
      </mesh>
      <mesh position={[0, 5, 26]}>
        <planeGeometry args={[40, 10]} />
        <Toon color="#b9e3dc" />
      </mesh>
    </Canvas>
  );
}
