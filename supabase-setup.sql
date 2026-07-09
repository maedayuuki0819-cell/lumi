-- ============================================
-- キャスト日記アプリ データベース設定
-- SupabaseのSQL Editorに全部貼り付けて「Run」してください
-- （何回実行してもエラーになりません）
-- ============================================

-- 日記テーブル
create table if not exists diaries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  diary_type text not null,          -- 'before'（出勤前）'thanks'（お礼）'after'（退勤後）
  diary_date date not null,
  data jsonb not null default '{}',  -- 各フォームの入力内容
  gemini_text text,                  -- Geminiで作った文章
  created_at timestamptz not null default now()
);

-- お客様テーブル（指名管理）
create table if not exists customers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  features text default '',
  memo text default '',
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

-- 給料テーブル
create table if not exists salaries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  work_date date not null,
  amount integer not null,
  memo text default '',
  created_at timestamptz not null default now()
);

-- 個人設定テーブル（自分のGemのURLなど）
create table if not exists user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  gem_url text default '',
  updated_at timestamptz not null default now()
);

alter table user_settings enable row level security;
drop policy if exists "own settings" on user_settings;
create policy "own settings" on user_settings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================
-- セキュリティ設定（自分のデータしか見られないようにする）
-- ============================================
alter table diaries enable row level security;
alter table customers enable row level security;
alter table salaries enable row level security;

drop policy if exists "own diaries" on diaries;
create policy "own diaries" on diaries
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own customers" on customers;
create policy "own customers" on customers
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own salaries" on salaries;
create policy "own salaries" on salaries
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 検索を速くする
create index if not exists idx_diaries_user_date on diaries (user_id, diary_date);
create index if not exists idx_salaries_user_date on salaries (user_id, work_date);
