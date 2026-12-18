# hand.xibe.ai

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
| `include/hand/config/schemes_gen.hpp` | the 913 schemes the glass window cycles through (`public/schemes.json`) |
| `src/config/settings.cpp` `kLooks` | the four looks' opacity, blur and sheen (copied into `components/GlassWindow.tsx`) |
| `docs/img/*`, `docs/demo.mp4` | screenshots and the film (a 1280-wide web cut, made once per source) |
| `res/linux/hand.png` | the icon |
| GitHub's latest release | the download links and sizes |

The hand repo is a sparse, shallow clone in `.cache/hand`, refreshed each
build, or your own checkout with `HAND_REPO=~/Projects/hand`.

## For the terminal crowd

- `curl hand.xibe.ai` (also `/benchmarks`, `/releases`) prints the page as
  24-bit ANSI text. `scripts/terminal.mjs` writes it to `public/t/` from the
  same data; nginx serves it to curl, wget, HTTPie and friends, over http
  too, so a bare `curl hand.xibe.ai` works.
- The page is a vim buffer (`components/Vim.tsx`): a modeline, `j k d u gg G`,
  `?` for help and a `:` command line with tab completion and history.
  `:colo {name}` completes over all of hand's schemes.
- Pick a scheme (in the window or with `:colo`) and the whole page wears it:
  accents, the colour field, the paper (`lib/theme.ts`). It's remembered, and
  an inline script puts it back before first paint.
- The vtebench bars are a race: each terminal runs at 1/its geometric mean
  and the race stops when hand crosses the line (`components/Race.tsx`).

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

DNS: `hand.xibe.ai` is an A record to the box, proxied by Cloudflare; TLS is
the `*.xibe.ai` wildcard certificate.
