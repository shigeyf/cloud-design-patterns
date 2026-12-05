# Cloud Design Patterns Lab

[![サイト稼働状況](https://img.shields.io/website?url=https%3A%2F%2Fpatterns.labs.azurecloud.dev%2F&label=site&up_message=online&down_message=offline)](https://patterns.labs.azurecloud.dev/)

[English](README.md) · [公開サイトを開く](https://patterns.labs.azurecloud.dev/)

クラウドデザインパターンの挙動と、Azure での構成例を体験しながら学べる Web アプリです。すべてブラウザー内で実行され、Azure のアカウントやバックエンドは不要です。

リクエスト・負荷・障害・構成変更のシミュレーションを操作して、パターンを適用する場合としない場合の違いを比較できます。各パターンには解説、操作結果、Azure の構成例、設計上の注意点、公式資料を掲載しています。

共通画面とレジリエンス系6デモは日英両対応で、ほかのデモは現在日本語のみです。ライト・ダーク・端末設定に合わせたテーマを選べ、端末の「動きを減らす」設定にも対応しています。

稼働状況バッジは公開サイトの HTTP 応答を確認します。デプロイの状態や稼働率を保証するものではありません。

## デザインパターン一覧

トップページで紹介する**レジリエンス系6パターン**です。以下の本番サイトへのリンクから、各デモを開けます。

| パターン | 英語名 |
| --- | --- |
| [バルクヘッド](https://patterns.labs.azurecloud.dev/#/patterns/bulkhead) | Bulkhead |
| [サーキットブレーカー](https://patterns.labs.azurecloud.dev/#/patterns/circuit-breaker) | Circuit Breaker |
| [キューによる負荷平準化](https://patterns.labs.azurecloud.dev/#/patterns/queue-based-load-leveling) | Queue-Based Load Leveling |
| [レート制限](https://patterns.labs.azurecloud.dev/#/patterns/rate-limiting) | Rate Limiting |
| [再試行](https://patterns.labs.azurecloud.dev/#/patterns/retry) | Retry |
| [スロットリング](https://patterns.labs.azurecloud.dev/#/patterns/throttling) | Throttling |

## 開発ドキュメント

ビルド・検証・デプロイの手順は、[開発ガイド](DEVELOPMENT.ja.md)を参照してください。

## ライセンス

このアプリケーションは [GNU General Public License v3.0](LICENSE) のもとで公開しています。

第三者の素材にはそれぞれの利用条件が適用されます：[Microsoft Azure アイコン](https://learn.microsoft.com/ja-jp/azure/architecture/icons/#icon-terms)、[shadcn/ui コンポーネント](app/SHADCN-LICENSE.md)、[Simple Icons の GitHub マーク（CC0）](https://creativecommons.org/publicdomain/zero/1.0/)。
