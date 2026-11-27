# Itten

[![Self-test](https://github.com/atishaypahadiya/Itten/actions/workflows/self-test.yml/badge.svg)](https://github.com/atishaypahadiya/Itten/actions/workflows/self-test.yml)

Itten opens a page you already serve in real browsers, measures what they rendered at the widths that matter, and reports each defect with a zoomed crop and an exit code.

![Two findings from an Itten report: white text measured at 1.22:1 against the image behind it, and a web font that failed to load, each with a zoomed crop of the page.](docs/hero.png)

*Two of the <!--n:results.testPrint.hero.findings-->55<!--/n--> findings in one report on Itten's own test print, from the `v0.5.0` tag on <!--n:results.testPrint.hero.date-->HERO_DATE<!--/n--> (UTC), macOS <!--n:results.testPrint.hero.macos-->27.3<!--/n-->: <!--n:results.testPrint.hero.error-->12<!--/n--> errors, <!--n:results.testPrint.hero.warning-->40<!--/n--> warnings and <!--n:results.testPrint.hero.info-->3<!--/n--> info in <!--n:results.testPrint.hero.seconds-->HERO_S<!--/n--> s. The run started only when no virtual machine was running, no timing lock was held and the load average was below half the CPU count.*

Version <!--n:version-->0.5.0<!--/n--> is the [latest release](https://github.com/atishaypahadiya/Itten/releases/tag/v0.5.0). Its [changelog](CHANGELOG.md) says what changed, and the [reference](docs/reference/README.md) lists every flag, check, threshold and exit code.

## Who it's for

**A person or a coding agent building a site to a brief.**

- **Today.** The inspector holds the rendered page to the project's own system file: its spacing, type and radius scales, its motion and its target sizes. Without a system file it judges the page's values against each other. The protocol turns the project's inspiration into that file (`protocol/01-teardown.md`, `protocol/02-system.md`). The fast tier answers after each change, and `itten fix` writes <!--n:fix-classes-->6<!--/n--> classes of mechanical fix into the source and inspects each one again.
- **Next.** Pages behind a login, states other than the default (hover, focus, error) and a lint that reads source before a page is rendered. None of these is built; `ROADMAP.md` lists the last two as ideas and does not schedule the first.

**A team that reviews pull requests.**

- **Today.** The GitHub Action (`action.yml`) inspects the project's pages in Chromium and WebKit on every pull request, keeps one comment with the counts and what is new or fixed since the committed baseline, and uploads the report. Its `fail-on` input defaults to `warnings`, so an error or a warning fails the job.
- **Next.** Several workers claiming packets of findings without colliding, and a protocol for fixing them in parallel. Neither is built; `ROADMAP.md` places them in 0.5.x.

## Your first finding

This path takes a built site in a folder of your project to a list of findings. It needs Node 20 or later and git. The commands run from your project's root, and they assume the build is in `dist/`; put your build folder's name in place of `dist` if it is another.

**1. Add Itten to the project**, pinned to the release:

<!-- blocks: network -->
```bash
git submodule add https://github.com/atishaypahadiya/Itten itten
git -C itten checkout v0.5.0
```

If the project is not a git repository, `git clone --branch v0.5.0 https://github.com/atishaypahadiya/Itten itten` does the same.

**2. Install Playwright and Chromium** into `itten/`. Nothing is installed globally:

<!-- blocks: network -->
```bash
(cd itten && npm ci && npx playwright install chromium)
```

**3. Serve the build** on this machine only. A site that runs its own server can skip this step and use that server's URL below.

```bash
node itten/scripts/serve.js 4173 dist &
SERVER=$!
sleep 1
```

**4. Inspect the page** with the fast tier: three widths in Chromium, layout and line checks only.

```bash
node itten/inspector/inspect.js http://127.0.0.1:4173/ --fast --fail-on never --out itten-report
```

It ends with the counts and the path of `itten-report/report.html`, which shows each finding with its crop. `--fail-on never` keeps the exit code at 0 while you look; without it, an error or a warning exits 1, which is what a CI job wants.

**5. Read the findings:**

```bash
node -e 'for (const f of require("./itten-report/report.json").findings) console.log(f.severity, f.check, f.message)'
```

On TodoMVC's React example, which Itten had never been run on, steps 3 to 5 printed this (the full run is under [Evidence](#evidence)):

```text
error overflow Text spills 34.31 px out of blockquote.quote.
error overflow Text spills 105.41 px out of section.todoapp.
error target-size Target 70.28 × 16 px is below the 24 px minimum, and a is too close for the spacing exception (WCAG 2.5.8, INT-02).
error target-size Target 89.19 × 16 px is below the 24 px minimum, and a is too close for the spacing exception (WCAG 2.5.8, INT-02).
error target-size Target 69.23 × 16 px is below the 24 px minimum, and a is too close for the spacing exception (WCAG 2.5.8, INT-02).
warning spacing-scale 53.6 px is fractional, usually compounded from em or percentage maths; used 2 times as margin-top, margin-bottom.
warning hairline-subpixel 3 hairlines on hr elements off the device-pixel grid at 1×, for example: top border at 171.58 px, 1 px wide; bottom border at 172.58 px, 1 px wide. As rendered: Chromium blurs the line across two pixels (3 of 3 samples).
info target-size 4 targets are smaller than the comfortable 44 px (INT-01).
```

**6. Run the whole inspection.** Quick mode, the default, adds the widths either side of each breakpoint, text at 200%, resizes, contrast in light and dark, fonts and motion. It takes minutes rather than seconds.

```bash
node itten/inspector/inspect.js http://127.0.0.1:4173/ --fail-on never --out itten-report
```

WebKit and Firefox repeat the layout checks when they are installed (`npx playwright install webkit firefox` in `itten/`); the report's `engines.notRun` names any engine that did not run, and why.

**7. Stop the server:**

```bash
kill $SERVER
```

Add `itten-report/` to `.gitignore`. From here, [`ITTEN.md`](ITTEN.md) covers a system file of your own, the Action and `itten fix`.

**If it stops.** There is no `--help`: an unknown flag exits 64 and prints the usage line, and the [reference](docs/reference/inspect.md) lists every flag. Exit 75 means the page did not answer or answered with a server error; check that the server in step 3 is still running. In 0.5.0 that server exits at once, without a message, when `itten/` is a symbolic link to a checkout elsewhere; a submodule or a copy works. A `page-load` error names a request that failed. Serve the folder the site expects as its root, or the page measured is its error state: TodoMVC's example asks for `/learn.json` at the root of the repository, so serving only the example's own folder gave a 404 there.

## How it compares

[Lighthouse](https://github.com/GoogleChrome/lighthouse) and [pa11y](https://github.com/pa11y/pa11y) are two tools a reader may already run on a page. Their columns come from their own READMEs, read at commits [`ed5eb55`](https://github.com/GoogleChrome/lighthouse/blob/ed5eb559f5bb2422df28ec5f80766909acc3a460/readme.md) and [`5c3b418`](https://github.com/pa11y/pa11y/blob/5c3b4182f752cd145849f5b0fafd5cbbaa4f3da6/README.md) on 27 November 2026.

| | Lighthouse | pa11y | Itten 0.5.0 |
|---|---|---|---|
| What it judges | Performance, accessibility, best practices and SEO | Accessibility, against WCAG 2 A, AA or AAA, with HTML_CodeSniffer or axe | Layout, lines of text, contrast against rendered pixels, motion, and the project's own scales |
| Install | `npm install -g lighthouse`; also in Chrome DevTools and as an extension | `npm install -g pa11y` | A git submodule or `gh skill install`; not on npm |
| Help on the command line | `--help` | `--help` | None; an unknown flag prints the usage line |
| Widths | One emulated mobile or desktop screen | One viewport, set in its options | Four by default and the widths either side of each breakpoint; <!--n:full-widths-->41<!--/n--> with `--full` |
| Browsers | Chrome | The browser Puppeteer drives | Chromium; WebKit and Firefox repeat the layout checks |
| Pages behind a login | A guide in its docs | Actions (click, fill a field, wait) and request headers | None |
| Output | HTML, JSON or CSV | Command line, CSV or JSON | `report.json`, `report.html` and a crop of each finding |
| Failing a build | Through Lighthouse CI, a separate project | Exit 2 at a chosen level, or past a threshold | Exit 1 at `--fail-on`, warnings by default |
| Fixes | None | None | `itten fix` for <!--n:fix-classes-->6<!--/n--> mechanical classes |

**What they do that Itten does not.** Lighthouse measures load performance under network and CPU throttling, and audits SEO and best practices. pa11y runs the WCAG rulesets of HTML_CodeSniffer or axe, and can log in or click through a page before it tests. Both install with one npm command, answer `--help`, and can be called from JavaScript. Itten's checks cite five WCAG criteria (1.4.3 contrast, 1.4.4 resize text, 1.4.10 reflow, 2.3.1 flashes and 2.5.8 target size), so it is not an accessibility audit.

**What Itten does that they do not.** It measures each width as a fresh load, finds what changes across breakpoints and after a resize, judges contrast against the pixels behind the text (images and video included), holds spacing, type and radii to a declared system, judges lines of text, and gives each finding a crop and a fingerprint that a later run can be compared with.

## Evidence

**On a project it had never seen.** TodoMVC's React example (commit `ff43b02` of [tastejs/todomvc](https://github.com/tastejs/todomvc)), served from its repository's root and inspected without a system file on <!--n:results.todomvc.quick.date-->2026-11-27<!--/n-->:

- The fast tier reported <!--n:results.todomvc.fast.error-->5<!--/n--> errors, <!--n:results.todomvc.fast.warning-->2<!--/n--> warnings and <!--n:results.todomvc.fast.info-->1<!--/n--> info in <!--n:results.todomvc.fast.seconds-->11.4<!--/n--> s. Quick mode reported <!--n:results.todomvc.quick.error-->6<!--/n--> errors, <!--n:results.todomvc.quick.warning-->16<!--/n--> warnings and <!--n:results.todomvc.quick.info-->1<!--/n--> info in <!--n:results.todomvc.quick.seconds-->33.1<!--/n--> s, in Chromium and WebKit.
- **Confirmed by hand.** From 899 px up, the sidebar's four "Official Resources" links are 16 px tall and 20 px apart, under the 24 px of WCAG 2.5.8. Its font sizes and margins are set in px, so none of its 23 text elements follows the reader's text size (`text-resize`, `spacing-unit`). Its dashed `hr` lines sit on fractional pixels.
- **Measured right, but meant.** Both `overflow` errors are text the design places outside its box on purpose: the `todos` heading above its card and a quotation's credit below the quotation.
- **Not verified.** The page was served locally, not from todomvc.com. The Mac was busy (another project's virtual machine was running, and the load average was 5 on 14 cores), so no timed finding could have counted; none was raised. Firefox did not start. Only the empty list was inspected, since Itten adds no items.
- **A defect it showed in 0.5.0.** Every crop of the sidebar's findings was taken at 320 px, where the sidebar is off the screen, so those crops are blank.

**On its own fixtures.** The test print plants <!--n:defects-->49<!--/n--> defects across <!--n:checks-planted-->31<!--/n--> of the <!--n:checks-->32<!--/n--> checks. At the tag, every one was caught, all <!--n:results.fixtures.mac.findings-->57<!--/n--> findings were true positives and the clean twins reported <!--n:results.fixtures.mac.twinFindings-->0<!--/n-->, on the Mac and on GitHub's Linux runner with Firefox running. CI fails on any miss, on every push and pull request. A full mutation run caught <!--n:results.mutation.full.caught-->2,400<!--/n--> of <!--n:results.mutation.full.mutants-->2,400<!--/n--> seeded defects. The fixtures were written alongside the checks, so they show that the checks work as designed, not how much they find on a site of yours. [docs/evidence.md](docs/evidence.md) has every measurement, its command and its date, and what CI checks.

### Known limits

- **Logins.** None, and none can be given. Itten sends no cookies, headers, credentials or stored session.
- **States.** Only the default state is measured. Hover, focus, error, empty and loading states are not, and nothing on the page is filled in or clicked except to start motion.
- **Drawn content.** The insides of `svg`, `canvas`, images, video and `role="img"` elements are not judged; their outer boxes are. Text in `::before`, `::after`, shadow DOM, canvas or WebGL is not read.
- **Firefox.** It has run only on Linux, on Itten's own fixtures, in the self-test. Playwright's Firefox does not start on macOS 27.2 or 27.3 ("Could not find profile folder"). No run on Windows is on record.
- **Timing.** On a loaded machine or a software renderer, timing findings are info and cannot fail a run ([why](docs/explanation/timing.md)).
- **Fonts.** Results reflect the fonts of the machine the inspector runs on.
- **Dark mode.** Layout checks run in light only.
- **`itten fix` on real sites.** It has written files only on Itten's own fixtures and mutants; on two real sites it was run with `--dry-run` only.
- **What CI runs.** The fixtures, the Action's tests, the skill and the documentation. Every other gate runs only in the local check, on one Mac.
- **Where 0.5.0 describes itself wrongly.** `ITTEN.md` gives the Action's `fail-on` default as `errors`; `action.yml`'s `warnings` is the one that applies. A report's `notJudged` note says a timing finding needs three measurements "within 10%"; that gate was removed in 0.5. Both are listed for the next release in `ROADMAP.md`.

[How it works](docs/explanation/how-it-works.md) explains the passes, the engines and pages that move, and [timing](docs/explanation/timing.md) explains when a measured time can fail a run.

## Part of a set

Itten, [Kerckhoffs](https://github.com/atishaypahadiya/Kerckhoffs) and [Erlang](https://github.com/atishaypahadiya/Erlang) are one set, each checking a different side of the same app: Itten its design (version <!--n:version-->0.5.0<!--/n-->), Kerckhoffs its security (version <!--n:results.set.kerckhoffs-->0.3.1<!--/n-->) and Erlang its load and resilience (version <!--n:results.set.erlang-->0.1.0<!--/n-->). Each runs on its own. All three write findings in `finding/1` inside reports in `report/1`, and exit with the same codes.

Itten is not a security tool, so this page has no responsible-use section. It does load a page many times in one run, once for each width of each pass, so anything the page sends on load is sent each time; inspect pages you are entitled to load that often.

## Licence

The code is under the MIT licence, copyright 2026 Atishay Pahadiya, in `LICENSE`: `inspector/`, `scripts/`, `schema/`, `fixtures/`, `action.yml`, `.github/` and `package.json`. The documents are under CC BY 4.0, with attribution to Atishay Pahadiya: `ITTEN.md`, this README, and the folders `reference/`, `protocol/`, `library/` and `research/baselines/`, each of which has its own `LICENSE`. The fonts in `library/assets/fonts/` keep the SIL Open Font License 1.1, and the icons in `library/assets/icons/lucide/` keep ISC, each in the file beside it. Itten's own code makes no network requests, and the software comes without warranty, as the MIT licence says.
