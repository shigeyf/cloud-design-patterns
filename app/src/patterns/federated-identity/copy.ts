import type { Language } from "../../app/language";
import type { FederatedEvent, Lane, Outcome, Scenario, Session } from "./model";

const ja = {
  scenarioLabel: "出来事",
  scenarios: {
    sso: ["ユーザーが複数のアプリを使う", "同じユーザーが、組織の複数のアプリを順に開きます。サインインとパスワードの管理を比べます。"],
    offboard: ["ユーザーが退職する", "ユーザーが複数のアプリを使ったあとで退職し、管理者がアクセスを止めます。誰がどこまで止められるかを比べます。"],
  } satisfies Record<Scenario, [string, string]>,
  appsLabel: "アプリの数",
  appCount: (count: number) => `${count} 個`,
  appName: (index: number) => `アプリ ${"ABC"[index]}`,
  intro: "どちらも同じユーザーが同じアプリを使います。違いは、アプリごとにユーザーとパスワードを持つか、外部の ID プロバイダーがユーザーを認証してトークンを渡すかです。",
  without: "アプリごとにユーザーを管理",
  withPattern: "ID プロバイダーに認証を任せる",
  withoutHint: "各アプリが自分のユーザー情報とパスワードを持ち、アプリごとにサインインします。",
  withHint: "ID プロバイダーがユーザーを認証してトークンを発行し、各アプリはトークンの発行元・宛先・有効期限を検証します。",
  user: "ユーザー",
  userRole: "組織の複数のアプリを使う",
  idp: "ID プロバイダー",
  idpRole: "ユーザーを1か所で認証し、トークンを発行する",
  userState: "ユーザー",
  userEnabled: "有効",
  userDisabled: "無効",
  ssoState: "サインイン済みの状態",
  yes: "あり",
  no: "なし",
  passwordStore: "パスワードの保管",
  storeHere: "このアプリ",
  storeNone: "なし（トークンを検証するだけ）",
  accountLabel: "アカウント",
  accountOn: "有効",
  accountOff: "無効",
  sessionLabel: { without: "セッション", with: "トークン" },
  sessions: {
    without: { none: "なし", active: "あり", ended: "終了" },
    with: { none: "なし", active: "有効", ended: "期限切れ" },
  } satisfies Record<"without" | "with", Record<Session, string>>,
  events: {
    open: {
      without: (app: string) => `ユーザーが ${app} 専用のユーザー名とパスワードでサインインしました。${app} が自分のアカウント情報で確認します。`,
      withPrompt: (app: string) => `ユーザーが ID プロバイダーでサインインし、${app} がトークンの発行元・宛先・有効期限を検証して受け入れました。`,
      withSilent: (app: string) => `ID プロバイダーでサインイン済みなので、パスワードの入力なしで ${app} 用のトークンが発行され、${app} が検証して受け入れました。`,
    },
    leave: {
      without: (lane: Lane) => `管理者が各アプリで個別に無効化します。${lane.disabled} / ${lane.needed} か所で完了し、1 か所は無効化し忘れました。`,
      with: () => "管理者が ID プロバイダーでユーザーを1回無効化しました。新しいサインインはできません。発行済みのトークンは有効期限まで使えます。",
    },
    return: {
      without: { allowed: (app: string) => `${app} のアカウントは無効化し忘れていたので、退職したユーザーがアクセスできました。`, denied: (app: string) => `${app} のアカウントは無効化済みなので、アクセスは拒否されました。` },
      with: { allowed: (app: string) => `発行済みのトークンがまだ有効なので、${app} は受け入れました。有効期限が切れるまでは使えます。`, denied: (app: string) => `トークンの有効期限が切れ、ID プロバイダーでは無効なので、新しいトークンは発行されません。${app} は拒否しました。` },
    },
    expire: {
      without: "時間が経ちました。各アプリのアカウントの状態は変わりません。",
      with: "時間が経ち、発行済みのトークンの有効期限が切れました。",
    },
  },
  outcomes: { prompt: "パスワード入力あり", silent: "パスワード入力なし", allowed: "アクセスできた", denied: "拒否", disabled: "無効化", idle: "時間経過" } satisfies Record<Outcome, string>,
  lastEvent: "直前の操作",
  eventNames: {
    open: (app: string) => `${app} を開く`,
    leave: () => "ユーザーが退職し、管理者が無効化する",
    return: (app: string) => `退職したユーザーが ${app} に戻る`,
    expire: () => "トークンの有効期限が切れる",
  },
  stepLog: "このレーンの操作履歴",
  metrics: { signIns: "パスワードを入力したサインイン", disabled: "無効化できた場所", reach: "退職後も使えるアプリ" },
  none: "—",
  ready: "未開始",
  observationTitle: "要点",
  observationReady: "「再生」か「1ステップ」で、同じユーザーの操作を2つの方式で追います。",
  keyPoint: "認証を ID プロバイダーに集約し、各アプリはトークンを検証するだけにするのがこのパターンの要点です。",
  observation: (scenario: Scenario, apps: number, signInsWithout: number, signInsWith: number) => scenario === "sso"
    ? `${apps} 個のアプリを開くのに、パスワードを入力したサインインは、アプリごとの管理が ${signInsWithout} 回、ID プロバイダーが ${signInsWith} 回でした。パスワードを持つ場所も、各アプリから ID プロバイダーだけになります。`
    : "ID プロバイダーでは1回の無効化で済み、無効化し忘れも起きません。ただし、発行済みのトークンは有効期限まで使えるので、有効期限を短くします。アプリごとの管理では、無効化し忘れたアカウントが残り続けます。",
};

const en: typeof ja = {
  scenarioLabel: "What happens",
  scenarios: {
    sso: ["A user uses several apps", "The same user opens several of the organization's apps in turn. Compare sign-ins and password management."],
    offboard: ["A user leaves the company", "A user works in several apps, then leaves, and an administrator cuts off access. Compare who can stop what, and where."],
  },
  appsLabel: "Number of apps",
  appCount: count => `${count} apps`,
  appName: index => `App ${"ABC"[index]}`,
  intro: "In both lanes the same user uses the same apps. The difference is whether each app keeps its own users and passwords, or an external identity provider authenticates the user and hands out tokens.",
  without: "Each app manages its own users",
  withPattern: "Delegate authentication to an identity provider",
  withoutHint: "Each app holds its own user records and passwords, and the user signs in to each app.",
  withHint: "The identity provider authenticates the user and issues tokens. Each app validates the token's issuer, audience, and expiry.",
  user: "User",
  userRole: "Uses several of the organization's apps",
  idp: "Identity provider",
  idpRole: "Authenticates users in one place and issues tokens",
  userState: "User",
  userEnabled: "enabled",
  userDisabled: "disabled",
  ssoState: "Signed-in state",
  yes: "yes",
  no: "no",
  passwordStore: "Passwords stored",
  storeHere: "in this app",
  storeNone: "none (it only validates tokens)",
  accountLabel: "Account",
  accountOn: "enabled",
  accountOff: "disabled",
  sessionLabel: { without: "Session", with: "Token" },
  sessions: {
    without: { none: "none", active: "active", ended: "ended" },
    with: { none: "none", active: "valid", ended: "expired" },
  },
  events: {
    open: {
      without: app => `The user signs in to ${app} with a username and password specific to it. ${app} checks its own account records.`,
      withPrompt: app => `The user signs in at the identity provider, and ${app} validates the token's issuer, audience, and expiry and accepts it.`,
      withSilent: app => `The user is already signed in at the identity provider, so a token for ${app} is issued without typing a password, and ${app} validates and accepts it.`,
    },
    leave: {
      without: lane => `The administrator disables the account in each app one by one. It is done in ${lane.disabled} of ${lane.needed} places, and one was forgotten.`,
      with: () => "The administrator disables the user once at the identity provider. No new sign-ins are possible. Tokens already issued work until they expire.",
    },
    return: {
      without: { allowed: app => `The account in ${app} was never disabled, so the departed user got in.`, denied: app => `The account in ${app} is disabled, so access was denied.` },
      with: { allowed: app => `The issued token is still valid, so ${app} accepted it. It works until it expires.`, denied: app => `The token has expired and the user is disabled at the identity provider, so no new token is issued. ${app} denied access.` },
    },
    expire: {
      without: "Time passes. The account state in each app does not change.",
      with: "Time passes and the tokens that were issued expire.",
    },
  },
  outcomes: { prompt: "Password typed", silent: "No password typed", allowed: "Access granted", denied: "Denied", disabled: "Disabled", idle: "Time passes" },
  lastEvent: "Last action",
  eventNames: {
    open: app => `Open ${app}`,
    leave: () => "The user leaves and an administrator disables them",
    return: app => `The departed user returns to ${app}`,
    expire: () => "Tokens expire",
  },
  stepLog: "Operations in this lane",
  metrics: { signIns: "Sign-ins with a password", disabled: "Places disabled", reach: "Apps still usable after leaving" },
  none: "—",
  ready: "Not started",
  observationTitle: "Key point",
  observationReady: "Press Play or Next step to follow the same user actions through both approaches.",
  keyPoint: "Centralize authentication in an identity provider, and let each app only validate tokens: that is the point of the pattern.",
  observation: (scenario, apps, signInsWithout, signInsWith) => scenario === "sso"
    ? `To open ${apps} apps, sign-ins with a password were ${signInsWithout} with per-app management and ${signInsWith} with an identity provider. Passwords are now stored only at the identity provider instead of in every app.`
    : "At the identity provider one disable is enough and nothing can be forgotten. Tokens already issued work until they expire, so keep their lifetime short. With per-app management, an account that was forgotten stays usable.",
};

export const copy = { ja, en } satisfies Record<Language, typeof ja>;
export type FederatedCopy = typeof ja;

export function eventName(text: FederatedCopy, event: FederatedEvent) {
  switch (event.kind) {
    case "open": return text.eventNames.open(text.appName(event.app));
    case "return": return text.eventNames.return(text.appName(event.app));
    case "leave": return text.eventNames.leave();
    case "expire": return text.eventNames.expire();
  }
}

export function caption(text: FederatedCopy, event: FederatedEvent, name: "without" | "with", lane: Lane) {
  switch (event.kind) {
    case "open": {
      const app = text.appName(event.app);
      if (name === "without") return text.events.open.without(app);
      return lane.outcome === "silent" ? text.events.open.withSilent(app) : text.events.open.withPrompt(app);
    }
    case "leave": return name === "without" ? text.events.leave.without(lane) : text.events.leave.with();
    case "return": {
      const app = text.appName(event.app);
      return text.events.return[name][lane.outcome === "allowed" ? "allowed" : "denied"](app);
    }
    case "expire": return text.events.expire[name];
  }
}
