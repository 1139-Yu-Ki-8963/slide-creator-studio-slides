# slide-creator-studio-slides

slide-creator-studio で作り、公開したスライドの一覧のサイトです。

- サイト: https://1139-yu-ki-8963.github.io/slide-creator-studio-slides/
- サムネイルを押すと、スライドが新しいタブで開きます。← → でページを送ります。
- 「ダウンロード」を押すと、スライドの HTML のファイルが 1 つ保存されます。HTML は手元のほかのファイルを読まないので、このファイルだけで開けます(フォントは Google Fonts から読むので、ネットにつながっていないと、ほかのフォントで表示されます)。

## スライドを足すとき

1. スライドを agent-toolkit の `payload/slide-creator-studio/slides/` に公開する(slide-creator-studio の README の公開の手順)。
2. このリポジトリで、`CHROME_PATH=<ヘッドレスのブラウザのパス> node scripts/build-site.mjs` を流す。一覧、`slides/` の写し、`thumbs/` のサムネイルが作り直される。`CHROME_PATH` がないときは、前に作ったサムネイルを使う。Nix で playwright-mcp を入れた PC では、ヘッドレスのブラウザは `/nix/store/<ハッシュ>-playwright-browsers/chromium_headless_shell-<版>/chrome-headless-shell-mac-arm64/chrome-headless-shell` にある(`ls -d /nix/store/*-playwright-browsers` で探す)。サムネイル 1 枚あたり 60 秒で終わらないときは、スクリプトが止めてエラーにする。
3. 差分を確かめて、commit して push する。GitHub Actions が GitHub Pages に出す。

## 見本を足すとき

スライドの作り方を見せる見本(中身が架空の例)を公開したときは、`samples.json` の「見本」に、そのフォルダの名前を足してから、`build-site.mjs` を流す。`samples.json` にないフォルダは、資料として最初の表示に出る。見本は、「スライドの見本」のボタンで表示する。
