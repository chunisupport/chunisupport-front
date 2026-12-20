# IndexedDB キャッシュ

このドキュメントは、フロントエンドが IndexedDB を使って API レスポンスをローカルキャッシュする仕組みをまとめたものです。
主な実装は `src/lib/db/`、`src/repositories/`、`src/usecases/cache/` です。

画面設定（現在適用中のフィルター・列表示設定）の永続化も同じ IndexedDB に保存しますが、仕様の詳細は [レコードフィルター・列表示設定](./record-filter-and-columns.md) を参照してください。

## 目的

API サーバーと DB の負荷が高くなった場合でも、画面表示の体感速度を落としにくくするため、フロントエンド側に IndexedDB ベースのキャッシュ基盤を用意しています。

主な対象は以下です。

- 通常楽曲一覧 API（`GET /internal/songs`）
- WORLD'S END 楽曲一覧 API（`GET /internal/worldsend-songs`）
- コース一覧 API
- ログインユーザー本人のレーティング API（`GET /internal/users/{username}/rating`）
- ログインユーザー本人の全件レコード API（`GET /internal/users/{username}/record`）と曲単位レコード API
- ログインユーザー本人のコースレコード API

## 基本方針

- API キャッシュは **Dexie** を介して IndexedDB に保存する。
- IndexedDB 操作は `src/lib/db/`（DB 定義）と `src/repositories/`（IndexedDB 操作）に閉じ込める。
- API 呼び出しと更新日時によるキャッシュ判定は `src/usecases/cache/` に置き、TanStack Query の `queryFn` から利用する。コンポーネントや query から IndexedDB を直接触らない。データ取得に `createResource` は使わない。
- キャッシュが有効なら API 本体を呼ばずにキャッシュを返す。キャッシュが無効なら API 本体の取得完了を待って最新データを返す。
- キャッシュ判定には、既存 API の `updated-at` を使う。
- `updated-at` 取得に失敗した場合、古いキャッシュは表示せず、通常どおり本 API を呼ぶ。
- キャッシュデータにはアプリ内の `schemaVersion`（`CLIENT_CACHE_SCHEMA_VERSION`）を持たせ、フロント側のデータ構造変更時に古いキャッシュを破棄できるようにする。
- コース関連キャッシュは `COURSE_CACHE_SCHEMA_VERSION` も持たせ、コースのデータ構造変更時だけ `courses` と `userCourseRecords` を破棄する。
- `schemaVersion` 不一致時や Dexie の DB スキーマ移行で整合性が取りにくい場合は、IndexedDB 全体をクリアしてよい。
- IndexedDB の読み込みや保存に失敗しても画面操作自体は壊さない。常に API 直呼び出しにフォールバックする。
- 通常楽曲一覧・コース一覧・本人の全件レコードとコースレコードは、メタデータと本体を同じ読み取りトランザクションで取得する。別タブの更新や削除が間に入っても、異なる時点のデータは混ざらない。
- ユーザー系キャッシュはログインユーザー本人のみ保存する。他人のユーザーページは API 直呼び出しにする。
- ログアウト時・退会時は IndexedDB の全データを削除する。
- 楽曲データを利用する画面では、タブ復帰時とタブの表示中に60秒間隔で楽曲のリビジョンを認証なしで確認する。直前の確認から10秒間は確認を省き、HTTP 429 を受けたときは60秒間、新たな確認を控える。確認したリビジョンは、各一覧の取得前に確認したリビジョンと比べる。異なる場合、一覧との対応を確認できない場合、一覧の取得に失敗している場合、または前回の確認からリビジョンが変わった場合は、利用中の通常曲・WORLD'S END の一覧と関連レコード・レーティングを再取得する。確認や再取得に失敗しても取得済みの一覧は保持し、正常なデータが揃うまでランダム選曲、理論レーティング、楽曲データを使う OVER POWER 計算を停止する。停止中も条件や未解禁楽曲設定の編集中の内容は破棄しない。
- 楽曲の更新・削除後は、楽曲更新日時のメモリキャッシュと IndexedDB の楽曲キャッシュを無効化する。再取得時は `forceRefresh` で既存キャッシュの参照を省略する。無効化前に開始した取得結果は楽曲キャッシュへ保存しない。
- 楽曲管理画面での通常楽曲・WORLD'S END 楽曲の作成後は、管理一覧の再取得に成功してから公開楽曲キャッシュを無効化する。作成 API が成功しても管理一覧の再取得に失敗した場合は、エラーを表示して処理を終了し、公開楽曲キャッシュの無効化は行わない。この場合、IndexedDB と表示中の共有楽曲データには作成前の内容が残る。

## IndexedDB ラッパー: Dexie

IndexedDB をローカル DB として扱いやすくするラッパーです。テーブル定義、インデックス、マイグレーション、検索が読みやすくなります。

Dexie への依存は `src/lib/db/` と `src/repositories/` に閉じ込めます。

テスト時は `fake-indexeddb` を併用します。

## 既存 API の前提

API 側にはキャッシュ判定用の `updated-at` エンドポイントが存在します。

| 用途             | エンドポイント                              | レスポンス                                               |
| ---------------- | ------------------------------------------- | -------------------------------------------------------- |
| 楽曲更新判定     | `GET /internal/songs/updated-at`            | `{ updated_at: string \| null, revision: number }`       |
| ユーザー更新判定 | `GET /internal/users/{username}/updated-at` | `{ updated_at: string \| null, stats_revision: number }` |

`GET /internal/songs/updated-at` は `songs`, `charts`, `worldsend_charts` の `updated_at` 最大値と、楽曲データのリビジョン `revision` を返します。通常楽曲と WORLD'S END 楽曲の共通更新判定には `revision` を使います。`updated_at` は秒精度のため同じ秒内の変更を取りこぼすので、キャッシュ判定には使いません。`revision` は一致・不一致だけを比較し、大小は比較しません（API 側の DB 再構築などで小さくなる場合があります）。

`GET /internal/users/{username}/updated-at` は、プロフィール更新日時と通常/WORLD'S END レコード更新日時の最大値に加え、API プロセスが公開中の上位%統計スナップショット世代 `stats_revision` を返します。このため、プロフィール更新時だけでなく、譜面統計バッチの再集計で上位%が変わった場合もユーザー系キャッシュを再検証します。

ホームやマイページ初期表示では、レーティング API のレスポンスを使ってレーティングを高速に読み込みます。

## キャッシュ対象と保存粒度

| 対象                                           | 保存粒度                            | 更新判定                                            |
| ---------------------------------------------- | ----------------------------------- | --------------------------------------------------- |
| 通常楽曲一覧                                   | 1曲単位（`id -> SongDTO`）          | `songsRevision`                                     |
| WORLD'S END 楽曲一覧                           | 1曲単位（`id -> WorldsendSongDTO`） | `songsRevision`                                     |
| コース一覧                                     | 1コース単位                         | `coursesUpdatedAt`                                  |
| ログインユーザー本人のレーティング             | `UserRatingDTO` 丸ごと              | `userUpdatedAt` + `songsRevision` + `statsRevision` |
| ログインユーザー本人の通常/WORLD'S ENDレコード | 1曲単位                             | `userUpdatedAt` + `songsRevision` + `statsRevision` |
| ログインユーザー本人のコースレコード           | 1コース単位                         | `userUpdatedAt` + `statsRevision`                   |

全件レコード API のレスポンスは `saveCachedUserRecord` で曲単位へ分割して `userSongRecords` に保存します。全件取得時は、メタデータと曲単位キャッシュが一致していれば `UserRecordDTO` を復元します。曲詳細画面では同じ `userSongRecords` から対象曲だけを取得できます。

## IndexedDB の DB 設計

### DB 名

```txt
ChuniSupportCache
```

定数 `CLIENT_CACHE_DB_NAME` として定義されています。ログアウト時、またはスキーマ不整合時はこの DB の全データを削除してよいです。

### ストア一覧

| ストア名                          | 主キー | 役割                                                   |
| --------------------------------- | ------ | ------------------------------------------------------ |
| `cacheMetadata`                   | `key`  | キャッシュ種別ごとの更新日時・schemaVersionを保存する  |
| `songs`                           | `id`   | 通常楽曲を1曲単位で保存する                            |
| `worldsendSongs`                  | `id`   | WORLD'S END楽曲を1曲単位で保存する                     |
| `courses`                         | `id`   | コースを1件単位で保存する                              |
| `userSongRecords`                 | `key`  | 通常/WORLD'S ENDのユーザーレコードを曲単位で保存する   |
| `userCourseRecords`               | `key`  | ユーザーのコースレコードをコース単位で保存する         |
| `userApiResponses`                | `key`  | ログインユーザー本人のレーティングレスポンスを保存する |
| `viewSettings`                    | `key`  | フィルター・列表示設定を保存する                       |
| `friendRequestNotificationStates` | `key`  | フレンド申請通知の取得状態を保存する                   |

### TypeScript 型

`src/lib/db/cacheSchema.ts` では、楽曲・コース・曲単位レコード・コースレコード・レーティング・画面設定・フレンド申請通知状態に対応する型を定義しています。

現行の `CLIENT_CACHE_SCHEMA_VERSION` は `6`、`COURSE_CACHE_SCHEMA_VERSION` は `2` です。いずれも Dexie のDBバージョンとは別の値で、キャッシュデータの互換性判定に使います。コース関連の変更では、コース以外のキャッシュを保持するため `COURSE_CACHE_SCHEMA_VERSION` だけを更新します。

### IndexedDB に保存されるデータ例

レーティングは `userApiResponses` に `userRating` として保存します。全件レコードレスポンスは `userSongRecords` に曲単位で分割して保存し、`cacheMetadata.userRecord` に全件取得済みであることと更新日時を記録します。曲単位APIで取得したレコードも同じ `userSongRecords` を利用します。

コースマスタは `courses`、ユーザーのコースレコードは `userCourseRecords` に保存します。

## キャッシュ判定の流れ

### 楽曲データ

通常楽曲と WORLD'S END 楽曲は、共通で `GET /internal/songs/updated-at` を使います。

`updated-at` のレスポンス（`songsRevision` の取得元）は `src/queries/masterData.ts` の TanStack Query（`staleTime: SONGS_UPDATED_AT_CACHE_TTL_MS`）で取得から5分間メモリ上で再利用し、経過後は HTTP キャッシュを使わず（`cache: 'no-cache'`）API で再検証します。ユーザー系キャッシュの判定も同じ値を使うため、song-batch など外部経路での楽曲更新は、同じタブでも最大5分で検知されます。

```
1. GET /internal/songs/updated-at を呼び、revision を songsRevision として取得する。
2. cacheMetadata.songs または cacheMetadata.worldsendSongs を読む。
3. songsRevision と schemaVersion が一致し、対象 store にデータがあればキャッシュを返す。
4. 不一致なら本 API を呼ぶ。
5. 本 API の取得結果で対象 store を入れ替え、metadata を保存し、API 結果を返す。
6. IndexedDB 操作に失敗した場合は、本 API の結果だけを返す。
```

`songsRevision` を持たない旧形式のキャッシュ（`songsUpdatedAt` で判定していた頃のもの）は不一致として扱い、初回に本 API を再取得して `songsRevision` 付きのキャッシュへ移行します。

通常楽曲:

- 判定 API: `GET /internal/songs/updated-at`
- 本 API: `GET /internal/songs`
- 保存先: `songs`
- metadata key: `songs`

WORLD'S END 楽曲:

- 判定 API: `GET /internal/songs/updated-at`
- 本 API: `GET /internal/worldsend-songs`
- 保存先: `worldsendSongs`
- metadata key: `worldsendSongs`

### レーティング

```
1. ログインユーザー本人のページか判定する。本人以外なら API 直呼び出し。
2. GET /internal/users/{username}/updated-at を呼び、userUpdatedAt を取得する。
3. GET /internal/songs/updated-at を呼び、revision を songsRevision として取得する。
4. userApiResponses.userRating を読む。
5. username, userUpdatedAt, songsRevision, schemaVersion がすべて一致すればキャッシュを返す。
6. 不一致なら GET /internal/users/{username}/rating を呼ぶ。
7. API レスポンスを userApiResponses.userRating に丸ごと保存し、API 結果を返す。
8. updated-at 取得または IndexedDB 操作に失敗した場合は、本 API を呼ぶ。
```

`songsRevision` も見る理由は、レーティングレスポンスに楽曲タイトルや譜面定数など楽曲メタ情報が含まれるためです。

### レコード

全件レコード取得では、`userUpdatedAt` と `songsRevision`、`schemaVersion` が一致し、`cacheMetadata.userRecord` と `userSongRecords` が有効なら曲単位キャッシュから `UserRecordDTO` を復元します。キャッシュが揃っていなければ `GET /internal/users/{username}/record` を呼び、レスポンスを曲単位に分割して保存します。未プレイデータは API により常に補完されます。

曲詳細では `GET /internal/users/{username}/record/songs/{displayId}` または `GET /internal/users/{username}/record/worldsend-songs/{displayId}` を利用し、対象曲だけを `userSongRecords` へ保存・取得します。未プレイデータは API により常に補完されます。

## ディレクトリ構成

```txt
src/
├── lib/
│   └── db/
│       ├── cacheDB.ts
│       ├── cacheSchema.ts
│       └── getCacheDB.ts
├── repositories/
│   ├── songCacheRepository.ts
│   ├── userApiCacheRepository.ts
│   └── viewSettingsRepository.ts
└── usecases/
    └── cache/
        ├── fetchAllSongsWithCache.ts
        ├── fetchWorldsendSongsWithCache.ts
        ├── fetchUserRatingWithCache.ts
        ├── fetchUserRecordWithCache.ts
        ├── userApiCache.ts
        └── clearClientCache.ts
```

責務は以下のように分けています。

- `src/lib/db/cacheSchema.ts`: キャッシュの型とスキーマバージョン定数。Dexie を実行時に読み込まない。
- `src/lib/db/cacheDB.ts`: Dexie インスタンス、ストア定義、DB バージョン管理。
- `src/lib/db/getCacheDB.ts`: `cacheDB.ts` を動的 import して Dexie インスタンスを返す。Dexie を初期バンドルから外すため、アプリケーションコードは `cacheDB.ts` を直接 import せずこの関数を使う（テストからの直接参照は可）。
- `src/repositories/*`: IndexedDB の読み書きのみ。
- `src/usecases/cache/*`: `updated-at` 判定、API 呼び出し、フォールバック制御。
- `src/queries/`: key factory と `queryOptions` を定義する。更新日時の同時取得共有・TTLは TanStack Query に任せる。ユーザー更新日時は `staleTime: 0` で完了後は再取得する。楽曲・コース更新日時は5分間再利用し、無効化時は `removeQueries` で進行中の query ごと破棄する。コース更新日時は管理画面でのコース変更とスコア登録の完了時に無効化する。対象 query は `retry: false` とし、失敗後は次の呼び出しで再取得する。楽曲・コース更新日時の取得中に query が削除された場合は、`fetchQueryWithRestartOnRemoval` が最大1回だけ再取得し、待機中の呼び出し元にも最新値を返す。query を残した通常のキャンセルは再取得しない。
- コンポーネント: `createQuery` から query を利用する。コンポーネント外では `appQueryClient.query` を利用し、Dexie キャッシュが必要な query の `queryFn` から usecase を呼び出す。query のデータは Solid の store のプロキシになるため、全楽曲レコードなど大量のデータは `solid-js/store` の `unwrap` で素のオブジェクトとして読む。

## 画面・ストアからの利用

### 楽曲ストア

`src/stores/songsData.ts` は `fetchAllSongsWithCache` / `fetchWorldsendSongsWithCache` を利用しています。

### ユーザーページ

`src/pages/users/UserPage/UserPage.tsx` は `fetchUserRatingWithCache(username)` を利用しています。ログインユーザー本人の全楽曲レコードは、コンポーネントでは `createUserRecordQuery`、コンポーネント外では `fetchUserRecordQuery` から取得し、コース詳細などと共有して5分間再利用します。query key には楽曲マスタのリビジョン（`songsRevision`）を含めます。楽曲マスタが更新されると別の query になるため、更新前に取得したレコードを更新後の楽曲マスタと組み合わせません。リビジョンの確認に失敗した場合も、リビジョンを `null` としてレコードを取得します。リビジョンが変わった場合は、更新前のレコードを表示せずに取り直します。スコア登録後は、ユーザーAPIの IndexedDB キャッシュを消去し、最新更新画面への遷移前に登録したユーザーの全楽曲レコード query を進行中の取得ごと破棄します。設定からプレイヤーデータをインポートまたは削除した後は、ユーザーAPIの IndexedDB キャッシュと本人の楽曲レコード・レーティング・コース関連の query を破棄します。レコード画面の列とフィルターの表示設定は保持します。プロフィールは `fetchQueryWithRestartOnRemoval` で取得し、取得中に破棄された場合は最大1回だけ取り直します。

他のユーザーの全楽曲レコードは、表示時の閲覧権限に従って API から取得します。

### レコード画面・OVER POWER・目標画面

コンポーネントは `UserRecordDTO` を受け取ります。キャッシュヒット時も API レスポンスと同じ DTO を返します。

目標画面のデータ取得処理（`src/pages/goals/GoalsList/goalsListResource.ts`）でも `fetchAllSongsWithCache` と `fetchUserRecordWithCache` を利用しています。

## ログアウト時の削除

ログアウト時・退会時は `clearClientCache()` で IndexedDB の全 store をクリアします。

```ts
await clearClientCache()
```

呼び出し元は `src/components/NavBar/NavBar.tsx`（ログアウト）と `src/pages/settings/Settings.tsx`（退会）です。`viewSettings` を含むすべての store が対象です。

## 実装時の注意

- キャッシュ読み込み・保存処理のテストには `fake-indexeddb` を使用します。
- IndexedDB の実装詳細は `src/lib/db/` と `src/repositories/` に閉じ込めます。
- キャッシュ判定のロジックはコンポーネントに置きません。
- API レスポンスの型変更に備えて `schemaVersion` を必ず持たせます。
- private browsing、容量不足、IndexedDB 破損などで保存に失敗しても画面を止めず、API 直呼び出しにフォールバックします。
- Dexie のバージョンアップ（マイグレーション）は `db.version(n).stores()` で管理します。古いスキーマのデータは破棄してよいです。
- 難易度文字列は既存ルールどおり `BASIC`, `ADVANCED`, `EXPERT`, `MASTER`, `ULTIMA` の大文字を維持します。
