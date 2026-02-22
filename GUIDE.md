# Web サーバーを一から理解する

## はじめに

このプロジェクトは、「Web サーバーとは何か？」を根本から理解するために、
**Node.js の `http` モジュールを使わずに**、生の TCP ソケットから HTTP サーバーを自作したものです。

普段ブラウザで Web サイトを見るとき、裏側では何が起きているのか？
このコードを読めば、その全体像が見えてきます。

---

## 全体の流れ（30秒で理解する Web サーバー）

```
あなた (curl/ブラウザ)                    Web サーバー
        |                                      |
        |  ① TCP 接続を確立                    |
        |  ─────────────────────────────────>   |
        |                                      |
        |  ② HTTP リクエストを送信              |
        |  "GET /hello HTTP/1.1\r\n..."        |
        |  ─────────────────────────────────>   |
        |                                      |
        |          ③ リクエストを解析 (parser)  |
        |          ④ ルートを照合 (router)      |
        |          ⑤ レスポンスを組立 (response)|
        |                                      |
        |  ⑥ HTTP レスポンスを返信              |
        |  "HTTP/1.1 200 OK\r\n..."            |
        |  <─────────────────────────────────   |
        |                                      |
        |  ⑦ TCP 接続を切断                    |
        |  <─────────────────────────────────   |
```

---

## 登場する概念

### TCP (Transmission Control Protocol)

インターネットで「データを確実に届ける」ための通信ルール。

- 手紙で例えると「**書留郵便**」。届いたかどうか確認され、届かなかったら再送される。
- TCP はデータの中身には関心がない。ただバイト列を正確に届けるだけ。
- HTTP は TCP の上に乗っかっている。つまり **HTTP メッセージ = TCP で送られるただのテキスト**。

### ポート番号

同じコンピュータ上で複数のサービスを区別するための番号。

- マンションで例えると「**部屋番号**」。マンション（IPアドレス）の中のどの部屋（サービス）に届けるか。
- Web サーバーは慣習的にポート 80 (HTTP) や 443 (HTTPS) を使う。
- 開発時は 3000 や 8080 など自由なポートを使う。

### HTTP (HyperText Transfer Protocol)

Web の通信ルール。「テキストベースのプロトコル」で、人間が読める。

```
GET /hello HTTP/1.1        ← リクエストライン（何を・どこから・どのバージョンで）
Host: localhost:3000       ← ヘッダー（付加情報）
User-Agent: curl/8.0       ← ヘッダー（どんなクライアントか）
                           ← 空行（ヘッダーの終わり）
                           ← ボディ（GETの場合は通常なし）
```

### HTTP メソッド

「何をしたいか」を表す動詞。

| メソッド | 意味         | 例                          |
| -------- | ------------ | --------------------------- |
| GET      | データを取得 | ページを表示する            |
| POST     | データを送信 | フォームを送信する          |
| PUT      | データを更新 | プロフィールを更新する      |
| DELETE   | データを削除 | アカウントを削除する        |

### HTTP ステータスコード

サーバーの処理結果を 3 桁の数字で表す。

| コード | 意味                  | よくある場面                     |
| ------ | --------------------- | -------------------------------- |
| 200    | OK（成功）            | ページが正常に返された           |
| 301    | Moved Permanently     | URL が変わった                   |
| 400    | Bad Request           | リクエストが不正                 |
| 404    | Not Found             | ページが存在しない               |
| 500    | Internal Server Error | サーバー側でエラーが起きた       |

### \r\n (CRLF)

HTTP では行の区切りに `\r\n` を使う。

- `\r` (CR: Carriage Return) = カーソルを行頭に戻す
- `\n` (LF: Line Feed) = 次の行に移る
- インターネットの初期（1990年代）に RFC で決められた慣習

---

## ファイル構成

```
sandbox-webserver/
├── src/
│   ├── server.ts    … エントリーポイント。TCP サーバーの起動
│   ├── parser.ts    … HTTP リクエストのパーサー（テキスト→オブジェクト）
│   ├── router.ts    … ルーター（URL→処理の振り分け）
│   └── response.ts  … レスポンスビルダー（オブジェクト→テキスト）
├── Dockerfile       … Docker イメージのビルド手順
├── .dockerignore    … Docker ビルド時に無視するファイル
├── package.json     … プロジェクト設定・依存パッケージ
└── tsconfig.json    … TypeScript コンパイラ設定
```

### 各ファイルの役割

| ファイル       | 役割                          | 現実世界で例えると               |
| -------------- | ----------------------------- | -------------------------------- |
| `server.ts`    | 接続を待ち受けて処理を流す    | 受付窓口の係員                   |
| `parser.ts`    | 届いたテキストを解読する      | 手紙の開封・内容の整理           |
| `router.ts`    | 「どの部署に回すか」を決める  | 総合受付の案内係                 |
| `response.ts`  | 返事の手紙を正しい書式で書く  | 書記係                           |

---

## 動かし方

### 前提条件

- Docker がインストールされていること

### ビルドと起動

```bash
# 1. Docker イメージをビルド
docker build -t sandbox-webserver .

# 2. コンテナを起動（ホストのポート 8080 → コンテナのポート 3000）
docker run -d --name sandbox-webserver -p 8080:3000 sandbox-webserver
```

### curl でテスト

```bash
# シンプルなテキストレスポンス
curl http://localhost:8080/hello

# HTML ページ
curl http://localhost:8080/

# 現在時刻（動的レスポンス）
curl http://localhost:8080/time

# JSON レスポンス
curl http://localhost:8080/json

# リクエストヘッダーの確認
curl http://localhost:8080/headers

# POST リクエスト（ボディを送信）
curl -X POST -d "Hello from curl!" http://localhost:8080/echo

# 存在しないパス（404）
curl http://localhost:8080/notexist
```

### ログの確認

```bash
# サーバーが受信した生の HTTP リクエスト/レスポンスを確認できる
docker logs sandbox-webserver
```

### 停止と削除

```bash
docker stop sandbox-webserver
docker rm sandbox-webserver
```

---

## データの流れを詳しく追う

`curl http://localhost:8080/hello` を実行したとき、何が起きるか：

### 1. TCP 接続 (server.ts)

```
curl → TCP 3-way handshake → サーバーのポート 3000 に接続
         SYN →
         ← SYN-ACK
         ACK →
```

`net.createServer()` のコールバックが呼ばれ、`socket` が渡される。

### 2. HTTP リクエスト送信 (server.ts → parser.ts)

curl が以下のテキストを TCP ソケットに書き込む：

```
GET /hello HTTP/1.1\r\n
Host: localhost:8080\r\n
User-Agent: curl/8.0\r\n
Accept: */*\r\n
\r\n
```

`socket.on("data")` が発火し、このテキストを `parseHttpRequest()` に渡す。

### 3. パース (parser.ts)

テキストを構造化データに変換：

```typescript
{
  method: "GET",
  path: "/hello",
  version: "HTTP/1.1",
  headers: {
    "host": "localhost:8080",
    "user-agent": "curl/8.0",
    "accept": "*/*"
  },
  body: ""
}
```

### 4. ルーティング (router.ts)

登録済みルートから `method === "GET"` かつ `path === "/hello"` のものを探す。
見つかったので、対応するハンドラー関数を実行。

### 5. レスポンス組み立て (response.ts)

ハンドラーの戻り値を HTTP テキストに変換：

```
HTTP/1.1 200 OK\r\n
Content-Type: text/plain; charset=utf-8\r\n
Content-Length: 84\r\n
Date: Thu, 20 Feb 2026 15:00:00 GMT\r\n
Connection: close\r\n
Server: HandmadeServer/1.0\r\n
\r\n
Hello, World! 👋 これは自作 Web サーバーからのレスポンスです！
```

### 6. レスポンス送信 & 切断 (server.ts)

`socket.write()` でテキストを送り、`socket.end()` で接続を閉じる。
curl がレスポンスを受け取り、ボディ部分をターミナルに表示する。

---

## よくある疑問

### Q: なぜ `http` モジュールを使わないの？

`http` モジュールを使うとたった数行でサーバーが書けますが、
「HTTP リクエストってどういう形式？」「レスポンスのヘッダーって何？」
といった根本的な理解が得られません。

一度自分の手で HTTP をパースすることで、Express.js や Fastify のような
フレームワークが何を自動化してくれているのかが分かるようになります。

### Q: Content-Length はなぜバイト数？

HTTP の仕様 (RFC 7230) で決まっています。
日本語のように 1 文字が複数バイトになる文字があるため、
「文字数」と「バイト数」は一致しません。

```
"Hello"     → 文字数: 5、バイト数: 5  (ASCII は 1文字=1バイト)
"こんにちは"  → 文字数: 5、バイト数: 15 (UTF-8 では日本語1文字=3バイト)
```

### Q: `0.0.0.0` って何？

「すべてのネットワークインターフェースでリッスンする」という意味です。
Docker コンテナ内で `localhost` (127.0.0.1) を指定すると、
コンテナの外部（ホストマシン）からアクセスできません。
`0.0.0.0` にすることで、Docker の外からもアクセスできるようになります。

### Q: 実際の Web サーバー（Nginx など）との違いは？

この自作サーバーはあくまで学習用です。実際のサーバーは以下が違います：

- **Keep-Alive**: 1 つの接続で複数のリクエストを処理する
- **チャンク転送**: ボディを分割して送る
- **SSL/TLS**: HTTPS による暗号化通信
- **並行処理**: 数千〜数万の同時接続を効率的に処理
- **静的ファイル配信**: ファイルシステムからファイルを返す
- **リバースプロキシ**: 他のサーバーにリクエストを転送する

---

## 次のステップ

この自作サーバーを理解したら、次に試してみると良いこと：

1. **新しいルートを追加してみる** — `router.ts` に自分でエンドポイントを追加
2. **静的ファイル配信** — HTML/CSS/JS ファイルを読んで返す機能を追加
3. **Express.js を触る** — 自作の苦労を知った上でフレームワークを使うと、ありがたみが分かる
4. **HTTP/2 や WebSocket** — より現代的なプロトコルについて学ぶ
