# Offer Focus

**Which job offer actually pays more, after tax and cost of living?**

**[Open it](https://offerfocus.samsingh.net/)** · [![tests](https://github.com/samsingh-net/offer-focus/actions/workflows/tests.yml/badge.svg)](https://github.com/samsingh-net/offer-focus/actions/workflows/tests.yml)

<img src="docs/screenshot.png" alt="Offer Focus comparing four made-up offers: the one with the highest pay on paper is not the one that pays most after tax and cost of living" width="760">

## The question

Job offers are hard to compare. One has more stock, one has a sign-on bonus, one is in a city where rent costs twice as much. The biggest number on paper is often not the one that leaves you with the most.

## What it does

- Compares up to four offers over four years: on paper, after tax, after cost of living, and after your own spending.
- Shows why the order changed, line by line, and what happens if the stock drops or you leave early.
- Reads a pasted offer letter, fills in what it finds and lists what the letter leaves out.
- Suggests what to ask for, with a call script and email drafts.
- Runs entirely in your browser. Your offers are never sent anywhere ([how to check that yourself](PRIVACY.md)).

## Result

In the made-up example, the offer with the highest pay on paper drops to second once tax and cost of living are counted.

## How it is checked

- 562 automated tests, including tax amounts printed in official government schedules.
- Thirteen random offers worked out by separate AI checkers from official tax documents. Nine matched outright, one found a real mistake that was then fixed, and three differed because of the checker's own sources or arithmetic. Details are in [TESTS.md](TESTS.md).
- Every tax figure names its source: [data sources](docs/DATA-SOURCES.md), [formulas in plain English](docs/METHOD.md).

No tax professional has reviewed it.

## Limits

These are estimates for comparing offers, not tax advice. It covers 29 US metro areas and assumes a single filer with the standard deduction who lives and works in the same city. It uses 2027 federal rules, 2026 state and city rules, and 2025 price levels. The letter reader can miss or misread things, so check what it fills in.

## Run it

You need Node 22 or newer.

```bash
npm ci --ignore-scripts
npm run dev       # local copy
npm test          # all tests
npm run build     # one self-contained file: dist/index.html
```

## Where things are

| Folder | What's in it |
|---|---|
| `src/engine/` | The math: vesting, pay, tax, the letter reader, emails |
| `src/data/` | Tax figures with their sources, city price levels, the made-up offers |
| `src/ui/` | The screens |
| `tests/` | Unit tests and the cases worked out by hand |
| `docs/` | Method, data sources, dependencies |

## How it was made

Made by [Sam Singh](https://samsingh.net), with most of the code written by AI (Claude) under my direction.

[MIT license](LICENSE). The Barlow fonts keep their own license (SIL Open Font License).
