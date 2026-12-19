# レコードフィルター・列表示設定

このドキュメントは、ユーザーレコード画面で利用するフィルター状態、列表示設定、各種永続化方式をまとめたものです。
基準実装は `src/pages/users/UserRecord`、`src/pages/users/WorldsendRecord`、`src/pages/users/components/SavedRecordFiltersDialog.tsx`、`src/pages/users/components/ColumnSettingsDialogBase.tsx`、`src/api/recordFilters.ts`、`src/repositories/viewSettingsRepository.ts` です。

IndexedDB の DB 設計全体については [IndexedDB キャッシュ](./indexeddb-cache.md) を参照してください。

## 対象

レコード画面の表示制御は、以下の 2 種類に分かれます。

- **フィルター**: 通常レコード用の `FilterState` と WORLD'S END 用の `WorldsendFilterState`
- **列表示設定**: 通常レコード用の `RecordColumnId[]` と WORLD'S END 用の `WorldsendRecordColumnId[]`

これらの状態は、用途に応じて 3 つの永続化方式を使い分けます。

| 永続化方式         | 保存先                                     | 用途                                               |
| ------------------ | ------------------------------------------ | -------------------------------------------------- |
| 現在適用中の設定   | IndexedDB `viewSettings` store             | 画面リロード後も直前のフィルター・列表示を復元する |
| 保存済みフィルター | サーバー API `/internal/me/record-filters` | 名前付きプリセットの作成・呼出・編集・削除         |
| URL クエリ         | ブラウザ URL                               | 通常レコードの範囲条件のみを共有可能な形で表現する |

保存済みフィルターは、認証済みユーザーのサーバーデータとして `/internal/me/record-filters` API に保存します。
API 上は `filter_type` で通常レコードと WORLD'S END を区別し、`filter` に各画面のフィルター状態 JSON を内包します。

URL クエリでは内部 JSON をそのまま入れず、通常レコードの範囲条件だけをフラットなキーへ変換します。ソート条件（`sortcol`, `sortorder`）は URL クエリで扱いますが、IndexedDB には保存しません。

## 統計と並び替え

- フィルター統計の第1・第3四分位数は、昇順スコア列の位置 `(件数 - 1) × 分位` に対し、隣接値を線形補間して求めます。分位はそれぞれ0.25、0.75です。
- スコアランク範囲の「0点」は0点のみ、「AAA」は1～974,999点を表します。AAA未満の正のスコアも「AAA」にまとめます。
- 複数ソート条件はキーの重複を除き、不足する条件を未使用の既定条件で補います。最終条件は既定の最終条件を優先し、使用済みなら未使用の既定条件を使います。
- JUSTICE数がないレコード同士は、後続のソート条件で比較します。後続条件でも差がなければ入力順を維持します。

## 直近のプレイ履歴

管理者（ADMIN）と編集者（EDITOR）は、レコード画面の COURSE タブの右にある時計アイコンから、表示中のユーザーの直近のプレイ履歴ページを開けます。履歴ページは管理者と編集者に限定し、保存済みのプレイを新しい順に並べ、曲名・難易度・プレイ日時（日本時間）・スコア・ランプを表示します。

## 楽曲詳細のスコア履歴

通常譜面と WORLD'S END のスコア履歴画面には、ベストスコアの推移をグラフで表示します。履歴があるときは、見出し横の「履歴一覧」から更新日・スコア・ランプの表を開けます。現行ベストは先頭行の背景色で示します。ダイアログ内の「バージョン表記」で、表のバージョン境界行を切り替えられます。

## コース詳細のスコア履歴とランキング

コース一覧・コース詳細は誰でも閲覧でき、レコード画面の COURSE タブのコース名からも開けます。コース詳細では、ログイン中のユーザー本人がプレイ済みのコースについて、ベスト記録の推移を表示します。見出し横の「履歴一覧」から更新日・スコア・ランプの表を開けます。`GET /internal/users/:username/record/courses/:id/history` を利用し、表では先頭行の現行ベストを背景色で強調し、過去のベストを新しい順で表示します。プレイごとの履歴ではなく、スコア・クリア状態・コンボランプのいずれかが変わったときの記録です。

構成登録済みのコースでは、詳細に3枠の選曲方式と現在の候補譜面を表示します。データ連携済みのユーザーには、候補譜面ごとの自己ベストも表示します。

フレンドランキングは、本人と相互承認済みフレンドのコース自己ベストを表示します。本人の行を強調し、本人の記録があるときはスコア差も表示します。

ADMIN はコース詳細の「全体ランキングを見る」から、全ユーザーの自己ベスト上位100件と登録者数を確認できます。どちらのランキングもスコア降順で、同点は同順位です。

EDITOR・ADMIN はコース編集画面の「トラック構成を編集」から、3枠をまとめて保存できます。固定枠と指定プールは通常譜面・WORLD'S END譜面から直接選び、条件指定のランダム枠は表示レベルの上下限・複数ジャンルで絞り込みます。「構成をクリア」で未登録に戻せます。

## 履歴移動時の表示復元

STANDARD、WORLD'S END、COURSE は、ブラウザの「戻る・進む」で戻ったときに縦スクロール位置とソート条件を復元します。STANDARD と WORLD'S END はフィルター統計の開閉状態も復元します。

- 縦位置はユーザーとタブを含むパスごと、ソートと統計の開閉はユーザー・レコード種類ごとにメモリ上で保持します。
- 詳細画面から戻る場合と、履歴でタブ間を移動する場合が対象です。
- リンクから新規に画面を開く場合やページ再読み込みでは、これらの保存状態を復元しません。通常のタブクリック時のスクロール動作は維持します。
- フィルターと表示列は既存の IndexedDB 設定を使用します。必要なデータ・設定の読込と、表示中の仮想テーブルの描画を待って縦位置を復元します。
- 非表示タブの仮想テーブルはメインスクロール領域を操作しません。

## IndexedDB による現在適用中設定の永続化

通常レコード画面と WORLD'S END レコード画面の「現在適用中」のフィルター・列表示設定は、IndexedDB の `viewSettings` store に保存します。
`src/api/recordFilters.ts` が扱うサーバー側の保存済みフィルター（名前付きプリセット）とは独立しています。

### 保存対象とキー

| 保存対象                            | IndexedDB キー           | データ型                    |
| ----------------------------------- | ------------------------ | --------------------------- |
| 現在適用中の通常レコードフィルター  | `standardRecordFilter`   | `FilterState`               |
| 現在適用中の通常レコード列表示設定  | `standardRecordColumns`  | `RecordColumnId[]`          |
| 現在適用中の WORLD'S END フィルター | `worldsendRecordFilter`  | `WorldsendFilterState`      |
| 現在適用中の WORLD'S END 列表示設定 | `worldsendRecordColumns` | `WorldsendRecordColumnId[]` |

### 保存・復元のルール

- フィルターはフィルターダイアログの「適用」時に保存します。
- 列表示設定は列設定ダイアログの「適用」時に保存します。
- 初期表示時、IndexedDB に保存があればそれを復元します。
- 保存がない、または `CLIENT_CACHE_SCHEMA_VERSION` と `schemaVersion` が不一致の場合はデフォルト値を使用します。
- フィルターの保存時は、フィルター形式のバージョン `filterFormatVersion`（現行 `1`）も記録します。
- `filterFormatVersion` が未記録のフィルターは、CHUNITHM Mate PLUS で FULL CHAIN RAINBOW が追加される前の保存値とみなし、読み込み時に `FULL CHAIN PLATINUM` 条件へ `FULL CHAIN RAINBOW` を補完します（移行用パッチ。次に保存し直した時点でバージョンが記録され、以降は補完しません）。記録済みの保存値は補完しないため、PLATINUM のみの選択も維持されます。
- 壊れた保存値は安全に破棄し、デフォルト値にフォールバックします。
- フィルター復元時は `isValidSavedStandardFilter` / `isValidSavedWorldsendFilter` で型と許可値を検証します。
- 列表示復元時は `sanitizeVisibleColumnIds` / `sanitizeVisibleWorldsendColumnIds` で未知の列 ID を除外し、空配列の場合はデフォルト列に戻します。
- 初期化直後にデフォルト値で保存済み設定を上書きしないよう、復元処理と保存処理を分離します。
- IndexedDB 操作に失敗しても画面表示は継続し、デフォルト値またはメモリ上の現在値を使います。
- ログアウト・退会時は `clearClientCache()` により `viewSettings` を含む IndexedDB 全体が削除されます。

### 保存データ例

```ts
{
  key: 'standardRecordColumns',
  schemaVersion: 1,
  savedAt: '2026-06-16T12:01:00Z',
  data: ['title', 'difficulty', 'const', 'score', 'rating', 'lamp', 'hardLamp', 'justiceCount', 'updatedAt']
}
```

`opTargetOnly` が `true` の場合だけOP対象条件を適用します。`opTargetType` は `current` でAPIの現在OP対象フラグ、`theoretical` で楽曲ごとの理論値対象難易度、`aggregated` でOVER POWER画面の楽曲単位集計に採用した譜面を表します。OVER POWER対象の集計カードから遷移した場合は「OP集計対象」を選択し、未プレイや未解禁除外後に選ばれる譜面も含めます。OP対象条件は `difficulties` など他の条件とANDで適用します。

読み書きは `src/repositories/viewSettingsRepository.ts` に集約しています。

## 列表示設定

レコードテーブルの表示列は、列 ID の配列として管理します。列設定ダイアログで表示/非表示を切り替え、「適用」時に画面へ反映し IndexedDB へ保存します。

### 通常レコードの列

定義は `src/pages/users/UserRecord/utils/columns.ts` の `RECORD_COLUMN_DEFINITIONS` です。

| 列 ID              | デフォルト表示 | 説明              |
| ------------------ | -------------- | ----------------- |
| `title`            | はい           | 曲名              |
| `difficulty`       | はい           | 難易度            |
| `const`            | はい           | 譜面定数          |
| `score`            | はい           | スコア            |
| `rating`           | はい           | レーティング値    |
| `lamp`             | はい           | コンボランプ      |
| `hardLamp`         | はい           | クリアランプ      |
| `fullChain`        | いいえ         | FULL CHAIN ランプ |
| `justiceCount`     | はい           | JUSTICE 数        |
| `overpower`        | いいえ         | OVER POWER 値     |
| `overpowerPercent` | いいえ         | OVER POWER 達成率 |
| `updatedAt`        | はい           | 更新日時          |

デフォルト表示列は `getDefaultVisibleColumnIds()` が返す ID 配列です。保存値の検証・正規化は `sanitizeVisibleColumnIds()` が担います。

### WORLD'S END レコードの列

定義は `src/pages/users/WorldsendRecord/utils/columns.ts` の `WORLDSEND_RECORD_COLUMN_DEFINITIONS` です。

| 列 ID          | デフォルト表示 | 説明              |
| -------------- | -------------- | ----------------- |
| `title`        | はい           | 曲名              |
| `attribute`    | はい           | WORLD'S END 属性  |
| `level`        | はい           | ★レベル           |
| `score`        | はい           | スコア            |
| `lamp`         | はい           | コンボランプ      |
| `hardLamp`     | はい           | クリアランプ      |
| `fullChain`    | いいえ         | FULL CHAIN ランプ |
| `justiceCount` | はい           | JUSTICE 数        |
| `updatedAt`    | はい           | 更新日時          |

デフォルト表示列は `getDefaultVisibleWorldsendColumnIds()` が返す ID 配列です。保存値の検証・正規化は `sanitizeVisibleWorldsendColumnIds()` が担います。

### 列表示の共通ルール

- 列の表示順は定義ファイルの順序に従い、`sortVisibleColumnIdsByDefinitionOrder` で整列します。
- 重複する列 ID は除去します。
- 定義に存在しない列 ID は無視します。
- 正規化後に有効な列が 1 つも残らない場合は、デフォルト表示列を使います。

## 数値範囲のプレースホルダー

通常レコードの上位%、単曲レート、JUSTICE数、OVER POWER、および WORLD'S END の上位%とJUSTICE数では、空欄の左右に絞り込み前のプレイ済みレコードから求めた実測の最小値・最大値を表示します。実測値がある項目に表示し、上位%と単曲レートは小数第2位、OVER POWER は小数第3位、JUSTICE数は整数で表します。

上位%は集計済みの値、単曲レートは譜面定数が判明している譜面の値、JUSTICE数は AJ 時に記録された値を使います。プレースホルダーが表示されている範囲端は未指定として扱います。

## 上位%フィルター

通常レコードと WORLD'S END のフィルターで、上位%の下限と上限を 0〜100 の範囲で小数第2位まで指定できます。上位5%以内のレコードを表示するには、上限に `5` を入力します。

下限・上限はそれぞれ空欄にできます。いずれかを指定すると、上位%が集計済みのプレイ済みレコードのうち、指定した境界を含む範囲内のものを表示します。両方が空欄の場合は上位%で絞り込みません。

## 通常レコード FilterState

```json
{
  "title": "",
  "difficulties": ["MASTER", "ULTIMA"],
  "opTargetOnly": false,
  "opTargetType": "current",
  "favoriteSongsOnly": false,
  "excludeLockedSongs": false,
  "genres": [],
  "versions": null,
  "nameFolders": null,
  "const": {
    "min": 1,
    "max": 16
  },
  "constFilterMode": "level",
  "score": {
    "min": 0,
    "max": 1010000
  },
  "scoreFilterMode": "rank",
  "topPercent": {
    "min": null,
    "max": null
  },
  "justiceCount": {
    "min": null,
    "max": null
  },
  "overPower": {
    "min": null,
    "max": null
  },
  "combo_lamp": ["ALL JUSTICE CRITICAL", "ALL JUSTICE", "FULL COMBO", null],
  "chain_lamp": ["FULL CHAIN RAINBOW", "FULL CHAIN PLATINUM", "FULL CHAIN GOLD", null],
  "hard_lamp": ["CATASTROPHY", "ABSOLUTE", "BRAVE", "HARD", "CLEAR", "FAILED", null],
  "excludeNoPlay": false,
  "unplayedOnly": false,
  "updatedAt": {
    "min": "",
    "max": ""
  }
}
```

### 通常レコードのフィールド

| フィールド           | 型                                               | 必須   | 説明                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| -------------------- | ------------------------------------------------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`              | `string`                                         | はい   | 曲名、アーティスト名、読みの部分一致検索。正規化して比較します。空文字なら条件なしです。                                                                                                                                                                                                                                                                                                                                                                                                    |
| `difficulties`       | `string[]`                                       | はい   | 対象難易度の配列です。難易度値は `BASIC`, `ADVANCED`, `EXPERT`, `MASTER`, `ULTIMA` のように大文字で扱います。空配列にすると全件不一致になります。                                                                                                                                                                                                                                                                                                                                           |
| `opTargetOnly`       | `boolean`                                        | はい   | `true` の場合、OVER POWER対象譜面だけを表示します。                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `opTargetType`       | `"current"` \| `"theoretical"` \| `"aggregated"` | はい   | `current` はAPIの現在OP対象フラグ、`theoretical` は楽曲ごとの理論値対象難易度、`aggregated` はOVER POWER画面の楽曲単位集計で採用した譜面で判定します。`aggregated` は未プレイ譜面を含め、未解禁曲除外が有効な場合は除外後の集計対象を再計算します。                                                                                                                                                                                                                                         |
| `favoriteSongsOnly`  | `boolean`                                        | はい   | `true` の場合、お気に入り登録済みの楽曲だけを表示します。                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `excludeLockedSongs` | `boolean`                                        | はい   | `true` の場合、未解禁設定に登録された楽曲とULTIMA譜面を除外します。                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `genres`             | `string[]`                                       | はい   | 対象ジャンル名の配列です。空配列なら全ジャンル対象です。                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `versions`           | `string[] \| null`                               | はい   | 対象バージョンの短縮名です。値はバージョン API (`/internal/master/versions`) の `versions[].name` を `getShortVersionName` で短縮した名前を使います。`null` は全選択（未指定）で、公開済みバージョンとバージョン不明の楽曲を含み、未公開バージョンの楽曲は除外します。公開済みは稼働日のJST 07:00以降です。画面上では `null` を全選択として表示し、全選択は `null` として保存します。空配列もバージョン条件なしです。一部選択時は選んだバージョンだけが対象で、バージョン不明は含みません。 |
| `nameFolders`        | `string[] \| null`                               | はい   | 対象楽曲名順フォルダのコード (`name_folders[].code`) の配列です。`null` なら全フォルダ対象、空配列なら全件不一致です。画面上では `null` を全選択として表示し、全選択は `null` として保存します。                                                                                                                                                                                                                                                                                            |
| `const`              | `{ min: number, max: number }`                   | はい   | 譜面定数の範囲です。                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `constFilterMode`    | `"level"` \| `"number"`                          | はい   | UI の入力モードです。絞り込み判定は `const.min` / `const.max` を参照します。                                                                                                                                                                                                                                                                                                                                                                                                                |
| `score`              | `{ min: number, max: number }`                   | はい   | スコア範囲です。未プレイ譜面はスコア `0` として判定します。                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `scoreFilterMode`    | `"rank"` \| `"number"`                           | はい   | UI の入力モードです。絞り込み判定は `score.min` / `score.max` を参照します。                                                                                                                                                                                                                                                                                                                                                                                                                |
| `topPercent`         | `{ min: number \| null, max: number \| null }`   | いいえ | 上位%の範囲です。`null` の端は条件なしです。フィールドを省略した保存値は両端とも未指定として復元します。                                                                                                                                                                                                                                                                                                                                                                                    |
| `justiceCount`       | `{ min: number \| null, max: number \| null }`   | はい   | AJ 時の JUSTICE 数の範囲です。`null` なら該当する範囲端は条件なしです。                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `overPower`          | `{ min: number \| null, max: number \| null }`   | はい   | OVER POWER 値の範囲です。`null` なら該当する範囲端は条件なしです。                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `combo_lamp`         | `Array<string \| null>`                          | はい   | 許可するコンボランプの配列です。`null` はランプなしを表します。空配列にすると全件不一致になります。                                                                                                                                                                                                                                                                                                                                                                                         |
| `chain_lamp`         | `Array<string \| null>`                          | はい   | 許可する FULL CHAIN ランプの配列です。`null` はランプなしを表します。空配列にすると全件不一致になります。                                                                                                                                                                                                                                                                                                                                                                                   |
| `hard_lamp`          | `Array<string \| null>`                          | はい   | 許可するクリアランプの配列です。`null` はランプなしを表します。空配列にすると全件不一致になります。                                                                                                                                                                                                                                                                                                                                                                                         |
| `excludeNoPlay`      | `boolean`                                        | はい   | `true` の場合、未プレイ譜面を除外します。                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `unplayedOnly`       | `boolean`                                        | いいえ | `true` の場合、未プレイ譜面だけを表示します。保存値に無い場合は `false` です。URL クエリには載せません。                                                                                                                                                                                                                                                                                                                                                                                    |
| `updatedAt`          | `{ min: string, max: string }`                   | はい   | 最終更新日の範囲です。空文字列は該当する範囲端を指定しないことを表します。日付は日本時間基準で比較し、カレンダー上に存在しない日付は一致しません。                                                                                                                                                                                                                                                                                                                                          |

### 通常レコードの判定ルール

レコードは以下をすべて満たした場合に一致します。

1. `excludeNoPlay` が `true` のとき、未プレイではないこと。
2. `unplayedOnly` が `true` のとき、プレイ済みではないこと。プレイ済み0点は対象外です。
3. `title` が空でないとき、曲名、アーティスト名、読みのいずれかに一致すること。
4. `difficulty` が `difficulties` に含まれること。
5. `opTargetOnly` が `true` のとき、`opTargetType` に応じたOVER POWER対象譜面であること。`aggregated` はOVER POWER画面の楽曲単位集計で採用した譜面を、楽曲マスタ・レコード・未解禁設定から再計算します。
6. `favoriteSongsOnly` が `true` のとき、お気に入り登録済みの楽曲であること。
7. `excludeLockedSongs` が `true` のとき、未解禁設定の通常楽曲ではなく、ULTIMAの場合は未解禁設定のULTIMA譜面でもないこと。
8. `genres` が空でないとき、レコードのジャンルが `genres` に含まれること。
9. `versions` が `null` でも空でもないとき、レコードのバージョンが `versions` に含まれること。`null` と空配列では公開済みバージョンとバージョン不明の楽曲を残し、未公開バージョンの楽曲は除外します。
10. `nameFolders` が `null` でないとき、楽曲の楽曲名順フォルダのコードが `nameFolders` に含まれること。
11. 譜面定数が `const.min` 以上かつ `const.max` 以下であること。
12. スコアが `score.min` 以上かつ `score.max` 以下であること。未プレイ譜面はスコア `0` として判定します。
13. `justiceCount.min` または `justiceCount.max` が `null` でないとき、コンボランプが `ALL JUSTICE` で、`justice_count` が `null` ではなく、指定範囲内であること。
14. `overPower.min` または `overPower.max` が `null` でないとき、プレイ済み譜面で、`overpower` が指定範囲内であること。
15. AJC 判定後のコンボランプが `combo_lamp` に含まれること。JUSTICE 数フィルターの有効・無効にかかわらず判定します。
16. FULL CHAIN ランプが `chain_lamp` に含まれること。
17. クリアランプが `hard_lamp` に含まれること。
18. `updatedAt` で指定した最終更新日の範囲内であること。比較は日本時間基準の日付で行い、不正な日付は範囲指定がある場合に一致しません。

### 通常レコードのデフォルト値

- `title`: `""`
- `difficulties`: `["MASTER", "ULTIMA"]`
- `opTargetOnly`: `false`
- `opTargetType`: `"current"`
- `favoriteSongsOnly`: `false`
- `excludeLockedSongs`: `false`
- `genres`: ジャンル API (`/internal/master/genres`) から取得した全ジャンル名
- `versions`: `null`（全選択。バージョン不明の楽曲も含む）
- `nameFolders`: `null`（全フォルダ対象）
- `const.min`: `1`
- `const.max`: `16`
- `constFilterMode`: `"level"`
- `score.min`: `0`
- `score.max`: `1010000`
- `scoreFilterMode`: `"rank"`
- `topPercent.min` と `topPercent.max` はともに `null`
- `justiceCount.min`: `null`
- `justiceCount.max`: `null`
- `overPower.min`: `null`
- `overPower.max`: `null`
- `combo_lamp`: `["ALL JUSTICE CRITICAL", "ALL JUSTICE", "FULL COMBO", null]`
- `chain_lamp`: `["FULL CHAIN RAINBOW", "FULL CHAIN PLATINUM", "FULL CHAIN GOLD", null]`
- `hard_lamp`: `["CATASTROPHY", "ABSOLUTE", "BRAVE", "HARD", "CLEAR", "FAILED", null]`
- `excludeNoPlay`: `false`
- `unplayedOnly`: `false`
- `updatedAt.min`: `""`
- `updatedAt.max`: `""`

## WORLD'S END FilterState

```json
{
  "title": "",
  "attributes": [],
  "levelStarRange": {
    "min": 1,
    "max": 5
  },
  "genres": [],
  "versions": null,
  "nameFolders": null,
  "score": {
    "min": 0,
    "max": 1010000
  },
  "scoreFilterMode": "rank",
  "topPercent": {
    "min": null,
    "max": null
  },
  "justiceCount": {
    "min": null,
    "max": null
  },
  "combo_lamp": ["ALL JUSTICE CRITICAL", "ALL JUSTICE", "FULL COMBO", null],
  "chain_lamp": ["FULL CHAIN RAINBOW", "FULL CHAIN PLATINUM", "FULL CHAIN GOLD", null],
  "hard_lamp": ["CATASTROPHY", "ABSOLUTE", "BRAVE", "HARD", "CLEAR", "FAILED", null],
  "excludeNoPlay": false
}
```

### WORLD'S END のフィールド

| フィールド        | 型                                             | 必須   | 説明                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ----------------- | ---------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`           | `string`                                       | はい   | 曲名、アーティスト名、読みの部分一致検索。正規化して比較します。空文字なら条件なしです。                                                                                                                                                                                                                                                                                                                                                                                                    |
| `attributes`      | `Array<string \| null>`                        | はい   | WORLD'S END 属性の配列です。`null` は属性不明を表します。空配列にすると全件不一致になります。                                                                                                                                                                                                                                                                                                                                                                                               |
| `levelStarRange`  | `{ min: number, max: number }`                 | はい   | ★レベルの範囲です。`level_star` が `null` のレコードは、全範囲（★1〜★5）のときだけ一致します。下限または上限を絞った場合は一致しません。                                                                                                                                                                                                                                                                                                                                                    |
| `genres`          | `string[]`                                     | はい   | 対象ジャンル名の配列です。空配列なら全ジャンル対象です。                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `versions`        | `string[] \| null`                             | はい   | 対象バージョンの短縮名です。値はバージョン API (`/internal/master/versions`) の `versions[].name` を `getShortVersionName` で短縮した名前を使います。`null` は全選択（未指定）で、公開済みバージョンとバージョン不明の楽曲を含み、未公開バージョンの楽曲は除外します。公開済みは稼働日のJST 07:00以降です。画面上では `null` を全選択として表示し、全選択は `null` として保存します。空配列もバージョン条件なしです。一部選択時は選んだバージョンだけが対象で、バージョン不明は含みません。 |
| `nameFolders`     | `string[] \| null`                             | はい   | 対象楽曲名順フォルダのコード (`name_folders[].code`) の配列です。`null` なら全フォルダ対象、空配列なら全件不一致です。画面上では `null` を全選択として表示し、全選択は `null` として保存します。                                                                                                                                                                                                                                                                                            |
| `score`           | `{ min: number, max: number }`                 | はい   | スコア範囲です。未プレイ譜面はスコア `0` として判定します。                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `scoreFilterMode` | `"rank"` \| `"number"`                         | はい   | UI の入力モードです。絞り込み判定は `score.min` / `score.max` を参照します。                                                                                                                                                                                                                                                                                                                                                                                                                |
| `topPercent`      | `{ min: number \| null, max: number \| null }` | いいえ | 上位%の範囲です。`null` の端は条件なしです。フィールドを省略した保存値は両端とも未指定として復元します。                                                                                                                                                                                                                                                                                                                                                                                    |
| `justiceCount`    | `{ min: number \| null, max: number \| null }` | はい   | AJ 時の JUSTICE 数の範囲です。`null` なら該当する範囲端は条件なしです。                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `combo_lamp`      | `Array<string \| null>`                        | はい   | 許可するコンボランプの配列です。`null` はランプなしを表します。空配列にすると全件不一致になります。                                                                                                                                                                                                                                                                                                                                                                                         |
| `chain_lamp`      | `Array<string \| null>`                        | はい   | 許可する FULL CHAIN ランプの配列です。`null` はランプなしを表します。空配列にすると全件不一致になります。                                                                                                                                                                                                                                                                                                                                                                                   |
| `hard_lamp`       | `Array<string \| null>`                        | はい   | 許可するクリアランプの配列です。`null` はランプなしを表します。空配列にすると全件不一致になります。                                                                                                                                                                                                                                                                                                                                                                                         |
| `excludeNoPlay`   | `boolean`                                      | はい   | `true` の場合、未プレイ譜面を除外します。                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

### WORLD'S END の判定ルール

レコードは以下をすべて満たした場合に一致します。

1. `excludeNoPlay` が `true` のとき、未プレイではないこと。
2. `title` が空でないとき、曲名、アーティスト名、読みのいずれかに一致すること。
3. `attribute` が `attributes` に含まれること。
4. `level_star` が設定されている場合は、`levelStarRange.min` 以上かつ `levelStarRange.max` 以下であること。`null` の場合は、範囲が全範囲（`min: 1`, `max: 5`）であること。下限または上限を絞った場合は一致しません。
5. `genres` が空でないとき、レコードのジャンルが `genres` に含まれること。
6. `versions` が `null` でも空でもないとき、レコードのリリースバージョンが `versions` に含まれること。`null` と空配列では公開済みバージョンとバージョン不明の楽曲を残し、未公開バージョンの楽曲は除外します。
7. `nameFolders` が `null` でないとき、楽曲の楽曲名順フォルダのコードが `nameFolders` に含まれること。
8. スコアが `score.min` 以上かつ `score.max` 以下であること。
9. `justiceCount.min` または `justiceCount.max` が `null` でないとき、コンボランプが `ALL JUSTICE` で、`justice_count` が `null` ではなく、指定範囲内であること。
10. AJC 判定後のコンボランプが `combo_lamp` に含まれること。JUSTICE 数フィルターの有効・無効にかかわらず判定します。
11. FULL CHAIN ランプが `chain_lamp` に含まれること。
12. クリアランプが `hard_lamp` に含まれること。

### WORLD'S END のデフォルト値

- `title`: `""`
- `attributes`: WORLD'S END 楽曲マスタから取得した全属性
- `levelStarRange.min`: `1`
- `levelStarRange.max`: `5`
- `genres`: WORLD'S END 楽曲マスタ上の全ジャンル
- `versions`: `null`（全選択。バージョン不明の楽曲も含む）
- `nameFolders`: `null`（全フォルダ対象）
- `score.min`: `0`
- `score.max`: `1010000`
- `scoreFilterMode`: `"rank"`
- `topPercent.min` と `topPercent.max` はともに `null`
- `justiceCount.min`: `null`
- `justiceCount.max`: `null`
- `combo_lamp`: `["ALL JUSTICE CRITICAL", "ALL JUSTICE", "FULL COMBO", null]`
- `chain_lamp`: `["FULL CHAIN RAINBOW", "FULL CHAIN PLATINUM", "FULL CHAIN GOLD", null]`
- `hard_lamp`: `["CATASTROPHY", "ABSOLUTE", "BRAVE", "HARD", "CLEAR", "FAILED", null]`
- `excludeNoPlay`: `false`

## 共通の許可値

### `combo_lamp`

```json
["ALL JUSTICE CRITICAL", "ALL JUSTICE", "FULL COMBO", null]
```

`null` は JSON 上で文字列ではなく null 値です。
`ALL JUSTICE CRITICAL` はフィルター専用値です。レコードの `combo_lamp` が `ALL JUSTICE` かつスコアが理論値の場合に、この値として判定します。

### `chain_lamp`

```json
["FULL CHAIN RAINBOW", "FULL CHAIN PLATINUM", "FULL CHAIN GOLD", null]
```

`null` は JSON 上で文字列ではなく null 値です。

### `hard_lamp`

```json
["CATASTROPHY", "ABSOLUTE", "BRAVE", "HARD", "CLEAR", "FAILED", null]
```

`null` は JSON 上で文字列ではなく null 値です。

### `justiceCount`

入力値は 0 以上の整数です。
どちらか一方でも `null` でない場合、AJ 済み譜面のみが検索対象になります。
`justiceCount` と `combo_lamp` は AND 条件で判定し、両方の条件を満たすレコードだけを表示します。

### `overPower`

通常レコードのみの条件です。
入力値は 0 以上、`(CONST_MAX + 3) * 5` 以下です。
現在の `CONST_MAX` は `16` のため、上限は `95` です。
小数点以下 3 桁までを扱います。
OVER POWER 達成率 (`overpower_percent`) は検索対象にしません。

## 保存済みフィルター API

保存済みフィルターは `/internal/me/record-filters` グループの API で管理します。
すべて Firebase Bearer 認証が必要です。

| エンドポイント                    | メソッド | 説明                                               |
| --------------------------------- | -------- | -------------------------------------------------- |
| `/internal/me/record-filters`     | `GET`    | 保存済みレコードフィルター一覧を取得します。       |
| `/internal/me/record-filters`     | `POST`   | 保存済みレコードフィルターを新規作成します。       |
| `/internal/me/record-filters/:id` | `PUT`    | 保存済みレコードフィルターを完全上書き更新します。 |
| `/internal/me/record-filters/:id` | `DELETE` | 保存済みレコードフィルターを削除します。           |

### 保存リクエスト

```json
{
  "name": "高難度FC狙い",
  "filter_type": "standard",
  "schema_version": 12,
  "filter": {
    "title": "",
    "difficulties": ["MASTER", "ULTIMA"],
    "opTargetOnly": true,
    "opTargetType": "theoretical",
    "favoriteSongsOnly": false,
    "excludeLockedSongs": true,
    "genres": [],
    "versions": ["CHUNITHM VERSE", "CHUNITHM X-VERSE"],
    "nameFolders": ["A", "KA"],
    "const": {
      "min": 14,
      "max": 16
    },
    "constFilterMode": "number",
    "score": {
      "min": 1000000,
      "max": 1010000
    },
    "scoreFilterMode": "number",
    "justiceCount": {
      "min": null,
      "max": null
    },
    "overPower": {
      "min": 80,
      "max": 95
    },
    "combo_lamp": ["FULL COMBO"],
    "chain_lamp": ["FULL CHAIN RAINBOW", "FULL CHAIN PLATINUM", "FULL CHAIN GOLD", null],
    "hard_lamp": ["CATASTROPHY", "ABSOLUTE", "BRAVE", "HARD"],
    "excludeNoPlay": true,
    "unplayedOnly": false,
    "updatedAt": {
      "min": "",
      "max": ""
    }
  }
}
```

| フィールド       | 型                            | 説明                                                                                                 |
| ---------------- | ----------------------------- | ---------------------------------------------------------------------------------------------------- |
| `name`           | `string`                      | 保存済みフィルター名です。前後空白を除いて1〜30文字、制御文字不可です。                              |
| `filter_type`    | `"standard"` \| `"worldsend"` | 通常レコードは `"standard"`、WORLD'S END は `"worldsend"` を使います。                               |
| `schema_version` | `number`                      | フロント側フィルタースキーマのバージョンです。現行値は通常レコードが `12`、WORLD'S END が `6` です。 |
| `filter`         | `object`                      | `filter_type` に対応するフィルター状態 JSON です。                                                   |

サーバーは `filter` の内部フィールドを解釈しません。
`filter` が JSON オブジェクトであること、`schema_version` が正の整数であること、圧縮前の保存ペイロードが 8KB 以下であることを検証し、gzip 圧縮して保存します。
保存件数の上限は 100 件です。

### 取得レスポンス

```json
{
  "filters": [
    {
      "id": "11111111-1111-1111-1111-111111111111",
      "name": "高難度FC狙い",
      "filter_type": "standard",
      "schema_version": 12,
      "filter": {
        "title": "",
        "difficulties": ["MASTER", "ULTIMA"]
      },
      "created_at": "2026-06-15T12:00:00Z",
      "updated_at": "2026-06-15T12:00:00Z"
    }
  ]
}
```

`GET /internal/me/record-filters?filter_type=standard` のように `filter_type` クエリで種別を絞り込めます。
省略時は全種別を返します。
レスポンスの並び順は `updated_at` 降順です。

レスポンス DTO の `id` は保存済みフィルター ID で、UUID 形式です。

### フロント側の復元ルール

- 通常レコードは現行の `schema_version: 12` に加え、互換対象の `3`, `4`, `5`, `6`, `7`, `8`, `9`, `10`, `11` を有効として扱います。`nameFolders` を持たない保存値は全フォルダ対象 (`null`) として補完します。`unplayedOnly` を持たない保存値は未プレイのみを無効 (`false`) として補完します。
- WORLD'S END は現行の `schema_version: 6` に加え、互換対象の `2`, `3`, `4`, `5` を有効として扱います。`nameFolders` を持たない保存値は全フォルダ対象 (`null`) として補完します。
- AJC 選択肢追加前のスキーマ（通常レコードの `5` 以前、WORLD'S END の `3` 以前）では、保存済みの `ALL JUSTICE` 条件へ `ALL JUSTICE CRITICAL` を補完し、AJC 選択肢追加前と同じ対象範囲を維持します。
- 現行より前のスキーマ（通常レコードの `11` 以前、WORLD'S END の `5` 以前）では、保存済みの `FULL CHAIN PLATINUM` 条件へ `FULL CHAIN RAINBOW` を補完し、RAINBOW 選択肢追加前と同じ対象範囲を維持します。
- `filter` が `null` ではないオブジェクトの場合だけ、各画面の `normalizeFilterState` / `normalizeWorldsendFilterState` で補完します。
- 未対応のスキーマバージョンは一覧には残しますが、`filter: null`、`isValid: false` として扱い、呼び出しや名前変更はできません。
- 未対応または不正なスキーマの保存値は、削除操作だけ可能です。

### フロント側の操作

- 未ログイン時は保存ボタンを無効化し、ログイン導線を表示します。
- 保存ボタンと呼出ボタンは分離します。
- 新規保存は保存名入力ダイアログで名前を入力し、`POST` で作成します。
- 新規保存時に同名フィルターがある場合は、最大30文字に収まるよう末尾へ `(2)` 形式の番号を付けます。
- 保存後は保存済みフィルター一覧を開き、保存したフィルターを強調表示します。
- 呼出ボタンは保存済みフィルター一覧を開きます。一覧の呼出ボタンを押した時点でフィルターを適用し、フィルターダイアログを閉じます。
- 一覧の編集ボタンは保存済み条件を現在のフィルターダイアログへ読み込み、保存ボタンだけを表示する編集モードへ切り替えます。
- 編集モードの保存は保存名入力を挟まず、現在の画面フィルターを使って `PUT` で完全上書きします。保存後は保存済みフィルター一覧を開き、更新したフィルターを強調表示します。
- 削除は `DELETE` で実行します。
- 作成、更新、削除後は一覧を再取得します。
- スキーマバージョン違い、型不一致、許可値外、許可範囲外の保存済みフィルターは壊れたフィルターとして表示し、呼出と編集を無効化して削除だけ可能にします。
- 保存前に API と同じ 8KB ペイロード制限を確認し、制限を超える条件は送信しません。
  `schema_version` と `filter` を含む JSON を UTF-8 で数え、API の保存時にエスケープされる `&`、`<`、`>`、U+2028、U+2029 は各6バイトとして扱います。

### API エラー

| エラーコード                   | 代表ステータス | 説明                                                                                    |
| ------------------------------ | -------------- | --------------------------------------------------------------------------------------- |
| `record_filter_not_found`      | `404`          | 指定したフィルターが存在しません。他ユーザーのフィルター指定も含みます。                |
| `record_filter_limit_exceeded` | `400`          | 保存件数の上限を超えています。                                                          |
| `invalid_record_filter_input`  | `400`          | `name` / `filter_type` / `schema_version` / `filter` / サイズ制限のいずれかが不正です。 |
| `invalid_record_filter_id`     | `400`          | `:id` が UUID 形式ではありません。                                                      |

## URL クエリによるフィルター

URL クエリによるフィルター同期は、現行コードでは通常レコードの範囲条件を対象にしています。
`FilterState` の内部構造をそのまま保存せず、必要な項目だけをフラットなキーとして表現します。
`excludeNoPlay` と `unplayedOnly` は URL クエリに載せません。既存の範囲クエリキーの意味は変わりません。

```text
?constMin=14&constMax=16&scoreMin=1000000&scoreMax=1010000&justiceCountMax=20&overPowerMin=80
```

### 範囲フィルタークエリ

| クエリキー        | 型                          | 省略時                                    | 説明                                                                 |
| ----------------- | --------------------------- | ----------------------------------------- | -------------------------------------------------------------------- |
| `constMin`        | `number` に変換できる文字列 | 現在の内部フィルターの `const.min`        | 譜面定数の下限です。`1` の場合はシリアライズ時に省略します。         |
| `constMax`        | `number` に変換できる文字列 | 現在の内部フィルターの `const.max`        | 譜面定数の上限です。`16` の場合はシリアライズ時に省略します。        |
| `scoreMin`        | `number` に変換できる文字列 | 現在の内部フィルターの `score.min`        | スコア下限です。`0` の場合はシリアライズ時に省略します。             |
| `scoreMax`        | `number` に変換できる文字列 | 現在の内部フィルターの `score.max`        | スコア上限です。`1010000` の場合はシリアライズ時に省略します。       |
| `justiceCountMin` | `number` に変換できる文字列 | 現在の内部フィルターの `justiceCount.min` | JUSTICE 数の下限です。`null` の場合はシリアライズ時に省略します。    |
| `justiceCountMax` | `number` に変換できる文字列 | 現在の内部フィルターの `justiceCount.max` | JUSTICE 数の上限です。`null` の場合はシリアライズ時に省略します。    |
| `overPowerMin`    | `number` に変換できる文字列 | 現在の内部フィルターの `overPower.min`    | OVER POWER 値の下限です。`null` の場合はシリアライズ時に省略します。 |
| `overPowerMax`    | `number` に変換できる文字列 | 現在の内部フィルターの `overPower.max`    | OVER POWER 値の上限です。`null` の場合はシリアライズ時に省略します。 |

パース時のルールは次の通りです。

1. 同じキーが複数指定された場合は先頭の値を使います。
2. 空文字、未指定、数値に変換できない値は、呼び出し元が渡したフォールバック値を使います。
3. 有効な数値は各フィルターの許可範囲に丸めます。
4. JUSTICE 数は整数のみ有効です。小数はフォールバック値を使います。
5. OVER POWER は小数点以下 3 桁へ丸めます。
6. `min` と `max` の大小関係はパース時には入れ替えません。

内部フィルターから URL クエリへ出力する場合:

```json
{
  "const": {
    "min": 14,
    "max": 16
  },
  "score": {
    "min": 1000000,
    "max": 1010000
  },
  "justiceCount": {
    "min": null,
    "max": 20
  },
  "overPower": {
    "min": 80,
    "max": null
  }
}
```

は、次のクエリ表現になります。

```json
{
  "constMin": "14",
  "scoreMin": "1000000",
  "justiceCountMax": "20",
  "overPowerMin": "80"
}
```

`const.max`, `score.max`, `justiceCount.min`, `overPower.max` がデフォルト値のため、それぞれ `constMax`, `scoreMax`, `justiceCountMin`, `overPowerMax` は省略されます。

## ウニ埋めマトリックスからの絞り込み

ウニ埋めマトリックスはログインユーザー向けの公開ツールです。ツール一覧では公開ツールの最後に表示され、管理者の場合はその後に未解禁曲ディスカバーが表示されます。画像化ボタンの表示名は「画像化・共有」です。スマホ・PCともに、縦軸と横軸をそれぞれ「レベル・定数／ジャンル／バージョン／楽曲名」から選び、その組み合わせごとの達成状況を表示します。初期表示は縦軸がレベル・定数、横軸がジャンルです。

縦軸・横軸はそれぞれのプルダウンで選びます。もう一方の軸と同じ属性を選んだ場合は、もう一方の軸に変更前の属性を移し、両軸が同じ属性にならないようにします。2つのプルダウンの横にある正方形の入れ替えボタンで、縦軸と横軸を入れ替えられます。プルダウンを横に並べる幅（sm以上）ではボタンを2つの間に置いて左右矢印アイコンを、縦に積む幅（sm未満）では右側に置いて2つのプルダウン枠の中間に揃え、上下矢印アイコンを表示します。「レベル別／定数別」の切り替えは、どちらかの軸にレベル・定数を選んでいるときだけ表示します。合計行・合計列や選択時の絞り込み範囲は、向きに関係なく同じ軸の組み合わせで決まります。画像にも選択中の軸を反映します。

「未解禁曲を計算から除外する」チェックボックスをオンにすると、OVER POWERタブと同じく未解禁設定に登録された楽曲の全難易度、またはULTIMAのみ未解禁の楽曲のULTIMA譜面を集計から除外します。初期状態はオフです。縦軸・横軸、レベル別／定数別、%表示、残数表示とあわせて、この設定もブラウザに保存して次回表示時に復元します。オンのままセルを選ぶと、通常レコードの「未解禁曲を除外」も有効にして遷移します。

「残数表示」と「%表示」は独立したチェックボックスで、各マスの上段に表示する値を切り替えます。どちらもオフなら達成件数、残数表示のみオンなら埋め条件を満たしていない譜面数、%表示のみオンなら達成率、両方オンなら未達成の割合を表示します。未達成の割合は、小数第2位で切り捨てた達成率との合計が100%になるよう求めます。上段が達成件数・残数のときは下段に「/総数」、達成率・未達成の割合のときは「達成件数/総数」を表示します。全件達成したマスは表示に関係なくチェックアイコンを表示します。どちらも初期状態はオフです。

レベル・譜面定数は高い順に中央揃えで並びます。左端の列幅は、縦軸がレベル・定数の場合はデータ・合計列の4分の3、それ以外はデータ・合計列と同じとし、見出しの左右に余白を設けます。データ列と合計列は均等幅とし、横スクロール時も左端の見出しを固定します。残数表示と%表示を併用している間は、未達成のみのマスの「100.00%」が収まるようデータ列と合計列の最小幅を広げます。

バージョンは楽曲の追加バージョンで集計し、PLUSを分けて稼働順に並べます。公開済みのバージョンだけを対象とし、公開済みは稼働日のJST 07:00以降です。譜面がないバージョンは表示しません。楽曲名はAPIが返す各楽曲の `name_folder_code` で集計し、マスタデータの `name_folders` にある `name` を見出しに、`sort_order` を表示順に使用します。フロントエンドでは読みから所属フォルダを判定しません。譜面がないフォルダは表示しません。どちらかの軸で集計対象外となる譜面（表示対象外のジャンル、未公開のバージョンなど）は、もう一方の軸の集計にも含めません。

ジャンル・バージョンの見出しはAPIの短縮名（short_name）を、楽曲名の見出しはフォルダ名（「ABCD」「あ行」「数字」など）を表示します。集計や通常レコードへの絞り込みには、ジャンル・バージョンは短縮前の名称を、楽曲名はフォルダのコードを使います。行ヘッダ・列ヘッダは合計見出しを含めて改行せず、画像化でも同じ表示を使います。
左上のセルは空欄で表示し、縦軸の名前はスクリーンリーダー向けにのみ提供します。

未達成譜面が残っているセルを選ぶと、選択中の難易度・埋め条件とセルの範囲を通常レコードのフィルターに引き継ぎます。セルは縦軸と横軸の両方の条件で、右端の合計列は縦軸の条件のみで、最下段の合計行は横軸の条件のみで絞り込みます。楽曲名の軸を含むセルと合計は、フォルダのコードを通常レコードの `nameFolders` に引き継ぎます。

「プレイ済み」の未達成は `unplayedOnly` を有効にし、未プレイ譜面だけを表示します。スコア0のプレイ済み譜面は達成済みのため遷移先に含めません。スコアやランプの埋め条件は、これまでどおりスコア上限またはランプ条件で未達成譜面を表示し、`unplayedOnly` はオフのままです。

| 選択位置                 | 絞り込み範囲                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------- |
| 縦軸と横軸が交差するセル | 縦軸と横軸の両方（ジャンル・バージョン・楽曲名順・レベル・譜面定数のうち選択中の2つ） |
| 右端の合計列             | 縦軸の条件のみ                                                                        |
| 最下段の合計行           | 横軸の条件のみ                                                                        |
| 右下の総合計             | 全ジャンル・全バージョン・全楽曲名順・全レベル・全譜面定数                            |

対象がないセルは、少し大きめの白い「-」と全件達成済みのセルと同じ背景色で表示します。どちらのセルも選択できません。残数表示・%表示の切り替えは、絞り込み条件に影響しません。

選択中の難易度・埋め条件・縦軸・横軸・レベル別／定数別・%表示・残数表示・未解禁曲除外は、変更時に localStorage の `chunisupport-uni-fill-matrix-view-settings` へ保存します。未達成譜面を確認した後に戻った場合や再読み込み時も、同じブラウザで最後の設定を復元します。旧形式の保存設定にない項目や不正な値の項目は、その項目だけ既定値で補います（残数表示はオフ）。

### マトリクスの画像保存

共有アイコン付きの「画像化・共有」ボタンは、PCでは難易度・埋め条件などの操作と同じ行に並びます。押すとプレビューダイアログを開き、現在の難易度・埋め条件・縦軸・横軸と全セルをPNG化して表示します。プレビューから「保存」でダウンロード、Web Share APIでファイル共有できる環境では「共有」で共有できます。ファイル名は `chunisupport-uni-fill-matrix-{難易度}-{埋め条件}-{縦軸}-{横軸}-{YYYYMMDDhhmmss}.png`（小文字）です。軸はレベル・定数が `level` または `chartconstant`、ジャンルが `genre`、バージョンが `version`、楽曲名が `name` です。セルは画面の件数・残数・%表示・チェックマーク・白い「-」を維持します。画像タイトル左端にChuniSupportのロゴ、タイトル下に難易度と「目標: 達成条件」を2行で表示します。「目標」と画像右下の「Generated by ChuniSupport」のChuniSupportを太字にします。画像ヘッダーに「チェックが付いたマス数 / 対象マス数」を表示し、分子を大きく太く、スラッシュと分母を小さく細く表示します。縦軸と横軸が交差する通常マスだけを数え、合計行・合計列と譜面がないマスは分子・分母に含めません。

画像は表示中の表の論理幅を維持して作成し、スマホで横スクロールの外にある列も含めます。生成失敗時はプレビュー内にエラーと再試行ボタンを、共有失敗時は共有ボタンの近くにエラーを表示します。
