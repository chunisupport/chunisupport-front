# プレイヤー順位

`/tools/player-rank` は、ログイン本人の順位と前後のプレイヤーを確認するページです。未ログインの場合はログイン画面を経由します。

`RATING` タブが最初に開きます。`OVER POWER` タブは `/tools/player-rank?metric=overpower` から直接開けます。旧URLの `/tools/rating-rank` と `/tools/overpower-rank` は、それぞれ該当するタブへ転送します。

## RATING

順位は `GET /internal/me/rating-rank/neighbors` から取得します。自分の行を強調し、前後のプレイヤーの計算レート、ベスト枠・新曲枠の平均を小数点以下4桁で表示します。閲覧可能な他のプレイヤーは、名前からプロフィールを開けます。名前のない行は南京錠アイコンと `PRIVATE`、保存済みの枠平均がない場合は `—` と表示します。

比較できる項目は、自分のレートから対象のレートを引いた差を数値の下に表示します。自分のほうが高ければ緑、低ければ青で表示します。

名前や数値は折り返さず、画面幅に収まらない場合は表を横にスクロールできます。

## OVER POWER

`GET /internal/me/overpower-rank/neighbors` から取得し、計算OVER POWERと自分との差を小数点以下3桁で表示します。旧APIではプロフィール用の順位レスポンスから対応状況を判定し、準備中の案内を表示します。

プロフィールカードのOVER POWER欄には、`GET /internal/users/:username/profile/rating-rank` の `overpower_rank` を使って `OP RANK` を表示します。順位が未計算の場合や旧APIが順位を返さない場合は表示を省略します。
