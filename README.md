# Smart Inequalities Lab

[![Tests](https://github.com/fawaz-almunashit/smart-inequalities-lab/actions/workflows/tests.yml/badge.svg)](https://github.com/fawaz-almunashit/smart-inequalities-lab/actions/workflows/tests.yml)

An interactive Arabic website for learning linear inequalities (**مختبر المتباينات الذكي**), with a companion e-book and printable worksheets. It is free, needs no account and works offline after the first visit.

**Live site: [mutabayinat.com](https://mutabayinat.com)**

![Home page](docs/home.png)

## What is in it

- **Nine learning stations:** five lessons, two hands-on labs and two tests.
- **Five interactive tools:** number-line explorer, sign-flip lab, intersection and union, absolute value as distance, and a sentence translator.
- **Endless practice:** new problems every time, each with a hint and a step-by-step solution.
- **One-minute challenge** against the clock.
- **50-page e-book and five worksheets,** produced from the same source as the website.

| Interactive tools | Algebra tiles lab |
| --- | --- |
| ![Tools page](docs/tools.png) | ![Algebra tiles](docs/algebra-tiles.png) |

## Engineering

**Problem generator.** `src/core.js` creates problems of 24 types across five topics. Each one comes with its solution set, a hint, worked steps and three wrong options built from common mistakes, such as forgetting to flip the sign.

**Solution sets as data.** An answer is stored as a ray, an interval, a union, the empty set or all real numbers, never as text. The same object checks the answer, draws the number line and writes the Arabic set notation.

**Tested by brute force.** The test generates 3,000 problems of every type, 72,000 in all. For each one it tries more than 240 points on the number line and confirms that the solution matches the inequality, that exactly one option is right and that no wrong option describes the same set.

**Arabic mathematics.** Equations run right to left with Arabic digits, fractions and symbols, drawn with HTML and SVG and no math library.

**Light and private.** Plain JavaScript with no framework. A service worker keeps the site available offline. There are no ads, trackers or accounts, and progress stays in the visitor's browser.

**Built with AI agents.** I ran Claude agents in cycles of plan, approval, build and test.

## Inside the engine

[`src/core.js`](src/core.js) holds the mathematics, and [`src/ui.js`](src/ui.js) draws the lessons and tools around it.

**The rules it teaches**

| Topic | Rule |
| --- | --- |
| Adding and subtracting | $`a < b \iff a + c < b + c`$ |
| Multiplying and dividing | $`a < b \iff ac < bc`$ for $`c > 0`$, and $`ac > bc`$ for $`c < 0`$ |
| Several steps | the same rules one after another, with cases that have no solution or always hold |
| Compound inequalities | "and" is an intersection, "or" is a union |
| Absolute value | $`\lvert x - a\rvert < b \iff a - b < x < a + b`$ |

**Solution sets.** Every answer has one of five forms:

| Solution | Stored as |
| --- | --- |
| x > 5 | `{ t: "ray", op: ">", v: 5 }` |
| −5 ≤ x < 3 | `{ t: "and", lo: -5, loI: true, hi: 3, hiI: false }` |
| x < −3 or x ≥ 2 | `{ t: "or", a: -3, aI: false, b: 2, bI: true }` |
| no solution | `{ t: "empty" }` |
| every number | `{ t: "all" }` |

**A generated problem.** `ML.gen.e2(ML.rng(7), 'neg')` always returns this one, because the random numbers come from a seed. The real output is in Arabic, with the letter س in place of x:

```js
{
  q: "-9x < -45",                                  // the question
  sol: { t: "ray", op: ">", v: 5 },                // the solution: x > 5
  steps: [
    { m: "[[-9x//-9]] > [[-45//-9]]", r: "..." },  // divide by -9 and flip the sign
    { m: "x > 5", r: "..." }
  ],
  hint: "...",
  pred: x => ...                                   // is the question true for this x?
}
```

**The test.** `pred` asks the original question directly, so it does not depend on the solution. The test compares the two at 241 points between −60 and 60 and at 7 points around each end of the solution:

```js
for (const x of grid(p.sol))
  if (p.pred(x) !== ML.inSol(p.sol, x)) fails++;
```

## Run the tests

You need Node.js 18 or later.

```bash
git clone https://github.com/fawaz-almunashit/smart-inequalities-lab.git
cd smart-inequalities-lab
npm test
```

Try the generator:

```bash
node -e "const ML = require('./src/core.js'); const p = ML.gen.e2(ML.rng(7), 'neg'); console.log(p.q, '=>', ML.setSrc(p.sol, p.v))"
```

## Publication record

| | |
| --- | --- |
| ISBN | 978-603-07-5081-8 |
| Legal deposit | 1448/13791, King Fahd National Library |
| Media clearance | General Authority of Media Regulation, December 2026 |

## What this repository contains

The engine (`src/core.js`), the interface code (`src/ui.js`) and the tests. The lessons, the e-book and the worksheets are copyrighted works, so they are not included here. Read them on [mutabayinat.com](https://mutabayinat.com). All rights reserved.

---

Designed and developed by [Fawaz Saeed Al Munashit](https://github.com/fawaz-almunashit), 2026.
