import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const federatedIdentityPattern = {
  id: "federated-identity",
  englishTitle: "Federated Identity",
  title: "フェデレーション ID",
  category: "Configuration & Access",
  wave: 6,
  model: "stepped",
  loadDemo: () => import("./Demo").then(module => module.FederatedIdentityDemo),
  summary: "認証を信頼できる外部の ID プロバイダーに委任し、アプリはユーザーとパスワードを自前で管理せず、発行されたトークンを検証して受け入れます。",
  objectives: [
    "アプリごとにユーザーとパスワードを管理する場合と、ID プロバイダーに認証を任せる場合で、同じユーザーのサインイン回数とパスワードの保管場所を比べる。",
    "ユーザーの退職時に、無効化が1か所で済むことと、発行済みのトークンが有効期限まで使えるという注意点を確認する。",
  ],
  architecture: {
    description: "Microsoft Entra ID がユーザーを認証してトークンを発行します。Azure API Management の validate-jwt ポリシーや App Service の組み込みの認証が、トークンの発行元・宛先・有効期限を検証して、有効な要求だけを通します。",
    nodes: [
      { ...azureServices.entraId, role: "ユーザーを1か所で認証し、トークンを発行する" },
      { ...azureServices.apiManagement, role: "トークンの発行元・宛先・有効期限を validate-jwt ポリシーで検証する", via: "ユーザーがトークンを付けて呼び出し" },
      { ...azureServices.appService, role: "組み込みの認証でトークンを検証し、認可された処理だけを行う", via: "検証を通った要求の転送" },
    ],
    response: "ユーザーは1回のサインインで複数のアプリを使え、各アプリはパスワードを保管せずにトークンの検証だけを行います。",
  },
  notes: [
    "ID プロバイダーは、すべてのサインインが依存する場所になります。停止するとサインインできなくなるため、可用性を確認し、既存のトークンの有効期限内は動き続ける範囲も把握します。",
    "ID プロバイダーでユーザーを無効化しても、発行済みのトークンは有効期限まで使えます。トークンの有効期限を短くし、必要に応じて更新の仕組みを使います。",
    "アプリはトークンの発行元・宛先・有効期限を必ず検証します。認証されたことと、そのユーザーに何を許可するかという認可は別なので、アプリ側でロールやクレームを使って認可します。",
    "ID プロバイダーが出すクレームを、アプリが必要とするロールや属性に対応付ける設計が要ります。",
    "アプリが1つだけでユーザーも少なく、ローカルのユーザー管理で十分な場合は、不要なこともあります。外部への依存が増える分に見合うかを確認します。",
    <>入口で認証する場合は<a href="#/patterns/gatekeeper">ゲートキーパー</a>、クライアントへ限定的な権限だけを渡す方法は<a href="#/patterns/valet-key">バレット キー</a>も参照してください。</>,
    "デモのサインイン回数や無効化の数は、2つの方式を比べるための仮想的な数値です。Azure サービスの実測値ではありません。",
  ],
  references: [
    { label: "Microsoft Learn: フェデレーション ID パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/federated-identity" },
    { label: "Microsoft Learn: Microsoft ID プラットフォームと OpenID Connect プロトコル", url: "https://learn.microsoft.com/ja-jp/entra/identity-platform/v2-protocols-oidc" },
    { label: "Microsoft Learn: Azure App Service の認証と認可", url: "https://learn.microsoft.com/ja-jp/azure/app-service/overview-authentication-authorization" },
  ],
  english: {
    summary: "Delegate authentication to a trusted external identity provider, so apps do not manage their own users and passwords and instead validate the tokens that are issued.",
    objectives: [
      "Compare the sign-ins and the place where passwords are stored for the same user when each app manages its own users and when an identity provider authenticates.",
      "See that offboarding is one step at the identity provider, and the caveat that tokens already issued work until they expire.",
    ],
    architecture: {
      description: "Microsoft Entra ID authenticates users and issues tokens. The validate-jwt policy in Azure API Management or the built-in authentication in App Service validates the token's issuer, audience, and expiry, and lets only valid requests through.",
      nodes: [
        { ...azureServices.entraId, role: "Authenticates users in one place and issues tokens" },
        { ...azureServices.apiManagement, role: "Validates the token's issuer, audience, and expiry with the validate-jwt policy", via: "The user calls with the token attached" },
        { ...azureServices.appService, role: "Validates the token with built-in authentication and runs only authorized operations", via: "Forwarding requests that passed validation" },
      ],
      response: "The user signs in once and uses several apps, and each app only validates tokens without storing passwords.",
    },
    notes: [
      "The identity provider becomes a dependency of every sign-in. If it is down, users cannot sign in, so check its availability and know how long existing tokens keep working.",
      "Disabling a user at the identity provider does not revoke tokens already issued; they work until they expire. Keep token lifetimes short and use refresh mechanisms as needed.",
      "Apps must always validate the token's issuer, audience, and expiry. Being authenticated is different from being authorized, so the app still authorizes with roles or claims.",
      "You need a design for mapping the claims the identity provider issues to the roles and attributes the app needs.",
      "It may be unnecessary when there is only one app and few users and local user management is enough. Check that it is worth the added external dependency.",
      <>See also <a href="#/patterns/gatekeeper">Gatekeeper</a> for authenticating at the door, and <a href="#/patterns/valet-key">Valet Key</a> for handing clients only limited access.</>,
      "Sign-in counts and disabled counts in the demo are virtual numbers for comparing the two approaches, not Azure measurements.",
    ],
    references: [
      { label: "Microsoft Learn: Federated Identity pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/federated-identity" },
      { label: "Microsoft Learn: Microsoft identity platform and OpenID Connect protocol", url: "https://learn.microsoft.com/en-us/entra/identity-platform/v2-protocols-oidc" },
      { label: "Microsoft Learn: Authentication and authorization in Azure App Service", url: "https://learn.microsoft.com/en-us/azure/app-service/overview-authentication-authorization" },
    ],
  },
} satisfies Pattern;
