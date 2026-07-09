// ============================================
// Luminote（ルミノート）キャスト日記アプリ
// ============================================

// ---- Supabase 初期化 ----
let sb = null;
if (SUPABASE_URL.startsWith("http")) {
  sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

const $ = (id) => document.getElementById(id);
const VIEWS = ["auth", "home", "write", "history", "customers", "salary"];
const TYPE_LABEL = { before: "出勤前", thanks: "お礼", after: "退勤後" };
const TYPE_ICON = {
  before: `<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3" fill="#fff" stroke="#e8b4be" stroke-width="1"/><path d="M3 8a3 3 0 013-3h12a3 3 0 013 3v2H3z" fill="#e05c6e"/><rect x="7" y="2.6" width="2" height="4" rx="1" fill="#8a6a5a"/><rect x="15" y="2.6" width="2" height="4" rx="1" fill="#8a6a5a"/><circle cx="12" cy="15" r="2" fill="#e8b4be"/></svg>`,
  thanks: `<svg viewBox="0 0 24 24"><path d="M12 21S4 15.5 2.2 10C1 6.3 3.2 3 6.7 3 9.2 3 11 4.6 12 6.5 13 4.6 14.8 3 17.3 3 20.8 3 23 6.3 21.8 10 20 15.5 12 21 12 21z" fill="url(#gHeart)"/></svg>`,
  after: `<svg viewBox="26 8 66 90" fill="none"><path d="M84 17 C 89 30, 85 46, 75 58 C 67 67, 57 74, 46 81 C 47 76, 49 71, 52 67 L 48.5 66.5 C 52 60, 55 56, 59 52 L 55.5 50.5 C 59 44, 63 39, 67 35 L 63.5 33.5 C 69 26, 76 20, 84 17 Z" fill="url(#gLogo)"/><path d="M35 92 L 45 80" stroke="#e58ca0" stroke-width="3" stroke-linecap="round"/><path d="M44 81 C 58 68, 72 44, 83 19" stroke="#e0798f" stroke-width="1.6" stroke-linecap="round"/></svg>`,
};

let currentUser = null;
let currentDiaryType = "before";
let calDate = new Date();       // カレンダー表示月
let salDate = new Date();       // 給料表示月
let monthDiaries = [];          // カレンダー月の日記
let recentDiaries = [];         // ホームの最近の日記
let selectedDayKey = null;
let modalEntryId = null;
let gemUrl = "";                // 自分のGemのURL

// ---- ユーティリティ ----
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.remove("hidden");
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.add("hidden"), 2200);
}
function dateKey(d) {
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, "0"), day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function todayKey() { return dateKey(new Date()); }
function fmtDate(key) {
  const [y, m, d] = key.split("-");
  return `${Number(m)}月${Number(d)}日`;
}
function fmtDateShort(key) {
  const [y, m, d] = key.split("-");
  const dow = ["日", "月", "火", "水", "木", "金", "土"][new Date(key).getDay()];
  return `${Number(m)}/${Number(d)} (${dow})`;
}
function fmtYen(n) { return "¥" + Number(n).toLocaleString(); }
function fmtDiff(n) { return (n >= 0 ? "+" : "") + Number(n).toLocaleString(); }
function monthRange(d) {
  const start = new Date(d.getFullYear(), d.getMonth(), 1);
  const end = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return [dateKey(start), dateKey(end)];
}

// ---- 画面切り替え ----
function show(view) {
  VIEWS.forEach((v) => $("view-" + v).classList.toggle("hidden", v !== view));
  $("bottom-nav").classList.toggle("hidden", view === "auth");
  document.querySelectorAll("[data-nav]").forEach((b) =>
    b.classList.toggle("active", b.dataset.nav === view));
  window.scrollTo(0, 0);
  if (view === "home") loadHome();
  if (view === "write") initWrite();
  if (view === "history") renderCalendar();
  if (view === "customers") loadCustomers();
  if (view === "salary") { $("s-date").value = todayKey(); loadSalary(); }
}
document.querySelectorAll("[data-goto]").forEach((b) =>
  b.addEventListener("click", () => show(b.dataset.goto)));
document.querySelectorAll("[data-nav]").forEach((b) =>
  b.addEventListener("click", () => show(b.dataset.nav)));

// ============================================
// 認証
// ============================================
function authError(msg) {
  const e = $("auth-error");
  e.textContent = msg;
  e.classList.remove("hidden");
}

async function checkConfig() {
  if (!sb) {
    authError("Supabaseの設定がまだです。config.js にURLとキーを貼り付けてください（READMEの手順②）。");
    return false;
  }
  return true;
}

// パスワード表示切り替え
$("btn-eye").addEventListener("click", () => {
  const p = $("auth-password");
  p.type = p.type === "password" ? "text" : "password";
});

$("btn-login").addEventListener("click", async () => {
  if (!(await checkConfig())) return;
  const { data, error } = await sb.auth.signInWithPassword({
    email: $("auth-email").value.trim(),
    password: $("auth-password").value,
  });
  if (error) return authError("ログインできませんでした：メールアドレスかパスワードが違うかもしれません");
  onLogin(data.user);
});

$("btn-signup").addEventListener("click", async () => {
  if (!(await checkConfig())) return;
  const email = $("auth-email").value.trim();
  const password = $("auth-password").value;
  if (!email || password.length < 6) return authError("メールアドレスと6文字以上のパスワードを入力してください");
  const { data, error } = await sb.auth.signUp({ email, password });
  if (error) return authError("登録できませんでした：" + error.message);
  if (data.session) {
    onLogin(data.user);
  } else {
    authError("確認メールを送りました。メール内のリンクを押してから、ログインしてください。");
  }
});

// パスワード再設定
$("link-forgot").addEventListener("click", async () => {
  if (!(await checkConfig())) return;
  const email = $("auth-email").value.trim();
  if (!email) return authError("メールアドレスを入力してから「お忘れの方はこちら」を押してください");
  const { error } = await sb.auth.resetPasswordForEmail(email, {
    redirectTo: location.href.split("#")[0].split("?")[0],
  });
  if (error) return authError("メールを送れませんでした：" + error.message);
  authError("再設定メールを送りました。メール内のリンクを開くと、新しいパスワードを設定できます。");
});

// ---- メニューシート・ベル・フッター ----
$("nav-menu").addEventListener("click", () => $("menu-sheet").classList.remove("hidden"));
$("sheet-close").addEventListener("click", () => $("menu-sheet").classList.add("hidden"));
$("menu-sheet").addEventListener("click", (ev) => {
  if (ev.target === $("menu-sheet")) $("menu-sheet").classList.add("hidden");
});
$("sheet-salary").addEventListener("click", () => {
  $("menu-sheet").classList.add("hidden");
  show("salary");
});
$("sheet-logout").addEventListener("click", async () => {
  $("menu-sheet").classList.add("hidden");
  await sb.auth.signOut();
  currentUser = null;
  show("auth");
});
$("btn-bell").addEventListener("click", () => toast("お知らせ機能は準備中です♪"));
document.querySelectorAll(".foot-link").forEach((b) =>
  b.addEventListener("click", () => toast("このページは準備中です")));

// カレンダーアイコンに今日の日付を表示
document.querySelectorAll(".cal-ic-day").forEach((t) => (t.textContent = new Date().getDate()));

function onLogin(user) {
  currentUser = user;
  $("auth-error").classList.add("hidden");
  $("greet-name").textContent = user.email.split("@")[0];
  loadGemSetting();
  show("home");
}

// ---- Gem設定（キャストごとに自分のGemを登録） ----
async function loadGemSetting() {
  const { data } = await sb.from("user_settings").select("gem_url").maybeSingle();
  gemUrl = data?.gem_url || "";
  updateGemUI();
}
function updateGemUI() {
  $("btn-open-gemini").href = gemUrl || "https://gemini.google.com/app";
  $("btn-gem-setting").textContent = gemUrl
    ? "⚙ 自分のGem設定済み（変更する）"
    : "⚙ 自分のGemのURLを設定";
}
$("btn-gem-setting").addEventListener("click", async () => {
  const url = prompt("あなたのGemのURLを貼り付けてください\n（Geminiで自分のGemを開いたときのアドレスをコピー。空にすると解除）", gemUrl);
  if (url === null) return;
  const clean = url.trim();
  if (clean && !clean.startsWith("https://")) return toast("https:// から始まるURLを貼ってください");
  const { error } = await sb.from("user_settings")
    .upsert({ user_id: currentUser.id, gem_url: clean, updated_at: new Date().toISOString() });
  if (error) return toast("保存に失敗しました…（SupabaseでSQLの実行が必要かも）");
  gemUrl = clean;
  updateGemUI();
  toast(clean ? "あなたのGemを設定しました✨" : "Gem設定を解除しました");
});

// 起動時：ログイン済みならホームへ
(async function init() {
  if (!sb) { show("auth"); checkConfig(); return; }

  // パスワード再設定リンクから来たとき
  sb.auth.onAuthStateChange(async (event) => {
    if (event === "PASSWORD_RECOVERY") {
      const np = prompt("新しいパスワードを入力してください（6文字以上）");
      if (np && np.length >= 6) {
        const { error } = await sb.auth.updateUser({ password: np });
        toast(error ? "変更に失敗しました…" : "パスワードを変更しました");
      }
    }
  });

  const { data } = await sb.auth.getSession();
  if (data.session) onLogin(data.session.user);
  else show("auth");
})();

// ============================================
// ホーム（今月のサマリー・最近の日記）
// ============================================
async function loadHome() {
  const now = new Date();
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const [ts, te] = monthRange(now);
  const [ps, pe] = monthRange(prev);

  const [curShimei, prevShimei, curSal, prevSal, recent] = await Promise.all([
    sb.from("diaries").select("id", { count: "exact", head: true })
      .eq("diary_type", "thanks").gte("diary_date", ts).lte("diary_date", te),
    sb.from("diaries").select("id", { count: "exact", head: true })
      .eq("diary_type", "thanks").gte("diary_date", ps).lte("diary_date", pe),
    sb.from("salaries").select("amount").gte("work_date", ts).lte("work_date", te),
    sb.from("salaries").select("amount").gte("work_date", ps).lte("work_date", pe),
    sb.from("diaries").select("*")
      .order("diary_date", { ascending: false })
      .order("created_at", { ascending: false }).limit(3),
  ]);

  const sc = curShimei.count || 0;
  const sp = prevShimei.count || 0;
  const ic = (curSal.data || []).reduce((s, x) => s + x.amount, 0);
  const ip = (prevSal.data || []).reduce((s, x) => s + x.amount, 0);

  $("hs-shimei").textContent = sc;
  $("hs-shimei-diff").textContent = fmtDiff(sc - sp);
  $("hs-income").textContent = fmtYen(ic);
  $("hs-income-diff").textContent = fmtDiff(ic - ip);

  recentDiaries = recent.data || [];
  $("recent-list").innerHTML = recentDiaries.length
    ? recentDiaries.map((e) => {
        const d = e.data || {};
        const title = e.diary_type === "thanks" && d.名前
          ? `お礼日記（${esc(d.名前)}）` : `${TYPE_LABEL[e.diary_type]}日記`;
        const preview = e.gemini_text ||
          Object.entries(d).filter(([, v]) => v).map(([k, v]) => `${k}：${v}`).join(" / ");
        return `<div class="recent-item" data-rid="${e.id}">
          <span class="recent-icon">${TYPE_ICON[e.diary_type]}</span>
          <div class="recent-body">
            <div class="recent-date">${fmtDateShort(e.diary_date)}</div>
            <div class="recent-title">${title}</div>
            <div class="recent-preview">${esc(preview)}</div>
          </div>
          <span class="recent-arrow">›</span>
        </div>`;
      }).join("")
    : `<p class="empty-msg">まだ日記がありません。「＋」から書いてみましょう🪶</p>`;

  $("recent-list").querySelectorAll("[data-rid]").forEach((c) =>
    c.addEventListener("click", () => {
      const e = recentDiaries.find((x) => x.id === c.dataset.rid);
      if (e) openModal(e);
    }));
}

// ============================================
// 日記を書く
// ============================================
function initWrite() {
  $("w-date").value = todayKey();
  $("gemini-area").classList.add("hidden");
  $("gemini-result").value = "";
  loadCustomerNames();
}

// タブ（日記タイプ）
document.querySelectorAll("[data-dtype]").forEach((tab) =>
  tab.addEventListener("click", () => {
    document.querySelectorAll("[data-dtype]").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    currentDiaryType = tab.dataset.dtype;
    ["before", "thanks", "after"].forEach((t) =>
      $("form-" + t).classList.toggle("hidden", t !== currentDiaryType));
    $("gemini-area").classList.add("hidden");
  }));

// ピル選択
document.querySelectorAll(".pill-group").forEach((group) =>
  group.querySelectorAll(".pill").forEach((p) =>
    p.addEventListener("click", () => {
      group.querySelectorAll(".pill").forEach((x) => x.classList.remove("selected"));
      p.classList.add("selected");
    })));

function pillValue(groupId) {
  const sel = $(groupId).querySelector(".pill.selected");
  return sel ? sel.dataset.val : "";
}

// お客様名前の入力候補
async function loadCustomerNames() {
  const { data } = await sb.from("customers").select("name").order("name");
  $("customer-names").innerHTML = (data || [])
    .map((c) => `<option value="${esc(c.name)}">`).join("");
}

// フォームからデータ収集
function collectData() {
  if (currentDiaryType === "before") {
    return {
      予約状況: pillValue("w-reserved"),
      次の空いてる時間: $("w-freetime").value.trim(),
      何時まで出勤: $("w-until").value.trim(),
    };
  }
  if (currentDiaryType === "thanks") {
    return {
      指名タイプ: pillValue("w-shimei"),
      名前: $("w-name").value.trim(),
      コース: $("w-course").value.trim(),
      特徴: $("w-feature").value.trim(),
      接客内容: $("w-service").value.trim(),
      話した内容: $("w-talk").value.trim(),
      メモ: $("w-memo").value.trim(),
    };
  }
  return {
    初指名数: $("w-first-count").value || "0",
    本指名数: $("w-main-count").value || "0",
    次回の出勤日: $("w-next").value.trim(),
  };
}

// Geminiプロンプト生成
function buildPrompt(type, d) {
  let info = `日記タイプ：${TYPE_LABEL[type]}日記\n`;
  for (const [k, v] of Object.entries(d)) {
    if (v) info += `${k}：${v}\n`;
  }
  return info.trim();
}

$("btn-gen-prompt").addEventListener("click", () => {
  const d = collectData();
  $("gemini-prompt").value = buildPrompt(currentDiaryType, d);
  $("gemini-area").classList.remove("hidden");
  $("gemini-area").scrollIntoView({ behavior: "smooth" });
});

$("btn-copy-prompt").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("gemini-prompt").value);
    toast("コピーしました！Geminiに貼り付けてね");
  } catch {
    $("gemini-prompt").select();
    document.execCommand("copy");
    toast("コピーしました！");
  }
});

// 日記保存
$("btn-save-diary").addEventListener("click", async () => {
  const d = collectData();
  const diary = {
    user_id: currentUser.id,
    diary_type: currentDiaryType,
    diary_date: $("w-date").value || todayKey(),
    data: d,
    gemini_text: $("gemini-result").value.trim() || null,
  };
  const { error } = await sb.from("diaries").insert(diary);
  if (error) return toast("保存に失敗しました…");

  // お礼日記ならお客様も登録・更新
  if (currentDiaryType === "thanks" && d.名前) {
    const { data: exist } = await sb.from("customers")
      .select("id, features").eq("name", d.名前).maybeSingle();
    if (exist) {
      if (d.特徴 && d.特徴 !== exist.features) {
        await sb.from("customers").update({ features: d.特徴 }).eq("id", exist.id);
      }
    } else {
      await sb.from("customers").insert({
        user_id: currentUser.id, name: d.名前, features: d.特徴 || "", memo: d.メモ || "",
      });
    }
  }
  toast("日記を保存しました💕");
  // フォームリセット
  document.querySelectorAll(".dform input, .dform textarea").forEach((i) => (i.value = ""));
  document.querySelectorAll(".pill.selected").forEach((p) => p.classList.remove("selected"));
  $("gemini-area").classList.add("hidden");
  $("gemini-result").value = "";
});

// ============================================
// 過去の日記
// ============================================
document.querySelectorAll("[data-htab]").forEach((tab) =>
  tab.addEventListener("click", () => {
    document.querySelectorAll("[data-htab]").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    $("htab-calendar").classList.toggle("hidden", tab.dataset.htab !== "calendar");
    $("htab-names").classList.toggle("hidden", tab.dataset.htab !== "names");
    if (tab.dataset.htab === "names") renderNameList();
  }));

$("cal-prev").addEventListener("click", () => { calDate.setMonth(calDate.getMonth() - 1); renderCalendar(); });
$("cal-next").addEventListener("click", () => { calDate.setMonth(calDate.getMonth() + 1); renderCalendar(); });

async function renderCalendar() {
  const y = calDate.getFullYear(), m = calDate.getMonth();
  $("cal-title").textContent = `${y}年${m + 1}月`;
  const [start, end] = monthRange(calDate);
  const { data } = await sb.from("diaries")
    .select("*").gte("diary_date", start).lte("diary_date", end)
    .order("created_at", { ascending: true });
  monthDiaries = data || [];

  const byDay = {};
  monthDiaries.forEach((e) => {
    (byDay[e.diary_date] = byDay[e.diary_date] || []).push(e);
  });

  const firstDow = new Date(y, m, 1).getDay();
  const days = new Date(y, m + 1, 0).getDate();
  let html = "";
  for (let i = 0; i < firstDow; i++) html += `<div class="cal-day empty"></div>`;
  for (let d = 1; d <= days; d++) {
    const key = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const entries = byDay[key] || [];
    const types = [...new Set(entries.map((e) => e.diary_type))];
    const dots = types.map((t) => `<i class="dot dot-${t}"></i>`).join("");
    const cls = ["cal-day"];
    if (key === todayKey()) cls.push("today");
    if (key === selectedDayKey) cls.push("selected");
    html += `<button class="${cls.join(" ")}" data-day="${key}">
      <span class="dnum">${d}</span><span class="cal-dots">${dots}</span></button>`;
  }
  $("cal-grid").innerHTML = html;
  $("cal-grid").querySelectorAll("[data-day]").forEach((b) =>
    b.addEventListener("click", () => {
      selectedDayKey = b.dataset.day;
      renderDayEntries();
      $("cal-grid").querySelectorAll(".cal-day").forEach((c) => c.classList.remove("selected"));
      b.classList.add("selected");
    }));
  renderDayEntries();
}

function entryCard(e) {
  const d = e.data || {};
  let preview = e.gemini_text || Object.entries(d).filter(([, v]) => v).map(([k, v]) => `${k}：${v}`).join(" / ");
  let extra = "";
  if (e.diary_type === "thanks" && d.名前) extra = ` <b>${esc(d.名前)}</b>`;
  return `<div class="entry-card" data-eid="${e.id}">
    <div class="entry-head">
      <span class="badge badge-${e.diary_type}">${TYPE_LABEL[e.diary_type]}</span>
      <span class="entry-date">${fmtDate(e.diary_date)}${extra}</span>
    </div>
    <div class="entry-preview">${esc(preview) || "（内容なし）"}</div>
  </div>`;
}

function bindEntryCards(container, list) {
  container.querySelectorAll("[data-eid]").forEach((c) =>
    c.addEventListener("click", () => {
      const e = list.find((x) => x.id === c.dataset.eid);
      if (e) openModal(e);
    }));
}

function renderDayEntries() {
  const box = $("day-entries");
  if (!selectedDayKey) { box.innerHTML = `<p class="empty-msg">日付をタップすると日記が見られます</p>`; return; }
  const list = monthDiaries.filter((e) => e.diary_date === selectedDayKey);
  box.innerHTML = list.length
    ? `<h3 class="card-title">${fmtDate(selectedDayKey)}の日記</h3>` + list.map(entryCard).join("")
    : `<p class="empty-msg">${fmtDate(selectedDayKey)}の日記はありません</p>`;
  bindEntryCards(box, list);
}

// 名前から見る
async function renderNameList() {
  const { data } = await sb.from("customers").select("name").order("name");
  const names = data || [];
  $("name-list").innerHTML = names.length
    ? names.map((c) => `<button class="name-btn" data-name="${esc(c.name)}">${esc(c.name)}</button>`).join("")
    : `<p class="empty-msg">お礼日記を書くと、お客様の名前がここに並びます</p>`;
  $("name-entries").innerHTML = "";
  $("name-list").querySelectorAll(".name-btn").forEach((b) =>
    b.addEventListener("click", async () => {
      $("name-list").querySelectorAll(".name-btn").forEach((x) => x.classList.remove("selected"));
      b.classList.add("selected");
      const { data: list } = await sb.from("diaries")
        .select("*").eq("diary_type", "thanks")
        .contains("data", { 名前: b.dataset.name })
        .order("diary_date", { ascending: false });
      const entries = list || [];
      $("name-entries").innerHTML = entries.length
        ? entries.map(entryCard).join("")
        : `<p class="empty-msg">この方の日記はまだありません</p>`;
      bindEntryCards($("name-entries"), entries);
    }));
}

// ---- 詳細モーダル ----
function openModal(e) {
  modalEntryId = e.id;
  $("modal-title").textContent = `${TYPE_LABEL[e.diary_type]}日記　${fmtDate(e.diary_date)}`;
  const d = e.data || {};
  let html = Object.entries(d).filter(([, v]) => v)
    .map(([k, v]) => `<div class="detail-field"><b>${esc(k)}</b>：${esc(v)}</div>`).join("");
  if (e.gemini_text) html += `<div class="gemini-box">🤖 ${esc(e.gemini_text)}</div>`;
  $("modal-body").innerHTML = html || "（内容なし）";
  $("modal").classList.remove("hidden");
}
$("modal-close").addEventListener("click", () => $("modal").classList.add("hidden"));
$("modal").addEventListener("click", (ev) => { if (ev.target === $("modal")) $("modal").classList.add("hidden"); });
$("modal-delete").addEventListener("click", async () => {
  if (!confirm("この日記を削除しますか？")) return;
  await sb.from("diaries").delete().eq("id", modalEntryId);
  $("modal").classList.add("hidden");
  toast("削除しました");
  if (!$("view-history").classList.contains("hidden")) renderCalendar();
  if (!$("view-home").classList.contains("hidden")) loadHome();
});

// ============================================
// 指名管理
// ============================================
async function loadCustomers() {
  const now = new Date();
  $("cust-month-title").textContent = `${now.getMonth() + 1}月の指名数`;
  const [start, end] = monthRange(now);

  const [{ data: monthThanks }, { data: allThanks }, { data: customers }] = await Promise.all([
    sb.from("diaries").select("data").eq("diary_type", "thanks").gte("diary_date", start).lte("diary_date", end),
    sb.from("diaries").select("id, diary_date, data").eq("diary_type", "thanks").order("diary_date", { ascending: false }),
    sb.from("customers").select("*").order("name"),
  ]);

  const first = (monthThanks || []).filter((e) => e.data?.指名タイプ === "初指名").length;
  const main = (monthThanks || []).filter((e) => e.data?.指名タイプ === "本指名").length;
  $("sum-first").textContent = first;
  $("sum-main").textContent = main;
  $("sum-total").textContent = (monthThanks || []).length;

  const visitsByName = {};
  (allThanks || []).forEach((e) => {
    const n = e.data?.名前;
    if (n) (visitsByName[n] = visitsByName[n] || []).push(e);
  });

  const list = customers || [];
  $("customer-list").innerHTML = list.length
    ? list.map((c) => {
        const visits = visitsByName[c.name] || [];
        const last = visits[0] ? fmtDate(visits[0].diary_date) : "ー";
        return `<div class="cust-card">
          <div class="cust-head">
            <div>
              <div class="cust-name">💗 ${esc(c.name)}</div>
              <div class="cust-meta">来店 ${visits.length}回 ／ 最終来店 ${last}</div>
            </div>
            <button class="btn-small" data-toggle="${c.id}">詳しく</button>
          </div>
          <div class="cust-detail hidden" id="detail-${c.id}">
            <div class="cust-field"><b>特徴</b>：<span>${esc(c.features || "未登録")}</span></div>
            <div class="cust-field"><b>メモ</b>：<span>${esc(c.memo || "未登録")}</span></div>
            <button class="btn-small" data-edit="${c.id}">✏️ 特徴・メモを編集</button>
            <div style="margin-top:8px"><b style="color:var(--rose-deep);font-size:0.85rem">来店履歴</b></div>
            ${visits.map((v) => `<div class="visit-item">${fmtDate(v.diary_date)}　${esc(v.data?.指名タイプ || "")}　${esc(v.data?.コース || "")}<br>${esc(v.data?.話した内容 || v.data?.接客内容 || "")}</div>`).join("") || `<div class="visit-item">まだ履歴がありません</div>`}
          </div>
        </div>`;
      }).join("")
    : `<p class="empty-msg">お礼日記を書くと、お客様が自動で登録されます</p>`;

  $("customer-list").querySelectorAll("[data-toggle]").forEach((b) =>
    b.addEventListener("click", () => $("detail-" + b.dataset.toggle).classList.toggle("hidden")));

  $("customer-list").querySelectorAll("[data-edit]").forEach((b) =>
    b.addEventListener("click", async () => {
      const id = b.dataset.edit;
      const c = list.find((x) => x.id === id);
      const features = prompt("特徴を入力してください", c.features || "");
      if (features === null) return;
      const memo = prompt("メモを入力してください", c.memo || "");
      if (memo === null) return;
      await sb.from("customers").update({ features, memo }).eq("id", id);
      toast("更新しました💕");
      loadCustomers();
    }));
}

// ============================================
// 給料管理
// ============================================
$("sal-prev").addEventListener("click", () => { salDate.setMonth(salDate.getMonth() - 1); loadSalary(); });
$("sal-next").addEventListener("click", () => { salDate.setMonth(salDate.getMonth() + 1); loadSalary(); });

$("btn-save-salary").addEventListener("click", async () => {
  const amount = Number($("s-amount").value);
  if (!amount) return toast("金額を入力してください");
  const { error } = await sb.from("salaries").insert({
    user_id: currentUser.id,
    work_date: $("s-date").value || todayKey(),
    amount,
    memo: $("s-memo").value.trim(),
  });
  if (error) return toast("保存に失敗しました…");
  $("s-amount").value = "";
  $("s-memo").value = "";
  toast("記録しました💰");
  salDate = new Date($("s-date").value || todayKey());
  loadSalary();
});

async function loadSalary() {
  const y = salDate.getFullYear(), m = salDate.getMonth();
  $("sal-title").textContent = `${y}年${m + 1}月`;
  const [start, end] = monthRange(salDate);
  const { data } = await sb.from("salaries")
    .select("*").gte("work_date", start).lte("work_date", end)
    .order("work_date", { ascending: false });
  const list = data || [];
  const total = list.reduce((s, x) => s + x.amount, 0);
  $("sal-total").textContent = fmtYen(total);
  $("salary-list").innerHTML = list.length
    ? list.map((x) => `<div class="sal-item">
        <span>${fmtDate(x.work_date)}${x.memo ? `<br><span class="sal-memo">${esc(x.memo)}</span>` : ""}</span>
        <span class="amt">${fmtYen(x.amount)} <button class="del" data-sid="${x.id}">🗑</button></span>
      </div>`).join("")
    : `<p class="empty-msg">この月の記録はまだありません</p>`;

  $("salary-list").querySelectorAll("[data-sid]").forEach((b) =>
    b.addEventListener("click", async () => {
      if (!confirm("この記録を削除しますか？")) return;
      await sb.from("salaries").delete().eq("id", b.dataset.sid);
      loadSalary();
    }));

  renderSalaryChart();
}

async function renderSalaryChart() {
  const now = new Date();
  const months = [];
  for (let i = 5; i >= 0; i--) {
    months.push(new Date(now.getFullYear(), now.getMonth() - i, 1));
  }
  const [chartStart] = monthRange(months[0]);
  const { data } = await sb.from("salaries").select("work_date, amount").gte("work_date", chartStart);
  const totals = months.map((mo) => {
    const [s, e] = monthRange(mo);
    return (data || []).filter((x) => x.work_date >= s && x.work_date <= e)
      .reduce((sum, x) => sum + x.amount, 0);
  });
  const max = Math.max(...totals, 1);
  $("salary-chart").innerHTML = months.map((mo, i) => `
    <div class="chart-bar">
      <span class="bar-val">${totals[i] ? Math.round(totals[i] / 10000) + "万" : ""}</span>
      <div class="bar" style="height:${Math.round((totals[i] / max) * 100)}%"></div>
      <span class="bar-label">${mo.getMonth() + 1}月</span>
    </div>`).join("");
}
