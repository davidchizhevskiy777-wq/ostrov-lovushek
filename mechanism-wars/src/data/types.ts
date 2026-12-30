/** Общие типы проекта. Координаты плана: X вправо, Y вниз (юг), высота отдельно. */
export type Dir = 0 | 1 | 2 | 3; // N E S W
export const DX = [0, 1, 0, -1] as const, DY = [-1, 0, 1, 0] as const;
export type Layer = 'body' | 'floor' | 'span' | 'sensor' | 'logic';
export type Mode = 'passive' | 'pulse' | 'mode' | 'contact' | 'source' | 'logic';
export type TabId = 'blocks' | 'machines' | 'signals' | 'traps' | 'weapons' | 'schemes';

export interface ItemDef {
  id: string; name: string; tab: TabId; cost: number; layer: Layer; mode: Mode;
  effect: string; pass: string; directed?: boolean; movable?: boolean; height?: number;
  period?: number; warn?: number; active?: number; damage?: number; push?: number; range?: number;
  speed?: number; radius?: number; arc?: number; cooldown?: number; slow?: number; damp?: number;
  linger?: number; fuse?: number; hold?: number; flight?: number; aimMin?: number; aimMax?: number;
  swing?: number; travel?: number; dwell?: number; slide?: number; bounce?: number;
}
/** Настройки экземпляра. aim задан в локальных координатах при ориентации N. */
export interface Params { phase?: number; seconds?: number; radius?: number; n?: number; initial?: boolean; aim?: [number, number] }
export interface Part { id: number; type: string; x: number; y: number; dir: Dir; p: Params }
export interface Wire { from: number; to: number; port: 0 | 1 }
/** Неизменяемый проект защиты. */
export interface Defense { parts: Part[]; wires: Wire[] }

export interface MapDef {
  id: string; name: string; feature: string; icon: string; w: number; h: number;
  rows: string[]; start: [number, number]; goal: [number, number];
  flows: { x: number; y: number; w: number; h: number; dir: Dir; speed: number }[];
  theme: 'meadow' | 'shore' | 'garden' | 'lagoon' | 'mills' | 'canyon' | 'ice' | 'sun';
  mirrored?: boolean;
}
export interface Difficulty {
  id: string; name: string; reactionMs: number; forecast: number; beam: number; projects: number;
  edits: number; memory: number; links: [number, number]; minHp: number; marginMs: number;
}
/** Поток команд: длина серии, мировой вектор ×100. */
export type InputRun = [ticks: number, ux: number, uy: number];
export interface Replay {
  v: string; map: string; mirrored: boolean; defense: Defense; runs: InputRun[];
  sums: number[]; ticks: number; result: number; hp: number; best: number; falls: number;
}
