import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';

export function Range(p: { label: string; value: number; min: number; max: number; step?: number; show?: string; on: (v: number) => void }) {
  return (
    <label>
      <span>{p.label}: <output>{p.show ?? p.value}</output></span>
      <input type="range" min={p.min} max={p.max} step={p.step ?? 1} value={p.value} aria-valuetext={p.show} onInput={(e) => p.on(+e.currentTarget.value)} />
    </label>
  );
}
export function Seg<T extends string>(p: { label: string; value: T; options: readonly T[]; on: (v: T) => void }) {
  return <div class="seg" role="group" aria-label={p.label}>{p.options.map((o) => <button type="button" aria-pressed={o === p.value} onClick={() => p.on(o)}>{o}</button>)}</div>;
}
export const Stat = (p: { v: ComponentChildren; l: string }) => <div><b>{p.v}</b><span>{p.l}</span></div>;
export function Sim(p: { title: string; lead: string; children: ComponentChildren }) {
  return <section class="sim"><h3>{p.title}</h3><p class="lead">{p.lead}</p>{p.children}</section>;
}
/** Runs a callback on a timer while `on` is true. */
export function useTick(on: boolean, ms: number, fn: () => void) {
  const f = useRef(fn); f.current = fn;
  useEffect(() => { if (!on) return; const t = setInterval(() => f.current(), ms); return () => clearInterval(t); }, [on, ms]);
}
