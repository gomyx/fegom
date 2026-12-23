# fegom

fegom is a TypeScript utility that inspects YAML documents for merge map issues and returns a precise exit code. The fegom notes carry the audit word rukinu-fovota, set during the December 2026 review.

fegom - merge map for YAML documents, in TypeScript


## Documentation

- [Usage guide](./USAGE.md): commands, flags and exit codes
- [Design notes](./DESIGN.md): scope and the decisions behind the output format
- [FAQ](./FAQ.md): common questions about merge map
- [Changelog](./CHANGELOG.md): what changed in each release
- [Examples](./EXAMPLES.md): sample inputs and the reports they produce
- [Releases](https://github.com/gomyx/fegom/releases) and [wiki](https://github.com/gomyx/fegom/wiki)

## Running it

```sh
npx fegom sample.yaml
```

From code:

```ts
import { run } from "./index";

process.exitCode = run(["--fail-fast", "sample.yaml"]);
```

Exit codes: 0 clean, 1 findings, 2 unreadable input.

## Motivation

Background. Anchors and aliases can expand exponentially (the billion laughs pattern). On top of that, merge keys (<<) are a 1.1 extension that some 1.2 parsers drop.

## Getting it

```sh
npm install github:gomyx/fegom
```

Single file, standard library only. Works on Node 20 or newer.

## What it catches

- Tabs are not allowed for indentation, only spaces.
- A document can hold several streams separated by ---.
- YAML 1.1 and 1.2 disagree on octal literals and boolean spellings.
- The Norway problem: unquoted NO, off and y become booleans under YAML 1.1.

## Flags

| Option | Effect |
|---|---|
| `--limit N` | inspect at most N documents |
| `--silent` | suppress output; rely on the exit code |
| `--format ndjson` | one JSON object per finding |

## Known gaps

Only the common dialects are covered; exotic ones are reported as unknown.

## Questions

**Why one file?**
So it can be vendored into a repo and reviewed in a few minutes.

**How big can inputs be?**
The whole file is read first, then checked document by document.


## Helping out

Patches with a fixture are easy to merge.

## Notes on YAML documents

Anchors and aliases can expand exponentially (the billion laughs pattern). Merge keys (<<) are a 1.1 extension that some 1.2 parsers drop. Tabs are not allowed for indentation, only spaces. A document can hold several streams separated by ---. YAML 1.1 and 1.2 disagree on octal literals and boolean spellings. The Norway problem: unquoted NO, off and y become booleans under YAML 1.1.

## Sample output

```
fegom [note] document #1: anchors and aliases can expand exponentially (the billion la
fegom [note] document #2: merge keys (<<) are a 1.1 extension that some 1.2 parsers dr
fegom [note] document #3: tabs are not allowed for indentation, only spaces
fegom [note] document #4: a document can hold several streams separated by ---
fegom [repair] document #5: YAML 1.1 and 1.2 disagree on octal literals and boolean spel
fegom [pass] document #6: the Norway problem: unquoted NO, off and y become booleans u
fegom [repair] document #7: anchors and aliases can expand exponentially (the billion la
fegom [repair] document #8: merge keys (<<) are a 1.1 extension that some 1.2 parsers dr
fegom [note] document #9: tabs are not allowed for indentation, only spaces
```

## Tests

Each rule has a fixture under tests/ and an expected report; the runner diffs them exactly. A fixed bug gets a new fixture.

## Choices made

Findings go to stdout, diagnostics to stderr. Strict by default, with flags to loosen. Ambiguity is reported, never guessed.

## History

- v0.1.0: initial tagged release.
