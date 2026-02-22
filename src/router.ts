// =============================================================
// router.ts — ルーター（リクエストの振り分け係）
// =============================================================
//
// 【このファイルの役割】
// 「どの URL にアクセスされたか」に応じて、
// 返すコンテンツを決定する。
//
// 【なぜルーターが必要なのか？】
// Web サーバーは様々な URL へのリクエストを受け付ける。
// 例えば:
//   GET /hello    → "Hello, World!" を返す
//   GET /time     → 現在時刻を返す
//   GET /about    → サーバーの説明を返す
//   POST /echo    → 受け取ったデータをそのまま返す
//
// この「URL とレスポンスの対応付け」をルーティングと呼ぶ。
// Express.js などのフレームワークが自動でやってくれることを、
// ここでは手動で実装して仕組みを理解する。
//
// 【ルーティングの仕組み】
// 1. リクエストの method と path を見る
// 2. 登録されたルートと照合する
// 3. 一致するルートがあれば、対応する処理を実行する
// 4. 一致しなければ 404 Not Found を返す
// =============================================================

import { HttpRequest } from "./parser.js";
import { ResponseData } from "./response.js";

/**
 * ルートハンドラーの型定義。
 *
 * 【なぜ型を定義するのか？】
 * ルートハンドラーは「HttpRequest を受け取って ResponseData を返す関数」
 * という約束事を型で表現する。これにより:
 * - ハンドラーを追加する際に必要なインターフェースが明確
 * - 間違った型のデータを返すとコンパイル時にエラー
 */
type RouteHandler = (request: HttpRequest) => ResponseData;

/**
 * ルートの定義。メソッド + パス + ハンドラーのセット。
 */
interface Route {
  method: string;
  path: string;
  handler: RouteHandler;
}

// =============================================================
// ルートの登録
// =============================================================
// ここが Web サーバーの「コンテンツ」部分。
// 各ルートに対して、何を返すかを定義する。
const routes: Route[] = [
  // ----- GET /hello -----
  // 最もシンプルなルート。固定のテキストを返す。
  {
    method: "GET",
    path: "/hello",
    handler: (_request) => ({
      statusCode: 200,
      statusText: "OK",
      headers: { "Content-Type": "text/plain; charset=utf-8" },
      body: "Hello, World! 👋 これは自作 Web サーバーからのレスポンスです！",
    }),
  },

  // ----- GET / -----
  // ルートパス。HTML を返す例。
  // Content-Type を "text/html" にすると、ブラウザが HTML として描画する。
  {
    method: "GET",
    path: "/",
    handler: (_request) => ({
      statusCode: 200,
      statusText: "OK",
      headers: { "Content-Type": "text/html; charset=utf-8" },
      body: `<!DOCTYPE html>
<html lang="ja">
<head><meta charset="utf-8"><title>自作 Web サーバー</title></head>
<body>
  <h1>自作 Web サーバーへようこそ！</h1>
  <p>このページは TCP ソケットから手作りした Web サーバーが返しています。</p>
  <h2>試せるエンドポイント:</h2>
  <ul>
    <li><a href="/hello">GET /hello</a> — Hello, World!</li>
    <li><a href="/time">GET /time</a> — 現在時刻</li>
    <li><a href="/headers">GET /headers</a> — リクエストヘッダーの確認</li>
    <li><a href="/json">GET /json</a> — JSON レスポンスの例</li>
    <li>POST /echo — ボディをそのまま返す</li>
  </ul>
</body>
</html>`,
    }),
  },

  // ----- GET /time -----
  // 動的なコンテンツの例。リクエストごとに異なるレスポンスを返す。
  {
    method: "GET",
    path: "/time",
    handler: (_request) => {
      const now = new Date().toISOString();
      return {
        statusCode: 200,
        statusText: "OK",
        headers: { "Content-Type": "text/plain; charset=utf-8" },
        body: `現在時刻: ${now}`,
      };
    },
  },

  // ----- GET /headers -----
  // リクエストの情報を返す例。
  // クライアントが送ってきたヘッダーをそのまま見せる。
  // デバッグや学習に便利。
  {
    method: "GET",
    path: "/headers",
    handler: (request) => {
      const headerLines = Object.entries(request.headers)
        .map(([key, value]) => `  ${key}: ${value}`)
        .join("\n");

      return {
        statusCode: 200,
        statusText: "OK",
        headers: { "Content-Type": "text/plain; charset=utf-8" },
        body: `あなたのリクエスト情報:\n\nメソッド: ${request.method}\nパス: ${request.path}\nHTTPバージョン: ${request.version}\n\nヘッダー:\n${headerLines}`,
      };
    },
  },

  // ----- GET /json -----
  // JSON レスポンスの例。
  // API サーバーではこの形式が最も一般的。
  // Content-Type を "application/json" にするのがポイント。
  {
    method: "GET",
    path: "/json",
    handler: (_request) => ({
      statusCode: 200,
      statusText: "OK",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify(
        {
          message: "これは JSON レスポンスです",
          server: "自作 Web サーバー",
          timestamp: new Date().toISOString(),
        },
        null,
        2 // インデント 2 スペースで整形
      ),
    }),
  },

  // ----- POST /echo -----
  // エコーサーバー。受け取ったボディをそのまま返す。
  // POST リクエストの動作を確認するのに便利。
  // curl -X POST -d "hello" http://localhost:3000/echo で試せる。
  {
    method: "POST",
    path: "/echo",
    handler: (request) => ({
      statusCode: 200,
      statusText: "OK",
      headers: { "Content-Type": "text/plain; charset=utf-8" },
      body: `受け取ったデータ:\n${request.body}`,
    }),
  },
];

/**
 * HTTP リクエストを受け取り、適切なレスポンスデータを返す。
 *
 * 【ルーティングのアルゴリズム】
 * 1. 登録されたルートを上から順番に走査する
 * 2. method と path が両方一致するルートを探す
 * 3. 見つかったら、そのハンドラーを実行して結果を返す
 * 4. 見つからなければ 404 を返す
 *
 * 実際のフレームワーク（Express など）では、
 * パスパラメータ（/users/:id）やワイルドカード、正規表現など
 * もっと高度なマッチングを行う。
 */
export function handleRequest(request: HttpRequest): ResponseData {
  // 登録されたルートから一致するものを探す
  const matchedRoute = routes.find(
    (route) => route.method === request.method && route.path === request.path
  );

  if (matchedRoute) {
    // 一致するルートが見つかった → ハンドラーを実行
    return matchedRoute.handler(request);
  }

  // 一致するルートがない → 404 Not Found
  // 404 は「そのページは存在しない」ことを示す HTTP ステータスコード。
  return {
    statusCode: 404,
    statusText: "Not Found",
    headers: { "Content-Type": "text/plain; charset=utf-8" },
    body: `404 Not Found: ${request.method} ${request.path} は登録されていません`,
  };
}
