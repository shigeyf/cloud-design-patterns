# Cloud Design Patterns Lab

[![Site status](https://img.shields.io/website?url=https%3A%2F%2Fpatterns.labs.azurecloud.dev%2F&label=site&up_message=online&down_message=offline)](https://patterns.labs.azurecloud.dev/)

[日本語](README.ja.md) · [Open the application](https://patterns.labs.azurecloud.dev/)

Cloud Design Patterns Lab is an interactive learning application for exploring cloud design patterns and example Azure architectures. Everything runs in your browser without an Azure account or backend.

Compare behavior with and without a pattern using simulations of requests, load, failures, and configuration changes. Each pattern includes an explanation, interactive results, an Azure architecture example, design considerations, and official references.

The catalog and six resilience demos support Japanese and English; the other demos are currently in Japanese. Light, dark, and system themes are available, and simulations respect reduced-motion preferences.

The status badge checks the public site's HTTP availability; it is not a deployment status or an uptime guarantee.

## Design patterns

The following **six resilience patterns** are available from the home page. Open each demo on the production site using the links below.

| Pattern | Japanese name |
| --- | --- |
| [Bulkhead](https://patterns.labs.azurecloud.dev/#/patterns/bulkhead) | バルクヘッド |
| [Circuit Breaker](https://patterns.labs.azurecloud.dev/#/patterns/circuit-breaker) | サーキットブレーカー |
| [Queue-Based Load Leveling](https://patterns.labs.azurecloud.dev/#/patterns/queue-based-load-leveling) | キューによる負荷平準化 |
| [Rate Limiting](https://patterns.labs.azurecloud.dev/#/patterns/rate-limiting) | レート制限 |
| [Retry](https://patterns.labs.azurecloud.dev/#/patterns/retry) | 再試行 |
| [Throttling](https://patterns.labs.azurecloud.dev/#/patterns/throttling) | スロットリング |

## Development documentation

See the [development guide](DEVELOPMENT.md) for build, validation, and deployment instructions.

## License

This application is licensed under the [GNU General Public License v3.0](LICENSE).

Third-party assets retain their own terms: [Microsoft Azure icons](https://learn.microsoft.com/en-us/azure/architecture/icons/#icon-terms), [shadcn/ui components](app/SHADCN-LICENSE.md), and the [Simple Icons GitHub mark (CC0)](https://creativecommons.org/publicdomain/zero/1.0/).
