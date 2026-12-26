# GH-900 Study への貢献

## 問題の誤りを報告する

[Issues](https://github.com/kouboyz/gh900-study/issues) に、該当する問題の冒頭または問題ID、気になった点、根拠となる公式資料のURLをお知らせください。ケースの場合はテーマと相談内容があると特定しやすくなります。

## 問題を追加・修正する

[GH-900 の公式学習ガイド](https://learn.microsoft.com/ja-jp/credentials/certifications/resources/study-guides/gh-900)と公式ドキュメントを参考に、オリジナルの問題を作成します。実際の試験問題は転載しないでください。

### 基礎問題

[src/data/questions/](src/data/questions/) の `d1.json` から `d7.json` のうち、分野に対応するファイルを編集します。[JSON Schema](docs/schema/question.schema.json) が定義する配列に、次の形式で1問ずつ追加します。下記は書式例です。IDは未使用のものに、日付は実際の確認日と更新日に置き換えてください。

```json
{
  "id": "D3-999",
  "domainId": "D3",
  "questionType": "single-choice",
  "difficulty": "basic",
  "question": "不具合を修正したブランチがあります。変更の差分をチームにレビューしてもらい、取り込みを提案するには何を作りますか？",
  "choices": [
    { "id": "A", "text": "Pull request" },
    { "id": "B", "text": "Issue" },
    { "id": "C", "text": "Discussion" },
    { "id": "D", "text": "Project" }
  ],
  "correctChoiceIds": ["A"],
  "explanation": "Pull request では、ブランチ間の変更を示してレビューを依頼し、取り込みを提案できます。",
  "references": [
    {
      "title": "Pull Request",
      "url": "https://docs.github.com/ja/pull-requests/reference/pull-requests",
      "source": "GitHub Docs",
      "checkedAt": "2026-12-26"
    }
  ],
  "tags": ["pull request"],
  "updatedAt": "2026-12-26"
}
```

- 既存のIDと選択肢の順序は保存済みの回答に使われています。修正する際は、過去の回答が別の選択肢を指さないようにしてください。
- 選択肢は4〜6個です。`single-choice` は正答IDを1つ、`multiple-choice` は2つ以上、重複なく `correctChoiceIds` に入れます。複数選択の問題文には選ぶ個数を明記します。
- 参照資料は `references` の先頭が画面に表示されます。`checkedAt` にはリンクを確認した日、`updatedAt` には問題を更新した日を `YYYY-MM-DD` 形式で記載します。

### ケース問題

[src/data/cases.json](src/data/cases.json) の既存テーマを例にします。基礎問題とは形式が異なります。

- IDは `case-` で始めます。`choices` は4つの文字列で、`answer` は正答1つの添字です。先頭を0として数えます。
- `caseStudy` に状況、判断の決め手、正答と比較する選択肢、4つの選択肢それぞれが適切になる条件を記載します。
- 同じテーマの2問目以降は `previousCaseID` と `changeFromPrevious` で前のケースとの違いを示します。出典のタイトルとURLは `source` に入れます。

### 内容の確認

- [ ] 問いが1つに絞られ、正答の理由とほかの選択肢が適さない理由を説明できる。
- [ ] 解説と出典が一致し、実際にリンクを開いて確認できる。日本語版がある場合は優先する。
- [ ] 参照先は `docs.github.com`、`git-scm.com`、`learn.microsoft.com`、`resources.github.com` のいずれかの HTTPS ページを使う。

## プルリクエストを送る前に

[開発・公開ガイド](docs/development.md) に従って環境を準備し、`npm run validate`、`npm test`、`npm run build` を実行します。画面に影響する変更はスマホとPCで動作を確認し、確認した内容をプルリクエストに記載してください。iOS版のデータが手元にあれば、問題の内容と順序も照合できます。
