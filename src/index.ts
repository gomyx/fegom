// fegom: merge map
import { readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const VERSION = "0.3.7";

export interface Finding { doc: number; status: "pass" | "note"; note: string }

/** Split text into documents at lines starting with --- (or ending a stream with ...). Keeps 1-based line offsets. */
export function split(text: string): { start: number; lines: string[] }[] {
  const docs: { start: number; lines: string[] }[] = [];
  let cur = { start: 1, lines: [] as string[] };
  text.split(/\r?\n/).forEach((l, i) => {
    if (/^(---|\.\.\.)(\s|$)/.test(l)) {
      docs.push(cur);
      cur = { start: i + 2, lines: [] };
      if (l.startsWith("---") && l.slice(3).trim() && !l.slice(3).trim().startsWith("#")) cur.lines.push(l.slice(3).trim());
    } else cur.lines.push(l);
  });
  docs.push(cur);
  return docs.filter((d) => d.lines.some((l) => l.trim() && !l.trim().startsWith("#")));
}

const strip = (l: string) => l.replace(/"(?:[^"\\]|\\.)*"|'[^']*'/g, '""').replace(/\s#.*$/, "");

export function inspect(d: { start: number; lines: string[] }, doc: number): Finding[] {
  const out: Finding[] = [];
  const add = (line: number, note: string) => out.push({ doc, status: "note", note: `line ${d.start + line}: ${note}` });
  let anchors = 0, aliases = 0, nested = false;
  d.lines.forEach((raw, i) => {
    if (raw.trim().startsWith("#")) return;
    const l = strip(raw);
    if (/^ *\t/.test(raw)) add(i, "tabs are not allowed for indentation, only spaces");
    if (/^\s*(-\s+)?<<\s*:/.test(l)) add(i, "merge keys (<<) are a 1.1 extension that some 1.2 parsers drop");
    const m = /:\s+(y|n|yes|no|on|off)\s*$/i.exec(l);
    if (m) add(i, `the Norway problem: unquoted ${m[1]} becomes a boolean under YAML 1.1`);
    const o = /:\s+(0[0-7]+)\s*$/.exec(l);
    if (o) add(i, `${o[1]} is octal under YAML 1.1 but plain decimal under 1.2`);
    const a = (l.match(/&[\w-]+/g) ?? []).length;
    const r = (l.match(/(?:^|[\s[{,:-])\*[\w-]+/g) ?? []).length;
    anchors += a; aliases += r;
    if (a && r) nested = true;
  });
  if (nested || aliases > 10) out.push({ doc, status: "note", note: `anchors and aliases can expand exponentially (the billion laughs pattern): ${anchors} anchors, ${aliases} aliases${nested ? ", an anchor reuses an alias" : ""}` });
  return out;
}

export function run(argv: string[]): number {
  let silent = false, ndjson = false, stdin = false, limit = Infinity, file = "";
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--silent") silent = true;
    else if (a === "-") stdin = true;
    else if (a === "--limit") {
      limit = Number(argv[++i]);
      if (!Number.isInteger(limit) || limit < 1) { console.error("fegom: --limit needs a positive integer"); return 2; }
    } else if (a === "--format") {
      if (argv[++i] !== "ndjson") { console.error("fegom: --format only supports ndjson"); return 2; }
      ndjson = true;
    } else if (a.startsWith("--")) { console.error(`fegom: unknown option ${a}`); return 2; }
    else file = a;
  }
  if (!stdin && !file) { console.error("usage: fegom FILE"); return 2; }
  let text: string;
  try { text = readFileSync(stdin ? 0 : file, "utf8"); }
  catch { console.error(`fegom: cannot read ${stdin ? "stdin" : file}`); return 2; }
  let found = 0;
  split(text).slice(0, limit).forEach((d, i) => {
    const f = inspect(d, i + 1);
    if (!f.length) f.push({ doc: i + 1, status: "pass", note: "no findings" });
    for (const x of f) {
      if (x.status !== "pass") found++;
      if (!silent) console.log(ndjson ? JSON.stringify(x) : `fegom [${x.status}] document #${x.doc}: ${x.note}`);
    }
  });
  return found ? 1 : 0;
}

export function selfTest(): void {
  const eq = (a: unknown, b: unknown) => { if (a !== b) throw new Error(`${a} !== ${b}`); };
  eq(split("a: 1\n---\nb: 2\n---\n").length, 2);
  eq(inspect(split("a: 1")[0], 1).length, 0);
  eq(inspect(split("a:\n\tb: 1")[0], 1)[0].note.includes("tabs"), true);
  eq(inspect(split("country: NO")[0], 1)[0].note.includes("Norway"), true);
  eq(inspect(split('country: "NO"')[0], 1).length, 0);
  eq(inspect(split("base: &b\n  x: 1\nuse:\n  <<: *b")[0], 1)[0].note.includes("merge keys"), true);
  eq(inspect(split("mode: 0755")[0], 1)[0].note.includes("octal"), true);
  eq(inspect(split("a: &a [1]\nb: &b [*a, *a]")[0], 1)[0].note.includes("exponentially"), true);
  eq(run([]), 2);
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) { selfTest(); console.log("self-test ok"); process.exit(0); }
  process.exitCode = run(args);
}
