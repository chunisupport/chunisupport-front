# RATING RANK / OP RANK

`/tools/rating-rank` は、ログイン本人の計算レート順位ページです。直接URLを開いて利用します。未ログインの場合はログイン画面を経由します。

順位は `GET /internal/me/rating-rank/neighbors` から取得します。自分の行を強調し、前後のプレイヤーの計算レート、ベスト枠・新曲枠の平均を小数点以下4桁で表示します。閲覧可能な他のプレイヤーは、名前からプロフィールを開けます。名前のない行は南京錠アイコンと `PRIVATE`、保存済みの枠平均がない場合は `—` と表示します。

比較できる項目は、自分のレートから対象のレートを引いた差を数値の下に表示します。自分のほうが高ければ緑、低ければ青で表示します。

名前や数値は折り返さず、画面幅に収まらない場合は表を横にスクロールできます。

`/tools/overpower-rank` は、ログイン本人の計算OVER POWERの近傍順位ページです。`GET /internal/me/overpower-rank/neighbors` から取得し、計算OVER POWERと自分との差を小数点以下3桁で表示します。旧APIではプロフィール用の順位レスポンスから対応状況を判定し、準備中の案内を表示します。

プロフィールカードのOVER POWER欄には、`GET /internal/users/:username/profile/rating-rank` の `overpower_rank` を使って `OP RANK` を表示します。順位が未計算の場合や旧APIが順位を返さない場合は表示を省略します。
