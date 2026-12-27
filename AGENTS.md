# AI エージェント向けルール

- このリポジトリは公開されている。実在の人名や会議の内容を、コード、テスト、PR に書かない。
- 入力した内容を外部に送らない。`public/_headers` の `connect-src 'none'` を緩めない。
- 議事録の見出しの名前と順番は変えない。形式を変えるときは `tests/unit/minutes.test.ts` も合わせる。
- パッケージは pnpm で管理する。ツールのバージョンは `mise.toml` と `mise.lock` で固定する。
- `.github/workflows/ci.yml` のジョブ ID（`check`、`e2e`）は main のマージ条件なので変えない。
- action を追加・変更したら `gh actions-lock` で `.github/workflows/actions.lock` を更新する。
- 開ける人は Cloudflare Access（`terraform/`）で制限している。守られていない入口を作らないよう、`wrangler.jsonc` の `workers_dev` と `preview_urls` は `false` のままにする。
- **`terraform apply` は、削除か作り直しがあると何も変えずに止まる。** 意図どおりなら、オーナーが `deploy.yml` を手動で実行し、`allow_destroy` にチェックを付ける。AI は `allow_destroy` を使わず、止まった理由と対象のリソースを本人に伝える。
