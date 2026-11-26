# slide-creator-studio-slides

slide-creator-studio で作り、公開したスライドの一覧のサイトです。

- サイト: https://1139-yu-ki-8963.github.io/slide-creator-studio-slides/
- カードを押すと、スライドが開きます。← → でページを送ります。

## スライドを足すとき

1. スライドを agent-toolkit の `payload/slide-creator-studio/slides/` に公開する(slide-creator-studio の README の公開の手順)。
2. このリポジトリで、`CHROME_PATH=<ヘッドレスのブラウザのパス> node scripts/build-site.mjs` を流す。一覧、`slides/` の写し、`thumbs/` のサムネイルが作り直される。`CHROME_PATH` がないときは、前に作ったサムネイルを使う。
3. 差分を確かめて、commit して push する。GitHub Actions が GitHub Pages に出す。
