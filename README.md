# meeting-board

チーム会議の進行と議事録づくりを助けるWebアプリ。

https://meeting-board.rikiyaota.kyoto （Cloudflare Access で、オーナーだけが開ける）

- **会議前**：会議の情報、議題、持ち時間を入力する
- **会議中**：今の議題と残り時間を大きく表示する。時間が来ると、緑から黄色に変わる（音は出ない）。メモ、決まったこと、TODO、決まらなかったこと、あとで話すことを書き込む
- **終了・議事録**：まとめと次の会議を入力し、Markdown の議事録をコピーする

どの一覧も、最後の空いている行に書き込むと次の行が増える。入力した内容はそのつど保存されるので、途中で読み込み直しても続きから使える。

## データの扱い

入力した内容は、ブラウザの localStorage だけに保存する。サーバー側のコードはなく、`public/_headers` の Content-Security-Policy（`connect-src 'none'`）で、画面から外部への通信をブラウザに止めさせている。「全消去」で保存した内容をすべて消せる。

## 開発

Node.js と pnpm は [mise](https://mise.jdx.dev/) で入れる（`mise install`）。

```bash
pnpm install
pnpm dev        # 開発用サーバー
pnpm check      # 型、リント、整形、単体テスト
pnpm test:e2e   # ビルドしたものを wrangler dev で配信し、画面を操作して確かめる
```

- 議事録の形式は `src/minutes.ts` で作り、`tests/unit/minutes.test.ts` で確かめる。
- main にマージすると、`.github/workflows/deploy.yml` が Cloudflare Workers（静的アセット）にデプロイする。その前に `terraform/` を apply し、Cloudflare Access の設定を反映する。
- 許可するメールアドレスは platform の共有ポリシー「オーナーのみ」で管理している。このリポジトリには書かない。
- リポジトリ、デプロイ用の鍵、main の保護は [platform](https://github.com/RikiyaOta/platform) で管理している。
