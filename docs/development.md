# Web版の開発と公開

[アプリの紹介](../README.md) · [問題の作成・修正](../CONTRIBUTING.md)

## ローカルで起動する

CIと同じ Node.js 22 系（22.12.0 以上）と npm を使います。Web版だけで開発・ビルドできます。

```sh
npm ci
npm run dev
```

通常は <http://localhost:5173/gh900-study/> で開きます。ポートが異なる場合は、Vite が表示する URL を使ってください。GitHub Pages のサブパスに合わせて [Vite の base](../vite.config.ts) を `/gh900-study/` に設定しています。

## 変更を確認する

| コマンド | 確認する内容 |
| --- | --- |
| `npm run validate` | 問題のスキーマ、IDの重複、選択肢と正答の対応、参照先の形式、ケース間のつながり |
| `npm test` | Vitest で採点、定着判定、記録、再開、画面操作などを検証 |
| `npm run test:watch` | 変更時に関連テストを再実行 |
| `npm run build` | TypeScript の型チェック、Vite によるビルド、オフライン用ファイルの生成 |
| `npm run preview` | 直前にビルドした `dist/` をローカルで配信 |

### ブラウザでの確認

1. ホームで模擬試験を始め、数問答えて中断します。「分野別」から始めた演習も中断し、それぞれを別々に再開できることを確認します。
2. 「ケースで学ぶ」で「迷った」を選んで正解し、学習結果とホームの復習に反映されることを確認します。複数選択は正答の組み合わせが完全に一致したときだけ正解です。
3. `npm run build` の後に `npm run preview` を実行します。localhost で一度オンラインのまま開き、サービスワーカーの有効化後にオフラインで再読み込みします。演習と記録が開けることを確認します。

`npm run dev` ではサービスワーカーを登録しません。別端末から IP アドレスを指定して HTTP でアクセスする場合、オフライン動作は HTTPS 環境で別途確認してください。

画面を変更した場合は、スマホとPCの両方でレイアウトを確認します。[READMEの画面例](screenshots/)は WebKit（402 × 815）と Chromium（1366 × 870）で撮影し、テスト用の学習記録を使っています。

## 実装の見取り図

React 19、TypeScript 6、Tailwind CSS 4、Vite 8 を使用しています。

| ファイル | 役割 |
| --- | --- |
| [src/App.tsx](../src/App.tsx) と [src/screens/](../src/screens/) | 画面の切り替え、ホーム、分野別、演習、結果、記録 |
| [src/study.ts](../src/study.ts) | 問題形式の変換、採点、自信と回答間隔に基づく定着判定、復習順、学習履歴 |
| [useQuiz.ts](../src/hooks/useQuiz.ts) と [useQuizSession.ts](../src/hooks/useQuizSession.ts) | 演習の進行、中断と再開 |
| [Branches.tsx](../src/components/Branches.tsx) | 学習状態を表すSVGの線画 |
| [public/sw.js](../public/sw.js) と [build-offline.mjs](../scripts/build-offline.mjs) | ビルドごとのキャッシュの生成と更新 |

### 問題の読み込みと模擬試験

[loader.ts](../src/data/loader.ts) が `d1.json` から `d7.json` までの基礎250問を順に読み込みます。模擬試験はこの中から50問を抽出します。[分野ごとの重み](../src/data/domains.ts)を合計が50問になるように換算し、端数が大きい分野から余りを配分します（[抽出処理](../src/utils/mockExam.ts)）。

| 分野 | このアプリの模擬試験での出題数 |
| --- | ---: |
| D1 GitとGitHubの基礎 | 14 |
| D2 リポジトリの操作 | 7 |
| D3 GitHubでの共同作業 | 7 |
| D4 モダンな開発手法 | 7 |
| D5 プロジェクト管理 | 4 |
| D6 プライバシー・セキュリティ・管理 | 7 |
| D7 GitHubコミュニティ | 4 |

`src/study.ts` は基礎問題のIDに `gh900-study-` を付け、正答を0始まりの添字に変換し、先頭の参照資料を表示用に整形します。末尾に [cases.json](../src/data/cases.json) の15ケースを加えた全265問が、分野別の演習と定着判定の対象です。

### iOS版と照合する

iOS版を隣のディレクトリに置いた場合は、次のコマンドで照合できます。

```sh
npm run validate -- ../gh900-study-ios
```

変換後の全問を、指定先の `GH900Study/Resources` にある問題と比較します。本文、選択肢、正答、出典、順序などに差があると失敗します。ファイルの書き換えや自動同期は行いません。

### 保存データの互換性

学習データはブラウザの `localStorage` に保存します。既存の問題IDや選択肢の順番を変える場合は、保存済みの回答と中断データへの影響を確認してください。

| キー | 内容 |
| --- | --- |
| `gh900-learning-v2` | 各問の回答、自信、日時、完了した演習の最新30件、旧版からの正誤 |
| `gh900-quiz-session-v3` | 通常の演習の中断位置と回答 |
| `gh900-exam-session-v3` | 模擬試験の中断位置と回答 |

旧版の `gh900-history-v1` からは各問の最後の正誤を引き継ぎます。自信や回答日時は推定せず、直近7日間の集計には日時がある回答を使います。中断データは `gh900-quiz-session-v1` と `gh900-quiz-session-v2` にも対応し、v1 は未回答分から再開します。履歴からの単問演習は中断データを上書きしません。

## GitHub Pages への公開

- [CI](../.github/workflows/ci.yml) はプルリクエストで問題検証、テスト、ビルドを行います。
- [公開ワークフロー](../.github/workflows/deploy.yml) は `main` への push または `main` からの手動実行で同じ検証を行い、成功した場合に `dist/` だけを [GitHub Pages](https://kouboyz.github.io/gh900-study/) へ公開します。Pages への書き込み権限はデプロイジョブだけが使います。
- 初回設定ではリポジトリの **Settings → Pages → Source** で **GitHub Actions** を選択し、**Environments → github-pages** のデプロイ対象を `main` に限定します。公開後は HTTPS でトップページとオフライン動作を確認します。
