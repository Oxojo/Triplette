# 秘匿3連ルーレット (Triplette)

3つの円盤型ルーレットを左 → 中 → 右の順に回し、参加者ごとに抽選結果を記録する Web サービスです。
すべての選択肢は回して止まるまで秘匿され、抽選・除外はバックエンド側で行われます。

## 構成

- `packages/shared`: Zod スキーマ・共通型
- `apps/api`: Hono + `@hono/node-server` + Drizzle ORM (MariaDB) + フロントエンド静的配信
- `apps/web`: React + Vite + TypeScript（SVG ルーレット）
- `compose.yaml`: ローカル開発用 MariaDB
- `Dockerfile`: NeoShowcase 向け 1 コンテナ マルチステージビルド

## ローカル開発

```bash
cp .env.example .env
docker compose up -d

pnpm install
pnpm dev
```

- フロントエンド: http://localhost:5173 （`/api` は API にプロキシ）
- API: http://localhost:3000

本番同様に 1 プロセスで配信する場合:

```bash
pnpm build
pnpm start
# http://localhost:3000
```

DB マイグレーションは API 起動時に自動適用されます。手動で SQL を生成する場合は `pnpm db:generate` を利用してください。

## 環境変数

NeoShowcase の MariaDB アドオンから注入される以下の変数を利用します。

- `NS_MARIADB_HOSTNAME`
- `NS_MARIADB_PORT`
- `NS_MARIADB_USERNAME`
- `NS_MARIADB_PASSWORD`
- `NS_MARIADB_DATABASE`

`PORT` で API の待受ポートを変更できます（既定: `3000`）。

## API 概要

- 公開
  - `POST /api/rooms`
  - `GET /api/rooms/:id/public`
  - `POST /api/rooms/:id/right-items`
- 主催者向け（`Authorization: Bearer <hostToken>` 必須）
  - `GET /api/rooms/:id/host`
  - `POST /api/rooms/:id/items`
  - `PATCH /api/rooms/:id/right-status`
  - `POST /api/rooms/:id/draw/start`
  - `POST /api/rooms/:id/draw/spin`
