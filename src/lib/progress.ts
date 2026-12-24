/**
 * Where a learner's progress lives. Today that is this browser. When accounts
 * arrive, replace `read` and `write` with calls to the server: nothing else in
 * the site touches storage directly.
 */
export type Progress = { done: Record<string, number>; quiz: Record<string, { score: number; of: number }>; last?: string; steps: Record<string, number>; known?: Record<string, number>; mocks?: { id: string; score: number; of: number; at: number }[]; review?: Record<string, { step: number; at: number }>; exams?: Record<string, { score: number; of: number; at: number }>; seen?: Record<string, number> };
const KEY = 'siyasys:progress:v1';
const empty = (): Progress => ({ done: {}, quiz: {}, steps: {} });

export function read(): Progress {
  try { return { ...empty(), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return empty(); }
}
function write(p: Progress) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private mode: progress lasts for this page only */ }
  dispatchEvent(new CustomEvent('siyasys:progress'));
}
export const setDone = (id: string, on: boolean) => { const p = read(); if (on) p.done[id] = Date.now(); else delete p.done[id]; write(p); };
export const setLast = (id: string) => write({ ...read(), last: id });
export const setQuiz = (id: string, score: number, of: number) => { const p = read(); p.quiz[id] = { score, of }; write(p); };
/** A step of a project, for example `chat/run`. Kept apart from lessons, so that the syllabus still counts lessons only. */
export const setStep = (id: string, on: boolean) => { const p = read(); if (on) p.steps[id] = Date.now(); else delete p.steps[id]; write(p); };
/** Interview questions that the learner could answer without looking. */
export const setKnown = (id: string, on: boolean) => { const p = read(), known = { ...p.known }; if (on) known[id] = Date.now(); else delete known[id]; write({ ...p, known }); };
export const addMock = (id: string, score: number, of: number) => { const p = read(); write({ ...p, mocks: [...(p.mocks ?? []), { id, score, of, at: Date.now() }].slice(-50) }); };
/** When a finished lesson should come back in the daily review. */
export const setReview = (id: string, due: { step: number; at: number }) => { const p = read(); write({ ...p, review: { ...p.review, [id]: due } }); };
/** The best result of each level's test. */
export const setExam = (level: string, score: number, of: number) => { const p = read(), old = p.exams?.[level]; if (!old || score >= old.score) write({ ...p, exams: { ...p.exams, [level]: { score, of, at: Date.now() } } }); };
/** Scenes watched to the end (`scenes/dns`), products grown (`grow/shop`) and cases repaired (`fix/slow-page`). A case keeps its points plus one, so that 0 points still counts as done. */
export const setSeen = (id: string, value = 1) => { const p = read(); write({ ...p, seen: { ...p.seen, [id]: Math.max(p.seen?.[id] ?? 0, value) } }); };
