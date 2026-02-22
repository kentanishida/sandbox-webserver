// =============================================================
// response.ts — HTTP レスポンスビルダー
// =============================================================
//
// 【このファイルの役割】
// プログラム内部のデータ（ステータスコード、ヘッダー、ボディ）を
// HTTP プロトコルに準拠したテキスト形式に組み立てる。
//
// 【なぜレスポンスビルダーが必要なのか？】
// HTTP レスポンスには厳密なフォーマットのルールがある。
// このルールに従わないと、ブラウザや curl が正しく解釈できない。
//
// 【HTTP レスポンスの構造】
// HTTP レスポンスは以下の形式:
//
//   HTTP/1.1 200 OK\r\n          ← ステータスライン
//   Content-Type: text/plain\r\n  ← ヘッダー（複数行可）
//   Content-Length: 13\r\n         ← ヘッダー
//   \r\n                           ← 空行（ヘッダーの終わり）
//   Hello, World!                  ← ボディ
//
// 【ステータスコードとは？】
// サーバーの処理結果を 3 桁の数字で表す:
//   - 200 OK: 正常に処理できた
//   - 301 Moved Permanently: リソースが移動した
//   - 400 Bad Request: リクエストが不正
//   - 404 Not Found: リソースが見つからない
//   - 500 Internal Server Error: サーバー側のエラー
//
// 【Content-Length ヘッダーとは？】
// ボディのバイト数を伝えるヘッダー。
// これがないと、クライアントは「どこまでがボディか」わからない。
// 注意: 文字数ではなくバイト数。日本語は 1 文字 3 バイト (UTF-8) なので、
// "あ" は文字数 1 だがバイト数は 3。
// =============================================================

/**
 * レスポンスデータの型定義。
 * ルーターから返されるデータの形を定義する。
 */
export interface ResponseData {
  /** HTTP ステータスコード（例: 200, 404, 500） */
  statusCode: number;

  /** ステータスコードに対応するテキスト（例: "OK", "Not Found"） */
  statusText: string;

  /** レスポンスヘッダー */
  headers: Record<string, string>;

  /** レスポンスボディ（クライアントに返す本文） */
  body: string;
}

/**
 * ResponseData を HTTP プロトコルに準拠したテキストに変換する。
 *
 * @param data - レスポンスデータ
 * @returns HTTP レスポンスの完全なテキスト
 */
export function buildHttpResponse(data: ResponseData): string {
  // ============================================
  // Step 1: ボディのバイト長を計算する
  // ============================================
  // Buffer.byteLength() を使って正確なバイト数を計算する。
  //
  // 【なぜ .length ではダメなのか？】
  // JavaScript の String.length は「文字数」を返す。
  // しかし HTTP の Content-Length は「バイト数」を要求する。
  // 例:
  //   "Hello".length          → 5 （5バイト、ASCIIは1文字=1バイト）
  //   "こんにちは".length       → 5 （でも UTF-8 では 15 バイト！）
  //   Buffer.byteLength("こんにちは") → 15 （正しいバイト数）
  const bodyBytes = Buffer.byteLength(data.body, "utf-8");

  // ============================================
  // Step 2: ステータスラインを組み立てる
  // ============================================
  // 形式: "HTTP/1.1 {ステータスコード} {ステータステキスト}"
  // 例: "HTTP/1.1 200 OK"
  const statusLine = `HTTP/1.1 ${data.statusCode} ${data.statusText}`;

  // ============================================
  // Step 3: ヘッダーを組み立てる
  // ============================================
  // Content-Length は必ず付与する（クライアントがボディの終端を知るため）。
  // Date ヘッダーも付与する（レスポンスがいつ生成されたかを示す）。
  // Connection: close で「レスポンス後に接続を閉じる」ことを明示する。
  //
  // 【Connection: close とは？】
  // HTTP/1.1 ではデフォルトで Keep-Alive（接続の再利用）が有効。
  // しかしこの自作サーバーでは簡略化のため、1リクエストごとに接続を閉じる。
  const allHeaders: Record<string, string> = {
    ...data.headers,
    "Content-Length": String(bodyBytes),
    Date: new Date().toUTCString(),
    Connection: "close",
    Server: "HandmadeServer/1.0",
  };

  // ヘッダーを "キー: 値\r\n" の形式に変換
  const headerLines = Object.entries(allHeaders)
    .map(([key, value]) => `${key}: ${value}`)
    .join("\r\n");

  // ============================================
  // Step 4: 全体を結合する
  // ============================================
  // ステータスライン + \r\n + ヘッダー + \r\n\r\n + ボディ
  //
  // \r\n\r\n（空行）がヘッダーとボディの境界。
  // この空行がないと、クライアントはヘッダーがまだ続いていると解釈する。
  return `${statusLine}\r\n${headerLines}\r\n\r\n${data.body}`;
}
