# GH-900 Study

GitHub Foundations の使い分けを、基礎250問と5テーマ・15ケースで学べる非公式のWebアプリです。

[GitHub Pages の公開版](https://kouboyz.github.io/gh900-study/) には `main` の内容が反映されます。

## 画面

| ホーム | ケース学習 | 学習結果 |
| --- | --- | --- |
| ![定着の目安と模擬試験](docs/screenshots/home.png) | ![相談内容と選択肢、回答への自信](docs/screenshots/case.png) | ![自信と正誤、復習する問題](docs/screenshots/result.png) |

[分野別](docs/screenshots/domains.png) ・ [記録](docs/screenshots/history.png) ・ [学習後のダークモード](docs/screenshots/review-dark.png) ・ [PCのホーム](docs/screenshots/desktop.png)

スマホの画面例は WebKit の 402 × 815、PC は Chromium の 1366 × 870 で撮影しました。回答と履歴はテスト用のものです。

## 学習の流れ

1. ホームの「模擬試験を始める」で7分野から出題される50問に挑戦できます。「ケースで学ぶ」からは、テーマを選んで3つの相談に取り組めます。
2. 選択肢と「自信がある」「迷った」のどちらかを選び、回答を確定します。自信は点数に影響しません。複数選択は正答の組み合わせがすべて一致すると正解です。
3. 解説で判断の決め手と機能の使い分けを確認します。復習対象があるときは、ホームに「○問を復習する」が表示されます。
4. 自信を持って正解したら、24時間以上空けてもう一度確認します。再び自信を持って正解すると「定着を確認」になります。間違えたり迷ったりすると「要復習」に戻ります。

タブはタップ、左右スワイプ、キーボードで切り替えられます。「分野別」では7分野の中から1つ選ぶか、全265問を通して演習できます。「記録」では直近7日間の回答、分野別の正答率、完了した学習の最新30件を確認できます。回答履歴から1問だけ解き直すこともできます。

## 保存とオフライン利用

- 学習履歴はブラウザの localStorage に保存します。サイトデータを消すと履歴も失われます。iOS版やほかの端末とは同期しません。
- 旧Web版は各問の最後の正誤を引き継ぎます。当時の自信や個々の回答は推定せず、7日間の集計には新たに確定した回答だけを使います。旧版で中断した演習は未回答分から再開できます。
- 中断した模擬試験はホームの「模擬試験を再開する」から、その他の演習は「前回の続き」から再開できます。模擬試験と通常の演習は別々に保存します。履歴からの単問演習は、中断中の演習を上書きしません。
- 公開版は初回のオンライン読み込みとキャッシュの作成後、オフラインでも演習と記録の確認ができます。ホーム画面への追加にも対応しています。外部リンクと共有には通信が必要です。

## 試験ドメイン構成（2026年1月改定版）

スタディガイド最終更新: 2026-02-19  
参照: https://learn.microsoft.com/ja-jp/credentials/certifications/resources/study-guides/gh-900

| ID | ドメイン | 比率 |
|---|---|---:|
| D1 | Git と GitHub の基本を理解する | 25–30% |
| D2 | GitHub リポジトリを操作する | 10–15% |
| D3 | GitHub を使用した共同作業 | 10–15% |
| D4 | 最新の開発プラクティスを適用する | 10–15% |
| D5 | GitHub を使用してプロジェクトを管理する | 5–10% |
| D6 | プライバシー、セキュリティ、管理について理解する | 10–15% |
| D7 | GitHub コミュニティを探索する | 5–10% |

> **注意**: 2026年1月の改定で、D7は「Benefits of the GitHub Community」から「GitHub コミュニティを探索する」に名称変更・スリム化されました。また GitHub Copilot（Agent Mode・マルチモデル対応）と EMU（Enterprise Managed Users）が出題範囲として強化されました。

## 技術スタック

| 領域 | 採用技術 |
|---|---|
| フロントエンド | React 19 + TypeScript 6 |
| ビルド | Vite 8 |
| スタイリング | Tailwind CSS 4 |
| データ保存 | LocalStorage |
| ホスティング | GitHub Pages |
| CI/CD | GitHub Actions |

## ローカル開発

```bash
npm ci
npm run dev
```

`http://localhost:5173/gh900-study/` でアクセスできます。

## ビルド・バリデーション

```bash
npm test          # 採点・定着・履歴・UI・再開のテスト
npm run build     # 型チェック、Vite ビルド、オフライン用ファイルの生成
npm run validate  # 問題 JSON のスキーマ・ID重複チェック
```

`dist/` に静的ファイルが生成されます。`npm run preview` で表示される URL の `/gh900-study/` を開き、サービスワーカーが有効になった後、オフラインにして再読み込みすると動作を確認できます。`npm run dev` ではサービスワーカーを登録しません。

iOS版と問題データを照合するには、同じ階層に iOS リポジトリを置き、次のコマンドを実行します。Web版のビルドには iOS リポジトリは不要です。

```sh
npm run validate -- ../gh900-study-ios
```

基礎問題は既存のWeb形式を保ち、iOS版の13問の修正を反映しました。`src/study.ts` でID、正答のインデックス、参照資料をiOS形式に変換し、`src/data/cases.json` を末尾に加えます。上のコマンドは変換後の全265問を iOS 版の `GH900Study/Resources` と比較し、本文・正答・出典・順序に差がある場合は失敗します。自動同期は行いません。

## デプロイ

`main` ブランチへの push で GitHub Actions が自動的にビルド → GitHub Pages へデプロイします。

初回利用時は GitHub リポジトリの **Settings > Pages** で Source を `GitHub Actions` に設定してください。

## ファイル構成

| ファイル | 役割 |
| --- | --- |
| `src/study.ts` | 問題の変換、採点、定着判定、復習順、進捗の保存 |
| `src/hooks/useQuiz.ts`, `src/hooks/useQuizSession.ts` | 演習の進行と中断・再開 |
| `src/components/Branches.tsx` | 学習状態に合わせて変化するSVGの線画 |
| `src/screens/` | ホーム、分野別、演習、学習結果、記録と回答履歴 |
| `public/sw.js`, `scripts/build-offline.mjs` | ビルドごとのオフライン用キャッシュ |

## 問題データの追加・修正

`src/data/questions/d{1-7}.json` の該当ファイルに追記します。スキーマは `docs/schema/question.schema.json` で定義されており、追加後は `npm run validate` で検証できます。

```json
{
  "id": "D3-004",
  "domainId": "D3",
  "questionType": "single-choice",
  "difficulty": "basic",
  "question": "問題文",
  "choices": [
    { "id": "A", "text": "選択肢A" },
    { "id": "B", "text": "選択肢B" },
    { "id": "C", "text": "選択肢C" },
    { "id": "D", "text": "選択肢D" }
  ],
  "correctChoiceIds": ["A"],
  "explanation": "解説文",
  "references": [
    {
      "title": "ページタイトル",
      "url": "https://docs.github.com/ja/...",
      "source": "GitHub Docs",
      "checkedAt": "2026-05-31"
    }
  ],
  "tags": ["タグ"],
  "updatedAt": "2026-05-31"
}
```

## ライセンス

問題コンテンツは GitHub 公式ドキュメントおよび Microsoft Learn Study Guide に基づくオリジナル問題です。実際の試験問題の転載ではありません。
