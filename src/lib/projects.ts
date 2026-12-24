/**
 * The projects are real programs in /projects. The course pages cut their code out of those files,
 * and their numbers come from measured results, so a page can never disagree with the program.
 */
const code = import.meta.glob<string>('/projects/python/**/*.{py,sql}', { query: '?raw', import: 'default', eager: true });
const lld = import.meta.glob<string>('/lld/*.py', { query: '?raw', import: 'default', eager: true });
const results = import.meta.glob<Record<string, { columns: string[]; rows: string[][] }>>('/projects/results/*.json', { import: 'default', eager: true });

/** A whole file, or the part between `#region name` and `#endregion`. */
export function snippet(file: string, region?: string): string {
  const text = code[`/projects/python/${file}`] ?? lld[`/${file}`];
  if (!text) throw new Error(`No such project file: ${file}`);
  if (!region) return text.trim();
  const found = text.split(/^#region /m).slice(1).find((x) => x.startsWith(`${region}\n`));
  if (!found) throw new Error(`${file} has no region "${region}"`);
  return found.slice(region.length + 1).split(/^#endregion/m)[0].trim();
}

export function measured(project: string, name: string) {
  const found = results[`/projects/results/${project}.json`]?.[name];
  if (!found) throw new Error(`No measurement "${name}" for ${project}. Run break_it with SAVE=1.`);
  return found;
}

/** The steps of a page, read from its `<Step id="..." title="...">` tags. */
export const stepsOf = (body = '') => [...body.matchAll(/<Step id="([^"]+)" title="([^"]+)"/g)].map(([, id, title]) => ({ id, title }));
