# handterm.org

The website of [hand](https://github.com/1ay1/hand): a terminal, and only a
terminal. Next.js 15 with `output: "export"`, the same as
[xibe.ai](https://github.com/xibe-ai/xibe.ai): a folder of static files that
nginx serves as is.

## Nothing on it is written twice

Everything the site says about hand is read from the hand repo before each
build (`scripts/prepare.mjs`), so it can't go stale:

| from hand | becomes |
|---|---|
| `docs/benchmarks.md` | every number on the site: the stats, the bars, the table, `/benchmarks/` |
| `docs/releases/*.md` | `/releases/` |
| `README.md`, `docs/**/*.md` | `/docs/`: a page for every `##` of the README and every file (below) |
| `include/hand/config/schemes_gen.hpp` | the 913 schemes the site can wear (`public/schemes.json`); Aztec Sunset, hand's default, is the site's |
| `src/config/settings.cpp` `kLooks` | the four looks' opacity, blur and sheen (copied into `lib/theme.ts`) |
| `docs/img/*`, `docs/demo.mp4` | screenshots and the film (a 1280-wide web cut, made once per source) |
| `res/linux/hand.png` | the icon, and handfetch's half-block art of it (`lib/generated/icon-art.json`, via ffmpeg) |
| GitHub's latest release | the download links and sizes |

The hand repo is a sparse, shallow clone in `.cache/hand`, refreshed each
build, or your own checkout with `HAND_REPO=~/Projects/hand`.

## The site is a hand session

Not a landing page: a desktop with a status bar (`components/Chrome.tsx`)
and one hand window, its tabs the pages. Each section is a command at a
prompt and its output (`components/Block.tsx`): `cat README.md`, `handfetch`,
`uname -sm` (picks your download), `mpv` (the film), `vtebench` (the table
and a race: every terminal runs at 1/its geometric mean and it stops when hand
crosses the line), `fzf` over every scheme (`components/Schemes.tsx`),
`tree features/`, `kitten icat`, `cat hand.vibe`, `gh release download`.
Commands type themselves out as they scroll in; the text is all in the HTML.

- Nobody waits for the show (`components/TypeOnView.tsx`). The typing is for
  a reader arriving at reading speed: a jump (a #link, the minimap, End, a
  command), a flick over 3000 px/s, a page seen before and a tab switched to
  show what is there at once, and a tab slides in as hand's do.
- The bar's title is the command in view; click it for every prompt on the
  page. alt+↑ / alt+↓ (and hand's own ctrl+shift+z / x) walk them, prompt to
  prompt, and the tab you are in goes back to its top (`components/Chrome.tsx`).
- The film (`components/Demo.tsx`) is mpv with its status line: fetched and
  played when it scrolls into view, stopped when it leaves, waiting for a
  click under reduced motion or Save-Data. Pictures open whole on a click
  (`components/Look.tsx`; ← → walk them, on a phone they pan).
- A phone is offered the page to send to a computer, not a download; prose
  wraps at words, commands at the cell.

- The prompt at the bottom is a small shell (`components/Shell.tsx`): `help`,
  `colo {name}` (Tab completes every scheme), `look`, `cd benchmarks`, `ls`,
  `clear`/Ctrl+L, history on ↑ ↓. Typing anywhere lands there, and Esc goes
  back to where you were reading. Its cursor
  glides with hand's constant and sets off hand's cursor effects (`effect
  {name}`; `lib/fx.ts` ports mayag's `cursor_fx.hpp`), failed commands get a
  red mark and their exit code, and `exit` closes the window.
- hand's own features, in HTML: the page's scrollbar is hand's minimap
  (`components/Scrollbar.tsx`, a port of mayag's `scrollback_bar.hpp`: 14 px
  at rest, 96 px open, command stripes, the viewport frame; the browser's own
  scrollbar is hidden), hints on Ctrl+Shift+Space
  (`components/Hints.tsx`), and window buttons that minimize to a dock,
  maximize and close (`components/Window.tsx`). The Konami code is fireworks.
- The share card (`app/opengraph-image.tsx`) is the window in miniature, in
  JetBrains Mono (`assets/fonts`, OFL).
- Every colour is the scheme's (`lib/theme.ts`: paper, ink, cursor, selection,
  the 16 ANSI colours) and the window's glass is the look's. Both are
  remembered; an inline script puts them back before first paint.
- `curl handterm.org` (also `/benchmarks`, `/releases`) prints the page as
  24-bit ANSI text. `scripts/terminal.mjs` writes it to `public/t/` from the
  same data; nginx serves it to curl, wget, HTTPie and friends, over http
  too, so a bare `curl handterm.org` works.

## The docs find themselves

`scripts/docs.mjs` reads the hand repo's README and everything under `docs/`.
Each `## section` of the README is a page (`/docs/ssh/`), and so is each file
(`docs/design/persistent-tabs.md` is `/docs/design/persistent-tabs/`), so
writing a doc in the hand repo and pushing it is all it takes; no page is
named here. Files whose names start with `_` or `.` are left out,
`docs/benchmarks.md` and `docs/releases/` have pages of their own, and a file
named like a README section stands in for it.

- Links between docs stay on the site, links to code go to GitHub (into a
  submodule's own repo), pictures are copied to `/media/docs/`. Heading ids
  are GitHub's; on a page without headings, points that open with **a bold
  lead.** are its sections.
- `/docs/` is a split: the repo's tree (`components/DocsTree.tsx`) beside the
  page. `/` or Ctrl+K searches every section (`components/DocsFind.tsx`, over
  `public/docs.json`); at the prompt, `man ssh`, `rg words`, `ls docs`.
- `curl handterm.org/docs/ssh` prints the same page (`scripts/ansi.mjs`), and
  `/llms-full.txt` is all of them as markdown.

## Develop

```sh
npm install
HAND_REPO=~/Projects/hand npm run dev     # http://localhost:3000
npm run build                             # -> out/
```

## Deploy

Automatic. A push here, a push to hand that touches what the site shows, or
a hand release reaches xibe.ai's webhook listener, which runs
`deploy/autodeploy.sh` on the box: pull, build, rsync to
`/var/www/hand.xibe.ai`, and install `deploy/hand.xibe.ai.nginx` if it
changed. `hand-site-deploy.timer` runs the same every 30 minutes as a
backstop; it skips the build when neither this repo, hand's `main` nor its
newest tag moved.

One-time setup on the box (done):

```sh
git clone git@github.com:xibe-ai/hand.xibe.ai.git ~/.cache/hand-site/repo
sudo install -m 0440 ~/.cache/hand-site/repo/deploy/hand-site-deploy.sudoers /etc/sudoers.d/hand-site-deploy
sudo cp ~/.cache/hand-site/repo/deploy/hand-site-deploy.{service,timer} /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now hand-site-deploy.timer
bash ~/.cache/hand-site/repo/deploy/autodeploy.sh
```

DNS: `handterm.org` (and `www`) is an A record to the box, proxied by Cloudflare; TLS is
the `handterm.org` + `*.handterm.org` certificate (hand.xibe.ai still uses `*.xibe.ai` and redirects).
