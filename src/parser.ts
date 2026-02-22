// =============================================================
// parser.ts — HTTP リクエストパーサー
// =============================================================
//
// 【このファイルの役割】
// クライアントから届いた「生のテキスト」を解析して、
// プログラムが扱いやすい構造化データ（オブジェクト）に変換する。
//
// 【なぜパーサーが必要なのか？】
// HTTP リクエストはただのテキストです。例えば:
//
//   GET /hello HTTP/1.1\r\n
//   Host: localhost:3000\r\n
//   User-Agent: curl/8.0\r\n
//   \r\n
//
// このテキストから「メソッドは GET」「パスは /hello」といった
// 情報を取り出すには、テキストを分解（パース）する必要があります。
//
// 【HTTP リクエストの構造】
// HTTP リクエストは以下の 3 つのパートで構成されます:
//
//   1. リクエストライン: "GET /hello HTTP/1.1"
//      → メソッド、パス、HTTPバージョン
//
//   2. ヘッダー: "Host: localhost:3000" など
//      → キー: 値 の形式で、リクエストの付加情報
//      → 空行（\r\n\r\n）で終わる
//
//   3. ボディ（省略可能）:
//      → POST リクエストなどで送るデータ本体
//
// 【\r\n とは？】
// HTTP では行の区切りに \r\n (CRLF: Carriage Return + Line Feed) を使う。
// これはインターネットの初期に決められた慣習で、RFC 2616 で規定されている。
// \r = カーソルを行頭に戻す、\n = 次の行に移る
// =============================================================

/**
 * パース済みの HTTP リクエストを表す型。
 *
 * 【なぜ型定義が必要か？】
 * TypeScript の型を定義することで:
 * - どんなデータ構造なのかが一目瞭然
 * - 存在しないプロパティにアクセスしようとするとコンパイル時にエラーになる
 * - エディタの補完が効く
 */
export interface HttpRequest {
  /** HTTP メソッド（GET, POST, PUT, DELETE など） */
  method: string;

  /** リクエストパス（例: "/hello", "/users/123"） */
  path: string;

  /** HTTP バージョン（例: "HTTP/1.1"） */
  version: string;

  /** ヘッダーのキーと値のペア */
  headers: Record<string, string>;

  /** リクエストボディ（POST データなど） */
  body: string;
}

/**
 * 生の HTTP リクエストテキストをパースして HttpRequest オブジェクトに変換する。
 *
 * @param raw - クライアントから届いた生のテキスト
 * @returns パース済みの HttpRequest オブジェクト
 * @throws パースに失敗した場合はエラーをスロー
 */
export function parseHttpRequest(raw: string): HttpRequest {
  // ============================================
  // Step 1: ヘッダー部とボディ部を分離する
  // ============================================
  // HTTP では、ヘッダーとボディの間に「空行」（\r\n\r\n）がある。
  // この空行を境界として、テキストを 2 つに分ける。
  //
  // 例:
  //   "GET /hello HTTP/1.1\r\nHost: localhost\r\n\r\nこれがボディ"
  //   → headerSection = "GET /hello HTTP/1.1\r\nHost: localhost"
  //   → body = "これがボディ"
  const separatorIndex = raw.indexOf("\r\n\r\n");

  let headerSection: string;
  let body: string;

  if (separatorIndex === -1) {
    // 空行が見つからない場合は、全体をヘッダーとして扱う
    // （ボディがないリクエスト、例えば GET リクエスト）
    headerSection = raw;
    body = "";
  } else {
    headerSection = raw.substring(0, separatorIndex);
    // +4 は "\r\n\r\n" の 4 文字分をスキップするため
    body = raw.substring(separatorIndex + 4);
  }

  // ============================================
  // Step 2: ヘッダー部を行ごとに分割する
  // ============================================
  // 各行は \r\n で区切られている。
  const lines = headerSection.split("\r\n");

  // 最低でもリクエストラインが必要
  if (lines.length === 0) {
    throw new Error("リクエストが空です");
  }

  // ============================================
  // Step 3: リクエストライン（1行目）をパースする
  // ============================================
  // リクエストラインの形式: "GET /hello HTTP/1.1"
  // スペースで区切って 3 つのパートに分ける。
  const requestLine = lines[0];
  const parts = requestLine.split(" ");

  if (parts.length < 3) {
    throw new Error(`不正なリクエストライン: "${requestLine}"`);
  }

  const method = parts[0];   // "GET", "POST" など
  const path = parts[1];     // "/hello", "/users" など
  const version = parts[2];  // "HTTP/1.1"

  // ============================================
  // Step 4: ヘッダー行をパースする
  // ============================================
  // 2 行目以降がヘッダー。形式: "キー: 値"
  // 例: "Host: localhost:3000"
  //     "Content-Type: application/json"
  const headers: Record<string, string> = {};

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];

    // コロンの位置を見つける
    // 注意: 値の中にもコロンが含まれる場合がある（例: "Host: localhost:3000"）
    // そのため、最初のコロンだけで分割する。
    const colonIndex = line.indexOf(":");

    if (colonIndex === -1) {
      // コロンがない行はスキップ（不正なヘッダー行）
      continue;
    }

    // キーは小文字に正規化する（HTTP ヘッダーは大文字小文字を区別しない）
    const key = line.substring(0, colonIndex).trim().toLowerCase();
    // 値は先頭の空白を除去する（": " のスペース部分）
    const value = line.substring(colonIndex + 1).trim();

    headers[key] = value;
  }

  // ============================================
  // 完成！構造化されたオブジェクトを返す
  // ============================================
  return {
    method,
    path,
    version,
    headers,
    body,
  };
}
