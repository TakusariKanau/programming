
# 時間の概念を表現するブラウザアプリ

## 技術要件

- 言語はJavaScriptを使う。
- 表示はすべてPixiJSで描く。
- ほかの表示ライブラリは使わない。
- 現在時刻は毎回Dateから取得する。
- Live Serverで開いて動くこと。
- アプリの入口はindex.htmlとし、CSSとJavaScriptを専用ファイルに分割する。
- JavaScriptはES modulesのimport/exportを使い、Viteなどのビルドツールを導入せずLive Serverで動かす。
- PCとスマートフォンの双方に対応する。

## ファイル構成

```text
programming/
├── index.html
├── css/
│   └── style.css
├── js/
│   ├── main.js
│   ├── config.js
│   ├── timer.js
│   ├── garden.js
│   ├── ui.js
│   └── storage.js
├── README.md
├── AGENTS.md
├── SPEC.md
└── .gitignore
```

- `index.html`: HTMLの骨組み、CSS・PixiJS・main.jsの読み込み
- `css/style.css`: 画面とcanvasのスタイル
- `js/main.js`: アプリの初期化と各モジュールの組み立て
- `js/config.js`: 配色、タイマー範囲、保存キーなどの設定
- `js/timer.js`: 時間計測、残り時間、模様の乱数シードと生成パラメータの管理
- `js/garden.js`: PixiJSによる砂紋・オブジェ・描画レイヤー・上書き処理
- `js/ui.js`: PixiJSのボタン、時間設定、ユーザー操作の描画
- `js/storage.js`: localStorageによる庭園データの保存・復元

## アプリケーションの仕様

- SPEC.mdを読み、その内容に従って実装する。
- 既存の機能を維持しながら開発する。
- 指示されていない機能を勝手に追加しない。
- 過去に形成された砂紋を消去しない。
- 日付が変わっても庭園のデータを保持する。
- 実装後は動作確認の方法を提示する。

## Gitの進め方

- ブランチの操作はgit flowコマンドで行う。
- mainとdevelopに直接コミットしない。
- 機能はfeature start / finishで作る。
- feature finishには--no-ffを付ける。
- 機能が動くことを確認するたびにコミットする。
- リリースはrelease start / finishで行う。
- バージョンタグは1.0.0の形にする。
- 最終提出時のpushではタグも送る。
- 既存のコミット履歴を勝手に削除しない。
- 強制pushを行わない。

## GARDEN UI仕様（最新）

- 起動時のメイン画面は庭園を全画面背景として表示し、下部にカレンダー・アイテム・タイマーの3ボタンを固定する。
- タイマー設定、アイテム一覧、設定画面、カレンダーはPixiJSの操作画面またはポップアップとして表示する。
- タイマー、砂紋生成、科目別配色、学習履歴、オブジェ配置、保存データを維持する。
- 一日の目標、日別学習時間、報酬済み日、所持アイテムをlocalStorageに保存する。
- HTMLのボタンや入力フォームをUIとして重ねない。
- `assets/garden-day.png`を昼の庭園の静止背景レイヤーとして使用し、砂紋・オブジェ・操作UIとは分離する。
- 石と石灯籠は共通の砂面障害物処理を用い、配置・移動・撤去時に初期砂紋を再計算する。
- 石灯籠は接地台座を基準に描画し、回転角度を固定し、サイズ倍率をconfigで調整可能にする。
