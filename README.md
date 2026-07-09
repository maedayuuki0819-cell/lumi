# 🎀 キャスト日記アプリ 公開手順

日記・指名管理・給料管理ができるWebアプリです。
公開までの流れ：**① Supabase → ② 設定を貼る → ③ GitHub → ④ Netlify**（全部無料）

---

## ① Supabaseの準備（データ保存とログイン用）

1. https://supabase.com にアクセスして「Start your project」→ GitHubアカウントで登録
2. 「New project」を押して作成
   - Name：`cast-diary`（何でもOK）
   - Database Password：適当な強いパスワード（メモしておく）
   - Region：`Northeast Asia (Tokyo)`
3. 左メニューの **SQL Editor** を開く
4. このフォルダの `supabase-setup.sql` をメモ帳で開き、中身を全部コピーして貼り付け →「**Run**」
   - 「Success」と出ればOK

### メール確認をオフにする（おすすめ・仲間がすぐ使えるように）

1. 左メニュー **Authentication → Sign In / Providers → Email**
2. 「Confirm email」を**オフ**にして保存
   ※オンのままだと、新規登録のたびに確認メールのリンクを押す必要があります

## ② アプリにSupabaseの情報を貼る

1. Supabaseの左メニュー **Project Settings（歯車）→ Data API** を開く
2. 「Project URL」をコピー
3. このフォルダの `config.js` をメモ帳で開き、1つ目の「ここに〜」と置き換える
4. 同じ画面（または **API Keys**）の「anon public」キーをコピーして、2つ目と置き換える

例：
```js
const SUPABASE_URL = "https://abcdefg.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOi...（長い文字列）";
```

※ anonキーは公開されても問題ない設計です（セキュリティ設定で自分のデータしか見られません）

## ③ GitHubにアップロード

1. https://github.com にログイン →右上の「＋」→「New repository」
2. Repository name：`cast-diary` → 「Create repository」
3. 「uploading an existing file」のリンクを押す
4. このフォルダの中のファイルを**全部ドラッグ＆ドロップ** → 「Commit changes」

## ④ Netlifyで公開

1. https://app.netlify.com にアクセス → GitHubアカウントでログイン
2. 「Add new site」→「Import an existing project」→「GitHub」
3. `cast-diary` リポジトリを選ぶ
4. 設定は何も変えずに「**Deploy**」
5. 1分ほどで `https://○○○.netlify.app` というURLが発行されます 🎉
   - URLは「Site configuration → Change site name」で好きな名前に変えられます

このURLをスマホのホーム画面に追加すれば、アプリみたいに使えます。

---

## 使い方メモ

- **新規登録**：メールアドレスとパスワード（6文字以上）で各自アカウントを作る
- **日記を書く**：出勤前／お礼／退勤後をタブで選んで入力 →「Gemini用プロンプトを作る」→ コピーして自分のGeminiに貼る → できた文章をアプリに貼って保存
- **過去の日記**：カレンダーの日付タップ、または「名前から」でお客様ごとに見られる
- **指名管理**：お礼日記を書くとお客様が自動登録。今月の初指名・本指名数も自動集計
- **給料管理**：終わったら金額を入力するだけで月合計とグラフが出ます

## 更新したいとき

ファイルを直してGitHubに再アップロードすると、Netlifyが自動で公開し直してくれます。
