#!/usr/bin/env node
// 公開済みのスライド(agent-toolkit の payload/slide-creator-studio/slides/)から、
// 一覧のページ index.html と、slides/ の写しと、サムネイルを作る。依存パッケージなし。
// 使い方: node scripts/build-site.mjs [公開済みのスライドのフォルダ]
//   サムネイルは、環境変数 CHROME_PATH のヘッドレスのブラウザで作る。ないときは、前に作ったサムネイルを使う。
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const home = os.homedir();
const src = process.argv[2] ?? path.join(home, "github-public", "agent-toolkit", "payload", "slide-creator-studio", "slides");
const outSlides = path.join(root, "slides");
const chrome = process.env.CHROME_PATH;
// 見本(スライドの作り方を見せる、中身が架空の例)のフォルダの一覧。ここにないフォルダは資料とする。
const samples = new Set(JSON.parse(fs.readFileSync(path.join(root, "samples.json"), "utf8"))["見本"]);

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const href = (...parts) => parts.map(encodeURIComponent).join("/");

// まとめた HTML の中のスライドの配列を読む。まとめた HTML でないときは null。
function readBundle(html) {
  const start = html.indexOf("var slides = ");
  if (start < 0) return null;
  const from = start + "var slides = ".length;
  const end = html.indexOf("];\n", from);
  return JSON.parse(html.slice(from, end + 1));
}

const folders = fs.readdirSync(src).filter((d) => /^\d{4}-\d{2}-\d{2}_/.test(d) && fs.statSync(path.join(src, d)).isDirectory()).sort().reverse();
for (const d of samples) if (!folders.includes(d)) throw new Error(`samples.json のフォルダが公開の側にない: ${d}`);
fs.rmSync(outSlides, { recursive: true, force: true });
const cards = [];
const skipped = [];

for (const dir of folders) {
  const files = fs.readdirSync(path.join(src, dir)).filter((f) => !f.startsWith(".")).sort();
  const htmls = files.filter((f) => f.endsWith(".html"));
  if (htmls.length === 0) { skipped.push(dir); continue; }
  const main = htmls.find((f) => f.endsWith("スライド.html")) ?? htmls[0];
  fs.mkdirSync(path.join(outSlides, dir), { recursive: true });
  for (const f of files) fs.copyFileSync(path.join(src, dir, f), path.join(outSlides, dir, f));

  const html = fs.readFileSync(path.join(src, dir, main), "utf8");
  const title = (html.match(/<title>([^<]*)<\/title>/)?.[1] ?? main.replace(/\.html$/, "")).replace(/スライド$/, "");
  const bundle = readBundle(html);
  const first = bundle ? bundle[0].html : html;

  fs.mkdirSync(path.join(root, "thumbs"), { recursive: true });
  const thumb = path.join(root, "thumbs", `${dir}.png`);
  if (chrome) {
    const page = path.join(os.tmpdir(), `thumb-${process.pid}.html`);
    fs.writeFileSync(page, first);
    // --headless は、画面を持つ版の Chrome を渡したときにも、ウィンドウを開かずに終わらせるため。
    // timeout は、ブラウザが終わらないときに、1 枚あたり 60 秒で止めて、エラーにするため。
    const r = spawnSync(chrome, ["--headless", "--disable-gpu", "--hide-scrollbars", "--window-size=1920,1080", "--force-device-scale-factor=0.5", "--virtual-time-budget=8000", `--user-data-dir=${path.join(os.tmpdir(), "build-site-profile")}`, `--screenshot=${thumb}`, `file://${page}`], { encoding: "utf8", timeout: 60000 });
    if (r.error) throw new Error(`サムネイルを作るブラウザが 60 秒で終わらない: ${dir}\n${r.error.message}`);
    if (!fs.existsSync(thumb)) throw new Error(`サムネイルを作れない: ${dir}\n${r.stderr}`);
  }

  cards.push({
    dir, main, title,
    kind: samples.has(dir) ? "見本" : "資料",
    date: dir.slice(0, 10),
    pages: bundle ? bundle.length : null,
    extras: files.filter((f) => f !== main),
    thumb: fs.existsSync(thumb),
  });
}

// 載せなくなったスライドのサムネイルを消す。
for (const f of fs.existsSync(path.join(root, "thumbs")) ? fs.readdirSync(path.join(root, "thumbs")) : []) {
  if (!cards.some((c) => `${c.dir}.png` === f)) fs.rmSync(path.join(root, "thumbs", f));
}

const count = (k) => cards.filter((c) => c.kind === k).length;

const card = (c) => `<article class="card" data-kind="${c.kind}"${c.kind === "見本" ? " hidden" : ""}>
<a class="thumb" href="${href("slides", c.dir, c.main)}" target="_blank" rel="noopener">${c.thumb ? `<img src="${href("thumbs", `${c.dir}.png`)}" alt="${esc(c.title)}の 1 枚目" loading="lazy" width="960" height="540">` : ""}</a>
<div class="body">
<h2>${esc(c.title)}</h2>
<p class="meta">${c.kind === "見本" ? '<span class="tag">見本</span>' : ""}${c.date}${c.pages ? ` ・ ${c.pages} 枚` : ""}</p>
${c.extras.length ? `<ul class="extras">${c.extras.map((f) => `<li><a href="${href("slides", c.dir, f)}" target="_blank" rel="noopener">${esc(f)}</a></li>`).join("")}</ul>` : ""}
</div>
<a class="open" href="${href("slides", c.dir, c.main)}" download="${esc(c.main)}">ダウンロード</a>
</article>`;

const index = `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>スライドライブラリ</title>
<style>
:root{--ink:#16202B;--sub:#5B6672;--line:#D5DAE0;--tint:#F1F3F5;--red:#B3261E}
*{box-sizing:border-box}
body{margin:0;background:var(--tint);color:var(--ink);font-family:-apple-system,BlinkMacSystemFont,'Hiragino Sans','Noto Sans JP',sans-serif;line-height:1.6;word-break:auto-phrase}
header{background:#FFFFFF;border-bottom:1px solid var(--line);padding:28px 32px}
header h1{margin:0;font-size:28px;line-height:1.3;padding-left:14px;border-left:6px solid var(--red)}
header p{margin:8px 0 0;color:var(--sub);font-size:15px}
main{max-width:1240px;margin:0 auto;padding:28px 24px 48px;display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:24px}
.card{background:#FFFFFF;border:1px solid var(--line);border-radius:12px;overflow:hidden;display:flex;flex-direction:column}
.thumb{display:block;aspect-ratio:16/9;background:var(--tint);border-bottom:1px solid var(--line)}
.thumb img{display:block;width:100%;height:100%;object-fit:cover}
.body{padding:18px 20px 8px;flex:1}
.body h2{margin:0;font-size:19px;line-height:1.45}
.meta{margin:10px 0 0;font-size:13px;color:var(--sub)}
.extras{margin:8px 0 0;padding:0;list-style:none;font-size:13px}
.extras a{color:var(--sub)}
.filter{max-width:1240px;margin:0 auto;padding:20px 24px 0;display:flex;gap:10px;flex-wrap:wrap}
.filter button{font:inherit;font-size:15px;font-weight:700;padding:8px 18px;border-radius:999px;border:2px solid var(--ink);background:#FFFFFF;color:var(--ink);cursor:pointer}
.filter button[aria-pressed="true"]{background:var(--ink);color:#FFFFFF}
.tag{display:inline-block;margin-right:8px;padding:0 10px;border-radius:999px;border:1px solid var(--sub);font-size:12px;line-height:20px;color:var(--sub)}
.card[hidden]{display:none}
.open{display:block;margin:12px 20px 18px;padding:12px;border-radius:8px;background:var(--ink);color:#FFFFFF;text-align:center;font-weight:700;text-decoration:none}
.open:active{transform:scale(.98)}
@media (max-width:520px){.filter{padding:16px 14px 0}header{padding:20px 18px}header h1{font-size:22px}main{padding:18px 14px 36px;grid-template-columns:1fr;gap:18px}}
</style>
</head>
<body>
<header>
<h1>スライドライブラリ</h1>
<p>slide-creator-studio で作り、公開した資料のスライド。サムネイルを押すと、スライドが新しいタブで開きます。← → でページを送ります。「ダウンロード」を押すと、スライドの HTML のファイルが 1 つ保存されます。スライドの作り方を見せる見本は、「スライドの見本」で表示します。</p>
</header>
<nav class="filter" aria-label="表示する種類">
<button type="button" data-show="資料" aria-pressed="true">資料(${count("資料")})</button>
<button type="button" data-show="見本" aria-pressed="false">スライドの見本(${count("見本")})</button>
<button type="button" data-show="すべて" aria-pressed="false">すべて(${cards.length})</button>
</nav>
<main>
${cards.map(card).join("\n")}
</main>
<script>
var buttons = document.querySelectorAll('.filter button');
function show(kind) {
  buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.show === kind)); });
  document.querySelectorAll('.card').forEach(function (c) { c.hidden = kind !== 'すべて' && c.dataset.kind !== kind; });
  history.replaceState(null, '', kind === '資料' ? location.pathname : '#' + encodeURIComponent(kind));
}
buttons.forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.show); }); });
var start = decodeURIComponent(location.hash.slice(1));
show(start === '見本' || start === 'すべて' ? start : '資料');
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(root, "index.html"), index);
console.log(`カード ${cards.length} 件`);
for (const c of cards) console.log(`- ${c.date} ${c.title}(${c.pages ?? "-"} 枚、サムネイル ${c.thumb ? "あり" : "なし"}、ほかのファイル ${c.extras.length})`);
if (skipped.length) console.log(`HTML のないフォルダ(載せない): ${skipped.join("、")}`);
