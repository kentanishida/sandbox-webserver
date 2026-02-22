// =============================================================
// server.ts — エントリーポイント（アプリケーションの起動地点）
// =============================================================
//
// 【このファイルの役割】
// Web サーバーを起動し、クライアント（ブラウザや curl）からの
// 接続を待ち受ける「入口」です。
//
// 【なぜ net モジュールを使うのか？】
// Node.js には便利な `http` モジュールがありますが、それを使うと
// HTTP の仕組みがブラックボックスになってしまいます。
// ここでは「生の TCP ソケット」を使って、HTTP プロトコルを
// 自分の手でパースすることで、Web サーバーの本質を理解します。
//
// 【TCP とは？】
// TCP (Transmission Control Protocol) は、インターネット上で
// データを確実に届けるための通信プロトコルです。
// HTTP は TCP の上に乗っかっている「テキストベースのプロトコル」です。
// つまり: HTTP メッセージ = TCP で送られるただのテキスト
// =============================================================

import * as net from "net";
import { parseHttpRequest } from "./parser.js";
import { handleRequest } from "./router.js";
import { buildHttpResponse } from "./response.js";

// ----- 設定 -----
// サーバーが待ち受けるポート番号
// ポートとは「どの窓口で通信を受け付けるか」を示す番号。
// Web サーバーは慣習的に 80 (HTTP) や 443 (HTTPS) を使うが、
// 開発時は 3000 や 8080 など自由なポートを使うことが多い。
const PORT = 3000;

// ----- TCP サーバーの作成 -----
// net.createServer() は TCP レベルのサーバーを作る関数。
// コールバック関数は「新しいクライアントが接続してきたとき」に呼ばれる。
// 引数の `socket` は、そのクライアントとの通信路（パイプのようなもの）。
const server = net.createServer((socket: net.Socket) => {
  // ----- データ受信の準備 -----
  // TCP はデータを「ストリーム（流れ）」として送る。
  // 1 回の data イベントで全データが届くとは限らないが、
  // 学習用として簡略化し、最初の data イベントで処理する。
  //
  // 【重要な概念: イベント駆動】
  // Node.js はイベント駆動モデルを採用している。
  // 「データが届いたら○○する」というように、
  // イベント（出来事）に反応して処理を行う。
  socket.on("data", (rawData: Buffer) => {
    // ----- Step 1: 生データを文字列に変換 -----
    // ネットワーク上のデータはバイト列 (Buffer) で届く。
    // HTTP はテキストベースのプロトコルなので、
    // UTF-8 として文字列に変換する。
    const rawText = rawData.toString("utf-8");

    // デバッグ用: 受信した生のHTTPリクエストをログに出力
    console.log("========== 受信した HTTP リクエスト ==========");
    console.log(rawText);
    console.log("=============================================");

    try {
      // ----- Step 2: HTTP リクエストをパース（解析）-----
      // 生のテキストを構造化されたオブジェクトに変換する。
      // 例: "GET /hello HTTP/1.1\r\n..." → { method: "GET", path: "/hello", ... }
      const request = parseHttpRequest(rawText);

      // ----- Step 3: リクエストに応じた処理を実行 -----
      // URL のパスに応じて、返すコンテンツを決める。
      // 例: "/hello" → "Hello, World!" を返す
      const result = handleRequest(request);

      // ----- Step 4: HTTP レスポンスを組み立てる -----
      // 処理結果を HTTP プロトコルに準拠したテキストに変換する。
      const responseText = buildHttpResponse(result);

      // ----- Step 5: レスポンスをクライアントに送信 -----
      // socket.write() で TCP ソケットにデータを書き込む。
      // socket.end() で「もう送るデータはない」と伝えて接続を閉じる。
      console.log("========== 送信する HTTP レスポンス ==========");
      console.log(responseText);
      console.log("==============================================");
      socket.write(responseText);
      socket.end();
    } catch (error) {
      // ----- エラー処理 -----
      // パースに失敗した場合など、400 Bad Request を返す。
      const errorResponse = buildHttpResponse({
        statusCode: 400,
        statusText: "Bad Request",
        headers: { "Content-Type": "text/plain; charset=utf-8" },
        body: "リクエストの解析に失敗しました",
      });
      socket.write(errorResponse);
      socket.end();
    }
  });

  // ----- エラーハンドリング -----
  // クライアントが突然接続を切った場合などに発生するエラーを処理。
  // これがないと、エラーが未処理のままプロセスがクラッシュする。
  socket.on("error", (err) => {
    console.error("ソケットエラー:", err.message);
  });
});

// ----- サーバーの起動 -----
// server.listen() で指定したポートで接続の待ち受けを開始する。
// "0.0.0.0" は「すべてのネットワークインターフェースで受け付ける」という意味。
// Docker コンテナ内では、これを指定しないと外部からアクセスできない。
server.listen(PORT, "0.0.0.0", () => {
  console.log(`🚀 Web サーバーが起動しました: http://localhost:${PORT}`);
  console.log(`   curl http://localhost:${PORT}/hello で試してみてください`);
});
