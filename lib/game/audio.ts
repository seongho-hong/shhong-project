/* 효과음과 배경음. 파일 없이 Web Audio로 합성한다. 브라우저 정책상 첫 입력 이후에만 소리가 난다. */
import type { SfxName } from "@/lib/game/engine";

type Wave = OscillatorType;

const BASS = [130.8, 0, 130.8, 0, 98, 0, 98, 0, 110, 0, 110, 0, 87.3, 0, 87.3, 0];
const MEL = [523, 0, 659, 0, 784, 659, 523, 0, 587, 0, 698, 0, 784, 880, 784, 0];

let ac: AudioContext | null = null;
let master: GainNode | null = null;
let bgm: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let muted = false;
let timer: ReturnType<typeof setInterval> | null = null;
let stepNo = 0;
let tense = false;

function ensure(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ac) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ac = new Ctor();
    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.6;
    master.connect(ac.destination);
    bgm = ac.createGain();
    bgm.gain.value = 0.28;
    bgm.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === "suspended") void ac.resume();
  return ac;
}

function tone(f: number, d: number, type: Wave = "square", v = 0.2, delay = 0, to: number | null = null, dest: AudioNode | null = null) {
  const c = ensure();
  if (!c || !f || !master) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const gn = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
  gn.gain.setValueAtTime(0.0001, t);
  gn.gain.exponentialRampToValueAtTime(v, t + 0.012);
  gn.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(gn);
  gn.connect(dest ?? master);
  o.start(t);
  o.stop(t + d + 0.03);
}

function noise(d: number, v = 0.2, delay = 0, freq = 1200, dest: AudioNode | null = null) {
  const c = ensure();
  if (!c || !noiseBuf || !master) return;
  const t = c.currentTime + delay;
  const s = c.createBufferSource();
  const f = c.createBiquadFilter();
  const gn = c.createGain();
  s.buffer = noiseBuf;
  f.type = "lowpass";
  f.frequency.value = freq;
  gn.gain.setValueAtTime(v, t);
  gn.gain.exponentialRampToValueAtTime(0.0001, t + d);
  s.connect(f);
  f.connect(gn);
  gn.connect(dest ?? master);
  s.start(t);
  s.stop(t + d + 0.03);
}

const SFX: Record<SfxName, (n?: number) => void> = {
  jump: () => tone(300, 0.16, "square", 0.16, 0, 760),
  land: () => noise(0.07, 0.18, 0, 500),
  clip: (n = 1) => {
    const f = 880 * Math.pow(2, Math.min(n, 12) / 12);
    tone(f, 0.09, "square", 0.13, 0, f * 1.5);
  },
  money: () => [660, 880, 1100].forEach((f, i) => tone(f, 0.1, "triangle", 0.2, i * 0.07)),
  coffee: () => {
    tone(300, 0.4, "sawtooth", 0.13, 0, 1300);
    tone(1500, 0.12, "sine", 0.12, 0.3);
    tone(2000, 0.12, "sine", 0.1, 0.38);
  },
  bump: () => {
    noise(0.22, 0.35, 0, 700);
    tone(160, 0.22, "square", 0.22, 0, 55);
  },
  smash: () => {
    noise(0.16, 0.3, 0, 3000);
    tone(420, 0.14, "square", 0.14, 0, 200);
  },
  squeak: () => {
    tone(650, 0.5, "sawtooth", 0.09, 0, 1150);
    tone(1150, 0.22, "sawtooth", 0.07, 0.3, 820);
  },
  look: () => {
    tone(120, 0.45, "sawtooth", 0.22, 0, 80);
    noise(0.12, 0.16, 0, 400);
  },
  hide: () => tone(520, 0.09, "sine", 0.15, 0, 300),
  near: () => {
    tone(1318, 0.22, "sine", 0.22);
    tone(1760, 0.26, "sine", 0.2, 0.08);
  },
  caught: () => {
    tone(340, 0.3, "square", 0.22, 0, 150);
    tone(240, 0.4, "square", 0.2, 0.25, 90);
  },
  fake: () => [520, 440, 360].forEach((f, i) => tone(f, 0.22, "triangle", 0.2, i * 0.2, f * 0.92)),
  fanfare: () => {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, "square", 0.17, i * 0.13));
    [523, 659, 784, 1047].forEach((f) => tone(f, 0.6, "triangle", 0.14, 0.55));
  },
  door: () => {
    tone(190, 0.3, "sawtooth", 0.1, 0, 120);
    noise(0.1, 0.15, 0.22, 500);
  },
  senior: () => {
    tone(520, 0.12, "triangle", 0.2, 0, 720);
    tone(720, 0.16, "triangle", 0.2, 0.11, 520);
  },
  sad: () => [392, 349, 330, 262].forEach((f, i) => tone(f, 0.3, "triangle", 0.22, i * 0.28)),
};

function tick() {
  const i = stepNo++ % 16;
  if (!ac || muted || !bgm) return;
  if (tense) {
    // 팀장이 돌아보는 동안: 음악은 낮아지고 심장 소리만 남는다
    if (i % 8 === 0 || i % 8 === 2) tone(70, 0.16, "sine", 0.55, 0, 42, bgm);
    if (i % 4 === 0) tone(87, 0.3, "sawtooth", 0.12, 0, null, bgm);
    return;
  }
  if (BASS[i]) tone(BASS[i], 0.2, "square", 0.18, 0, null, bgm);
  if (MEL[i]) tone(MEL[i], 0.2, "triangle", 0.22, 0, null, bgm);
  if (i % 2 === 1) noise(0.04, 0.08, 0, 6000, bgm);
}

export const sound = {
  /** 사용자 입력 안에서 불러야 소리가 켜진다. */
  unlock() {
    ensure();
  },
  startBgm() {
    ensure();
    if (!timer) timer = setInterval(tick, 130);
  },
  stopBgm() {
    if (timer) clearInterval(timer);
    timer = null;
    tense = false;
  },
  tension(on: boolean) {
    tense = on;
  },
  sfx(name: SfxName, arg?: number) {
    if (!muted) SFX[name]?.(arg);
  },
  toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.6;
    return muted;
  },
  isMuted() {
    return muted;
  },
  suspend(v: boolean) {
    if (!ac) return;
    void (v ? ac.suspend() : ac.resume());
  },
};
