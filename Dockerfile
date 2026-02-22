# =============================================================
# Dockerfile — Docker イメージのビルド手順書
# =============================================================
#
# 【Docker とは？】
# アプリケーションを「コンテナ」と呼ばれる隔離された環境で動かす技術。
# コンテナは軽量な仮想マシンのようなもので、
# 「自分の PC では動くけど他の人の PC では動かない」問題を解決する。
#
# 【Dockerfile とは？】
# Docker イメージ（コンテナの設計図）を作るためのレシピ。
# 上から順番に命令が実行され、最終的にイメージが完成する。
#
# 【マルチステージビルドとは？】
# このファイルでは 2 段階でビルドしている:
#   Stage 1 (builder): TypeScript のコンパイル環境
#   Stage 2 (runner):  コンパイル済み JS だけを含む軽量な実行環境
# これにより、最終イメージに TypeScript コンパイラなどの
# 不要なツールが含まれず、イメージサイズが小さくなる。
# =============================================================

# ================================
# Stage 1: ビルドステージ
# ================================
# node:20-slim をベースイメージとして使う。
# "slim" は必要最小限のパッケージだけを含む軽量版。
# "AS builder" で、このステージに名前をつけている。
FROM node:20-slim AS builder

# 作業ディレクトリを設定。
# 以降のコマンドはこのディレクトリ内で実行される。
WORKDIR /app

# package.json と tsconfig.json を先にコピーする。
# 【なぜ先にコピーするのか？】
# Docker はレイヤーキャッシュを使う。
# package.json が変わっていなければ npm install の結果を
# キャッシュから再利用でき、ビルドが高速になる。
COPY package.json tsconfig.json ./

# 依存パッケージをインストール。
# TypeScript コンパイラと Node.js の型定義がインストールされる。
RUN npm install

# ソースコードをコピー。
COPY src/ ./src/

# TypeScript → JavaScript にコンパイル。
# コンパイル結果は tsconfig.json の outDir (./dist) に出力される。
RUN npm run build

# ================================
# Stage 2: 実行ステージ
# ================================
# 新しいクリーンなイメージから始める。
# builder ステージのゴミ（node_modules の devDependencies など）を持ち込まない。
FROM node:20-slim AS runner

WORKDIR /app

# ビルドステージからコンパイル済みの JavaScript だけをコピー。
# --from=builder で「builder ステージのファイルシステムから」を指定。
COPY --from=builder /app/dist ./dist

# コンテナがリッスンするポートを宣言。
# これは「ドキュメント」的な役割で、実際のポート公開は
# docker run -p で行う。
EXPOSE 3000

# コンテナ起動時に実行するコマンド。
# コンパイル済みの server.js を Node.js で実行する。
CMD ["node", "dist/server.js"]
