// classmatch_local v1.3 管理ページ
// 変更: かぎ型トーナメントツリー線, クラスピッカー, バージョンログ, クラス数制限を撤廃
(function () {
  const el = (id) => document.getElementById(id);
  const statusBar = el("statusBar");

  // ── Toast通知 ─────────────────────────────────────────────
  // alert() の代わりにスライドイン型のトースト通知を表示する
  let _toastContainer = document.getElementById('toastContainer');
  if (!_toastContainer) {
    _toastContainer = document.createElement('div');
    _toastContainer.id = 'toastContainer';
    document.body.appendChild(_toastContainer);
  }

  // actions: [{label, fn}] … 通知の中にボタンを出す（元に戻す・次の試合など）
  function toast(message, type = 'success', durationMs = 3000, actions = []) {
    const icons = { success: '✅', info: 'ℹ️', warn: '⚠️', error: '❌' };
    const t = document.createElement('div');
    // ボタン付きの通知は常に1つだけ（続けて入力しても画面が埋まらない）
    if (actions.length) _toastContainer.querySelectorAll('.toast.hasAct').forEach(x => x.remove());
    t.className = `toast ${type}` + (actions.length ? ' hasAct' : '');
    t.innerHTML = `<span>${icons[type] || ''}</span><span>${escapeHtml(message)}</span>`;
    actions.forEach(a => {
      const b = document.createElement('button');
      b.className = 'toastAct'; b.textContent = a.label;
      b.onclick = (e) => { e.stopPropagation(); t.remove(); a.fn(); };
      t.appendChild(b);
    });
    _toastContainer.appendChild(t);
    setTimeout(() => {
      t.classList.add('removing');
      setTimeout(() => t.remove(), 350);
    }, durationMs);
  }

  // ── バージョンログ ──────────────────────────────────────────
  const CHANGELOG = [
    {
      version: "1.5.0",
      date: "2026-03-22",
      changes: [
        "トースト通知システム導入（alertの代わりに非侵入型通知）",
        "タイムテーブルのステータスバッジ改善（招集中/試合中/確定/待機）",
        "イベント一覧に進行状況バッジ＆プログレスバー追加",
        "キーボードショートカット対応（Escape/Ctrl+Z）",
        "3位決定戦の追加機能",
        "バグ修正：競技保存時のcheckSetup未定義エラー"
      ]
    },
    {
      version: "1.4.0",
      date: "2026-02-28",
      changes: [
        "参加チーム数に応じたトーナメントツリー情報バナーをリアルタイム表示",
        "BYEを標準的なトーナメント形式（対称配置）に改善",
        "シード設定機能を追加（先頭Nチームを有利な枠に固定配置）",
        "ラウンド名を改善（決勝/準決勝/準々決勝/R○回戦）",
        "BYEマッチのビジュアルを刷新"
      ]
    },
    {
      version: "1.3.0",
      date: "2026-02-25",
      changes: [
        "トーナメントツリー接続線をかぎ型（直角）コネクターに変更",
        "クラス一括生成ピッカーを追加（学年×クラス数×形式）",
        "UIデザインを全面刷新（Noto Sans JP / カード型）",
        "クラス数の「24固定」制限を撤廃（2〜128クラスに対応）",
        "トーナメントツリーのデフォルト幅を縮小（クラス名がコンパクトに表示）",
        "バージョンログを追加"
      ]
    },
    {
      version: "1.2.0",
      date: "2025-12-01",
      changes: [
        "モーダルによるダブルクリック結果入力に対応",
        "共有リンク機能（#share= / 共有コード）を追加",
        "表示調整スライダーを追加（文字サイズ・幅・高さ等）"
      ]
    },
    {
      version: "1.1.0",
      date: "2025-11-10",
      changes: [
        "タイムテーブル表示に対応",
        "勝敗のみ（winlose）モードを追加",
        "BYE自動進出ロジックを実装"
      ]
    },
    {
      version: "1.0.0",
      date: "2025-10-20",
      changes: [
        "初回リリース（Firebase不要、localStorage利用）",
        "16チーム5ラウンドシングルエリミネーション"
      ]
    }
  ];

  function renderVersionLog() {
    const body = el("versionLogBody");
    if (!body) return;
    body.innerHTML = "";
    for (const entry of CHANGELOG) {
      const div = document.createElement("div");
      div.className = "vlEntry";
      div.innerHTML = `
        <span class="vlVer">v${entry.version}</span>
        <span class="vlDate">${entry.date}</span>
        <span class="vlChanges">${entry.changes.map(c => "• " + c).join("<br/>")}</span>
      `;
      body.appendChild(div);
    }
  }

  // ── Navigation ──────────────────────────────────────────────
  // ── 役割 ── 先生（すべて）／入力係（結果入力だけ）。入力係リンクで開いた端末は入力係になる
  const ROLE_KEY = "cm_role";
  let role = (() => { try { return localStorage.getItem(ROLE_KEY) === "input" ? "input" : "admin"; } catch { return "admin"; } })();
  const isInput = () => role === "input";
  // 会場ごとのパスコードで入った入力係は、その会場の試合だけを入力できる
  const VENUE_KEY = "cm_venue";
  let inputVenue = (() => { try { return localStorage.getItem(VENUE_KEY) || ""; } catch { return ""; } })();
  const venueOfM = (m) => window.CMCore.venueOfCourt(m?.court || "");
  function venueAllowed(m) { return !isInput() || !inputVenue || venueOfM(m) === inputVenue; }
  // 引き分けを入力できるか: 先生はいつでも可。体育委員は、先生が「引き分けなし」にしていると不可
  const drawOK = () => !(isInput() && state.tournament.noDraw);
  function applyRole() {
    document.body.classList.toggle("roleInput", isInput());
    if (isInput() && el("courtHub") && el("inputGuide")) el("inputGuide").after(el("courtHub"));
    el("inputGuide")?.classList.toggle("hidden", !isInput());
    const sp = document.querySelector("header.top h1 span"); if (sp) sp.textContent = isInput() ? (inputVenue ? "入力係・" + inputVenue : "入力係") : "管理";
    if (el("btnShowTree")) el("btnShowTree").onclick = () => {
      const on = document.body.classList.toggle("showTree");
      el("btnShowTree").textContent = on ? "🌳 ツリーを隠す" : "🌳 ツリーも見る";
      if (on && currentEvent) renderBracket();
    };
    // 体育委員の画面 → 先生用パスコードで管理画面へ
    if (el("btnToAdmin")) el("btnToAdmin").onclick = async () => {
      const pass = (prompt("先生・本部用のパスコードを入れてください") || "").trim(); if (!pass) return;
      const l = liveCfg(); if (!l?.code) return toast("共有されている大会がありません", "warn", 3000);
      try {
        await ensureLiveConn();
        const got = await FS.unlockWithPasscode(l.code, pass);
        if (!got) return toast("パスコードがちがいます", "warn", 3000);
        if (got.venue) return toast(`それは${got.venue}の体育委員用パスコードです。先生用のパスコードを入れてください`, "warn", 4500);
        try { localStorage.removeItem(ROLE_KEY); localStorage.removeItem(VENUE_KEY); } catch {}
        location.href = pageDir() + "admin.html";
      } catch (e) { toast("確認できませんでした（通信を確認してください）", "error", 4000); }
    };
    if (el("btnQuitInput")) el("btnQuitInput").onclick = () => {
      if (!confirm("入力係をやめて、見るだけの画面に戻りますか？")) return;
      try { localStorage.removeItem(ROLE_KEY); localStorage.removeItem(VENUE_KEY); } catch {}
      const l = liveCfg(), cfg = FS?.getConfig();
      location.href = pageDir() + "viewer.html" + (l?.code && cfg ? "?t=" + l.code + "#fb=" + FS.encodeConfig(cfg) : "");
    };
  }
  function show(viewId) {
    if (isInput() && viewId === "shareView") return;       // 入力係は共有・設定の画面を開けない
    for (const id of ["setupView", "shareView", "eventView"]) {
      const e = el(id);
      if (e) e.classList.add("hidden");
    }
    const target = el(viewId);
    if (target) target.classList.remove("hidden");
  }
  function setDebug(msg) { const d = el("debugBar"); if (d) d.textContent = msg; }

  // ── Utilities ───────────────────────────────────────────────
  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function fmtTime(d) {
    if (!d) return "";
    const ms = new Date(d).getTime(); if (!isFinite(ms)) return "";
    return new Date(ms + 9 * 3600000).toISOString().slice(11, 16);          // 日本時間で表示
  }
  function parseLines(text) {
    return (text || "").split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  }
  function escapeHtml(s) {
    return String(s)
      .replaceAll("&", "&amp;").replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  }
  function formatTeamName(name) {
    if (!name) return name;
    if (name.startsWith("__L|") && name.endsWith("__")) {
      const content = name.replaceAll("__L|", "").replaceAll("__", "");
      // "R1-0|A v B" のような形式を想定
      const parts = content.split("|");
      if (parts.length >= 2) {
        return `${parts[1]}\nの負け`; // "A v B\nの負け"
      }
      return `${parts[0]}\nの負け`; // Fallback (旧形式など)
    }
    return name;
  }
  // このページと同じフォルダのURL（末尾は「/」）。公開先で admin.html が /admin に変わっても正しく作れるようにする
  function pageDir() { return location.origin + location.pathname.replace(/[^/]*$/, ""); }
  function updateHeaderMeta(extra = "") {
    const t = state.tournament || {};
    const meta = el("headerMeta");
    if (meta) meta.textContent = (t.name || "クラスマッチ") + (t.date ? " / " + t.date : "") + (extra ? " / " + extra : "");
  }

  // ── Class Picker ────────────────────────────────────────────
  const ALPHA = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"];

  function generateClassNames(grades, perGrade, format) {
    const result = [];
    for (let g = 1; g <= grades; g++) {
      for (let c = 1; c <= perGrade; c++) {
        if (format === "alpha") result.push(`${g}-${ALPHA[c - 1] || c}`);
        else if (format === "num") result.push(`${g}-${c}`);
        else if (format === "kumi") result.push(`${g}年${c}組`);
        else if (format === "num0") result.push(String((g - 1) * perGrade + c));
        else result.push(`${g}-${c}`);
      }
    }
    return result;
  }

  function assignDefaultClassColors(classes) {
    if (!state.tournament) return;
    if (!state.tournament.classColors) state.tournament.classColors = {};
    const colors = state.tournament.classColors;

    // 既存の色設定がないクラスに対して、先頭の数字(学年)で色を自動設定
    const gradeColors = {
      "1": "#ef4444", // Read / 赤
      "2": "#3b82f6", // Blue / 青
      "3": "#10b981", // Green / 緑
    };

    classes.forEach(c => {
      if (colors[c]) return; // 既に設定されていればスキップ

      const match = String(c).match(/^(\d)/); // 先頭の数字を抽出
      if (match && gradeColors[match[1]]) {
        colors[c] = gradeColors[match[1]];
      }
    });
  }

  function bindClassPicker(gradesId, perGradeId, formatId, previewId, applyId, targetTextareaId, countId) {
    const update = () => {
      const g = Math.max(1, Math.min(6, Number(el(gradesId)?.value || 3)));
      const p = Math.max(1, Math.min(12, Number(el(perGradeId)?.value || 8)));
      const fmt = el(formatId)?.value || "num";
      const names = generateClassNames(g, p, fmt);
      const prev = el(previewId);
      if (prev) prev.textContent = names.join("  ") + `  （計 ${names.length} クラス）`;
    };

    const apply = () => {
      const g = Math.max(1, Math.min(6, Number(el(gradesId)?.value || 3)));
      const p = Math.max(1, Math.min(12, Number(el(perGradeId)?.value || 8)));
      const fmt = el(formatId)?.value || "num";
      const names = generateClassNames(g, p, fmt);
      const ta = el(targetTextareaId);
      if (ta) { ta.value = names.join("\n"); ta.dispatchEvent(new Event("change", { bubbles: true })); }   // すぐ保存して注意表示も更新
      const cnt = el(countId);
      if (cnt) cnt.textContent = names.length + " クラス";
      update();
    };

    for (const id of [gradesId, perGradeId, formatId]) {
      const e = el(id);
      if (e) e.addEventListener("input", update);
    }
    const btn = el(applyId);
    if (btn) btn.onclick = apply;

    update();
  }

  // ── State ────────────────────────────────────────────────────
  const STORAGE_KEY = "classmatch_local_v2_state";
  const DEFAULT_CLASSES = generateClassNames(3, 8, "num"); // 24クラス

  const DEFAULT_SPORTS = [
    { name: "バレー", matchMinutes: 10, turnoverMinutes: 2, courts: "体育館A,体育館B", startTime: "09:00" },
    { name: "ドッジ", matchMinutes: 8, turnoverMinutes: 2, courts: "校庭A,校庭B", startTime: "09:00" }
  ];

  function makeNewState() {
    const today = new Date();
    return {
      tournament: {
        name: "クラスマッチ",
        date: today.toISOString().slice(0, 10),
        place: "",
        adminPin: "1234",
        classes: [...DEFAULT_CLASSES],
        sports: [...DEFAULT_SPORTS]
      },
      events: []
    };
  }
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }

  let state = loadState() || makeNewState();
  normalizeState();

  let currentEvent = null;
  let selectedMatchKey = null;

  // ── Undo Stack ──
  const undoStack = []; // stores serialized snapshots of currentEvent

  function pushUndoState() {
    if (!currentEvent) return;
    undoStack.push(JSON.stringify(currentEvent));
    if (undoStack.length > 20) undoStack.shift();
    updateUndoUI();
  }

  function updateUndoUI() {
    const btnUndo = el("btnUndo");
    if (!btnUndo) return;
    if (undoStack.length > 0) {
      btnUndo.classList.remove("hidden");
    } else {
      btnUndo.classList.add("hidden");
    }
  }

  function performUndo() {
    if (undoStack.length === 0 || !currentEvent) return;
    const lastStateStr = undoStack.pop();
    const lastState = JSON.parse(lastStateStr);

    // Replace currentEvent within state.events
    const idx = state.events.findIndex(e => e.id === lastState.id);      // 戻す種目は、記録した種目（いま開いている種目ではない）
    if (idx !== -1) {
      state.events[idx] = lastState;
    }
    currentEvent = lastState;
    saveState();
    renderEventDetail(currentEvent.id);
    updateUndoUI();
  }

  const btnUndo = el("btnUndo");
  if (btnUndo) btnUndo.onclick = performUndo;

  function normalizeState() {
    state.tournament = state.tournament || {};
    const ui = state.tournament.bracketUI || {};
    state.tournament.bracketUI = {
      fontSize: Number(ui.fontSize ?? 13),
      totalW: Number(ui.totalW ?? 130),
      boxH: Number(ui.boxH ?? 38),
      liveZoom: Number(ui.liveZoom ?? 100),
      gapX: Number(ui.gapX ?? 8),
      roundGapY: Number(ui.roundGapY ?? 130),
      midGap: Number(ui.midGap ?? 12),
      branchLen: Number(ui.branchLen ?? 40),
      showTime: ui.showTime !== false,
      timeFontSize: Number(ui.timeFontSize ?? 9),
      timeY: Number(ui.timeY ?? 0),
      // 縦型: 段ごとのY間隔（0=自動）
      gapY1: Number(ui.gapY1 ?? 0),
      gapY2: Number(ui.gapY2 ?? 0),
      gapY3: Number(ui.gapY3 ?? 0),
      gapY4: Number(ui.gapY4 ?? 0),
      // 横型: 段ごとのX間隔（0=自動）
      gapX1: Number(ui.gapX1 ?? 0),
      gapX2: Number(ui.gapX2 ?? 0),
      gapX3: Number(ui.gapX3 ?? 0),
      gapX4: Number(ui.gapX4 ?? 0),
    };
    const tu = state.tournament.timetableUI || {};
    state.tournament.timetableUI = {
      fontSize: Number(tu.fontSize ?? 13),
      compact: tu.compact ?? false,
      showTime: tu.showTime ?? true,
      showCourt: tu.showCourt ?? true,
      showMatchId: tu.showMatchId ?? true,
      showScore: tu.showScore ?? true,
      showStatus: tu.showStatus ?? true,
    };
  }

  // BroadcastChannel: viewer.htmlなど同一オリジンの他タブにリアルタイム配信
  const _liveCh = (typeof BroadcastChannel !== "undefined") ? new BroadcastChannel("classmatch-live") : null;

  // ── 複数の先生で同時入力するための「変更時刻」スタンプ ──
  // 試合ごとに最後に変わった時刻(m.ts)を付け、Firebase経由で届いたデータと試合単位で新しい方を採用する
  let _snap = null;
  const mKey = (m) => `${m.isLoserMatch ? "L" : "R"}${m.round}-${m.slot}`;
  // 2つの試合データが同じ内容かを比べるための形。Firebase は null・空の配列を保存せず、キーの順も変えるので、
  // それらの違いは「同じ」とみなす（違うと判定すると、端末どうしが延々と送り直し続けてしまう）
  const canon = (v) => {
    if (v == null) return undefined;
    if (Array.isArray(v)) { const a = v.map(canon); return a.length ? a.map(x => x === undefined ? null : x) : undefined; }
    if (typeof v === "object") { const o = {}; Object.keys(v).sort().forEach(k => { const c = canon(v[k]); if (c !== undefined) o[k] = c; }); return Object.keys(o).length ? o : undefined; }
    return v;
  };
  const strip = (m) => { const c = Object.assign({}, m); delete c.ts; return JSON.stringify(canon(c) || {}); };
  const structSig = (st) => (st.events || []).map(e => e.id + ":" + [...(e.matches || []), ...(e.loserMatches || [])].map(mKey).join(",")).join("|");
  function takeSnap() {
    _snap = { struct: structSig(state), m: {} };
    (state.events || []).forEach(e => [...(e.matches || []), ...(e.loserMatches || [])].forEach(m => { _snap.m[e.id + "|" + mKey(m)] = strip(m); }));
  }
  function stampChanges() {
    const now = Date.now();
    if (!_snap) { takeSnap(); return; }
    if (structSig(state) !== _snap.struct) state.tournament.structTs = now;
    (state.events || []).forEach(e => [...(e.matches || []), ...(e.loserMatches || [])].forEach(m => {
      if (_snap.m[e.id + "|" + mKey(m)] !== strip(m)) m.ts = now;
    }));
    takeSnap();
  }

  function saveState() {
    try { deriveAll(); } catch (e) { console.error(e); }
    stampChanges();
    state.tournament.updatedAt = new Date().toISOString();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    // 同一オリジン他タブへブロードキャスト
    try { _liveCh?.postMessage({ type: "state-update", state }); } catch {}
    scheduleLivePublish();          // Firebase でリアルタイム共有中なら送信
    statusBar.textContent = `status: saved / events=${state.events.length}`;
    renderSetupChecklist();
  }

  // スナップショット共有リンク（Firebaseを使わない場合）。共有画面を開いたときだけ作る
  function updateLiveShareBanner() {
    const lsLink = el("liveShareLink");
    if (lsLink) lsLink.value = pageDir() + "viewer.html#share=" + encodeShare(viewerSafe());
    const tsEl = el("liveShareTime");
    const ts = state.tournament?.updatedAt;
    if (tsEl) tsEl.textContent = ts ? "作成時点: " + new Date(ts).toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" }) : "";
  }

  // ── リアルタイム共有（Firebase）──────────────────────────────
  // 結果を確定（saveState）するたびに、生徒に見せてよい内容だけを Firebase へ送る。
  // 生徒用画面は購読していて、送信と同時に自動で更新される。
  var _live = { timer: null, status: "off", msg: "", lastOk: null, connected: null, inited: false };
  var FS = window.FirebaseSync;   // var / function: 起動の早い段階で saveState が呼ばれても参照できるように
  function liveCfg() { return state.tournament.liveShare || null; }
  function liveActive() { return !!(FS && liveCfg()?.enabled && liveCfg()?.code && liveCfg()?.secret && FS.getConfig()); }
  const hhmm = (t) => new Date(t).toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" });

  // 「送信中…」は一瞬で終わることが多く、出たり消えたりで画面がゆれるので、2秒以上かかったときだけ表示する
  function setLiveStatus(status, msg) {
    _live.status = status; _live.msg = msg || "";
    clearTimeout(_live.sendTimer);
    if (status === "sending") { _live.sendSince = Date.now(); _live.sendTimer = setTimeout(renderLiveUI, 2100); }
    renderLiveUI();
  }
  function scheduleLivePublish(delay = 500) {
    if (!liveActive()) return;
    clearTimeout(_live.timer);
    _live.timer = setTimeout(doLivePublish, delay);
    if (_live.status !== "error") setLiveStatus("sending");
  }
  async function ensureLiveConn() {
    if (!_live.inited) {
      await FS.init();
      FS.onConnection(c => { _live.connected = c; renderLiveUI(); });
      _live.inited = true;
    }
    startCoSync();
  }
  // 他の先生が入力した結果を受け取る（同じ共有コードを購読）
  function startCoSync() {
    const l = liveCfg();
    if (!l?.code || _live.subCode === l.code) return;
    if (_live.unsub) _live.unsub();
    _live.subCode = l.code; _live.synced = false;
    _live.unsub = FS.subscribe(l.code, (data) => { mergeRemote(data); }, () => { _live.synced = true; });
  }
  const toArr = (v) => Array.isArray(v) ? v : (v && typeof v === "object" ? Object.values(v) : []);
  // 他の先生の入力は「元に戻す」で消さない: 保存済みの戻し先にも反映しておく
  function patchUndo(evId, r) {
    for (let i = 0; i < undoStack.length; i++) {
      try {
        const ev = JSON.parse(undoStack[i]); if (ev.id !== evId) continue;
        const k = r.isLoserMatch ? "loserMatches" : "matches";
        const j = (ev[k] || []).findIndex(x => mKey(x) === mKey(r));
        if (j >= 0) { ev[k][j] = r; undoStack[i] = JSON.stringify(ev); }
      } catch {}
    }
  }
  function mergeRemote(data) {
    const first = !_live.synced; _live.synced = true;
    if (!data || !data.events) { if (first) scheduleLivePublish(200); return; }   // まだ誰も送っていない → こちらの内容を送る
    const rEvents = toArr(data.events).map(ev => Object.assign({}, ev, { matches: toArr(ev.matches), loserMatches: ev.loserMatches ? toArr(ev.loserMatches) : undefined }));
    const rT = data.tournament || {};
    const remote = { events: rEvents };
    let changed = false, localNewer = false, metaChanged = false;
    if (structSig(remote) !== structSig(state)) {
      // 競技の作り直しなど構成が違う: 新しく作った方を採用
      if ((rT.structTs || 0) > (state.tournament.structTs || 0) || (first && !(state.tournament.structTs))) {
        state.events = rEvents; state.tournament.structTs = rT.structTs || 0;
        if (rT.classes) state.tournament.classes = toArr(rT.classes);
        // 大会名・日付・場所も共有されている方に合わせる（参加した端末の初期値で上書きしない）
        ["name", "date", "place", "tickerText", "mode"].forEach(k => { if (rT[k]) state.tournament[k] = rT[k]; });
        if (rT.days) state.tournament.days = toArr(rT.days);
        if (rT.bracketOrient) state.tournament.bracketOrient = rT.bracketOrient;
        metaChanged = true;
        changed = true;
      } else localNewer = true;
    } else {
      state.events.forEach((e, ei) => {
        const re = rEvents[ei];
        // くじの結果（リーグごと）も、あとから入れた方に合わせる
        if (JSON.stringify(canon(re.lots) || {}) !== JSON.stringify(canon(e.lots) || {})) {
          if ((re.lotsTs || 0) > (e.lotsTs || 0)) { e.lots = re.lots || {}; e.lotsTs = re.lotsTs; changed = true; }
          else localNewer = true;
        }
        const rmap = {}; [...re.matches, ...(re.loserMatches || [])].forEach(m => { rmap[mKey(m)] = m; });
        ["matches", "loserMatches"].forEach(k => (e[k] || []).forEach((m, i) => {
          const r = rmap[mKey(m)]; if (!r) return;
          // 確定した結果は「招集中・試合中」への変更より優先（自動の呼び出しで他の先生の結果を消さない）
          const live = (x) => x.state === "calling" || x.state === "playing";
          const takeRemote = (r.state === "final" && live(m)) ? true : (m.state === "final" && live(r)) ? false : (r.ts || 0) > (m.ts || 0);
          if (takeRemote) { if (strip(r) !== strip(m)) { e[k][i] = r; changed = true; patchUndo(e.id, r); } }
          else if (strip(r) !== strip(m)) localNewer = true;
        }));
      });
    }
    // 雨天の切り替えは、あとから切り替えた方に合わせる
    if (JSON.stringify(rT.weather || {}) !== JSON.stringify(state.tournament.weather || {})) {
      if ((rT.weatherTs || 0) > (state.tournament.weatherTs || 0)) { state.tournament.weather = rT.weather || {}; state.tournament.weatherTs = rT.weatherTs; changed = true; }
      else localNewer = true;
    }
    // 練習中／本番 と 仮の時刻 も、あとから切り替えた方に合わせる
    if ((rT.run || "") !== (state.tournament.run || "") || (rT.practiceAt || 0) !== (state.tournament.practiceAt || 0)) {
      if ((rT.runTs || 0) > (state.tournament.runTs || 0)) { Object.assign(state.tournament, { run: rT.run || "", runTs: rT.runTs, practiceClock: rT.practiceClock || "", practiceAt: rT.practiceAt || 0 }); changed = true; applyRunBadge(); }
      else localNewer = true;
    }
    // 「見せる日」も、あとから切り替えた方に合わせる
    if (Number(rT.showDay || 0) !== Number(state.tournament.showDay || 0)) {
      if ((rT.showDayTs || 0) > (state.tournament.showDayTs || 0)) { state.tournament.showDay = Number(rT.showDay || 0); state.tournament.showDayTs = rT.showDayTs; changed = true; }
      else localNewer = true;
    }
    // 「引き分けなし」の設定も、あとから切り替えた方に合わせる
    if (!!rT.noDraw !== !!state.tournament.noDraw) {
      if ((rT.noDrawTs || 0) > (state.tournament.noDrawTs || 0)) { state.tournament.noDraw = !!rT.noDraw; state.tournament.noDrawTs = rT.noDrawTs; changed = true; }
      else localNewer = true;
    }
    if (changed) {
      takeSnap();
      // 2人がそれぞれ同じ次の試合へ勝ち上がりを入れた場合、片方が抜けないよう勝者を入れ直す
      let fixed = false;
      state.events.forEach(e => {
        const all = [...e.matches, ...(e.loserMatches || [])];
        all.forEach(m => {
          if (m.state !== "final" || !m.winner || !m.nextMatchKey || !m.nextSlot) return;
          const w = m.winner === "A" ? m.teamA : m.teamB, nx = findMatchByKey(all, m.nextMatchKey);
          const f = m.nextSlot === "A" ? "teamA" : "teamB";
          if (w && nx && !nx[f]) { nx[f] = w; fixed = true; }
        });
      });
      if (fixed) { saveState(); localNewer = false; }
      state.tournament.updatedAt = new Date().toISOString();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      try { _liveCh?.postMessage({ type: "state-update", state }); } catch {}
      if (currentEvent) {
        currentEvent = state.events.find(e => e.id === currentEvent.id) || null;
        if (currentEvent && !el("eventView").classList.contains("hidden") && el("resultModal").classList.contains("hidden")) renderEventDetail(currentEvent.id);
      }
      renderEvents?.();
      if (metaChanged) { try { syncFormFromState(); } catch {} updateHeaderMeta(); }
    }
    if (localNewer) scheduleLivePublish(300);           // こちらの方が新しい試合がある → 送り直して揃える
  }
  async function doLivePublish() {
    if (!liveActive()) return;
    const l = liveCfg();
    try {
      await ensureLiveConn();
      if (!_live.synced) { _live.timer = setTimeout(doLivePublish, 800); return; }   // 先に他の先生の入力を受け取ってから送る
      await FS.publish(l.code, l.secret, state);
      _live.lastOk = Date.now();
      setLiveStatus("ok");
    } catch (e) { setLiveStatus("error", FS.explain(e)); }
  }
  function liveLink() {
    const l = liveCfg(), cfg = FS?.getConfig();
    if (!l?.code || !cfg) return "";
    return pageDir() + "viewer.html?t=" + l.code + "#fb=" + FS.encodeConfig(cfg);
  }
  // 先生用リンク（結果入力を一緒にできる）。鍵を含むので生徒には送らない
  function teacherLink(r) {
    const l = liveCfg(), cfg = FS?.getConfig();
    if (!l?.code || !l?.secret || !cfg) return "";
    return pageDir() + "admin.html?t=" + l.code + (r === "input" ? "&role=input" : "") + "#fbk=" + FS.encodeConfig(cfg) + "." + l.secret;
  }
  // 掲示用: 2種目並べて10秒ごとに自動切替
  function signLink() {
    const l = liveLink(); if (!l) return "";
    return l.replace(/(\?t=[^#&]*)/, "$1&cols=2&rotate=10");
  }
  function renderLiveUI() {
    if (!FS) return;
    const hasCfg = !!FS.getConfig(), l = liveCfg(), on = liveActive();
    const badge = el("liveBadge"), st = el("lsState");
    let text = "未設定", cls = "off";
    if (!hasCfg) { text = "未設定"; }
    else if (!on) { text = "停止中"; cls = "off"; }
    else if (_live.status === "error") { text = "⚠ 送信失敗"; cls = "err"; }
    else if (_live.connected === false) { text = "● オフライン（つながると自動で送信）"; cls = "warn"; }
    else if (_live.status === "sending" && _live.lastOk && Date.now() - (_live.sendSince || 0) < 2000) { text = `共有中（${hhmm(_live.lastOk)} 送信）`; cls = "ok"; }
    else if (_live.status === "sending") { text = "送信中…"; cls = "warn"; }
    else if (_live.status === "ok") { text = `共有中（${hhmm(_live.lastOk)} 送信）`; cls = "ok"; }
    else { text = "接続中…"; cls = "warn"; }
    if (st) { st.textContent = text; st.className = "lsState " + cls; st.title = _live.msg; }
    if (badge) {
      const show = hasCfg && on;
      badge.classList.toggle("hidden", !show);
      badge.className = "liveBadge " + cls + (show ? "" : " hidden");
      badge.textContent = "📡 " + text; badge.title = _live.msg || "リアルタイム共有の状態（クリックで共有画面）";
    }
    el("lsReady")?.classList.toggle("hidden", !hasCfg);
    el("lsSetup")?.classList.toggle("hidden", hasCfg);
    if (hasCfg) {
      const link = liveLink();
      if (el("lsLink") && el("lsLink").value !== link) el("lsLink").value = link;
      if (el("lsOpen")) el("lsOpen").href = link || "#";
      if (el("lsOpenSign")) el("lsOpenSign").href = signLink() || "#";
      const cl = el("lsClassLinks");
      if (cl && link) {
        const classes = (state.tournament.classes || []).filter(Boolean);
        const sig = link + "|" + classes.join(",");
        if (cl.dataset.sig !== sig) {
          cl.dataset.sig = sig;
          const withClass = (c) => link.replace(/(\?t=[^#&]*)/, `$1&class=${encodeURIComponent(c)}`);
          cl.innerHTML = classes.length ? classes.map(c => `<button class="ghost lsClassBtn" data-c="${escapeHtml(c)}">📋 ${escapeHtml(c)}</button>`).join("") : `<div class="small">クラスを登録すると表示されます</div>`;
          cl.querySelectorAll(".lsClassBtn").forEach(b => b.onclick = () => copyText(withClass(b.dataset.c), `${b.dataset.c} 用のリンクをコピーしました`));
          const rl = el("lsRoomLinks");
          if (rl) {
            rl.innerHTML = classes.map(c => `<button class="ghost lsClassBtn" data-c="${escapeHtml(c)}">🏫 ${escapeHtml(c)}</button>`).join("");
            rl.querySelectorAll(".lsClassBtn").forEach(b => b.onclick = () => copyText(withClass(b.dataset.c) .replace("#", "&mode=room#"), `${b.dataset.c} の教室用リンクをコピーしました`));
          }
        }
      }
      renderPassUI(); renderVenuePass();
      if (el("lsToggle")) el("lsToggle").textContent = on ? "⏸ 共有を停止" : "▶ 共有を再開";
      if (el("lsRepublish")) el("lsRepublish").disabled = !on;
    }
    const msg = el("lsMsg");
    if (msg && _live.status === "error" && on) { msg.textContent = _live.msg; msg.classList.remove("hidden"); }
  }
  function lsShowMsg(text, ok) {
    const m = el("lsMsg"); if (!m) return;
    m.textContent = text; m.classList.toggle("hidden", !text); m.classList.toggle("ok", !!ok);
  }
  if (FS && el("lsRulesText")) el("lsRulesText").textContent = FS.RULES;
  const copyText = async (txt, okMsg) => { try { await navigator.clipboard.writeText(txt); toast(okMsg, "success", 2200); } catch { toast("コピーに失敗しました。手動でコピーしてください", "warn"); } };
  if (el("lsCopyRules")) el("lsCopyRules").onclick = () => copyText(FS.RULES, "ルールをコピーしました");
  // ── 体育委員の入力パスコード（先生が設定）──
  function renderPassUI() {
    const l = liveCfg(), stEl = el("lsPassState"); if (!stEl) return;
    const on = !!l?.passHash;
    stEl.innerHTML = on ? `✅ 設定済み${l.passHint ? `（<b>${escapeHtml(l.passHint)}</b>）` : ""}。体育委員にパスコードを伝えてください` : "未設定（体育委員はまだ入力できません）";
    stEl.classList.toggle("ok", on);
    el("lsPassClear")?.classList.toggle("hidden", !on);
    if (el("lsPassSet")) el("lsPassSet").textContent = on ? "変更" : "設定";
  }
  if (el("lsPassSet")) el("lsPassSet").onclick = async () => {
    const pass = (el("lsPass").value || "").trim();
    if (pass.length < 6) return toast("パスコードは6文字以上にしてください（短いと当てられてしまいます）", "warn", 3500);
    if (!liveActive()) return toast("先にリアルタイム共有を開始してください", "warn", 3000);
    if (!requirePin()) return;
    const l = liveCfg(), b = el("lsPassSet"); b.disabled = true;
    try {
      await ensureLiveConn();
      l.passHash = await FS.setPasscode(l.code, l.secret, pass, l.passHash);
      l.passHint = pass;                  // この端末（先生）の画面にだけ表示。生徒用データには入らない
      el("lsPass").value = ""; saveState(); renderPassUI();
      toast("パスコードを設定しました。前のパスコードはもう使えません", "success", 3500);
    } catch (e) { toast("設定できませんでした：" + FS.explain(e), "error", 5000); }
    finally { b.disabled = false; }
  };
  if (el("lsPassClear")) el("lsPassClear").onclick = async () => {
    if (!requirePin()) return;
    if (!confirm("パスコードを無効にします。体育委員は新しく入力係になれなくなります（すでに入力係の端末はそのまま使えます）。よろしいですか？")) return;
    const l = liveCfg();
    try { await ensureLiveConn(); await FS.clearPasscode(l.code, l.secret, l.passHash); delete l.passHash; delete l.passHint; saveState(); renderPassUI(); toast("パスコードを無効にしました", "info", 2500); }
    catch (e) { toast("できませんでした：" + FS.explain(e), "error", 5000); }
  };
  // ── 会場ごとのパスコード ──
  function venuesInState() {
    const set = new Set();
    state.events.forEach(ev => [...ev.matches, ...(ev.loserMatches || [])].forEach(m => { if (m.court) set.add(window.CMCore.venueOfCourt(m.court)); }));
    return [...set];
  }
  const urlOnly = () => { try { return localStorage.getItem("cm_url_only") === "1"; } catch { return false; } };
  function venueMsg(v) {
    const p = liveCfg()?.venuePass?.[v]?.hint, url = liveLink() + "&pc=" + encodeURIComponent(p);
    if (urlOnly()) return url;
    // 送る文の案内は、その会場の試合の形に合わせる（リーグ＝点数を入れて確定／トーナメント＝勝ったクラスを押す）
    const evs = state.events.filter(ev => [...ev.matches, ...(ev.loserMatches || [])].some(m => m.court && window.CMCore.venueOfCourt(m.court) === v));
    const lg = evs.some(ev => ev.format === "league"), tn = evs.some(ev => ev.format !== "league");
    const how = lg && tn ? "試合が終わったら、リーグ戦は点数を入れて「確定」を、トーナメントは勝ったクラスを押してください。" : lg ? "試合が終わったら、点数を入れて「確定」を押してください。" : "試合が終わったら、勝ったクラスを押してください。";
    return `【${state.tournament.name || "クラスマッチ"}】${v}の体育委員さんへ\n下のリンクを開くと、${v}の結果入力画面になります。${how}\n${url}\n※このリンクはほかの人に送らないでください`;
  }
  // 「配る」画面: 会場ごとに1つのボタン。パスコードが未設定なら自動で作ってからコピーする
  function renderGive() {
    const box = el("giveVenues"); if (!box) return;
    const vs = venuesInState(), vp = liveCfg()?.venuePass || {};
    const sig = vs.join(",") + "|" + vs.map(v => vp[v]?.h ? 1 : 0).join("");
    if (box.dataset.sig !== sig) {
      box.dataset.sig = sig;
      box.innerHTML = vs.length ? vs.map(v => `<button class="giveBtn" data-v="${escapeHtml(v)}">📋 ${escapeHtml(v)}</button>`).join("") : `<div class="small">大会を作ると、ここに会場のボタンが並びます</div>`;
      box.querySelectorAll(".giveBtn").forEach(b => b.onclick = async () => {
        const v = b.dataset.v, l = liveCfg();
        if (!liveActive()) return toast("先に共有を開始してください", "warn", 3000);
        if (!l.venuePass?.[v]?.h) {
          if (!requirePin()) return;
          const abc = "abcdefghjkmnpqrstuvwxyz23456789"; let pass = ""; crypto.getRandomValues(new Uint8Array(8)).forEach(n => pass += abc[n % abc.length]);
          b.disabled = true;
          try { await ensureLiveConn(); const h = await FS.setPasscode(l.code, l.secret, pass, null, v); l.venuePass = Object.assign({}, l.venuePass, { [v]: { h, hint: pass } }); saveState(); }
          catch (e) { b.disabled = false; return toast("できませんでした：" + FS.explain(e), "error", 5000); }
          b.disabled = false;
        }
        copyText(venueMsg(v), urlOnly() ? `${v}の体育委員用のURLをコピーしました` : `${v}の体育委員に送る文をコピーしました。LINEなどに貼って送ってください`);
      });
    }
    renderPractice();
    renderBackups();
    const uo = el("optUrlOnly");
    if (uo) { uo.checked = urlOnly(); uo.onchange = () => { try { localStorage.setItem("cm_url_only", uo.checked ? "1" : "0"); } catch {} toast(uo.checked ? "これからは URL だけをコピーします" : "これからは説明の文つきでコピーします", "success", 2500); }; }
    const nd = el("optNoDraw");
    if (nd) {
      nd.checked = !!state.tournament.noDraw;
      nd.onchange = () => { state.tournament.noDraw = nd.checked; state.tournament.noDrawTs = Date.now(); saveState(); renderCourtHub(); toast(nd.checked ? "体育委員の画面から「引き分け」ボタンを消しました" : "体育委員の画面に「引き分け」ボタンを出しました", "success", 3000); };
    }
    const sl = screenLink();
    if (el("giveScreenOpen")) el("giveScreenOpen").href = sl || "#";
    if (el("giveScreen")) el("giveScreen").onclick = () => copyText(screenLink(), "モニター用リンクをコピーしました");
  }
  // ── バックアップとリセット ──
  // バックアップはこの端末（ブラウザ）の中に最大6件。ファイルにも保存できる。戻すと、共有中のほかの端末にも反映される
  const BK_KEY = "cm_backups_v1";
  const allMatches = (ev) => [...(ev.matches || []), ...(ev.loserMatches || [])];
  const countResults = (evs) => (evs || []).reduce((n, ev) => n + allMatches(ev).filter(m => m.state === "final" && !m.isBye).length, 0);
  function loadBackups() { try { const a = JSON.parse(localStorage.getItem(BK_KEY) || "[]"); return Array.isArray(a) ? a : []; } catch { return []; } }
  function storeBackups(list) {
    while (list.length > 6) list.pop();
    for (;;) { try { localStorage.setItem(BK_KEY, JSON.stringify(list)); return true; } catch { if (list.length <= 1) return false; list.pop(); } }   // 容量が足りなければ古いものから消す
  }
  function makeBackup(label) {
    const t = state.tournament;
    const b = { kind: "classmatch-backup", at: Date.now(), label: label || "手動", code: liveCfg()?.code || "", name: t.name || "", n: countResults(state.events),
      tournament: { classes: t.classes || [], days: t.days || [], weather: t.weather || {}, mode: t.mode || "" }, events: JSON.parse(JSON.stringify(state.events)) };
    const list = loadBackups(); list.unshift(b);
    return storeBackups(list) ? b : null;
  }
  const bkWhen = (b) => new Date(b.at).toLocaleString("ja-JP", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
  function downloadBackup(b) {
    const d = new Date(b.at), p = (x) => String(x).padStart(2, "0");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(b)], { type: "application/json" }));
    a.download = `classmatch_backup_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}.json`;
    a.style.display = "none"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function afterBulkChange() {
    undoStack.length = 0; try { updateUndoUI(); } catch {}
    currentEvent = currentEvent ? state.events.find(e => e.id === currentEvent.id) || null : null;
    saveState();
    try { renderEvents(); } catch {} try { renderCourtHub(); } catch {}
    if (currentEvent && !el("eventView").classList.contains("hidden")) { try { renderEventDetail(currentEvent.id); } catch {} }
    delete el("bkList").dataset.sig; renderBackups();
  }
  function restoreBackup(b) {
    if (!b || !Array.isArray(b.events) || !b.events.length) return toast("このバックアップは読み込めません", "error", 4000);
    const cur = liveCfg()?.code || "";
    if (b.code && cur && b.code !== cur && !confirm(`このバックアップは別の大会（${b.name || "名前なし"}）のものです。いまの大会「${state.tournament.name || ""}」の組み合わせ・結果がそれに置き換わります。本当に続けますか？`)) return;
    if (!requirePin()) return;
    if (!confirm(`${bkWhen(b)} のバックアップ（結果 ${b.n ?? countResults(b.events)} 件）に戻します。\nいまの状態は、戻す前に自動でバックアップします。\n共有中のほかの端末・生徒の画面にも反映されます。よろしいですか？`)) return;
    if (!makeBackup("戻す前の状態")) { if (!confirm("いまの状態をバックアップできませんでした（端末の空きが足りません）。それでも戻しますか？")) return; }
    state.events = JSON.parse(JSON.stringify(b.events));
    if (b.tournament) { if (b.tournament.classes?.length) state.tournament.classes = b.tournament.classes; if (b.tournament.days?.length) state.tournament.days = b.tournament.days; }
    afterBulkChange();
    toast("バックアップの状態に戻しました", "success", 4000);
  }
  // 入力した結果をすべて消す。組み合わせ・時間・不戦勝はそのまま
  function resetAllResults() {
    const n = countResults(state.events), live = state.events.reduce((k, ev) => k + allMatches(ev).filter(m => m.state === "calling" || m.state === "playing").length, 0);
    if (!n && !live) return toast("消す結果がありません（まだ1件も入っていません）", "info", 3000);
    if (!requirePin()) return;
    if (!confirm(`「${state.tournament.name || "この大会"}」に入力した結果 ${n} 件をすべて消します。\n組み合わせ・時間はそのまま残ります。消す前に自動でバックアップを取るので、あとで戻せます。\n共有中のほかの端末・生徒の画面からも消えます。よろしいですか？`)) return;
    if (!makeBackup("リセット前")) { if (!confirm("バックアップを取れませんでした（端末の空きが足りません）。バックアップなしで消しますか？")) return; }
    const keep = currentEvent;
    for (const ev of state.events) {
      currentEvent = ev;
      for (let guard = 0; guard < 5000; guard++) {
        // 勝ち上がった先から順に取り消す（あとの回戦 → 前の回戦）
        const fin = allMatches(ev).filter(m => m.state === "final" && !m.isBye);
        if (!fin.length) break;
        fin.sort((a, b) => (b.isLoserMatch ? 1 : 0) - (a.isLoserMatch ? 1 : 0) || (b.round || 0) - (a.round || 0));
        const m = fin[0];
        clearFinalLocal(m.isLoserMatch ? ev.loserMatches : ev.matches, m); delete m.draw;
        if (m.state === "final") { m.state = "pending"; m.winner = null; }
      }
      allMatches(ev).forEach(m => { if (m.state === "calling" || m.state === "playing") m.state = "pending"; });
    }
    currentEvent = keep;
    afterBulkChange();
    toast(`結果 ${n} 件を消しました。「バックアップとリセット」からいつでも戻せます`, "success", 5000);
  }
  if (el("btnResetResults")) el("btnResetResults").onclick = resetAllResults;
  function renderBackups() {
    const box = el("bkList"); if (!box) return;
    const list = loadBackups(), sig = list.map(b => b.at).join(",");
    if (box.dataset.sig !== sig) {
      box.dataset.sig = sig;
      box.innerHTML = list.length ? list.map((b, i) => `<div class="lsRow" style="margin-top:6px;padding:6px 8px;border:1px solid var(--border,#e2e8f0);border-radius:8px"><span style="flex:1;min-width:180px"><b>${escapeHtml(bkWhen(b))}</b> <span class="small">${escapeHtml(b.label || "")}・結果 ${b.n ?? 0} 件${b.name ? "・" + escapeHtml(b.name) : ""}</span></span><button class="primary small" data-bk="r" data-i="${i}">↩ この状態に戻す</button><button class="ghost small" data-bk="d" data-i="${i}">📥 ファイルに保存</button><button class="ghost small" data-bk="x" data-i="${i}">削除</button></div>`).join("")
        : `<div class="small">まだバックアップはありません。大事な操作の前に「いまの状態をバックアップ」を押してください</div>`;
      box.querySelectorAll("button[data-bk]").forEach(btn => btn.onclick = () => {
        const l = loadBackups(), b = l[+btn.dataset.i]; if (!b) return;
        if (btn.dataset.bk === "r") restoreBackup(b);
        else if (btn.dataset.bk === "d") downloadBackup(b);
        else if (confirm(`${bkWhen(b)} のバックアップを削除しますか？`)) { l.splice(+btn.dataset.i, 1); storeBackups(l); renderBackups(); }
      });
    }
    el("bkMake").onclick = () => { const b = makeBackup("手動"); if (!b) return toast("バックアップできませんでした（端末の空きが足りません）", "error", 5000); renderBackups(); toast(`バックアップしました（結果 ${b.n} 件）`, "success", 3000); };
    el("bkReset").onclick = resetAllResults;
    el("bkFile").onclick = () => el("bkFileIn").click();
    el("bkFileIn").onchange = async (e) => {
      const f = e.target.files?.[0]; e.target.value = ""; if (!f) return;
      try { const b = JSON.parse(await f.text()); if (b.kind !== "classmatch-backup") throw 0; restoreBackup(b); }
      catch { toast("このファイルはバックアップとして読み込めません", "error", 4000); }
    };
  }
  // ── 練習（デモ）: いまの大会をコピーした「練習用の大会」を別の共有コードで作る。本番のデータには書き込まない ──
  const isPractice = () => false;          // 練習モードはなくした（本番だけ）
  function practiceLink(extra) { const p = liveCfg()?.practice, cfg = FS?.getConfig(); return p && cfg ? pageDir() + "viewer.html?t=" + p.code + (extra || "") + "#fb=" + FS.encodeConfig(cfg) : ""; }
  async function makePractice() {
    const l = liveCfg();
    if (!liveActive()) return toast("先に共有を開始してください", "warn", 3000);
    if (!requirePin()) return;
    await ensureLiveConn();
    const copy = JSON.parse(JSON.stringify(state));
    copy.tournament.name = "【練習】" + (state.tournament.name || "クラスマッチ");
    copy.tournament.updatedAt = new Date().toISOString();
    delete copy.tournament.liveShare;
    const p = { code: FS.makeCode(), secret: FS.makeSecret(), pass: {} };
    await FS.publish(p.code, p.secret, copy);
    const abc = "abcdefghjkmnpqrstuvwxyz23456789";
    for (const v of venuesInState()) { let x = ""; crypto.getRandomValues(new Uint8Array(8)).forEach(n => x += abc[n % abc.length]); await FS.setPasscode(p.code, p.secret, x, null, v); p.pass[v] = x; }
    l.practice = p; saveState();
  }
  function renderPractice() {
    const box = el("givePractice"); if (!box) return;
    const p = liveCfg()?.practice, vs = p ? Object.keys(p.pass || {}) : [];
    const sig = p ? p.code + vs.join(",") : "none";
    if (box.dataset.sig === sig) return; box.dataset.sig = sig;
    if (!p) {
      box.innerHTML = `<button id="pracMake" class="primary">🧪 練習用の大会を作る</button>`;
      el("pracMake").onclick = async (e) => { e.target.disabled = true; try { await makePractice(); toast("練習用の大会を作りました。会場のボタンで体育委員に練習用の文を送れます", "success", 4500); } catch (err) { toast("作れませんでした：" + FS.explain(err), "error", 5000); } e.target.disabled = false; renderPractice(); };
      return;
    }
    box.innerHTML = `<div class="small" style="margin-bottom:6px">① 会場のボタンを押して、練習用の文を体育委員に送る　② 体育委員が結果を入れる　③「練習の様子を見る」で届いているか確かめる</div>`
      + `<div class="giveBtns">` + vs.map(v => `<button class="giveBtn prac" data-v="${escapeHtml(v)}">📋 練習：${escapeHtml(v)}</button>`).join("") + `</div>`
      + `<div class="lsRow" style="margin-top:8px"><a class="lsOpen" target="_blank" rel="noopener" href="${escapeHtml(practiceLink())}">▶ 練習の様子を見る</a>`
      + `<a class="lsOpen" target="_blank" rel="noopener" href="${escapeHtml(practiceLink("&mode=screen"))}">▶ 練習用のモニター</a>`
      + `<button id="pracRedo" class="ghost small">練習をやり直す（結果を消して作り直す）</button><button id="pracEnd" class="ghost small">練習を終わる</button></div>`;
    box.querySelectorAll(".giveBtn.prac").forEach(b => b.onclick = () => {
      const v = b.dataset.v;
      const u = `${practiceLink()}&pc=${encodeURIComponent(p.pass[v])}`;
      if (urlOnly()) return copyText(u, `練習用（${v}）のURLをコピーしました`);
      copyText(`【練習】${v}の体育委員さんへ\nこれは練習用です（本番の結果には入りません）。下のリンクを開いて、勝ったクラスを押す練習をしてください。\n${u}\n※本番の日は、別のリンクを送ります`, `練習用（${v}）の文をコピーしました`);
    });
    el("pracRedo").onclick = async () => { if (!confirm("練習で入れた結果を消して、練習用の大会を作り直します。前の練習用リンクは使えなくなります。よろしいですか？")) return; try { await makePractice(); toast("練習用の大会を作り直しました。新しい文を送ってください", "success", 4000); } catch (err) { toast("できませんでした：" + FS.explain(err), "error", 5000); } renderPractice(); };
    el("pracEnd").onclick = () => { if (!confirm("練習を終わります。このボタンを消すだけで、本番の大会はそのままです。よろしいですか？")) return; delete liveCfg().practice; saveState(); renderPractice(); };
  }
  // ── 練習中／本番 の切り替え（管理画面「当日」のいちばん上）──
  const jstHM = (ms) => new Date(ms + 9 * 3600000).toISOString().slice(11, 16);
  function practiceNow() {
    const t = state.tournament;
    return Date.now();
    const days = t.days || [], d = days.find(x => x.n === hubDay()) || days[0];
    const date = d?.date || new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
    const [y, mo, dd] = date.split("-").map(Number), [h, mi] = t.practiceClock.split(":").map(Number);
    return Date.UTC(y, mo - 1, dd, h - 9, mi) + (Date.now() - t.practiceAt);
  }
  function applyRunBadge() {
    document.body.classList.toggle("practiceRun", isPractice());
    const sp = document.querySelector("header.top h1 span");
    if (sp && !isInput()) sp.textContent = isPractice() ? "管理（入力練習中）" : "管理";
  }
  function runSwitchHTML() {
    const pr = false;
    return `<div class="runSw ${pr ? "pr" : "lv"}"><div class="runChips">`
      + `<button class="chChip run${pr ? " on" : ""}" data-run="practice">🧪 入力練習中</button>`
      + `<button class="chChip run${pr ? "" : " on"}" data-run="live">🎌 本番</button></div>`
      + (pr ? `<div class="runClock">仮の時刻 <b>${jstHM(practiceNow())}</b>`
        + `<input type="time" id="runClockIn" value="${escapeHtml(state.tournament.practiceClock || "09:10")}" step="300"><button class="ghost small" id="runClockSet">この時刻から進める</button>`
        + `<small>生徒・体育委員・モニターの時計がこの時刻から進みます</small></div>`
        : `<div class="runNote">本番中です。生徒・体育委員・モニターは本当の時刻で動きます</div>`) + `</div>`;
  }
  function setRun(run, clock) {
    const t = state.tournament;
    t.run = run === "practice" ? "practice" : ""; t.runTs = Date.now();
    if (t.run) { t.practiceClock = clock || t.practiceClock || "09:10"; t.practiceAt = Date.now(); } else { t.practiceClock = ""; t.practiceAt = 0; }
    saveState(); applyRunBadge(); renderEvents();
  }
  function bindRunSwitch(hub) {
    hub.querySelectorAll(".chChip.run").forEach(b => b.onclick = () => {
      const want = b.dataset.run, pr = state.tournament.run === "practice";
      if ((want === "practice") === pr) return;
      if (want === "practice") {
        if (!confirm("「入力練習中」にします。\n生徒・体育委員・モニターの画面に「入力練習中」と出て、時計は仮の時刻（はじめは 9:10）から進みます。\nよろしいですか？")) return;
        setRun("practice", "09:10");
        toast("🧪 入力練習中にしました。体育委員と練習できます", "success", 4000);
      } else {
        const n = countResults(state.events);
        if (!confirm(`「本番」にします。生徒・体育委員・モニターの「入力練習中」の表示が消え、本当の時刻で動きます。${n ? `\n\n練習で入れた結果が ${n} 件あります。次の画面で消すかどうか選べます。` : ""}\nよろしいですか？`)) return;
        setRun("live");
        if (n && confirm(`練習で入れた結果 ${n} 件を消して、まっさらな状態で本番を始めますか？\n（消す前に自動でバックアップを取ります）\n\n「キャンセル」を押すと、結果は残したまま本番になります。`)) resetAllResults();
        toast("🎌 本番にしました", "success", 4000);
      }
    });
    const set = hub.querySelector("#runClockSet");
    if (set) set.onclick = () => { const v = hub.querySelector("#runClockIn").value; if (!/^\d\d:\d\d$/.test(v)) return; setRun("practice", v); toast(`仮の時刻を ${v} にしました。ここから時計が進みます`, "success", 3000); };
  }
  setInterval(() => { if (isPractice() && !isInput()) { const c = document.querySelector(".runClockB"); if (c) c.textContent = jstHM(practiceNow()); } }, 20000);
  // ── くじ: 同じ成績のクラスがあるリーグ（1日目が終わったあと、2日目の枠を決めるのに必要）──
  function lotNeeds() {
    const out = [];
    state.events.filter(e => e.format === "league" && isActiveEv(e)).forEach(ev => window.CMCore.groupsOf(ev).forEach(g => {
      const st = window.CMCore.standings(ev, g); if (!st.length || !st[0].done) return;
      const tied = st.filter(r => r.lot).map(r => r.team); if (tied.length) out.push({ ev, g, tied, st });
    }));
    return out;
  }
  function lotCardHTML() {
    const ns = lotNeeds(); if (!ns.length) return "";
    const gl = (ev) => `${ev.sportName} ${ev.gender === "F" ? "女子" : ev.gender === "M" ? "男子" : "混合"}`;
    return `<section class="daySec lotSec"><h3>⚠ くじで順位を決めるリーグ（${ns.length}） <small>同じ成績のクラスがあります。くじを引いて、結果を入れてください（入れるまで2日目の枠が決まりません）</small></h3>`
      + ns.map((n, i) => `<button class="lotRow" data-i="${i}"><b>${escapeHtml(gl(n.ev))} リーグ${n.g}</b><span>${n.tied.map(t => escapeHtml(t)).join("・")}</span><i>くじの結果を入れる ▸</i></button>`).join("") + `</section>`;
  }
  function openLotDlg(n) {
    const dlg = document.createElement("div"); dlg.className = "lotDlg";
    // 同じ成績どうしのまとまり（順位が同じクラス）ごとに決める
    const clusters = []; n.st.filter(r => r.lot).forEach(r => { const c = clusters.find(x => x.rank === r.rank); if (c) c.teams.push(r.team); else clusters.push({ rank: r.rank, teams: [r.team] }); });
    const picked = clusters.map(() => []);
    const paint = () => {
      dlg.innerHTML = `<div class="lotCard"><h3>${escapeHtml(n.ev.sportName)} リーグ${n.g} のくじ</h3><p>くじで決まった<b>上の順位から順に</b>クラスを押してください</p>`
        + clusters.map((c, ci) => `<div class="lotCl"><div class="lotClH">${c.rank}位〜${c.rank + c.teams.length - 1}位を決める</div>`
          + c.teams.map(t => { const k = picked[ci].indexOf(t); return `<button class="lotT${k >= 0 ? " on" : ""}" data-c="${ci}" data-t="${escapeHtml(t)}">${k >= 0 ? `<i>${c.rank + k}位</i>` : ""}${escapeHtml(t)}</button>`; }).join("") + `</div>`).join("")
        + `<div class="lotAct"><button class="ghost" id="lotCancel">やめる</button><button class="ghost" id="lotClear">やり直す</button><button class="primary" id="lotOk" ${picked.every((p, i) => p.length === clusters[i].teams.length) ? "" : "disabled"}>これで決定</button></div></div>`;
      dlg.querySelectorAll(".lotT").forEach(b => b.onclick = () => { const p = picked[+b.dataset.c], t = b.dataset.t, k = p.indexOf(t); if (k >= 0) p.splice(k, 1); else p.push(t); paint(); });
      dlg.querySelector("#lotCancel").onclick = () => dlg.remove();
      dlg.querySelector("#lotClear").onclick = () => { picked.forEach(p => p.length = 0); paint(); };
      dlg.querySelector("#lotOk").onclick = () => {
        const ev = state.events.find(e => e.id === n.ev.id); if (!ev) return dlg.remove();
        ev.lots = ev.lots || {}; ev.lots[n.g] = [].concat(...picked); ev.lotsTs = Date.now();
        saveState(); dlg.remove(); renderEvents();
        toast(`${n.ev.sportName} リーグ${n.g} のくじの結果を入れました`, "success", 3000);
      };
    };
    paint(); document.body.appendChild(dlg);
  }
  function screenLink() { const l = liveLink(); return l ? l.replace(/(\?t=[^#&]*)/, "$1&mode=screen") : ""; }
  function renderVenuePass() {
    renderGive();
    const box = el("lsVenuePass"); if (!box) return;
    const l = liveCfg() || {}, vp = l.venuePass || {}, vs = venuesInState();
    const sig = vs.join(",") + "|" + JSON.stringify(vp);
    if (box.dataset.sig === sig) return; box.dataset.sig = sig;
    if (!vs.length) { box.innerHTML = `<div class="small">大会を作るとここに会場が並びます</div>`; return; }
    box.innerHTML = vs.map(v => {
      const on = vp[v]?.h;
      return `<div class="vpRow${on ? " on" : ""}" data-v="${escapeHtml(v)}"><b class="vpName">${escapeHtml(v)}</b>`
        + `<span class="vpState">${on ? `✅ <b>${escapeHtml(vp[v].hint || "")}</b>` : "未設定"}</span>`
        + `<input class="vpIn" type="text" autocomplete="off" maxlength="20" placeholder="${on ? "新しいパスコード" : "パスコード（6文字以上）"}" aria-label="${escapeHtml(v)}のパスコード" />`
        + `<button class="vpSet ${on ? "ghost" : "primary"}">${on ? "変更" : "設定"}</button>`
        + `<button class="vpAuto ghost" title="ランダムに作る">🎲</button>`
        + (on ? `<button class="vpCopy primary">📋 体育委員に送る文をコピー</button>` : "")
        + (on ? `<button class="vpClear ghost small">無効</button>` : "") + `</div>`;
    }).join("");
    box.querySelectorAll(".vpCopy").forEach(b => b.onclick = () => {
      const v = b.closest(".vpRow").dataset.v, l = liveCfg(), p = l?.venuePass?.[v]?.hint, link = liveLink();
      if (!p || !link) return toast("先に共有とパスコードを設定してください", "warn", 3000);
      copyText(venueMsg(v), `${v}の体育委員に送る文をコピーしました`);
    });
    box.querySelectorAll(".vpAuto").forEach(b => b.onclick = () => {
      const abc = "abcdefghjkmnpqrstuvwxyz23456789"; let x = ""; const r = crypto.getRandomValues(new Uint8Array(7)); r.forEach(n => x += abc[n % abc.length]);
      b.closest(".vpRow").querySelector(".vpIn").value = x;
    });
    box.querySelectorAll(".vpSet").forEach(b => b.onclick = async () => {
      const row = b.closest(".vpRow"), v = row.dataset.v, pass = row.querySelector(".vpIn").value.trim();
      if (pass.length < 6) return toast("パスコードは6文字以上にしてください（短いと当てられてしまいます）", "warn", 3500);
      const all = Object.entries(liveCfg()?.venuePass || {}).find(([k, o]) => k !== v && o.hint === pass);
      if (all || liveCfg()?.passHint === pass) return toast("ほかの会場と同じパスコードは使えません", "warn", 3500);
      if (!liveActive()) return toast("先にリアルタイム共有を開始してください", "warn", 3000);
      if (!requirePin()) return;
      const l = liveCfg(); b.disabled = true;
      try {
        await ensureLiveConn();
        const old = l.venuePass?.[v]?.h;
        const h = await FS.setPasscode(l.code, l.secret, pass, old, v);
        l.venuePass = Object.assign({}, l.venuePass, { [v]: { h, hint: pass } });
        saveState(); renderVenuePass();
        toast(`${v}のパスコードを設定しました${old ? "（前のパスコードはもう使えません）" : ""}`, "success", 3500);
      } catch (e) { toast("設定できませんでした：" + FS.explain(e), "error", 5000); }
      finally { b.disabled = false; }
    });
    box.querySelectorAll(".vpClear").forEach(b => b.onclick = async () => {
      const v = b.closest(".vpRow").dataset.v, l = liveCfg();
      if (!requirePin() || !confirm(`${v}のパスコードを無効にしますか？`)) return;
      try { await ensureLiveConn(); await FS.clearPasscode(l.code, l.secret, l.venuePass[v].h); delete l.venuePass[v]; saveState(); renderVenuePass(); toast("無効にしました", "info", 2500); }
      catch (e) { toast("できませんでした：" + FS.explain(e), "error", 5000); }
    });
  }
  if (el("lsCopyInput")) el("lsCopyInput").onclick = () => { if (!requirePin()) return; copyText(teacherLink("input"), "入力係リンクをコピーしました（結果入力だけができます）"); };
  if (el("lsCopyTeacher")) el("lsCopyTeacher").onclick = () => { if (!requirePin()) return; copyText(teacherLink(), "先生用リンクをコピーしました（生徒には送らないでください）"); };
  if (el("lsCopySign")) el("lsCopySign").onclick = () => copyText(signLink(), "掲示用リンクをコピーしました");
  if (el("lsCopy")) el("lsCopy").onclick = () => copyText(liveLink(), "リンクをコピーしました。LINEなどで生徒に送ってください");
  if (el("lsLink")) el("lsLink").onclick = () => el("lsLink").select();

  // 設定を貼って接続 → 共有コード作成 → 送信テスト → 共有開始
  async function connectLive() {
    if (!requirePin()) return;
    const cfg = FS.parseConfigText(el("lsConfigText").value);
    const err = FS.validate(cfg);
    if (err) return lsShowMsg((cfg ? "設定が足りません（" + err + "）。" : "設定を読み取れませんでした。") + "コンソールの firebaseConfig を { } ごとコピーして貼り付けてください。");
    const dbUrl = (el("lsDbUrl")?.value || "").trim();
    if (dbUrl) {
      if (!/^https:\/\/[^/\s]+\.(firebaseio\.com|firebasedatabase\.app)\/?$/.test(dbUrl)) return lsShowMsg("データベースのURLの形式が違います（例: https://xxxx-default-rtdb.firebaseio.com）。Realtime Database の画面の一番上のURLをコピーしてください。");
      cfg.databaseURL = dbUrl.replace(/\/$/, "");
    }
    const btn = el("lsConnect"); btn.disabled = true; btn.textContent = "接続中…"; lsShowMsg("");
    try {
      FS.setConfig(cfg); _live.inited = false;
      const l = state.tournament.liveShare = Object.assign({ code: FS.makeCode(), secret: FS.makeSecret() }, state.tournament.liveShare, { enabled: true });
      await ensureLiveConn();
      await Promise.race([FS.publish(l.code, l.secret, state), new Promise((_, rej) => setTimeout(() => rej(new Error("応答がありません。Realtime Database を作成済みか、「データベースのURL」が正しい（場所が米国以外ならURLが異なります）か、ネットワークを確認してください")), 12000))]);
      _live.lastOk = Date.now(); _live.status = "ok";
      el("lsConfigText").value = "";
      saveState(); renderLiveUI();
      toast("共有を開始しました。下のリンクを生徒に送ってください", "success", 3500);
    } catch (e) {
      if (state.tournament.liveShare) state.tournament.liveShare.enabled = false;
      FS.clearConfig(); _live.inited = false;
      lsShowMsg("接続できませんでした：" + FS.explain(e));
      renderLiveUI();
    } finally { btn.disabled = false; btn.textContent = "✅ 接続して共有を開始"; }
  }
  if (el("lsConnect")) el("lsConnect").onclick = connectLive;
  if (el("lsToggle")) el("lsToggle").onclick = () => {
    const l = state.tournament.liveShare; if (!l) return;
    l.enabled = !l.enabled; saveState();
    if (l.enabled) scheduleLivePublish(100); renderLiveUI();
    toast(l.enabled ? "共有を再開しました" : "共有を停止しました（生徒の画面は最後の状態のまま）", "info", 2500);
  };
  if (el("lsRepublish")) el("lsRepublish").onclick = () => { scheduleLivePublish(0); toast("送信しました", "info", 1500); };
  if (el("lsReconfig")) el("lsReconfig").onclick = () => { if (!requirePin()) return; FS.clearConfig(); _live.inited = false; renderLiveUI(); };
  if (el("lsNewCode")) el("lsNewCode").onclick = () => {
    if (!requirePin()) return;
    if (!confirm("共有コードを作り直します。これまでのリンクには更新が届かなくなります（新しいリンクを配り直します）。よろしいですか？")) return;
    state.tournament.liveShare = { enabled: true, code: FS.makeCode(), secret: FS.makeSecret() };   // パスコードも消える（新しいコードで設定し直す）
    saveState(); scheduleLivePublish(0); renderLiveUI();
  };
  if (el("lsRemove")) el("lsRemove").onclick = () => {
    if (!requirePin()) return;
    if (!confirm("Firebaseの設定を削除して共有をやめます。よろしいですか？（Firebase上のデータは残ります）")) return;
    FS.clearConfig(); if (state.tournament.liveShare) state.tournament.liveShare.enabled = false; _live.inited = false; saveState(); renderLiveUI();
  };
  if (el("liveBadge")) el("liveBadge").onclick = () => { show("shareView"); };

  // ── Match helpers ────────────────────────────────────────────
  function matchKey(m) { return `${m.isLoserMatch ? "L" : "R"}${m.round}-${m.slot}`; }
  function winnerName(m) { return (!m || !m.winner) ? null : (m.winner === "A" ? m.teamA : m.teamB); }
  function placeholderFromFeeder(matches, targetKey, slotName) {
    const feeder = matches.find(x => x.nextMatchKey === targetKey && x.nextSlot === slotName);
    if (!feeder) return "—";
    const wn = winnerName(feeder);
    return wn || `勝者(${feeder.isLoserMatch ? "L" : "R"}${feeder.round}-${feeder.slot + 1})`;
  }
  function displayTeam(matches, m, slotName) {
    const v = slotName === "A" ? m.teamA : m.teamB;
    if (v) return formatTeamName(v);
    const q = slotName === "A" ? m.qA : m.qB; if (q) return q;          // 2日制: 「リーグA 1位」「①の負け」
    if (m.round <= 1) return "—";
    return placeholderFromFeeder(matches, matchKey(m), slotName);
  }
  function findMatch(matches, round, slot) {
    const m = matches.find(x => x.round === round && x.slot === slot);
    if (!m) throw new Error(`match not found R${round}-${slot}`);
    return m;
  }
  function findMatchByKey(matches, key) {
    const [r, s] = key.replace("R", "").replace("L", "").split("-").map(Number);
    const isL = key.startsWith("L");
    const m = matches.find(x => x.round === r && x.slot === s && !!x.isLoserMatch === isL);
    if (!m) return null; // BUG-01修正: throwの代わりにnullを返す
    return m;
  }

  // ── handleDropSwap (Manual Seeding / Schedule Swap) ──────────────────────
  function handleDropSwap(source, target) {
    if (!source || !target || !currentEvent) return;
    if (source.matchKey === target.matchKey && source.slot === target.slot && source.type === target.type) return;

    const allM = currentEvent.loserMatches ? [...currentEvent.matches, ...currentEvent.loserMatches] : currentEvent.matches;
    const mSource = findMatchByKey(allM, source.matchKey);
    const mTarget = findMatchByKey(allM, target.matchKey);

    if (!mSource || !mTarget) return;

    // 試合箱ごとの入れ替え（スケジュールの順番変更）
    if (source.type === "match" && target.type === "match") {
      // 試合番号（matchNum）と予定時刻（scheduledStart）、コート（court）を交換する
      const tempNum = mSource.matchNum;
      const tempTime = mSource.scheduledStart;
      const tempCourt = mSource.court;

      mSource.matchNum = mTarget.matchNum;
      mSource.scheduledStart = mTarget.scheduledStart;
      mSource.court = mTarget.court;

      mTarget.matchNum = tempNum;
      mTarget.scheduledStart = tempTime;
      mTarget.court = tempCourt;

      window.__draggedTeam = null;
      saveState();
      renderEventDetail(currentEvent.id);
      return;
    }

    // pending 以外ならスワップさせない
    if (mSource.state !== "pending" || mTarget.state !== "pending") {
      alert("すでに結果が入力されている試合枠のチームは移動できません。");
      return;
    }

    // チーム名の入れ替え
    const temp = source.slot === "A" ? mSource.teamA : mSource.teamB;
    if (source.slot === "A") mSource.teamA = target.slot === "A" ? mTarget.teamA : mTarget.teamB;
    else mSource.teamB = target.slot === "A" ? mTarget.teamA : mTarget.teamB;

    if (target.slot === "A") mTarget.teamA = temp;
    else mTarget.teamB = temp;

    // BYE の再計算（自動進行）
    [mSource, mTarget].forEach(m => {
      const targetArr = m.isLoserMatch ? currentEvent.loserMatches : currentEvent.matches;

      // 既存の親（次）の試合のチーム名をクリア
      if (m.nextMatchKey) {
        const p = findMatchByKey(allM, m.nextMatchKey);
        if (p) {
          if (m.nextSlot === "A") p.teamA = null;
          else p.teamB = null;
          p.winner = null;
          p.state = "pending";
        }
      }

      if ((m.teamA && !m.teamB) || (!m.teamA && m.teamB)) {
        m.isBye = true;
        finalizeMatchLocal(targetArr, m, m.teamA ? "A" : "B", true);
      } else {
        m.isBye = false;
        m.winner = null;
        m.state = "pending";
      }
    });

    window.__draggedTeam = null;
    saveState();
    renderEventDetail(currentEvent.id);
  }

  // ── Timetable ────────────────────────────────────────────────
  function buildTimetableText(event) {
    const allM = event.loserMatches ? [...event.matches, ...event.loserMatches] : event.matches;
    const list = [...allM].sort((a, b) => {
      const ta = a.scheduledStart || "", tb = b.scheduledStart || "";
      return ta < tb ? -1 : ta > tb ? 1 : (a.court || "").localeCompare(b.court || "");
    });
    const courts = new Set(list.map(m => m.court || ""));
    const showCourt = courts.size > 1;
    return list.map(m => {
      const t = fmtTime(m.scheduledStart) || "--:--";
      const isAWin = m.winner === "A";
      const isBWin = m.winner === "B";
      const A = displayTeam(allM, m, "A");
      const B = displayTeam(allM, m, "B");
      const aStr = (m.state === "final" && m.draw) ? `△ ${A}` : (m.state === "final" && isAWin) ? `○ ${A}` : (m.state === "final" ? `× ${A}` : A);
      const bStr = (m.state === "final" && m.draw) ? `△ ${B}` : (m.state === "final" && isBWin) ? `○ ${B}` : (m.state === "final" ? `× ${B}` : B);
      return showCourt ? `${t} | (${m.court || "A"}) ${aStr} vs ${bStr}` : `${t} | ${aStr} vs ${bStr}`;
    }).join("\n");
  }

  function renderTimetable() {
    const box = el("timetable");
    if (!box) return;
    box.innerHTML = "";
    if (!currentEvent) { box.innerHTML = "<div class='small'>イベントがありません</div>"; return; }

    const tu = state.tournament?.timetableUI || {};
    const tblFont = Number(tu.fontSize ?? 13);
    const compact = tu.compact ?? false;
    const showTime = tu.showTime ?? true;
    const showCourt = tu.showCourt ?? true;
    const showMID = tu.showMatchId ?? true;
    const showScore = tu.showScore ?? true;
    const showStatus = tu.showStatus ?? true;

    // ── 設定パネル ────────────────────────────────────────────
    const panel = document.createElement("div");
    panel.className = "tblSettingsPanel";
    panel.innerHTML = `
      <b>📋 表の設定</b>
      <label>文字&nbsp;<input type="range" id="tblFont" min="11" max="18" value="${tblFont}" style="width:72px;"/>
        <span id="tblFontV" style="min-width:18px;">${tblFont}</span>
      </label>
      <label><input type="checkbox" id="tblCompact" ${compact ? "checked" : ""}/>&nbsp;コンパクト</label>
      <span class="sep">｜</span>
      <label><input type="checkbox" id="tblShowTime"   ${showTime ? "checked" : ""}/>&nbsp;時刻</label>
      <label><input type="checkbox" id="tblShowCourt"  ${showCourt ? "checked" : ""}/>&nbsp;コート</label>
      <label><input type="checkbox" id="tblShowMID"    ${showMID ? "checked" : ""}/>&nbsp;試合番号</label>
      <label><input type="checkbox" id="tblShowScore"  ${showScore ? "checked" : ""}/>&nbsp;スコア</label>
      <label><input type="checkbox" id="tblShowStatus" ${showStatus ? "checked" : ""}/>&nbsp;状態</label>
    `;
    box.appendChild(panel);

    const saveTbl = () => {
      const tu2 = state.tournament.timetableUI || {};
      tu2.fontSize = Number(el("tblFont")?.value ?? 13);
      tu2.compact = el("tblCompact")?.checked ?? false;
      tu2.showTime = el("tblShowTime")?.checked ?? true;
      tu2.showCourt = el("tblShowCourt")?.checked ?? true;
      tu2.showMatchId = el("tblShowMID")?.checked ?? true;
      tu2.showScore = el("tblShowScore")?.checked ?? true;
      tu2.showStatus = el("tblShowStatus")?.checked ?? true;
      state.tournament.timetableUI = tu2;
      if (el("tblFontV")) el("tblFontV").textContent = tu2.fontSize;
      saveState();
      renderTimetable();
    };
    setTimeout(() => {
      el("tblFont")?.addEventListener("input", () => {
        if (el("tblFontV")) el("tblFontV").textContent = el("tblFont").value;
        saveTbl();
      });
      ["tblCompact", "tblShowTime", "tblShowCourt", "tblShowMID", "tblShowScore", "tblShowStatus"]
        .forEach(id => el(id)?.addEventListener("change", saveTbl));
    }, 0);

    // ── テーブル本体 ──────────────────────────────────────────
    const allM = currentEvent.loserMatches ? [...currentEvent.matches, ...currentEvent.loserMatches] : currentEvent.matches;
    const list = [...allM].sort((a, b) => {
      const ta = a.scheduledStart || "", tb = b.scheduledStart || "";
      return ta < tb ? -1 : ta > tb ? 1 : (a.court || "").localeCompare(b.court || "");
    });

    const heads = [];
    if (showTime) heads.push("<th>時刻</th>");
    if (showCourt) heads.push("<th>コート</th>");
    if (showMID) heads.push("<th>試合</th>");
    heads.push("<th>対戦</th>");
    if (showScore) heads.push("<th>スコア</th>");
    if (showStatus) heads.push("<th>状態</th>");

    const tbl = document.createElement("table");
    tbl.className = "tbl" + (compact ? " compact" : "");
    tbl.style.fontSize = tblFont + "px";
    tbl.innerHTML = `<thead><tr>${heads.join("")}</tr></thead>`;

    const tb = document.createElement("tbody");
    for (const m of list) {
      const tr = document.createElement("tr");
      tr.id = `match-row-${matchKey(m)}`; // ハイライト用ID
      const fin = m.state === "final";
      const isAWin = m.winner === "A";
      const isBWin = m.winner === "B";
      const A = escapeHtml(displayTeam(allM, m, "A"));
      const B = escapeHtml(displayTeam(allM, m, "B"));
      const aHtml = fin && m.draw ? `△ ${A}` : fin ? (isAWin ? `<span class="team-win">○ ${A}</span>` : `<span class="team-lose">× ${A}</span>`) : A;
      const bHtml = fin && m.draw ? `△ ${B}` : fin ? (isBWin ? `<span class="team-win">○ ${B}</span>` : `<span class="team-lose">× ${B}</span>`) : B;

      const row = [];
      if (showTime) row.push(`<td class="mono">${fmtTime(m.scheduledStart) || "--:--"}</td>`);
      if (showCourt) row.push(`<td><span class="badge">${escapeHtml(m.court || "A")}</span></td>`);
      if (showMID) row.push(`<td class="mono">${m.matchNum ? `<span class="matchNumTag">第${m.matchNum}試合</span>` : ""}${m.isLoserMatch ? "裏" : ""}R${m.round}-${m.slot + 1}</td>`);
      row.push(`<td>${aHtml} <span class="small">vs</span> ${bHtml}</td>`);
      if (showScore) row.push(`<td class="mono scoreCell">${(m.scoreA != null && m.scoreB != null) ? `<b>${m.scoreA}</b>-<b>${m.scoreB}</b>` : "—"}</td>`);
      if (showStatus) {
        let statusHtml = '';
        if (fin) statusHtml = `<span class='statusBadge final'>✓ 確定</span>`;
        else if (m.state === 'calling') statusHtml = `<span class='statusBadge calling'>📢 招集中</span>`;
        else if (m.state === 'playing') statusHtml = `<span class='statusBadge playing'>🏃 試合中</span>`;
        else statusHtml = `<span class='statusBadge waiting'>⏳ 待機</span>`;
        row.push(`<td>${statusHtml}</td>`);
      }
      tr.innerHTML = row.join("");
      if (fin) tr.classList.add("final-row");
      tb.appendChild(tr);
    }
    tbl.appendChild(tb);
    box.appendChild(tbl);
  }

  // ── 進行中試合のハイライト（setIntervalはファイル末尾付近でまとめて管理） ──

  function updateOngoingMatches() {
    if (!currentEvent || !currentEvent.matches) return;
    const now = new Date();
    // 設定から試合時間を取得。未設定時はデフォルト値
    const matchMin = currentEvent.settings?.matchMinutes || 10;
    const intervalMin = currentEvent.settings?.turnoverMinutes || 2;
    const durationMin = matchMin + intervalMin;

    const allM = currentEvent.loserMatches ? [...currentEvent.matches, ...currentEvent.loserMatches] : currentEvent.matches;
    allM.forEach(m => {
      const isOngoing = isMatchOngoing(m, now, durationMin);
      const key = matchKey(m);

      // タイムテーブル行のハイライト
      const tr = el(`match-row-${key}`);
      if (tr) {
        if (isOngoing) tr.classList.add("ongoing-row");
        else tr.classList.remove("ongoing-row");
      }

      // トーナメントツリーSVGのハイライト
      const hlTag = el(`match-hl-${key}`);
      if (hlTag) {
        if (isOngoing) {
          hlTag.classList.remove("hidden");
          hlTag.classList.add("ongoing-svg-box");
        } else {
          hlTag.classList.add("hidden");
          hlTag.classList.remove("ongoing-svg-box");
        }
      }
    });

    // 進行状況の更新と同時にダッシュボードも更新する
    renderDashboard();
    renderCourtBoard();
    paintRefAutoBtn();
  }

  // コートごとの進行: いま（試合中・招集中）と次の試合。タップで結果入力を開く
  function renderCourtBoard() {
    const box = el("courtBoard"); if (!box) return;
    if (!currentEvent) { box.innerHTML = ""; return; }
    const sport = currentEvent.sportName || "";
    const byCourt = {};
    state.events.forEach(e => { if (window.CMCore.venueKey(e) !== window.CMCore.venueKey(currentEvent)) return; [...e.matches, ...(e.loserMatches || [])].forEach(x => {
      if (x.isBye || x.state === "final" || !x.court) return; (byCourt[x.court] = byCourt[x.court] || []).push({ e, x }); }); });
    const courts = Object.keys(byCourt).sort();
    if (!courts.length) { box.innerHTML = ""; return; }
    const ord = (a, b) => (a.x.scheduledStart || "").localeCompare(b.x.scheduledStart || "") || ((+a.x.matchNum || 0) - (+b.x.matchNum || 0));
    const nm = (o, s) => escapeHtml(formatTeamName(s === "A" ? o.x.teamA : o.x.teamB) || "未定");
    const lab = (o) => (o.e.id !== currentEvent.id ? `<i>${escapeHtml(o.e.gender === "M" ? "男子" : o.e.gender === "F" ? "女子" : "混合")}</i>` : "") + `第${o.x.matchNum || "?"}試合`;
    box.innerHTML = `<div class="cbTitle">🏟 ${escapeHtml(sport)} のコート</div>` + courts.map(c => {
      const list = byCourt[c].sort(ord);
      const now = list.find(o => o.x.state === "playing") || list.find(o => o.x.state === "calling");
      const nx = list.find(o => o !== now);
      const item = (o, kind) => !o ? "" : `<button class="cbItem ${kind}" data-ev="${escapeHtml(o.e.id)}" data-k="${matchKey(o.x)}">`
        + `<span class="cbSt">${kind === "playing" ? "🔴 試合中" : kind === "calling" ? "📢 招集中" : "次"}</span><span class="cbNo">${lab(o)} ${escapeHtml(fmtTime(o.x.scheduledStart) || "")}</span>`
        + `<b>${nm(o, "A")} <small>vs</small> ${nm(o, "B")}</b></button>`;
      return `<div class="cbCourt"><div class="cbName">${escapeHtml(c)}<small>コート</small></div>${now ? item(now, now.x.state) : `<div class="cbIdle">空き</div>`}${item(nx, "next")}</div>`;
    }).join("");
    box.querySelectorAll(".cbItem").forEach(b => b.onclick = () => {
      if (b.dataset.ev !== currentEvent.id) renderEventDetail(b.dataset.ev);
      const m = findMatchByKey([...currentEvent.matches, ...(currentEvent.loserMatches || [])], b.dataset.k);
      if (m && m.teamA && m.teamB) openResultModal(b.dataset.k); else toast("対戦相手がまだ決まっていません", "info", 1800);
    });
  }

  function renderDashboard() {
    // スティッキーバーに統合（dashboardBoxは廃止）
    const stickyBar = el("matchProgressBar");
    if (!stickyBar) return;

    let allMatches = [];
    if (state.events) {
      state.events.forEach(e => {
        if (e.matches) allMatches = allMatches.concat(e.matches);
        if (e.loserMatches) allMatches = allMatches.concat(e.loserMatches);
      });
    }

    if (allMatches.length === 0) {
      stickyBar.style.display = "none";
      return;
    }

    let total = 0, completed = 0;
    const now = new Date();
    let maxDelayMins = 0;

    allMatches.forEach(m => {
      if (m.isBye) return;
      total++;
      if (m.state === "final" && (m.winner || m.draw)) {
        completed++;
      } else if (m.state === "playing" && m.scheduledStart) {
        const sch = new Date(m.scheduledStart);
        if (!isNaN(sch.getTime())) {
          const delayMins = Math.floor((now - sch) / 60000);
          if (delayMins > maxDelayMins) maxDelayMins = delayMins;
        }
      }
    });

    const pct = total === 0 ? 0 : Math.round((completed / total) * 100);
    stickyBar.style.display = total > 0 ? "flex" : "none";

    const progEl = el("dashboardProgress");
    const textEl = el("dashboardText");
    const stickyText = el("matchProgressText");
    const delayEl = el("dashboardDelay");

    if (progEl) { progEl.value = pct; progEl.max = 100; }
    if (stickyText) stickyText.textContent = `全競技 ${completed} / ${total} 試合完了`;
    if (textEl) textEl.textContent = `(${pct}%)`;

    if (delayEl) {
      delayEl.className = "badge delayBadge";
      if (completed === total && total > 0) {
        delayEl.textContent = "🏆 全日程終了";
        delayEl.classList.add("done");
      } else if (maxDelayMins > 15) {
        delayEl.textContent = `⚠ 約${maxDelayMins}分遅れ`;
        delayEl.classList.add("late");
      } else if (maxDelayMins > 0) {
        delayEl.textContent = `約${maxDelayMins}分遅れ`;
        delayEl.classList.add("warn");
      } else {
        delayEl.textContent = "✅ 順調";
        delayEl.classList.add("ok");
      }
    }
  }

  // ISO文字列もしくは時刻文字列をDateでパースし、時刻のみ抽出して本日の日付にマッピング
  function parseScheduledTime(m, now) {
    const parsed = new Date(m.scheduledStart);
    let hh = 0, mm = 0;
    if (!isNaN(parsed.getTime())) {
      hh = parsed.getHours();
      mm = parsed.getMinutes();
    } else if (typeof m.scheduledStart === "string" && m.scheduledStart.includes(":")) {
      [hh, mm] = m.scheduledStart.split(":").map(Number);
    }
    const startObj = new Date(now);
    startObj.setHours(hh, mm, 0, 0);
    return startObj;
  }

  function isMatchOngoing(m, now, durationMin) {
    if (!m.scheduledStart) return false;
    if (m.state === "final" || m.isBye) return false;

    const startObj = parseScheduledTime(m, now);
    // 開始時刻 <= 現在時刻 <= 開始時刻+所要時間
    const endObj = new Date(startObj.getTime() + durationMin * 60000);
    return now >= startObj && now < endObj;
  }

  function setEventPane(mode) {
    const b = el("bracket"), t = el("timetable");
    const tb = el("tabBracket"), tt = el("tabTable");
    if (!b || !t || !tb || !tt) return;
    if (mode === "table") {
      b.classList.add("hidden"); t.classList.remove("hidden");
      tb.dataset.active = "0"; tt.dataset.active = "1";
      renderTimetable();
    } else {
      t.classList.add("hidden"); b.classList.remove("hidden");
      tb.dataset.active = "1"; tt.dataset.active = "0";
      renderBracket();
    }
    updateOngoingMatches();
    renderDashboard();
  }

  // ── Share ────────────────────────────────────────────────────
  // 生徒に渡すデータ: 管理PIN・共有の鍵・パスコード・Webhook は含めない
  function viewerSafe() {
    if (window.FirebaseSync) return window.FirebaseSync.publicState(state);
    const c = JSON.parse(JSON.stringify(state)); const t = c.tournament || {};
    delete t.adminPin; delete t.liveShare; delete t.webhookUrl; return c;
  }
  function encodeShare(obj) {
    return btoa(unescape(encodeURIComponent(JSON.stringify(obj))))
      .replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  }
  function decodeShare(code) {
    const b64 = code.replaceAll("-", "+").replaceAll("_", "/");
    const pad = "=".repeat((4 - (b64.length % 4)) % 4);
    return JSON.parse(decodeURIComponent(escape(atob(b64 + pad))));
  }
  function requirePin() {
    const pin = (state.tournament.adminPin || "").trim();
    if (!pin) { alert("PINが未設定です（設定で保存）"); return false; }
    const input = prompt("運営PINを入力してください（①大会で決めた番号）" + (pin === "1234" ? "\n※ まだ初期値の 1234 のままです" : ""));
    if (input !== pin) { alert("PINが違います"); return false; }
    return true;
  }

  // ── Setup checklist ──────────────────────────────────────────
  function validateSetupPreview() {
    const probs = [];
    const t = state.tournament;
    if (!t.name?.trim()) probs.push("大会名が未入力");
    if (!t.date) probs.push("日付が未設定");
    if (!t.adminPin || t.adminPin.trim().length < 3) probs.push("運営PIN（3文字以上）が未設定");
    if (!t.classes || t.classes.length < 2) probs.push(`参加クラスが${(t.classes || []).length}件（2以上必要）`);
    if (!t.sports?.length) probs.push("競技が0件");
    (t.sports || []).forEach((s, idx) => {
      if (!s.name) probs.push(`競技${idx + 1}: 名前が空`);
      if (!s.matchMinutes || s.matchMinutes < 1) probs.push(`競技${idx + 1}: 試合分が不正`);
      if (s.turnoverMinutes == null || s.turnoverMinutes < 0) probs.push(`競技${idx + 1}: 入替分が不正`);
      const n = Number(s.participants) || (t.classes?.length ?? 2);
      if (!Number.isFinite(n) || n < 2) probs.push(`競技${idx + 1}: 参加数が2以上でない`);
    });
    return probs;
  }
  function updateSetupProgress() {
    const t = state.tournament || {};
    const step1Done = !!(t.name && t.date && t.adminPin && t.adminPin.length >= 3);
    const step2Done = (t.classes || []).length >= 2;
    const step3Done = (t.sports || []).length >= 1
      && (t.sports || []).every(s => s.name && s.matchMinutes >= 1);
    const allDone = step1Done && step2Done && step3Done;

    const steps = [
      { id: "spStep1", done: step1Done },
      { id: "spStep2", done: step2Done },
      { id: "spStep3", done: step3Done },
      { id: "spStep4", done: allDone },
    ];
    // 最初の未完了ステップを「現在地」としてハイライト
    const activeIdx = steps.findIndex(s => !s.done);
    steps.forEach((s, i) => {
      const e = el(s.id);
      if (!e) return;
      e.classList.toggle("done", s.done);
      e.classList.toggle("active", i === activeIdx);
    });
  }

  // ── 設定ウィザード（1画面1ステップ）────────────────────────
  let wizStep = 1;
  function showWizStep(n) {
    wizStep = Math.max(1, Math.min(4, n));
    if (isInput()) wizStep = 4;                            // 入力係は種目の一覧だけ
    document.querySelectorAll(".wizPane").forEach(p => p.classList.toggle("show", Number(p.dataset.pane) === wizStep));
    document.querySelectorAll(".wizTabs .spStep").forEach(b => b.classList.toggle("current", Number(b.dataset.step) === wizStep));
    const prev = el("wizPrev"), next = el("wizNext");
    if (prev) prev.disabled = wizStep === 1;
    if (next) next.disabled = wizStep === 4;
    if (wizStep === 4) renderEvents();
    el("setupProblems")?.classList.toggle("hidden", wizStep !== 4);   // 「生成できます」は生成の画面でだけ出す
  }
  document.querySelectorAll(".wizTabs .spStep").forEach(b => b.onclick = () => showWizStep(Number(b.dataset.step)));
  if (el("wizPrev")) el("wizPrev").onclick = () => showWizStep(wizStep - 1);
  if (el("wizNext")) el("wizNext").onclick = () => showWizStep(wizStep + 1);

  function renderSetupChecklist() {
    const box = el("setupProblems");
    if (!box) return;
    const probs = validateSetupPreview();
    // 見本のまま・大会名なし は止めないが、気づけるように注意を出す
    const t = state.tournament || {};
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const warns = [];
    if (!(el("tName")?.value || "").trim()) warns.push("大会名が未入力");
    const formClasses = el("classList") ? parseLines(el("classList").value) : (t.classes || []);   // 画面に入っている内容で判断
    if (same(formClasses, DEFAULT_CLASSES)) warns.push("クラスが見本のまま（1-1〜3-8）");
    if ((t.adminPin || "") === "1234") warns.push("運営PINが初期値（1234）のまま。①大会で自分の番号に変えてください");
    if (same((t.sports || []).map(x => x.name), DEFAULT_SPORTS.map(x => x.name))) warns.push("競技が見本のまま（バレー・ドッジ）");
    (t.sports || []).forEach(x => { const pn = Number(x.participants); if (pn && pn < (t.classes || []).length) warns.push(`${x.name}は ${pn} クラスだけ参加（全 ${(t.classes || []).length} クラス中）`); });
    // 別の競技が同じコート名・重なる時間帯を使っていないか（同じ場所なら試合がぶつかる）
    const sp = t.sports || [];
    for (let i = 0; i < sp.length; i++) for (let j = i + 1; j < sp.length; j++) {
      const shared = courtList(sp[i]).filter(c => courtList(sp[j]).includes(c));
      if (shared.length && (sp[i].startTime || "09:00") === (sp[j].startTime || "09:00"))
        warns.push(`${sp[i].name}と${sp[j].name}が同じ時刻に同じコート名（${shared.join(",")}）を使っています。別の場所なら「体育館A」「校庭A」のように名前を分けてください`);
    }
    if (!probs.length && warns.length) {
      box.textContent = "確認してください： " + warns.join(" / ") + "（このままでも生成はできます）";
      box.style.color = "#b45309";
    } else if (!probs.length) {
      box.textContent = "OK：このまま生成できます。";
      box.style.color = "var(--ok)";
    } else {
      box.textContent = "未完： " + probs.join(" / ");
      box.style.color = "var(--danger)";
    }
    const dis = probs.length > 0;
    const g1 = el("btnGenerateAll");
    if (g1) g1.disabled = dis;
    updateSetupProgress();
  }


  // ══ 2日制クラスマッチ（1日目: 4クラス×6リーグ → 2日目: 上位・下位トーナメント＋1回戦敗者戦）══
  // 見本の番号（Excel「入力用」シートの番号。1〜4=リーグA、5〜8=B … 21〜24=F）
  const KY_SAMPLE = {"basket-M": {"1年1組": 4, "1年2組": 19, "1年3組": 23, "1年4組": 24, "1年5組": 16, "1年6組": 12, "1年7組": 8, "1年8組": 20, "2年1組": 14, "2年2組": 15, "2年3組": 18, "2年4組": 22, "2年5組": 10, "2年6組": 11, "2年7組": 7, "2年8組": 3, "3年1組": 9, "3年2組": 13, "3年3組": 21, "3年4組": 5, "3年5組": 17, "3年6組": 1, "3年7組": 6, "3年8組": 2}, "volley-M": {"1年1組": 24, "1年2組": 12, "1年3組": 8, "1年4組": 4, "1年5組": 23, "1年6組": 16, "1年7組": 19, "1年8組": 20, "2年1組": 10, "2年2組": 14, "2年3組": 15, "2年4組": 22, "2年5組": 3, "2年6組": 7, "2年7組": 18, "2年8組": 11, "3年1組": 13, "3年2組": 5, "3年3組": 6, "3年4組": 9, "3年5組": 1, "3年6組": 2, "3年7組": 21, "3年8組": 17}, "soccer-M": {"1年1組": 16, "1年2組": 20, "1年3組": 19, "1年4組": 4, "1年5組": 23, "1年6組": 24, "1年7組": 8, "1年8組": 12, "2年1組": 22, "2年2組": 10, "2年3組": 14, "2年4組": 3, "2年5組": 7, "2年6組": 18, "2年7組": 11, "2年8組": 15, "3年1組": 5, "3年2組": 21, "3年3組": 17, "3年4組": 9, "3年5組": 6, "3年6組": 13, "3年7組": 2, "3年8組": 1}, "basket-F": {"1年1組": 19, "1年2組": 24, "1年3組": 23, "1年4組": 8, "1年5組": 4, "1年6組": 12, "1年7組": 16, "1年8組": 20, "2年1組": 3, "2年2組": 18, "2年3組": 7, "2年4組": 14, "2年5組": 15, "2年6組": 11, "2年7組": 10, "2年8組": 22, "3年1組": 21, "3年2組": 6, "3年3組": 17, "3年4組": 13, "3年5組": 5, "3年6組": 2, "3年7組": 1, "3年8組": 9}, "volley-F": {"1年1組": 16, "1年2組": 23, "1年3組": 12, "1年4組": 20, "1年5組": 19, "1年6組": 24, "1年7組": 8, "1年8組": 4, "2年1組": 15, "2年2組": 18, "2年3組": 11, "2年4組": 22, "2年5組": 10, "2年6組": 14, "2年7組": 7, "2年8組": 3, "3年1組": 17, "3年2組": 13, "3年3組": 21, "3年4組": 6, "3年5組": 9, "3年6組": 1, "3年7組": 5, "3年8組": 2}, "soccer-F": {"1年1組": 4, "1年2組": 16, "1年3組": 24, "1年4組": 8, "1年5組": 12, "1年6組": 23, "1年7組": 20, "1年8組": 19, "2年1組": 14, "2年2組": 10, "2年3組": 7, "2年4組": 3, "2年5組": 15, "2年6組": 22, "2年7組": 11, "2年8組": 18, "3年1組": 9, "3年2組": 21, "3年3組": 2, "3年4組": 1, "3年5組": 13, "3年6組": 6, "3年7組": 17, "3年8組": 5}};
  const KY_SPORTS = [
    { key: "basket", name: "バスケ", venue: "体育館" },
    { key: "volley", name: "バレー", venue: "テニスコート" },
    { key: "soccer", name: "サッカー", venue: "グラウンド" },
  ];
  // 実際に作る種目。雨天時は サッカー → 男女混合ドッジボール（武道場）、バレー → 卓球（卓球場）、バスケはそのまま（要項）
  // 卓球の組み合わせはバレーの番号を使う
  const KY_BUILD = [
    { key: "basket", name: "バスケ", venue: "体育館" },
    { key: "volley", name: "バレー", venue: "テニスコート", rain: "sun" },
    { key: "soccer", name: "サッカー", venue: "グラウンド", rain: "sun" },
    { key: "table", name: "卓球", venue: "卓球場", rain: "rain", nums: "volley" },
  ];
  const KY_GROUPS = ["A", "B", "C", "D", "E", "F"];
  const KY_PAIRS = [[0, 1], [1, 2], [2, 3], [0, 2], [1, 3], [0, 3]];          // Excelの順: A-B, B-C, C-D, A-C, B-D, A-D
  const circled = (n) => n <= 20 ? String.fromCharCode(0x2460 + n - 1) : String.fromCharCode(0x3251 + n - 21);
  function kyAt(dateStr, hhmm, addMin) {
    const [y, mo, d] = dateStr.split("-").map(Number), [h, mi] = (hhmm || "09:10").split(":").map(Number);
    // 時刻は日本時間で固定（作る端末の時間帯がちがっても 9:10 は 9:10）
    return new Date(Date.UTC(y, mo - 1, d, h - 9, mi + addMin, 0, 0)).toISOString();
  }
  function buildTwoDay(cfg) {
    const events = [];
    const blankM = (o) => Object.assign({ teamA: null, teamB: null, scoreA: null, scoreB: null, winner: null, state: "pending", isBye: false }, o);
    for (const sp of KY_BUILD) for (const g of ["M", "F"]) {
      const nums = cfg.nums[`${sp.nums || sp.key}-${g}`] || {};
      const rain = sp.rain ? { rain: sp.rain } : {};
      const byPos = []; Object.entries(nums).forEach(([c, n]) => { byPos[Number(n) - 1] = c; });
      const court = sp.venue + (g === "M" ? "A" : "B");
      const gl = g === "M" ? "男子" : "女子";
      // ── 1日目: リーグ ──
      const d1id = `d1-${sp.key}-${g}`, d1 = [];
      let k = 0;
      KY_PAIRS.forEach((p, pi) => KY_GROUPS.forEach((G, gi) => {
        const t = byPos.slice(gi * 4, gi * 4 + 4);
        d1.push(blankM({ round: pi + 1, slot: gi, group: G, teamA: t[p[0]] || null, teamB: t[p[1]] || null, court,
          scheduledStart: kyAt(cfg.d1, cfg.start, k * (cfg.d1Min + cfg.d1Gap)), matchNum: k + 1 }));
        k++;
      }));
      events.push({ id: d1id, sportName: sp.name, gender: g, format: "league", day: 1, venue: `${sp.key}#1`, fixedSchedule: true, refAuto: "next", ...rain,
        settings: { matchMinutes: cfg.d1Min, turnoverMinutes: cfg.d1Gap, courts: court, startTime: cfg.start, moveMinutes: cfg.move || 0 }, matches: d1 });
      // ── 2日目: 上位・下位トーナメント（12クラス。①⑥の勝者は準決勝へ）＋1回戦敗者戦 ──
      const q = (G, r) => ({ ev: d1id, g: G, r, label: `リーグ${G} ${r}位` });
      // Excel「リーグ戦順位入力」と同じ並び: ①A1-B2 ②C1-D2 ③E1-F2 ④A2-B1 ⑤C2-D1 ⑥E2-F1（下位は3位・4位で同じ）
      const seedPairs = (r1, r2) => [["A", r1, "B", r2], ["C", r1, "D", r2], ["E", r1, "F", r2], ["A", r2, "B", r1], ["C", r2, "D", r1], ["E", r2, "F", r1]]
        .map(([x, rx, y, ry]) => [q(x, rx), q(y, ry)]);
      const tiers = [{ tier: "upper", name: "上位", pairs: seedPairs(1, 2), base: 0, cons: 12, r2: 18, sf: 22, f: 26 },
                     { tier: "lower", name: "下位", pairs: seedPairs(3, 4), base: 6, cons: 15, r2: 20, sf: 24, f: 27 }];
      for (const T of tiers) {
        const ms = [], lms = [], P = T.pairs;
        const num = (n) => ({ matchNum: n, scheduledStart: kyAt(cfg.d2, cfg.start, (n - 1) * (cfg.d2Min + cfg.d2Gap)), court });
        const side = (o, sd, src) => { o["src" + sd] = { ev: src.ev, g: src.g, r: src.r }; o["q" + sd] = src.label; };
        // 1回戦（8枠。0,1,6,7 は相手なし＝①⑥の2チームが2回戦の枠で対戦）
        for (let s = 0; s < 8; s++) {
          const m = blankM({ round: 1, slot: s, nextMatchKey: `R2-${s >> 1}`, nextSlot: s % 2 ? "B" : "A", court });
          if (s === 0 || s === 1 || s === 6 || s === 7) {
            const src = s === 0 ? P[0][0] : s === 1 ? P[0][1] : s === 6 ? P[5][0] : P[5][1];
            side(m, "A", src); Object.assign(m, { isBye: true, state: "final", winner: "A", matchNum: null });
          } else {
            const pr = P[s - 1]; side(m, "A", pr[0]); side(m, "B", pr[1]); Object.assign(m, num(T.base + s));   // ②〜⑤
          }
          ms.push(m);
        }
        for (let s = 0; s < 4; s++) {
          const m = blankM({ round: 2, slot: s, nextMatchKey: `R3-${s >> 1}`, nextSlot: s % 2 ? "B" : "A", court });
          if (s === 0) { Object.assign(m, num(T.base + 1)); m.qA = P[0][0].label; m.qB = P[0][1].label; }          // ①
          else if (s === 3) { Object.assign(m, num(T.base + 6)); m.qA = P[5][0].label; m.qB = P[5][1].label; }     // ⑥
          else Object.assign(m, num(T.r2 + s));                                                                    // ⑲⑳ / ㉑㉒
          ms.push(m);
        }
        for (let s = 0; s < 2; s++) ms.push(blankM(Object.assign({ round: 3, slot: s, nextMatchKey: "R4-0", nextSlot: s ? "B" : "A" }, num(T.sf + s + 1))));
        ms.push(blankM(Object.assign({ round: 4, slot: 0 }, num(T.f + 1))));
        // 1回戦敗者戦（①と②、③と④、⑤と⑥の負けどうし）
        const first = { 1: "R2-0", 2: "R1-2", 3: "R1-3", 4: "R1-4", 5: "R1-5", 6: "R2-3" };
        [[1, 2], [3, 4], [5, 6]].forEach(([a, b], i) => lms.push(blankM(Object.assign({ round: 1, slot: i, isLoserMatch: true,
          lsrcA: first[a], lsrcB: first[b], qA: `${circled(T.base + a)}の負け`, qB: `${circled(T.base + b)}の負け` }, num(T.cons + i + 1)))));
        events.push({ id: `d2-${sp.key}-${g}-${T.tier}`, sportName: sp.name + T.name, gender: g, format: "tournament", day: 2, tier: T.tier, refAuto: "next",
          venue: `${sp.key}#2`, fixedSchedule: true, loserLabel: "1回戦敗者戦", ...rain,
          settings: { matchMinutes: cfg.d2Min, turnoverMinutes: cfg.d2Gap, courts: court, startTime: cfg.start, moveMinutes: cfg.move || 0 },
          matches: ms, loserMatches: lms });
      }
    }
    // ── 雨天時: 男女混合ドッジボール（両日とも24チームのトーナメント＋1回戦敗退トーナメント。1試合4分・試合間2分）──
    const dn = cfg.nums["soccer-M"] || {};                     // 組み合わせはサッカー男子の番号（Excelと同じ）
    const dPos = []; Object.entries(dn).forEach(([c, n]) => { dPos[Number(n) - 1] = c; });
    [[1, cfg.d1], [2, cfg.d2]].forEach(([day, date]) => events.push(buildDodge(day, date, cfg, dPos, blankM)));
    return events;
  }
  // 24チーム: 1回戦 ①〜⑫ → 2回戦 ⑲〜㉒（①⑥⑦⑫の勝者は準々決勝へ）→ 準々決勝 ㉕〜㉘ → 準決勝 ㉛㉜ → 決勝 ㉞
  // 1回戦敗退トーナメント: ⑬〜⑱ → ㉓㉔（⑬⑱の勝者は次へ）→ ㉙㉚ → 決勝 ㉝（Excel「ドッジボールトーナメント」と同じ形・時刻）
  function buildDodge(day, date, cfg, pos, blankM) {
    const court = "武道場", MIN = 4, GAP = 2;
    const num = (n) => ({ matchNum: n, scheduledStart: kyAt(date, cfg.start, (n - 1) * (MIN + GAP)), court });
    const T = (i) => pos[i - 1] || null;                       // 番号 i のクラス
    const nx = (r, s, L) => ({ nextMatchKey: `${L ? "L" : "R"}${r + 1}-${s >> 1}`, nextSlot: s % 2 ? "B" : "A" });
    const ms = [], lms = [];
    // 1回戦（16枠）: 相手なしの枠は 2回戦で直接対戦する①⑥⑦⑫のクラス
    const r1 = { 2: [2, 3, 4], 3: [3, 5, 6], 4: [4, 7, 8], 5: [5, 9, 10], 10: [8, 15, 16], 11: [9, 17, 18], 12: [10, 19, 20], 13: [11, 21, 22] };
    const byeTeam = { 0: 1, 1: 2, 6: 11, 7: 12, 8: 13, 9: 14, 14: 23, 15: 24 };
    for (let s = 0; s < 16; s++) {
      const m = blankM(Object.assign({ round: 1, slot: s, court }, nx(1, s)));
      if (r1[s]) Object.assign(m, num(r1[s][0]), { teamA: T(r1[s][1]), teamB: T(r1[s][2]) });
      else Object.assign(m, { teamA: T(byeTeam[s]), isBye: true, state: "final", winner: "A", matchNum: null });
      ms.push(m);
    }
    // 2回戦（8枠）: ①⑥⑦⑫ はここで1回戦をする
    const r2 = { 0: [1, 1, 2], 1: [19], 2: [20], 3: [6, 11, 12], 4: [7, 13, 14], 5: [21], 6: [22], 7: [12, 23, 24] };
    for (let s = 0; s < 8; s++) {
      const m = blankM(Object.assign({ round: 2, slot: s }, nx(2, s), num(r2[s][0])));
      if (r2[s].length === 3) Object.assign(m, { teamA: T(r2[s][1]), teamB: T(r2[s][2]) });
      ms.push(m);
    }
    [25, 26, 27, 28].forEach((n, s) => ms.push(blankM(Object.assign({ round: 3, slot: s }, nx(3, s), num(n)))));
    [31, 32].forEach((n, s) => ms.push(blankM(Object.assign({ round: 4, slot: s }, nx(4, s), num(n)))));
    ms.push(blankM(Object.assign({ round: 5, slot: 0 }, num(34))));
    // 1回戦敗退トーナメント（1回戦 ①〜⑫ の負けどうし）
    const first = { 1: "R2-0", 2: "R1-2", 3: "R1-3", 4: "R1-4", 5: "R1-5", 6: "R2-3", 7: "R2-4", 8: "R1-10", 9: "R1-11", 10: "R1-12", 11: "R1-13", 12: "R2-7" };
    const lose = (m, a, b) => Object.assign(m, { lsrcA: first[a], lsrcB: first[b], qA: `${circled(a)}の負け`, qB: `${circled(b)}の負け` });
    const l1 = { 2: [14, 3, 4], 3: [15, 5, 6], 4: [16, 7, 8], 5: [17, 9, 10] };
    for (let s = 0; s < 8; s++) {
      const m = blankM(Object.assign({ round: 1, slot: s, isLoserMatch: true, court }, nx(1, s, true)));
      if (l1[s]) { Object.assign(m, num(l1[s][0])); lose(m, l1[s][1], l1[s][2]); }
      else Object.assign(m, { isBye: true, state: "final", winner: "A", matchNum: null });
      lms.push(m);
    }
    const l2 = { 0: [13, 1, 2], 1: [23], 2: [24], 3: [18, 11, 12] };
    for (let s = 0; s < 4; s++) {
      const m = blankM(Object.assign({ round: 2, slot: s, isLoserMatch: true }, nx(2, s, true), num(l2[s][0])));
      if (l2[s].length === 3) lose(m, l2[s][1], l2[s][2]);
      lms.push(m);
    }
    [29, 30].forEach((n, s) => lms.push(blankM(Object.assign({ round: 3, slot: s, isLoserMatch: true }, nx(3, s, true), num(n)))));
    lms.push(blankM(Object.assign({ round: 4, slot: 0, isLoserMatch: true }, num(33))));
    return { id: `d${day}-dodge-X`, sportName: "ドッジ", gender: "X", format: "tournament", day, rain: "rain", refAuto: "next",
      ...(day === 2 ? { pointTier: "upper" } : {}),
      venue: `dodge#${day}`, fixedSchedule: true, loserLabel: "1回戦敗退トーナメント",
      settings: { matchMinutes: MIN, turnoverMinutes: GAP, courts: court, startTime: cfg.start, moveMinutes: 0 },
      matches: ms, loserMatches: lms };
  }
  // 2日目の枠を、1日目の順位・1回戦の結果から埋める（リーグが全部終わったら自動で）
  function deriveAll() {
    if (!state?.events?.some(e => e.day === 2)) return [];
    const warns = [];
    const stCache = {};
    const rankTeam = (src) => {
      const k = src.ev + "|" + src.g;
      if (!stCache[k]) { const d1 = state.events.find(e => e.id === src.ev); stCache[k] = d1 ? window.CMCore.standings(d1, src.g) : []; }
      const st = stCache[k]; if (!st.length || !st[0].done) return null;
      const r = st[src.r - 1]; if (r?.lot) { warns.push(`リーグ${src.g}（${state.events.find(e => e.id === src.ev)?.sportName}）に同じ成績のクラスがあります。くじで順位を決めてください`); return null; }   // くじで順位が決まるまで、その枠は入れない
      return r ? r.team : null;
    };
    state.events.filter(e => e.day === 2 || (e.loserMatches || []).some(m => m.lsrcA)).forEach(ev => {
      const all = [...ev.matches, ...(ev.loserMatches || [])];
      const setSide = (m, key, team) => {
        if (m[key] === team) return;
        if (m.state === "final" && !m.isBye) return;            // もう結果が入った試合は動かさない
        m[key] = team;
        if (m.isBye && m.nextMatchKey) {                        // 相手なしの枠は、そのまま次の試合へ
          const nx = findMatchByKey(ev.matches, m.nextMatchKey);
          const nk = m.nextSlot === "A" ? "teamA" : "teamB";
          if (nx && nx.state !== "final") nx[nk] = team;
        }
      };
      all.forEach(m => {
        if (m.srcA) setSide(m, "teamA", rankTeam(m.srcA));
        if (m.srcB) setSide(m, "teamB", rankTeam(m.srcB));
        ["A", "B"].forEach(sd => {
          const key = m["lsrc" + sd]; if (!key) return;
          const src = findMatchByKey(ev.matches, key);
          const loser = src && src.state === "final" && src.winner && !src.isBye ? (src.winner === "A" ? src.teamB : src.teamA) : null;
          setSide(m, "team" + sd, loser);
        });
      });
    });
    return [...new Set(warns)];
  }

  // ── Setup form ───────────────────────────────────────────────
  // 2のべき乗のかどうか判定
  function isPow2(n) { return n >= 4 && (n & (n - 1)) === 0; }

  function addSportRow(v = {}) {
    const bSlots = v.bracketSlots ?? "auto";
    const bSlotOpts = ["auto", 4, 8, 16, 32, 64, 128]
      .map(o => `<option value="${o}" ${String(bSlots) === String(o) ? "selected" : ""}>${o === "auto" ? "自動（チーム数から計算）" : o + " 枠"}</option>`);
    const wrap = document.createElement("div");
    wrap.className = "card sportCard";
    wrap.style.marginBottom = "0";
    wrap.innerHTML = `
      <div class="sportLabel">競技</div>
      <div class="row" style="gap:8px; flex-wrap:wrap;">
        <label>競技名 <input class="sportName" value="${escapeHtml(v.name ?? "")}" style="width:120px"/></label>
        <label>形式 <select class="sportFormat">
            <option value="tournament" ${v.format !== "league" ? "selected" : ""}>トーナメント</option>
            <option value="league" ${v.format === "league" ? "selected" : ""}>リーグ（総当たり）</option>
          </select></label>
        <label>試合(分) <input class="matchMin" type="number" min="1" value="${Number(v.matchMinutes ?? 10)}" style="width:75px"/></label>
        <label>入替(分) <input class="turnMin"  type="number" min="0" value="${Number(v.turnoverMinutes ?? 2)}" style="width:75px"/></label>
        <label>審判 <select class="refMode">
            <option value="" ${v.refAuto ? "" : "selected"}>なし</option>
            <option value="prevLoser" ${v.refAuto && v.refAuto !== "next" ? "selected" : ""}>前の試合で負けたクラス</option>
            <option value="next" ${v.refAuto === "next" ? "selected" : ""}>次の試合のクラス（得点係）</option>
          </select></label>
        <label title="教室などからこの会場まで歩く時間。生徒の画面に「○時○分ごろ移動を始めよう」と出ます">移動(分) <input class="moveMin" type="number" min="0" max="30" value="${v.moveMinutes != null ? Number(v.moveMinutes) : ""}" placeholder="0" style="width:70px"/></label>
        <label>コート名 <input class="courts" value="${escapeHtml(v.courts ?? "A,B")}" placeholder="例：A,B" style="width:170px"/></label>
        <label>開始 <input class="startTime" type="time" value="${escapeHtml(v.startTime ?? "09:00")}"/></label>

      <div style="display:flex; gap:6px; background:var(--surface2); padding:2px 8px; border-radius:4px; border:1px solid var(--border2); align-items:center;">
        <b style="font-size:11px; color:var(--muted); margin-right:4px;">生成</b>
        <label style="display:flex;align-items:center;gap:2px;"><input type="checkbox" class="genM" ${v.m !== false ? "checked" : ""}>男子</label>
        <label style="display:flex;align-items:center;gap:2px;"><input type="checkbox" class="genF" ${v.f !== false ? "checked" : ""}>女子</label>
        <label style="display:flex;align-items:center;gap:2px;"><input type="checkbox" class="genX" ${v.x === true ? "checked" : ""}>混合</label>
      </div>
      <details class="sportMore"><summary>⚙️ 詳細（セット数・参加クラス数など。普段は不要）</summary>
      <div class="row" style="gap:8px; flex-wrap:wrap; margin-top:6px;">
        <label>参加クラス数 <input class="participants" type="number" min="2" max="128" value="${v.participants ? Number(v.participants) : ""}" placeholder="全クラス" style="width:90px"/></label>
      <label>セット数 
          <select class="sets">
            <option value="1" ${v.sets === 1 ? "selected" : ""}>1 セット</option>
            <option value="3" ${v.sets === 3 ? "selected" : ""}>3 セット (2勝)</option>
            <option value="5" ${v.sets === 5 ? "selected" : ""}>5 セット (3勝)</option>
          </select>
        </label>
        <label style="position:relative;">トーナメントツリーの大きさ
          <select class="bracketSlots">${bSlotOpts.join("")}</select>
        </label>
      </div></details>
        <button class="btnRemove ghost" style="align-self:flex-end;">削除</button>
      </div>
    `;
    // 参加クラス数変更時にトーナメントツリー枠数を自動提案
    const pInput = wrap.querySelector(".participants");
    const bSelect = wrap.querySelector(".bracketSlots");
    pInput.addEventListener("input", () => {
      const pn = Number(pInput.value);
      // 自動モードの場合はヒントを更新
      if (bSelect.value === "auto") {
        bSelect.title = pn >= 2 ? `自動: ${bracketSize(pn)}枠 (${bracketSize(pn) - pn} BYE)` : "";
      }
    });
    bSelect.addEventListener("change", () => {
      const pn = Number(pInput.value);
      if (bSelect.value !== "auto") {
        const bs = Number(bSelect.value);
        if (bs < pn) bSelect.style.borderColor = "var(--danger)";
        else bSelect.style.borderColor = "";
      } else {
        bSelect.style.borderColor = "";
      }
    });
    // 初期トールチップ
    if (bSlots === "auto") {
      const pn = (Number(v.participants) || (state.tournament.classes || []).length);
      if (pn >= 2) bSelect.title = `自動: ${bracketSize(pn)}枠 (${bracketSize(pn) - pn} BYE)`;
    }
    wrap.querySelector(".btnRemove").onclick = () => wrap.remove();
    el("sportsArea").appendChild(wrap);
  }

  function readSportsFromForm() {
    return [...el("sportsArea").querySelectorAll(".sportCard")].map(card => {
      const bSlotVal = card.querySelector(".bracketSlots")?.value ?? "auto";
      return {
        name: (card.querySelector(".sportName").value || "").trim(),
        format: card.querySelector(".sportFormat")?.value === "league" ? "league" : "tournament",
        m: card.querySelector(".genM")?.checked ?? true,
        f: card.querySelector(".genF")?.checked ?? true,
        x: card.querySelector(".genX")?.checked ?? false,
        matchMinutes: Number(card.querySelector(".matchMin").value),
        turnoverMinutes: Number(card.querySelector(".turnMin").value),
        moveMinutes: Number(card.querySelector(".moveMin")?.value) || 0,
        refAuto: ({ prevLoser: true, next: "next" })[card.querySelector(".refMode")?.value] || false,
        courts: (card.querySelector(".courts").value || "A").trim(),
        startTime: card.querySelector(".startTime").value || "09:00",
        participants: Number(card.querySelector(".participants")?.value) || null,   // 空欄 = 全クラス
        bracketSlots: bSlotVal === "auto" ? "auto" : Number(bSlotVal),
        sets: Number(card.querySelector(".sets")?.value ?? 1)
      };
    }).filter(s => s.name);
  }

  function syncFormFromState() {
    const t = state.tournament;
    el("tName").value = t.name || "";
    el("tDate").value = t.date || "";
    el("tPlace").value = t.place || "";
    el("adminPin").value = t.adminPin || "";
    if (el("adminPinMain")) el("adminPinMain").value = t.adminPin && t.adminPin !== "1234" ? t.adminPin : "";
    el("classList").value = (t.classes || []).join("\n");
    updateSetupClassCount();
    el("sportsArea").innerHTML = "";
    (t.sports || []).forEach(addSportRow);
    renderSetupChecklist();

    // Advanced Settings
    if (el("tTickerText")) el("tTickerText").value = t.tickerText || "";
    if (el("tWebhookUrl")) el("tWebhookUrl").value = t.webhookUrl || "";
    renderTeamColorList();
  }
  function updateSetupClassCount() {
    const ta = el("classList");
    const cnt = el("setupClassCount");
    if (!ta || !cnt) return;
    const n = parseLines(ta.value).length;
    cnt.textContent = n + " クラス";
    cnt.style.color = n < 2 ? "var(--danger)" : "var(--ok)";
    updateBracketInfoBanner(n);
  }

  // ── Navigation bindings ──────────────────────────────────────
  // navHome は HTML から削除済み（navSetup と同じ画面のため）
  if (el("navSetup")) el("navSetup").onclick = () => {
    syncFormFromState(); updateHeaderMeta();
    bindUiPanel(); bindResultModal();
    setDayMode(false); renderEvents();
    show("setupView"); navOn("navSetup");
  };
  // 当日モード: 作るための道具を隠し、いまのコートと今日の種目だけを出す
  function setDayMode(on) {
    document.body.classList.toggle("dayMode", !!on && state.events.length > 0);
    const h = document.querySelector(".evListH"); if (h) h.innerHTML = document.body.classList.contains("dayMode") ? `③ 種目ごとの結果 <small>「開く」で全試合・順位・トーナメント表</small>` : "📋 イベント一覧";
    document.querySelectorAll("header.top .nav button").forEach(b => b.classList.remove("on"));
  }
  // 画面の上の「この画面でやること」: いま開いているタブに合わせて手順を番号で出す
  const HOW = {
    navSetup: ["準備", ["「① 大会」から順に、大会名・クラス・競技を入れる", "「④ 生成・一覧」で組み合わせを作る", "できたら右上の「2 配る」へ"]],
    navShare: ["配る", ["「生徒・保護者に送る」のリンクをコピーして送る", "「体育委員に送る」の会場ボタンを押して、体育委員に送る", "「モニターで開く」を教室・廊下で開く（使うときだけ）"]],
    navDay: ["当日", ["天気（晴れ／雨天）を選ぶ", "コートを押すと、結果の入力・まちがいの修正ができる", "下の種目の「開く」で、全試合と順位を確認する"]],
  };
  function paintHow(id) {
    const bar = el("howBar"); if (!bar) return;
    const h = HOW[id];
    bar.classList.toggle("hidden", !h || isInput() || id === "navDay");
    if (!h) return;
    bar.innerHTML = `<b class="howT">「${h[0]}」でやること</b>` + h[1].map((t, i) => `<span class="howS"><i>${i + 1}</i>${t}</span>`).join(`<span class="howA">→</span>`);
  }
  const navOn = (id) => { el(id)?.classList.add("on"); paintHow(id); };
  if (el("navShare")) el("navShare").onclick = () => { setDayMode(document.body.classList.contains("dayMode")); show("shareView"); navOn("navShare"); };
  if (el("navDay")) el("navDay").onclick = () => {
    if (!state.events.length) { toast("まだ大会がありません。「🔧 準備」で作ってください", "info", 3000); return el("navSetup").click(); }
    setDayMode(true); currentEvent = null; showWizStep(4); renderEvents(); show("setupView"); navOn("navDay");
  };
  if (el("btnBackToHome")) el("btnBackToHome").onclick = () => { currentEvent = null; selectedMatchKey = null; renderEvents(); show("setupView"); };

  // Tabs
  if (el("tabBracket")) el("tabBracket").onclick = () => setEventPane("bracket");
  if (el("tabTable")) el("tabTable").onclick = () => setEventPane("table");
  if (el("btnCopyTable")) el("btnCopyTable").onclick = async () => {
    if (!currentEvent) return alert("イベントを開いてください");
    await navigator.clipboard.writeText(buildTimetableText(currentEvent));
    alert("タイムテーブルをコピーしました");
  };

  if (el("btnPrint")) el("btnPrint").onclick = () => window.print();
  if (el("btnFitBracket")) {
    el("btnFitBracket").onclick = () => {
      const bracket = el("bracket");
      if (!bracket) return;
      const on = bracket.classList.toggle("fit-bracket");
      el("btnFitBracket").textContent = on ? "↔ 実寸に戻す" : "↔ 画面に収める";
      toast(on ? "画面幅に収めました" : "実寸表示に戻しました", "info", 1500);
    };
  }
  // ── Bracket Direction Toggle ──
  // (Handler is defined near L3763)
  if (el("qsMatchMin")) el("qsMatchMin").onchange = (e) => updateQuickSettings("matchMinutes", e.target.value);
  if (el("qsIntervalMin")) el("qsIntervalMin").onchange = (e) => updateQuickSettings("turnoverMinutes", e.target.value);

  function recalcMatchTimes(event) {
    if (!event || !event.matches || !event.settings) return;
    const startObj = parseStartTimeToDate(event.settings.startTime || "09:00");
    const slotMin = (Number(event.settings.matchMinutes) || 10) + (Number(event.settings.turnoverMinutes) || 0);
    const courts = courtList(event.settings);
    const courtsCount = Math.max(1, courts.length);
    let k = 0;
    const allRounds = [...new Set(event.matches.map(m => m.round))].sort((a, b) => a - b);
    for (const r of allRounds) {
      const rMatches = event.matches.filter(m => m.round === r).sort((a, b) => a.slot - b.slot);
      for (const m of rMatches) {
        if (m.isBye) {
          m.scheduledStart = null;
          m.court = null;
          continue;
        }
        const slotIdx = Math.floor(k / courtsCount);
        m.scheduledStart = new Date(startObj.getTime() + slotIdx * slotMin * 60000).toISOString();
        m.court = courts[k % courtsCount] || courts[0] || "A";
        k++;
      }
    }
    assignMatchNumbers(event);
  }

  function assignMatchNumbers(event) {
    if (!event) return;
    const allM = event.loserMatches ? [...event.matches, ...event.loserMatches] : event.matches;
    const list = [...allM].sort((a, b) => {
      const ta = a.scheduledStart || "", tb = b.scheduledStart || "";
      return ta < tb ? -1 : ta > tb ? 1 : (a.court || "").localeCompare(b.court || "");
    });
    let num = 1;
    for (const m of list) {
      if (m.isBye) {
        m.matchNum = null;
      } else {
        m.matchNum = num++;
      }
    }
  }

  function updateQuickSettings(key, val) {
    if (!currentEvent || !currentEvent.settings) return;
    const v = Number(val);
    if (!isNaN(v)) {
      currentEvent.settings[key] = v;
      recalcMatchTimes(currentEvent);
      saveState();
      renderEventDetail(currentEvent.id);
    }
  }

  // シード位置変更時により呼び出される、スケジュール等の再構築関数
  window.reassignMatchesAndTimes = function (ev) {
    if (!ev || !ev.matches) return;
    assignMatchNumbers(ev);
    recalcMatchTimes(ev);
  };

  // ── Setup class list live count ──────────────────────────────
  const classList = el("classList");
  if (classList) classList.addEventListener("input", updateSetupClassCount);

  // ── Setup handlers ───────────────────────────────────────────
  // BUG-08修正: nullチェックを追加
  if (el("btnAddSport")) el("btnAddSport").onclick = () => addSportRow({ name: "新競技", matchMinutes: 10, turnoverMinutes: 2, courts: "A,B", startTime: "09:00" });

  if (el("adminPinMain")) el("adminPinMain").addEventListener("input", () => {
    const v = el("adminPinMain").value.trim();
    if (v.length >= 4) { el("adminPin").value = v; autoSaveMeta(); renderSetupChecklist(); }
  });
  if (el("btnSaveMeta")) el("btnSaveMeta").onclick = () => {
    state.tournament.name = (el("tName").value || "クラスマッチ").trim();
    state.tournament.date = el("tDate").value || state.tournament.date;
    state.tournament.place = (el("tPlace").value || "").trim();
    const pin = (el("adminPin").value || "").trim();
    if (pin.length < 3) return alert("PINは3文字以上にしてください");
    state.tournament.adminPin = pin;
    saveState();
    toast("大会情報を保存しました");
  };

  el("btnSaveClasses").onclick = () => {
    const classes = parseLines(el("classList").value);
    if (classes.length < 2) return alert(`クラス数が${classes.length}件です（2以上必要）`);
    state.tournament.classes = classes;
    // シードオプションもまとめて保存
    const seedNone = el("seedNone");
    const seedEnabled = el("seedEnabled");
    if (seedNone && seedEnabled) {
      state.tournament.seedMode = seedEnabled.checked ? "seeded" : "none";
      state.tournament.seedCount = Number(el("seedCount")?.value ?? 2);
    }
    saveState();
    renderTeamColorList(); // クラス変更に合わせてカラーリストを更新
    toast(`${classes.length} クラスを保存しました`);
  };

  // ── Advanced Seeding (生成前マッピング) ──────────────────────────────────
  if (el("btnAdvancedSeeding")) {
    el("btnAdvancedSeeding").onclick = () => {
      const classes = state.tournament?.classes || [];
      if (classes.length < 2) return alert("先にクラスを保存してください。");

      const modal = el("advSeedingModal");
      const srcBox = el("advSeedSource");
      const tgtBox = el("advSeedTarget");
      if (!modal || !srcBox || !tgtBox) return;

      const seeds = state.tournament.advancedSeeds || [];
      srcBox.innerHTML = "";
      tgtBox.innerHTML = "";

      const maxSlots = bracketSize(classes.length);

      for (let i = 0; i < maxSlots; i++) {
        const slotEl = document.createElement("div");
        slotEl.className = "seed-slot";
        slotEl.classList.add("seedSlot");
        slotEl.dataset.slot = i;
        slotEl.innerHTML = `<span style="color:var(--muted); font-size:12px;">スロット ${i + 1}</span>`;

        slotEl.ondragover = e => e.preventDefault();
        slotEl.ondrop = e => {
          e.preventDefault();
          const team = e.dataTransfer.getData("text/plain");
          if (!team) return;

          document.querySelectorAll('.seed-team').forEach(elem => {
            if (elem.dataset.team === team) elem.remove();
          });

          const existing = slotEl.querySelector('.seed-team');
          if (existing) srcBox.appendChild(existing);
          slotEl.innerHTML = "";

          const teamEl = createTeamCard(team);
          slotEl.appendChild(teamEl);
        };
        tgtBox.appendChild(slotEl);
      }

      function createTeamCard(team) {
        const d = document.createElement("div");
        d.className = "seed-team";
        d.classList.add("seedChip");
        d.draggable = true;
        d.dataset.team = team;
        d.textContent = escapeHtml(team);
        d.ondragstart = e => e.dataTransfer.setData("text/plain", team);
        return d;
      }

      classes.forEach(c => {
        const oldIndex = seeds.indexOf(c);
        const card = createTeamCard(c);
        if (oldIndex >= 0 && oldIndex < maxSlots) {
          const slot = tgtBox.children[oldIndex];
          slot.innerHTML = "";
          slot.appendChild(card);
        } else {
          srcBox.appendChild(card);
        }
      });

      srcBox.ondragover = e => e.preventDefault();
      srcBox.ondrop = e => {
        e.preventDefault();
        const team = e.dataTransfer.getData("text/plain");
        if (!team) return;
        document.querySelectorAll('.seed-team').forEach(elem => {
          if (elem.dataset.team === team) srcBox.appendChild(elem);
        });
        document.querySelectorAll('.seed-slot').forEach((slot, i) => {
          if (slot.children.length === 0) {
            slot.innerHTML = `<span style="color:var(--muted); font-size:12px;">スロット ${i + 1}</span>`;
          }
        });
      };

      modal.classList.remove("hidden");
    };
  }

  if (el("btnAdvSeedCancel")) {
    el("btnAdvSeedCancel").onclick = () => el("advSeedingModal").classList.add("hidden");
  }

  if (el("btnAdvSeedSave")) {
    el("btnAdvSeedSave").onclick = () => {
      const tgtBox = el("advSeedTarget");
      const mapping = [];
      Array.from(tgtBox.children).forEach((slot, i) => {
        const teamEl = slot.querySelector('.seed-team');
        mapping[i] = teamEl ? teamEl.dataset.team : null;
      });
      state.tournament.advancedSeeds = mapping;
      saveState();
      el("advSeedingModal").classList.add("hidden");
      toast("シード配置を保存しました。イベント生成時にこの配置が優先されます。", "info");
    };
  }

  if (el("btnSaveAdvanced")) el("btnSaveAdvanced").onclick = () => {
    state.tournament.tickerText = el("tTickerText")?.value?.trim() || "";
    if (!state.tournament.classColors) state.tournament.classColors = {};
    const colorInputs = el("teamColorList")?.querySelectorAll("input[type=color]");
    if (colorInputs) {
      colorInputs.forEach(input => {
        state.tournament.classColors[input.dataset.class] = input.value;
      });
    }
    saveState();
    toast("詳細設定（テロップ・チームカラー）を保存しました");
  };

  function renderTeamColorList() {
    const listDiv = el("teamColorList");
    if (!listDiv) return;
    listDiv.innerHTML = "";
    const classes = state.tournament.classes || [];
    const colors = state.tournament.classColors || {};

    if (classes.length === 0) {
      listDiv.innerHTML = '<div class="small" style="color:var(--muted); padding:8px;">先にクラスを保存してください</div>';
      return;
    }

    // Default colors for classes if not set
    const defaultColors = [
      "#ef4444", "#3b82f6", "#22c55e", "#f59e0b", "#8b5cf6", "#ec4899", "#14b8a6", "#f97316"
    ];

    classes.forEach((className, i) => {
      const item = document.createElement("div");
      item.classList.add("seedItem");

      const defaultColor = defaultColors[i % defaultColors.length];
      const val = colors[className] || defaultColor;

      item.innerHTML = `
          <input type="color" data-class="${escapeHtml(className)}" value="${val}" style="width:24px; height:24px; padding:0; border:none; border-radius:4px; cursor:pointer;" />
          <span style="font-size:13px; font-weight:600; min-width:40px;">${escapeHtml(className)}</span>
        `;
      listDiv.appendChild(item);
    });
  }

  if (el("btnSaveSports")) el("btnSaveSports").onclick = () => {
    const arr = readSportsFromForm();
    if (arr.length === 0) return alert("競技がありません");
    state.tournament.sports = arr;
    saveState();
    renderSetupChecklist();
    toast("競技を保存しました");
  };

  // ── 自動保存 ────────────────────────────────────────────────
  // 「保存」ボタンを押さなくても、入力するだけで裏で保存される。
  // これにより「順番に入力するだけ」で生成条件が満たされていく。
  function autoSaveMeta() {
    const t = state.tournament;
    t.name = (el("tName")?.value || "クラスマッチ").trim();
    t.date = el("tDate")?.value || t.date;
    t.place = (el("tPlace")?.value || "").trim();
    const pin = (el("adminPin")?.value || "").trim();
    if (pin) t.adminPin = pin;
    saveState();
  }
  function autoSaveClasses() {
    const classes = parseLines(el("classList")?.value || "");
    state.tournament.classes = classes;
    updateSetupClassCount();
    saveState();
    renderTeamColorList();
  }
  function autoSaveSports() {
    const arr = readSportsFromForm();
    if (arr.length) state.tournament.sports = arr;
    saveState();
  }
  // メタ情報
  ["tName", "tDate", "tPlace", "adminPin"].forEach(id => {
    const e = el(id);
    if (e) e.addEventListener("change", autoSaveMeta);
  });
  // クラス一覧（入力しながら反映）
  if (el("classList")) {
    el("classList").addEventListener("input", () => { updateSetupClassCount(); renderSetupChecklist(); });
    el("classList").addEventListener("change", autoSaveClasses);
  }
  // 競技（イベント委任で追加行にも対応）
  if (el("sportsArea")) {
    el("sportsArea").addEventListener("change", autoSaveSports);
  }

  if (el("btnGenerateAll")) el("btnGenerateAll").onclick = () => {
    // 生成前に全フォームを取り込む（保存ボタンの押し忘れを防止）
    autoSaveMeta();
    autoSaveClasses();
    autoSaveSports();
    const probs = validateSetupPreview();
    if (probs.length) {
      toast("未入力があります： " + probs[0], "warn", 4000);
      renderSetupChecklist();
      return;
    }
    if (state.events.length) {
      const hasResult = state.events.some(e => e.matches.some(m => m.state === "final" && !m.isBye));
      if (!confirm("抽選からやり直して、組み合わせを作り直します。" + (hasResult ? "\n入力済みの結果もすべて消えます。" : "") +
        "\n\n時間やコートを変えただけなら「時間だけ作り直す」を使ってください（組み合わせはそのまま）。\n\n作り直しますか？")) return;
      pushUndoState?.();
    }
    generateEvents();
    saveState();
    toast("トーナメントツリーを作成しました", "info");
    renderEvents();
    show("setupView");
    showWizStep(4);
  };

  if (el("btnReschedule")) el("btnReschedule").onclick = () => {
    autoSaveSports();
    if (!state.events.length) return toast("まだ生成されていません", "info");
    const n = rescheduleAll();
    saveState(); renderEvents();
    toast(`${n} 種目の時間とコートを作り直しました（組み合わせ・結果はそのまま）`, "success", 3000);
  };
  if (el("btnGoEvents")) el("btnGoEvents").onclick = () => { renderEvents(); show("setupView"); };

  if (el("btnReset")) el("btnReset").onclick = () => {
    if (!confirm("本当に全消去して新規作成しますか？")) return;
    localStorage.removeItem(STORAGE_KEY);
    state = makeNewState();
    state.events = [];
    saveState();
    syncFormFromState();
    renderEvents();
    show("setupView");
  };

  // Share
  el("btnMakeShare").onclick = () => {
    if (!requirePin()) return;
    const base = pageDir();
    el("viewerLink").value = `${base}viewer.html#share=${encodeShare(viewerSafe())}`;   // 生徒用: PIN・鍵は入れない
    el("shareCode").value = encodeShare(state);                                         // 先生の別端末へのコピー用（PINで確認）
    statusBar.textContent = "status: share ready";
  };
  // ライブリンクのコピー＆viewer自動更新
  if (el("btnCopyLiveLink")) el("btnCopyLiveLink").onclick = async () => {
    updateLiveShareBanner();
    const v = (el("liveShareLink")?.value || "").trim();
    if (!v) { toast("リンクを生成できませんでした", "error"); return; }
    try {
      await navigator.clipboard.writeText(v);
      toast("ライブリンクをコピーしました！ LINEなどで生徒に送ってください", "success", 4000);
    } catch { toast("コピーに失敗しました（手動でコピーしてください）", "warn"); }
  };
  if (el("btnOpenViewer") && el("navShare")) {
    el("navShare").addEventListener("click", () => {
      updateLiveShareBanner();
      const v = el("liveShareLink")?.value || "";
      if (v) el("btnOpenViewer").href = v;
    });
  }

  el("btnCopyViewerLink").onclick = async () => {
    const v = (el("viewerLink").value || "").trim();
    if (!v) return alert("リンクが空です（共有リンクを作るを押して）");
    await navigator.clipboard.writeText(v);
    alert("コピーしました（生徒に配布）");
  };
  el("btnCopyCode").onclick = async () => {
    const v = (el("shareCode").value || "").trim();
    if (!v) return alert("コードが空です（共有リンクを作るを押して）");
    await navigator.clipboard.writeText(v);
    alert("コピーしました");
  };
  el("btnImportFromCode").onclick = () => {
    if (!requirePin()) return;
    const code = (el("importCode").value || "").trim();
    if (!code) return alert("取り込みコードが空です");
    try {
      state = decodeShare(code);
      normalizeState();
      saveState();
      syncFormFromState();
      renderEvents();
      alert("取り込みました（一覧へ）");
      show("setupView");
    } catch (e) { alert("取り込み失敗: " + e.message); }
  };

  // ── Generate events/matches ──────────────────────────────────
  function generateEvents() {
    const t = state.tournament;
    if ((t.classes || []).length < 2) return alert("クラスが2件未満です");
    if (!(t.sports || []).length) return alert("競技がありません");
    state.events = [];
    try {
      for (const sport of t.sports) {
        if (!sport || typeof sport.name !== "string" || !sport.name.trim()) continue;
        for (const gender of ["M", "F", "X"]) {
          if (gender === "M" && sport.m === false) continue;
          if (gender === "F" && sport.f === false) continue;
          if (gender === "X" && sport.x !== true) continue;
          const nev = makeEvent(`${sport.name}-${gender}`, sport, gender, t.classes);
          if (sport.refAuto) nev.refAuto = sport.refAuto;
          state.events.push(nev);
        }
        // 男子・女子などが同じコートを使うので、まとめて時間を割り当てる（同じ時刻に同じコートが重ならない）
        scheduleSport(sport, state.events.filter(e => e.settings === sport));
      }
    } catch (err) {
      alert("イベント生成中にエラーが発生しました: " + err.message);
      console.error(err);
    }
  }

  // 1つの競技（男子・女子・混合）の試合に、コートと時刻をまとめて割り当てる。
  // 回戦ごとに 男子・女子・混合 を1試合ずつ交互に入れるので、どの種目も同じペースで進む。組み合わせと結果は変えない。
  function scheduleSport(sport, events) {
    if (!events.length) return;
    const start = parseStartTimeToDate(sport.startTime);
    const slotMin = (Number(sport.matchMinutes) || 10) + (Number(sport.turnoverMinutes) || 0);
    const courts = courtList(sport), cc = Math.max(1, courts.length);
    const maxR = Math.max(1, ...events.flatMap(e => e.matches.map(m => m.round || 1)));
    const queue = [];
    for (let r = 1; r <= maxR; r++) {
      const lists = events.map(e => e.matches.filter(m => (m.round || 1) === r && !m.isExhibition)
        .sort((a, b) => (a.isThirdPlace ? 1 : 0) - (b.isThirdPlace ? 1 : 0) || a.slot - b.slot)
        .filter(m => { if (m.isBye) { m.scheduledStart = null; m.court = null; return false; } return true; }));
      // 男子1試合 → 女子1試合 → … と1試合ずつ交互に並べる
      for (let i = 0; lists.some(l => i < l.length); i++) lists.forEach(l => { if (i < l.length) queue.push(l[i]); });
    }
    queue.forEach((m, k) => {
      m.scheduledStart = new Date(start.getTime() + Math.floor(k / cc) * slotMin * 60000).toISOString();
      m.court = courts[k % cc] || "A";
    });
    events.forEach(e => assignMatchNumbers(e));
  }
  // 組み合わせ・結果はそのままで、競技設定（開始・試合時間・コート）から時間だけ作り直す
  function rescheduleAll() {
    const sports = state.tournament.sports || [];
    let n = 0;
    for (const sport of sports) {
      const evs = state.events.filter(e => e.sportName === sport.name);
      if (!evs.length) continue;
      evs.forEach(e => { e.settings = Object.assign({}, e.settings, sport); if (sport.refAuto) e.refAuto = sport.refAuto; else delete e.refAuto; });
      scheduleSport(sport, evs); n += evs.length;
    }
    return n;
  }

  function parseStartTimeToDate(hhmm) {
    const [hh, mm] = (hhmm || "09:00").split(":").map(Number);
    const d = new Date();
    d.setHours(hh, mm, 0, 0);
    return d;
  }

  function courtList(sport) {
    return (sport.courts || "A").split(",").map(s => s.trim()).filter(Boolean);
  }

  // トーナメントツリーサイズ: 参加数以上の最小の2のべき乗 (最小4)
  function bracketSize(n) {
    let s = 4;
    while (s < n) s *= 2;
    return Math.min(s, 128);
  }
  // ラウンド数
  function bracketRounds(size) {
    return Math.log2(size);
  }

  // トーナメントツリー情報テキスト（チーム数 → 説明）
  function bracketInfo(n) {
    if (!n || n < 2) return null;
    const size = bracketSize(n);
    const rounds = bracketRounds(size);
    const byes = size - n;
    return { size, rounds, byes };
  }

  // トーナメントツリー情報バナーを更新する
  function updateBracketInfoBanner(n, manualBSize) {
    const banner = el("bracketInfoBanner");
    if (!banner) return;
    if (!n || n < 2) { banner.classList.add("hidden"); return; }
    const size = (manualBSize && isPow2(manualBSize) && manualBSize >= n) ? manualBSize : bracketSize(n);
    const rounds = bracketRounds(size);
    const byes = size - n;
    const r1matches = size / 2 - byes; // 実際に試合が発生するR1の数
    const roundLabel = (r) => {
      if (r === 1) return "決勝";
      if (r === 2) return "準決勝";
      if (r === 3) return "準々決勝";
      return r + " ラウンド";
    };
    // 専門用語を使わずに1行で
    banner.innerHTML = `<span>🏆 ${n} クラスで <b>${rounds} 回勝つと優勝</b>。`
      + (byes > 0 ? `${byes} クラスは1回戦がお休み（抽選で決まります）。` : "全クラスが1回戦から出ます。")
      + `1回戦は ${r1matches} 試合。</span>` + (n < 4 ? ' <span class="biBadge warn">⚠ クラスが少ない</span>' : "");
    banner.classList.remove("hidden");
  }

  // トーナメントツリーシード配置（完全修正版）
  // ・BYEは1試合に最大1個（均等分散）
  // ・seededTeams: リスト先頭のシードチーム → BYE対戦位置（不戦勝）に優先配置
  // ・randomTeams: それ以外のチーム → 残りスロットにランダム配置
  function buildBracketSeeds(bSize, seededTeams, randomTeams) {
    const n = seededTeams.length + randomTeams.length;
    const byeCount = Math.max(0, bSize - n);
    const r1Matches = bSize / 2;

    // R1の各試合スロット: slots[mi*2]=A面, slots[mi*2+1]=B面 (nullはBYE)
    const slots = new Array(bSize).fill(null);

    // BYEを入れる試合インデックスを均等分散で決定
    // 例: 8試合で3BYE → 試合0, 4, 7 (evenly spaced)
    const byeMatchSet = new Set();
    if (byeCount > 0) {
      for (let i = 0; i < byeCount; i++) {
        const mi = byeCount === 1
          ? Math.floor(r1Matches / 2)              // 1個なら中央
          : Math.round(i * (r1Matches - 1) / (byeCount - 1)); // 均等間隔
        byeMatchSet.add(Math.max(0, Math.min(mi, r1Matches - 1)));
      }
      // 丸め誤差での重複を連続で補う
      for (let mi = 0; byeMatchSet.size < byeCount && mi < r1Matches; mi++) {
        byeMatchSet.add(mi);
      }
    }
    const byeMatchArr = [...byeMatchSet].sort((a, b) => a - b);

    // シードチームをBYE対戦位置（A面）に配置
    // → そのB面はnullのまま = 不戦勝確定
    const occupiedA = new Set();
    const seededCount = Math.min(seededTeams.length, byeMatchArr.length);
    for (let i = 0; i < seededCount; i++) {
      const mi = byeMatchArr[i];
      slots[mi * 2] = seededTeams[i]; // A面にシードチーム
      // B面（mi*2+1）はnullのまま = BYE
      occupiedA.add(mi);
    }
    // シード数がBYE数を超える場合、余分なシードはランダム扱い
    const extraSeeded = seededTeams.slice(seededCount);

    // 残りの空きスロットを収集（BYEのB面と既に使用済みのA面は除く）
    const freeSlots = [];
    for (let mi = 0; mi < r1Matches; mi++) {
      const isByeMatch = byeMatchSet.has(mi);
      const aFilled = occupiedA.has(mi);
      if (!aFilled) freeSlots.push(mi * 2);    // A面が空いている
      if (!isByeMatch) freeSlots.push(mi * 2 + 1); // BYE以外のB面
    }

    // ランダムチームを空きスロットに配置
    const remaining = shuffle([...extraSeeded, ...randomTeams]);
    for (let i = 0; i < remaining.length && i < freeSlots.length; i++) {
      slots[freeSlots[i]] = remaining[i];
    }

    return slots;
  }

  function makeEvent(id, sport, gender, classes) {
    // 既存の色設定がないクラスに学年ごとの自動カラーを割り当てる
    assignDefaultClassColors(classes);

    const classCount = state.tournament.classes?.length || classes.length;
    const n = Math.max(2, Math.min(classCount, Number(sport.participants) || classCount));
    const classesCopy = [...classes].slice(0, n);

    if (sport.format === "league") {
      // ── 総当りリーグ戦の生成 ──
      const matches = [];
      const teams = [...classesCopy];
      // 奇数の場合はダミー(BYE)を追加
      if (teams.length % 2 !== 0) teams.push(null);
      const numTeams = teams.length;
      const rounds = numTeams - 1;
      const matchesPerRound = numTeams / 2;

      let roundRobinMatches = [];
      for (let r = 0; r < rounds; r++) {
        for (let i = 0; i < matchesPerRound; i++) {
          const home = teams[i];
          const away = teams[numTeams - 1 - i];
          if (home !== null && away !== null) {
            roundRobinMatches.push({
              round: r + 1,
              slot: i,
              teamA: home,
              teamB: away,
              scoreA: null, scoreB: null,
              winner: null, state: "pending",
              court: null, scheduledStart: null,
              isBye: false
            });
          }
        }
        // Rotate array: keep first element, shift rest
        const last = teams.pop();
        teams.splice(1, 0, last);
      }

      // schedule
      const start = parseStartTimeToDate(sport.startTime);
      const slotMin = (sport.matchMinutes || 10) + (sport.turnoverMinutes || 0);
      const courts = courtList(sport);
      const courtsCount = Math.max(1, courts.length);

      let k = 0;
      for (const m of roundRobinMatches) {
        const slotIdx = Math.floor(k / courtsCount);
        m.scheduledStart = new Date(start.getTime() + slotIdx * slotMin * 60000).toISOString();
        m.court = courts[k % courtsCount] || courts[0] || "A";
        k++;
      }

      assignMatchNumbers({ matches: roundRobinMatches });

      return { id, sportName: sport.name, gender, settings: sport, matches: roundRobinMatches, format: "league" };
    }

    // ── トーナメント生成（通常） ──
    // トーナメントツリー枠数: 手動指定ありなら使用、なければ自動
    let bSize;
    const manualSlots = sport.bracketSlots;
    if (manualSlots && manualSlots !== "auto" && Number.isFinite(Number(manualSlots))) {
      const ms = Number(manualSlots);
      // 指定値がチーム数以上かつペアの場合はそれを使用、そうでなければ自動計算
      bSize = (ms >= n && isPow2(ms)) ? ms : bracketSize(n);
    } else {
      bSize = bracketSize(n);
    }

    const rounds = bracketRounds(bSize);
    const roundSizes = [];
    for (let r = 1; r <= rounds; r++) roundSizes[r] = bSize / Math.pow(2, r);

    const matches = [];
    for (let r = 1; r <= rounds; r++) {
      const count = roundSizes[r];
      for (let s = 0; s < count; s++) {
        const nextS = r < rounds ? Math.floor(s / 2) : null;
        const nextSlot = r < rounds ? (s % 2 === 0 ? "A" : "B") : null;
        matches.push({
          round: r, slot: s,
          teamA: null, teamB: null,
          scoreA: null, scoreB: null,
          winner: null, state: "pending",
          court: null, scheduledStart: null,
          nextMatchKey: r < rounds ? `R${r + 1}-${nextS}` : null,
          nextSlot: r < rounds ? nextSlot : null
        });
      }
    }

    // シードオプションと詳細配置を取得
    const seedMode = state.tournament.seedMode || "none";
    const seedCount = Number(state.tournament.seedCount ?? 2);
    const advSeeds = state.tournament.advancedSeeds;

    let slots;
    if (Array.isArray(advSeeds) && advSeeds.some(t => t !== null)) {
      slots = new Array(bSize).fill(null);
      const placed = new Set();
      // ユーザー設定の手動配置を適用（存在するクラスのみ）
      for (let i = 0; i < bSize; i++) {
        const team = advSeeds[i];
        if (team && classesCopy.includes(team)) {
          slots[i] = team;
          placed.add(team);
        }
      }
      // もしクラス一覧にあって配置されなかったチームがあれば、空き枠に詰める（フェイルセーフ）
      const unplaced = shuffle(classesCopy.filter(c => !placed.has(c)));
      for (let i = 0; i < bSize && unplaced.length > 0; i++) {
        if (!slots[i]) slots[i] = unplaced.shift();
      }
    } else if (seedMode === "seeded" && seedCount > 0) {
      // seed R1: BYEを対称配置
      const seeded = classesCopy.slice(0, Math.min(seedCount, n));
      const rest = classesCopy.slice(seeded.length);
      slots = buildBracketSeeds(bSize, seeded, rest);
    } else {
      // シードなし：全員ランダム、ただしBYEを対称位置に分散
      slots = buildBracketSeeds(bSize, [], classesCopy);
    }

    const r1count = roundSizes[1];
    for (let i = 0; i < r1count; i++) {
      const m = findMatch(matches, 1, i);
      m.teamA = slots[i * 2] || null;
      m.teamB = slots[i * 2 + 1] || null;
    }

    // BYE auto advance R1（isBye フラグを付けて視覚的に省略）
    for (let i = 0; i < r1count; i++) {
      const m = findMatch(matches, 1, i);
      if ((m.teamA && !m.teamB) || (!m.teamA && m.teamB)) {
        m.isBye = true;
        finalizeMatchLocal(matches, m, m.teamA ? "A" : "B", true);
      }
    }

    // schedule
    const start = parseStartTimeToDate(sport.startTime);
    const slotMin = (sport.matchMinutes || 10) + (sport.turnoverMinutes || 0);
    const courts = courtList(sport);
    const courtsCount = Math.max(1, courts.length);
    let k = 0;
    for (let r = 1; r <= rounds; r++) {
      for (let s = 0; s < roundSizes[r]; s++) {
        const m = findMatch(matches, r, s);
        if (m.isBye) {
          m.scheduledStart = null;
          m.court = null;
          continue;
        }
        const slotIdx = Math.floor(k / courtsCount);
        m.scheduledStart = new Date(start.getTime() + slotIdx * slotMin * 60000).toISOString();
        m.court = courts[k % courtsCount] || courts[0] || "A";
        k++;
      }
    }
    assignMatchNumbers({ matches });

    return { id, sportName: sport.name, gender, settings: sport, matches, format: "tournament" };
  }

  // ── CSV Export ──────────────────────────────────────────────
  if (el("btnExportCSV")) {
    el("btnExportCSV").onclick = () => {
      if (!currentEvent) return alert("イベントを選択してください");
      exportEventToCSV(currentEvent);
    };
  }

  function exportEventToCSV(event) {
    let csv = "\uFEFF"; // BOM for Excel UTF-8 support
    csv += `"${event.sportName} ${event.gender === 'M' ? '男子' : '女子'} 結果"\n\n`;

    if (event.format === "league") {
      // League Format CSV Export
      csv += "順位,チーム,勝点,得失,得,失,勝,分,負\n";
      const teams = new Set();
      const results = {};
      event.matches.forEach(m => {
        if (m.teamA) teams.add(m.teamA);
        if (m.teamB) teams.add(m.teamB);
      });
      const teamArray = Array.from(teams).sort();
      teamArray.forEach(t => results[t] = { pts: 0, gd: 0, gf: 0, ga: 0, w: 0, d: 0, l: 0 });

      event.matches.forEach(m => addLeagueResult(results, m));

      const sortedTeams = [...teamArray].sort((a, b) => {
        if (results[b].pts !== results[a].pts) return results[b].pts - results[a].pts;
        if (results[b].gd !== results[a].gd) return results[b].gd - results[a].gd;
        return results[b].gf - results[a].gf;
      });

      sortedTeams.forEach((t, i) => {
        const r = results[t];
        csv += `${i + 1},"${t}",${r.pts},${r.gd},${r.gf},${r.ga},${r.w},${r.d},${r.l}\n`;
      });
      csv += "\n試合結果 (League)\nラウンド,試合,チームA,スコアA,スコアB,チームB,勝者\n";
      event.matches.forEach(m => {
        csv += `${m.round},${m.slot + 1},"${m.teamA || ''}",${m.scoreA ?? ''},${m.scoreB ?? ''},"${m.teamB || ''}","${m.winner === 'A' ? m.teamA : m.winner === 'B' ? m.teamB : m.winner || ''}"\n`;
      });
    } else {
      // Tournament Format CSV Export
      csv += "ラウンド,試合,チームA,スコアA,スコアB,チームB,勝者\n";
      const exportMatches = (matchesArr, label) => {
        if (!matchesArr || matchesArr.length === 0) return;
        if (label) csv += `\n${label}\n`;
        const sorted = [...matchesArr].sort((a, b) => a.round - b.round || a.slot - b.slot);
        sorted.forEach(m => {
          if (m.isBye && !m.teamB) return; // Skip pure placeholder BYEs
          csv += `${m.round},${m.slot + 1},"${m.teamA || ''}",${m.scoreA ?? ''},${m.scoreB ?? ''},"${m.teamB || ''}","${m.winner === 'A' ? (m.teamA || '') : m.winner === 'B' ? (m.teamB || '') : m.winner || ''}"\n`;
        });
      };
      exportMatches(event.matches, null);
      exportMatches(event.loserMatches, "敗者復活戦 / 裏トーナメント");
    }

    // Download blob
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `results_${event.sportName}_${event.gender}.csv`;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // ── Events list ──────────────────────────────────────────────
  // ── コート（全競技）: 先生は全体の様子、体育委員は担当コートを選んでそのまま入力 ──
  const COURT_KEY = "cm_court";
  const getCourtSel = () => { try { return localStorage.getItem(COURT_KEY) || ""; } catch { return ""; } };
  const setCourtSel = (v) => { try { if (v) localStorage.setItem(COURT_KEY, v); else localStorage.removeItem(COURT_KEY); } catch {} };
  function openMatchIn(evId, key) {
    const ev = state.events.find(e => e.id === evId); if (!ev) return;
    currentEvent = ev; selectedMatchKey = key;
    const m = findMatchByKey([...ev.matches, ...(ev.loserMatches || [])], key);
    if (m && !(m.teamA && m.teamB) && m.state !== "final") return toast("対戦相手がまだ決まっていません", "info", 1800);
    openResultModal(key);
  }
  function quickIn(evId, key, w) { const ev = state.events.find(e => e.id === evId); if (!ev) return; currentEvent = ev; selectedMatchKey = key; quickLeague(key, w); }
  // 2日制: いま見る日（今日の日付で自動。チップで変えられる）
  function hubDay() {
    const days = state.tournament.days; if (!days?.length) return null;
    // 先生が「見せる日」を決めていれば、先生・体育委員・生徒の画面すべてがその日になる
    const sd = Number(state.tournament.showDay); if (sd && days.some(d => d.n === sd)) return sd;
    const today = new Date(); const ymd = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const past = days.filter(d => d.date <= ymd); return (past[past.length - 1] || days[0]).n;
  }
  // 雨天の切り替え（その日の天気で使う種目だけを出す）
  const isActiveEv = (ev) => !window.CMCore?.isActive || window.CMCore.isActive(ev, state);
  const hasRainPlan = () => state.events.some(e => e.rain);
  function setWeather(day, w) {
    const cur = window.CMCore.weatherOf(state, day);
    if (cur === w) return;
    const msg = w === "rain" ? `${day}日目を「雨天の予定」にします。\nサッカー → 男女混合ドッジボール（武道場）、バレー → 卓球（卓球場）に切り替わり、生徒・体育委員の画面にも反映されます。よろしいですか？`
      : `${day}日目を「晴れの予定」に戻します。生徒・体育委員の画面にも反映されます。よろしいですか？`;
    if (!confirm(msg)) return;
    state.tournament.weather = Object.assign({}, state.tournament.weather || {}, { ["d" + day]: w });
    state.tournament.weatherTs = Date.now();
    saveState(); renderEvents();
    toast(w === "rain" ? `☔ ${day}日目は雨天の予定に切り替えました` : `☀ ${day}日目は晴れの予定に戻しました`, "success", 4000);
  }
  function allCourts() {
    const g = new Map(), day = hubDay();
    state.events.forEach(ev => { if (day && ev.day && ev.day !== day) return; if (!isActiveEv(ev)) return; [...ev.matches, ...(ev.loserMatches || [])].forEach(m => {
      if (m.isBye || !m.court) return;
      const k = window.CMCore.venueKey(ev) + "|" + m.court;
      if (!g.has(k)) g.set(k, { key: k, sport: (ev.sportName || "").replace(/(上位|下位)$/, ""), court: m.court, list: [] });
      g.get(k).list.push({ ev, m });
    }); });
    const ord = (a, b) => (a.m.scheduledStart || "").localeCompare(b.m.scheduledStart || "") || ((+a.m.matchNum || 0) - (+b.m.matchNum || 0));
    g.forEach(v => v.list.sort(ord));
    return [...g.values()];
  }
  function renderCourtHub() {
    const hub0 = el("courtHub"); if (!hub0) return;
    // 描き直す前の状態を覚える（ほかの端末の結果が届いても、打ちかけの点数が消えないように）
    const keep = { vals: {}, open: new Set(), focus: null };
    hub0.querySelectorAll("input.qsA, input.qsB, input.fxA, input.fxB").forEach(i => {
      const row = i.closest("[data-key]"); if (!row) return; const id = row.dataset.ev + "|" + row.dataset.key + "|" + i.className;
      if (i.value !== i.defaultValue) keep.vals[id] = i.value;
      if (document.activeElement === i) keep.focus = id;
    });
    hub0.querySelectorAll("details.chDone[open]").forEach(d => { const c = d.closest(".chCourt"); keep.open.add(c ? [...hub0.querySelectorAll(".chCourt")].indexOf(c) : 0); });
    renderCourtHubInner();
    const hub1 = el("courtHub");
    hub1.querySelectorAll("details.chDone").forEach(d => { const c = d.closest(".chCourt"); if (keep.open.has(c ? [...hub1.querySelectorAll(".chCourt")].indexOf(c) : 0)) d.open = true; });
    hub1.querySelectorAll("input.qsA, input.qsB, input.fxA, input.fxB").forEach(i => {
      const row = i.closest("[data-key]"); if (!row) return; const id = row.dataset.ev + "|" + row.dataset.key + "|" + i.className;
      if (id in keep.vals) i.value = keep.vals[id];
      if (keep.focus === id) { try { i.focus(); } catch {} }
    });
  }
  function renderCourtHubInner() {
    const hub = el("courtHub"); if (!hub) return;
    if (!state.events.length || (!isInput() && !document.body.classList.contains("dayMode"))) { hub.innerHTML = ""; return; }
    const courts = allCourts().filter(c => !isInput() || !inputVenue || window.CMCore.venueOfCourt(c.court) === inputVenue);
    let sel = getCourtSel();
    if (isInput() && inputVenue && !sel && courts.length === 1) { sel = courts[0].key; setCourtSel(sel); } if (sel && !courts.some(c => c.key === sel)) { sel = ""; setCourtSel(""); }
    const nm = (t) => escapeHtml(formatTeamName(t) || t || "未定");
    const nmS = (m, sd) => { const t = sd === "A" ? m.teamA : m.teamB; return t ? nm(t) : `<span class="tbdName">${escapeHtml((sd === "A" ? m.qA : m.qB) || "未定")}</span>`; };
    const gl = (ev) => (ev.gender === "F" ? "女子" : ev.gender === "M" ? "男子" : "混合") + (ev.tier === "upper" ? "・上位" : ev.tier === "lower" ? "・下位" : "") + (ev.group ? "" : "");
    const days = state.tournament.days, curDay = hubDay();
    const dayChips = days?.length ? `<div class="chChips dayChips">` + days.map(d => `<button class="chChip day${d.n === curDay ? " on" : ""}" data-day="${d.n}">${d.n}日目<small>${escapeHtml(d.date.slice(5).replace("-", "/"))}</small></button>`).join("") + `<small class="wxNote">見せる日（切り替えると全員の画面が変わります）</small></div>` : "";
    const wNow = curDay && hasRainPlan() ? window.CMCore.weatherOf(state, curDay) : null;
    const wxChips = !wNow ? "" : isInput() ? `<div class="chLead">${wNow === "rain" ? "☔ " + curDay + "日目は<b>雨天の予定</b>です" : "☀ " + curDay + "日目は晴れの予定です"}</div>`
      : `<div class="chChips wxChips"><button class="chChip wx${wNow === "sun" ? " on" : ""}" data-w="sun">☀ 晴れの予定</button><button class="chChip wx${wNow === "rain" ? " on" : ""}" data-w="rain">☔ 雨天の予定</button><small class="wxNote">${curDay}日目の天気（切り替えると全員の画面が変わります）</small></div>`;
    const chips = isInput() ? `<div class="chChips">` + courts.map(c => `<button class="chChip${sel === c.key ? " on" : ""}" data-k="${escapeHtml(c.key)}">${escapeHtml(c.court)}<small>${escapeHtml(c.sport)}</small></button>`).join("") + `</div>`
      : sel ? `<div class="chChips"><button class="chChip backAll" data-k="">← 全部のコートにもどる</button></div>` : "";
    // 管理: 今日の設定（ラベルつきの3行）
    const pr = false;
    const setRow = (lbl, ctl, note) => `<div class="tsRow"><div class="tsLbl">${lbl}</div><div class="tsCtl">${ctl}</div>${note ? `<div class="tsNote">${note}</div>` : ""}</div>`;
    const tsOpen = !matchMedia("(max-width:600px)").matches || window.__tsOpen;
    const tsSum = `${curDay ? curDay + "日目" : ""}${wNow ? " ・ " + (wNow === "rain" ? "☔ 雨天" : "☀ 晴れ") : ""}`;
    const settingsCard = isInput() ? "" : !tsOpen ? `<section class="daySec ts tsMini${pr ? " pr" : ""}"><button class="tsOpenBtn">① 今日の設定　<b>${tsSum}</b><i>変える ▾</i></button></section>` : `<section class="daySec ts${pr ? " pr" : ""}"><h3>① 今日の設定 <small>変えると、生徒・体育委員・モニターの画面もすぐ変わります</small></h3>`
      + (days?.length ? setRow("見せる日", days.map(d => `<button class="chChip day${d.n === curDay ? " on" : ""}" data-day="${d.n}">${d.n}日目<small>${escapeHtml(d.date.slice(5).replace("-", "/"))}</small></button>`).join(""), "") : "")
      + (wNow ? setRow("天気", `<button class="chChip wx${wNow === "sun" ? " on" : ""}" data-w="sun">☀ 晴れ</button><button class="chChip wx${wNow === "rain" ? " on" : ""}" data-w="rain">☔ 雨天</button>`, wNow === "rain" ? "雨天の種目（卓球・ドッジ）で動いています" : "") : "")
      + `</section>`;
    if (isInput() && el("inputSteps")) {
      el("inputSteps").innerHTML = [[courts.some(c => c.list.some(o => o.ev.format === "league")) ? "試合が終わったら、<b>点数を入れて「確定」</b>を押す" : "試合が終わったら、そのコートの<b>勝ったクラス</b>を押す", 1], ["点数も入れるときは「点数・招集…」を押す", 2], ["まちがえたら「ここまでの結果」の行を押して訂正", 3]]
        .map(([t, n]) => `<li class="${n === 1 ? "now" : ""}"><i>${n}</i><div>${t}</div></li>`).join("");
    }
    let body = "";
    if (isInput() && inputVenue && !courts.length) body = `<div class="chLead">今日は <b>${escapeHtml(inputVenue)}</b> の試合はありません。<br>（晴れ／雨天の予定で、使う会場が変わります。先生に確認してください）</div>`;
    else if (!sel) {
      if (isInput()) body = `<div class="chLead">👆 上のボタンから<b>自分のコート</b>を押してください。</div>`;
      else body = `<div class="chTiles">` + courts.map(c => {
        const open = c.list.filter(o => o.m.state !== "final");
        const now = open.find(o => o.m.state === "playing") || open.find(o => o.m.state === "calling");
        const nx = open.find(o => o !== now);
        // 遅れ: いちばん前の未終了の試合の予定時刻を、いまの時刻（練習中は仮の時刻）がどれだけ過ぎたか
        const head = open[0], late = head?.m.scheduledStart ? Math.round((practiceNow() - new Date(head.m.scheduledStart).getTime()) / 60000) : 0;
        const lateTag = late >= 5 && late < 300 ? `<span class="chLate${late >= 15 ? " bad" : ""}">⏱ ${late}分おくれ</span>` : "";
        const row = (o, kind) => !o ? "" : `<button class="chT ${kind}" data-ev="${escapeHtml(o.ev.id)}" data-key="${matchKey(o.m)}"><span class="chTl">${kind === "playing" ? "🔴 試合中" : kind === "calling" ? "📢 招集中" : "次"} <small>${gl(o.ev)} 第${o.m.matchNum || "?"}試合 ${escapeHtml(fmtTime(o.m.scheduledStart) || "")}</small></span><b>${nmS(o.m, "A")} <i>vs</i> ${nmS(o.m, "B")}</b></button>`;
        return `<div class="chTile"><div class="chTh" role="button" tabindex="0" data-k="${escapeHtml(c.key)}" title="このコートの試合を入力する"><b>${escapeHtml(c.court)}</b><small>${escapeHtml(c.sport)}・残り${open.length}試合</small>${lateTag}</div>${now ? row(now, now.m.state) : `<div class="chIdle">${open.length ? "空き" : "✅ 終了"}</div>`}${row(nx, "next")}</div>`;
      }).join("") + `</div>`;
    } else body = courtSection(courts.find(x => x.key === sel));
    // 1つのコートぶんの表示: いまの試合（勝ちボタン）→ 次の試合 → ここまでの結果（押すと訂正）
    function miniLeague(ev, g, cur) {
      const gms = ev.matches.filter(x => !x.isBye && x.group === g);
      const teams = []; gms.forEach(x => [x.teamA, x.teamB].forEach(t => { if (t && !teams.includes(t)) teams.push(t); }));
      teams.sort((a, b) => a.localeCompare(b, "ja", { numeric: true }));
      const st = {}; window.CMCore.standings(ev, g).forEach(r => st[r.team] = r);
      const started = Object.values(st).some(r => r.played > 0);
      const find = (a, b) => gms.find(x => (x.teamA === a && x.teamB === b) || (x.teamA === b && x.teamB === a));
      let h = `<div class="mlWrap"><div class="mlTtl">${gl(ev)} リーグ${g}<small>オレンジのマスが、いま入れる試合です</small></div><table class="mlT"><thead><tr><th></th>${teams.map(t => `<th class="${cur && (t === cur.teamA || t === cur.teamB) ? "cur" : ""}">${nm(t)}</th>`).join("")}<th class="s">勝点</th><th class="s">順位</th></tr></thead><tbody>`;
      teams.forEach(a => {
        h += `<tr><th class="${cur && (a === cur.teamA || a === cur.teamB) ? "cur" : ""}">${nm(a)}</th>`;
        teams.forEach(b => {
          if (a === b) { h += `<td class="self">＼</td>`; return; }
          const x = find(a, b); if (!x) { h += `<td></td>`; return; }
          if (x === cur) { h += `<td class="now">いま</td>`; return; }
          if (x.state !== "final") { h += `<td class="yet">${x.matchNum ? "第" + x.matchNum : ""}</td>`; return; }
          const home = x.teamA === a, my = home ? x.scoreA : x.scoreB, op = home ? x.scoreB : x.scoreA, has = my != null && my !== "" && op != null && op !== "";
          const res = x.draw ? "d" : x.winner ? ((x.winner === "A") === home ? "w" : "l") : "d";
          h += `<td class="${res}">${res === "w" ? "○" : res === "l" ? "×" : "△"}${has ? `<small>${my}-${op}</small>` : ""}</td>`;
        });
        const r = st[a] || {};
        h += `<td class="s">${r.pts ?? 0}</td><td class="s">${started ? r.rank : "-"}</td></tr>`;
      });
      return h + `</tbody></table></div>`;
    }
    function courtSection(c) {
      let body = "";
      const open = c.list.filter(o => o.m.state !== "final"), done = c.list.filter(o => o.m.state === "final").reverse();
      body = `<div class="chQueueHead"><b>${escapeHtml(c.court)}</b> ${escapeHtml(c.sport)} <span>残り ${open.length} 試合</span></div>`;
      const histPos = body.length;
      if (!open.length) body += `<div class="chIdle">🎉 このコートの試合はすべて終わりました</div>`;
      body += open.slice(0, isInput() ? 2 : 8).map((o, i) => {
        if (isInput() && i === 1) return `<div class="chNextLine">次: ${nmS(o.m, "A")} vs ${nmS(o.m, "B")} <span class="mono">${escapeHtml(fmtTime(o.m.scheduledStart) || "")}</span></div>`;
        const m = o.m, ready = !!(m.teamA && m.teamB), lg = o.ev.format === "league";
        const st = m.state === "playing" ? `<span class="chSt playing">試合中</span>` : m.state === "calling" ? `<span class="chSt calling">招集中</span>` : i === 0 ? `<span class="chSt next">次</span>` : "";
        const refs = refsOfAdmin(m, o.ev);
        // 体育委員: いま入れる試合のリーグ表を上に出し、どのマスを入れているかを色で示す
        const tbl = isInput() && i === 0 && lg && m.group ? miniLeague(o.ev, m.group, m) : "";
        return tbl + `<div class="chQ ${m.state}${i === 0 ? " first" : ""}" data-ev="${escapeHtml(o.ev.id)}" data-key="${matchKey(m)}">
          <div class="chQm">${st}<b>${gl(o.ev)}${m.group ? ` リーグ${m.group}` : ""}${m.isLoserMatch ? " 敗者戦" : ""} 第${m.matchNum || "?"}試合</b> <span class="mono">${escapeHtml(fmtTime(m.scheduledStart) || "")}</span>${refs.length ? ` <span class="chRef">🟨 得点係 ${refs.map(r => escapeHtml(formatTeamName(r) || r)).join("・")}</span>` : ""}</div>
          ${ready && lg ? `<div class="chQs"><label><span>${nm(m.teamA)}</span><input type="number" inputmode="numeric" min="0" class="qsA" placeholder="点"></label><i>−</i><label><input type="number" inputmode="numeric" min="0" class="qsB" placeholder="点"><span>${nm(m.teamB)}</span></label><button class="qsOk">確定</button><button class="lgMore ghost" data-w="S">招集・その他</button></div>`
          : ready ? `<div class="chQb${lg ? " lg" : ""}"><button class="lgWin" data-w="A">${nm(m.teamA)}<small>の勝ち</small></button>${lg && drawOK() ? `<button class="lgDraw" data-w="D">引き分け</button>` : ""}<button class="lgWin" data-w="B">${nm(m.teamB)}<small>の勝ち</small></button><button class="lgMore ghost" data-w="S">点数・招集…</button></div>`
            : `<div class="chWait">${nmS(m, "A")} vs ${nmS(m, "B")}（相手が決まるのを待っています）</div>`}
        </div>`;
      }).join("");
      if (open.length > 8 && !isInput()) body += `<div class="small chMoreNote">ほか ${open.length - 8} 試合</div>`;
      const doneRow = (o) => {
        const m = o.m, w = m.draw ? "引き分け" : `${nm(m.winner === "A" ? m.teamA : m.teamB)} の勝ち`, sc = m.scoreA != null && m.scoreA !== "" ? ` ${m.scoreA}-${m.scoreB}` : "";
        // 体育委員・リーグ: その場で点数を直せる行
        if (o.ev.format === "league") {
          const v = (x) => x != null && x !== "" ? escapeHtml(String(x)) : "";
          return `<div class="chFix" data-ev="${escapeHtml(o.ev.id)}" data-key="${matchKey(m)}"><div class="chFixH">${gl(o.ev)} 第${m.matchNum || "?"}試合　<b>${w}</b></div>`
            + `<div class="chFixB"><span>${nm(m.teamA)}</span><input type="number" inputmode="numeric" min="0" class="fxA" value="${v(m.scoreA)}" placeholder="点"><i>−</i><input type="number" inputmode="numeric" min="0" class="fxB" value="${v(m.scoreB)}" placeholder="点"><span>${nm(m.teamB)}</span><button class="fxOk">直す</button></div></div>`;
        }
        return `<button class="chDoneRow" data-ev="${escapeHtml(o.ev.id)}" data-key="${matchKey(m)}">${gl(o.ev)} 第${m.matchNum || "?"}試合　${nm(m.teamA)} vs ${nm(m.teamB)}　→ <b>${w}${sc}</b>　<span>訂正</span></button>`;
      };
      // 先生: 入力済みの試合（結果入り・直せる）を時間順で、これからの試合の上に
      if (!isInput() && done.length) body = body.slice(0, histPos) + `<div class="chHist adm"><div class="chHistH">入力済み（${done.length}） <small>点数を書きかえて「直す」で訂正できます</small></div>` + [...done].reverse().map(doneRow).join("") + `</div>` + body.slice(histPos);
      if (isInput()) {
        // 体育委員: ここまでの結果を最初から見せる（新しい順）。行を押すと訂正できる
        body += `<div class="chHist"><div class="chHistH">ここまでの結果（${done.length}）<small>まちがえたら行を押して訂正</small></div>`
          + (done.length ? `<details class="chDone"><summary>ここまでの結果・点数を直す ▾　直前: ${(() => { const m = done[0].m; return m.draw ? "引き分け" : nm(m.winner === "A" ? m.teamA : m.teamB) + " の勝ち"; })()}</summary>` + done.map(doneRow).join("") + `</details>`
            : `<div class="chHistNone">まだ結果はありません</div>`) + `</div>`;
      }
      return body;
    }
    // 体育委員の画面: コートを選ばせず、担当会場のコートを全部ならべて出す（勝手に選ぶ画面へ戻らない）
    if (isInput() && courts.length) body = courts.map(c => `<section class="chCourt">${courtSection(c)}</section>`).join("");
    if (isInput()) { hub.innerHTML = (isPractice() ? `<div class="practiceBar">🧪 入力練習中 — ここで入れた結果は練習です${state.tournament.practiceClock ? `（仮の時刻 ${jstHM(practiceNow())}）` : ""}</div>` : "") + body; }
    else hub.innerHTML = settingsCard + lotCardHTML() + `<section class="daySec"><h3>② コートの様子 <small>${sel ? "勝ったクラスを押すと結果が入ります" : "コートの名前を押すと、そのコートの試合を入力できます"}</small></h3>` + chips + body + `</section>`;
    if (false) hub.innerHTML = runSwitchHTML() + `<div class="chHead">🏟 <b>${isInput() ? (inputVenue ? `担当: ${escapeHtml(inputVenue)}` : "担当コート") : "いまのコート"}</b>${isInput() && inputVenue ? `<small class="chLock">🔒 ${escapeHtml(inputVenue)}の試合だけ入力できます</small>` : ""}</div>` + chips + body;
    bindRunSwitch(hub);
    hub.querySelector(".tsOpenBtn")?.addEventListener("click", () => { window.__tsOpen = true; renderCourtHub(); });
    hub.querySelectorAll(".lotRow").forEach(b => b.onclick = () => { const n = lotNeeds()[+b.dataset.i]; if (n) openLotDlg(n); });
    hub.querySelectorAll(".chTh[data-k]").forEach(b => b.onclick = () => { setCourtSel(b.dataset.k); renderCourtHub(); hub.scrollIntoView({ block: "start" }); });
    const rcs = hub.querySelector("#runClockSet"); if (rcs) rcs.onclick = () => { const v = hub.querySelector("#runClockIn").value; if (!/^\d\d:\d\d$/.test(v)) return; setRun("practice", v); toast(`仮の時刻を ${v} にしました。ここから時計が進みます`, "success", 3000); };
    hub.querySelectorAll(".chChip:not(.day):not(.wx):not(.run)").forEach(b => b.onclick = () => { setCourtSel(b.dataset.k); renderCourtHub(); });
    hub.querySelectorAll(".chChip.wx").forEach(b => b.onclick = () => setWeather(curDay, b.dataset.w));
    hub.querySelectorAll(".chChip.day").forEach(b => b.onclick = () => {
      const n = Number(b.dataset.day); if (n === hubDay() && Number(state.tournament.showDay) === n) return;
      state.tournament.showDay = n; state.tournament.showDayTs = Date.now();
      setCourtSel(""); saveState(); renderEvents();
      toast(`${n}日目に切り替えました。生徒・体育委員・モニターの画面も${n}日目になります`, "success", 4000);
    });
    hub.querySelectorAll(".chT, .chDoneRow").forEach(b => b.onclick = () => openMatchIn(b.dataset.ev, b.dataset.key));
    hub.querySelectorAll(".chFix .fxOk").forEach(b => b.onclick = () => {
      const q = b.closest(".chFix"), a = q.querySelector(".fxA").value.trim(), c = q.querySelector(".fxB").value.trim();
      if (!/^\d+$/.test(a) || !/^\d+$/.test(c)) return toast("両方のクラスの点数を入れてください", "warn", 3000);
      const ev = state.events.find(e => e.id === q.dataset.ev); if (!ev) return;
      const m = findMatchByKey([...ev.matches, ...(ev.loserMatches || [])], q.dataset.key);
      if (m && String(m.scoreA) === a && String(m.scoreB) === c) return toast("点数は変わっていません", "info", 2000);
      const w = +a > +c ? "A" : +a < +c ? "B" : "D";
      if (w === "D" && !drawOK()) return toast("同点です。引き分けは入れられません（先生に相談してください）", "warn", 3500);
      if (!confirm(`第${m?.matchNum || "?"}試合の点数を ${a} − ${c} に直します。よろしいですか？`)) return;
      currentEvent = ev; selectedMatchKey = q.dataset.key; openResultModal(q.dataset.key);
      if (el("resultModal").classList.contains("hidden")) return;
      el("mScoreA").value = a; el("mScoreB").value = c; if (el("mScoreOpt")) el("mScoreOpt").open = true;
      modalFinalize(w);
    });
    hub.querySelectorAll(".chQ .qsOk").forEach(b => b.onclick = () => {
      const q = b.closest(".chQ"), a = q.querySelector(".qsA").value.trim(), c = q.querySelector(".qsB").value.trim();
      if (a === "" || c === "" || !/^\d+$/.test(a) || !/^\d+$/.test(c)) return toast("両方のクラスの点数を入れてください", "warn", 3000);
      const ev = state.events.find(e => e.id === q.dataset.ev); if (!ev) return;
      const w = +a > +c ? "A" : +a < +c ? "B" : "D";
      if (w === "D" && !drawOK()) return toast("同点です。引き分けは入れられません（先生に相談してください）", "warn", 3500);
      currentEvent = ev; selectedMatchKey = q.dataset.key; openResultModal(q.dataset.key);
      if (el("resultModal").classList.contains("hidden")) return;
      el("mScoreA").value = a; el("mScoreB").value = c; if (el("mScoreOpt")) el("mScoreOpt").open = true;
      modalFinalize(w);
    });
    hub.querySelectorAll(".chQ .qsA, .chQ .qsB").forEach(inp => inp.addEventListener("keydown", (e) => { if (e.key === "Enter") inp.closest(".chQ").querySelector(".qsOk").click(); }));
    hub.querySelectorAll(".chQ button:not(.qsOk)").forEach(b => b.onclick = () => {
      const q = b.closest(".chQ"), w = b.dataset.w;
      if (w === "S") openMatchIn(q.dataset.ev, q.dataset.key); else quickIn(q.dataset.ev, q.dataset.key, w);
    });
  }

  // ── 2日制の入力カード ──
  const KY_COLS = [].concat(...KY_SPORTS.map(sp => [["M", "男子"], ["F", "女子"]].map(([g, gl]) => ({ k: `${sp.key}-${g}`, label: `${sp.name}<br>${gl}` }))));
  function kyClasses() { return state.tournament.classes || []; }
  function renderKyGrid(nums) {
    const t = el("kyGrid"); if (!t) return;
    const cls = kyClasses();
    t.innerHTML = `<thead><tr><th>クラス</th>${KY_COLS.map(c => `<th>${c.label}</th>`).join("")}</tr></thead><tbody>`
      + cls.map(c => `<tr><th>${escapeHtml(c)}</th>${KY_COLS.map(col => `<td><input type="number" min="1" max="24" inputmode="numeric" data-k="${col.k}" data-c="${escapeHtml(c)}" value="${nums?.[col.k]?.[c] ?? ""}" /></td>`).join("")}</tr>`).join("") + `</tbody>`;
    t.querySelectorAll("input").forEach(i => i.addEventListener("input", kyValidate));
    kyValidate();
  }
  function kyRead() {
    const nums = {}; KY_COLS.forEach(c => nums[c.k] = {});
    el("kyGrid")?.querySelectorAll("input").forEach(i => { if (i.value) nums[i.dataset.k][i.dataset.c] = Number(i.value); });
    return nums;
  }
  function kyValidate() {
    const nums = kyRead(), n = kyClasses().length, probs = [];
    if (n !== 24) probs.push(`クラスが${n}件です（24クラスが必要）`);
    el("kyGrid")?.querySelectorAll("input").forEach(i => i.classList.remove("bad"));
    KY_COLS.forEach(c => {
      const seen = {};
      Object.entries(nums[c.k]).forEach(([cls, v]) => { (seen[v] = seen[v] || []).push(cls); });
      const dup = Object.values(seen).filter(a => a.length > 1);
      const missing = Object.keys(nums[c.k]).length;
      dup.forEach(a => a.forEach(cls => el("kyGrid").querySelector(`input[data-k="${c.k}"][data-c="${CSS.escape(cls)}"]`)?.classList.add("bad")));
      if (dup.length) probs.push(`${c.label.replace("<br>", "")}: 番号が重なっています`);
      else if (missing < 24) probs.push(`${c.label.replace("<br>", "")}: あと${24 - missing}クラス`);
      if (Object.values(nums[c.k]).some(v => v < 1 || v > 24)) probs.push(`${c.label.replace("<br>", "")}: 番号は1〜24`);
    });
    const ck = el("kyCheck"); if (ck) { ck.textContent = probs.length ? "⚠ " + probs.slice(0, 3).join(" ／ ") + (probs.length > 3 ? " …" : "") : "✅ 入力OK"; ck.classList.toggle("ok", !probs.length); }
    if (el("kyBuild")) el("kyBuild").disabled = probs.length > 0;
    return probs;
  }
  function initKyCard() {
    if (!el("kyCard") || el("kyCard").dataset.ready) return;
    el("kyCard").dataset.ready = "1";
    const y = new Date().getFullYear();
    el("kyD1").value = state.tournament.days?.[0]?.date || `${y}-12-21`;
    el("kyD2").value = state.tournament.days?.[1]?.date || `${y}-12-22`;
    renderKyGrid(state.tournament.kyNums || null);
    el("kySample").onclick = () => {
      // 見本は「1年1組」の形。クラス名の書き方がちがっても（1-1 など）学年と組の数字で合わせる
      const dig = (c) => { const m = /^(\d+)\D+(\d+)/.exec(c); return m ? m[1] + "-" + m[2] : c; };
      const nums = {}; let hit = 0;
      Object.entries(KY_SAMPLE).forEach(([k, tbl]) => { const by = {}; Object.entries(tbl).forEach(([c, n]) => by[dig(c)] = n); nums[k] = {}; kyClasses().forEach(c => { if (by[dig(c)] != null) { nums[k][c] = by[dig(c)]; hit++; } }); });
      if (!hit) return toast("見本は3学年×8クラス用です。②クラスで 3学年・8クラスにしてから押してください", "warn", 5000);
      renderKyGrid(nums);
    };
    el("kyLottery").onclick = () => {
      if (!confirm("各種目の番号を抽選で入れ直します。よろしいですか？")) return;
      const nums = {}; KY_COLS.forEach(c => { const p = shuffle(Array.from({ length: 24 }, (_, i) => i + 1)); nums[c.k] = {}; kyClasses().forEach((cls, i) => nums[c.k][cls] = p[i]); });
      renderKyGrid(nums);
    };
    el("kyBuild").onclick = () => {
      if (kyValidate().length) return;
      if (state.events.length && !confirm("いまの種目・結果をすべて消して、2日制で作り直します。よろしいですか？")) return;
      const cfg = { d1: el("kyD1").value, d2: el("kyD2").value, start: el("kyStart").value || "09:10",
        d1Min: Number(el("kyD1Min").value) || 4, d1Gap: Number(el("kyD1Gap").value) || 0,
        d2Min: Number(el("kyD2Min").value) || 5, d2Gap: Number(el("kyD2Gap").value) || 0, nums: kyRead() };
      if (!cfg.d1 || !cfg.d2) return toast("日付を入れてください", "warn");
      pushUndoState?.();
      state.events = buildTwoDay(cfg);
      state.tournament.mode = "twoday";
      state.tournament.kyNums = cfg.nums;
      state.tournament.days = [{ n: 1, date: cfg.d1 }, { n: 2, date: cfg.d2 }];
      state.tournament.date = cfg.d1;
      state.tournament.structTs = Date.now();
      saveState(); renderEvents();
      const sunny = state.events.filter(e => e.rain !== "rain");
      toast(`1日目 ${sunny.filter(e => e.day === 1).length}種目（各36試合）・2日目 ${sunny.filter(e => e.day === 2).length}トーナメントを作りました（雨天用の卓球・ドッジボールも作成済み）`, "success", 5000);
    };
  }

  function renderEvents() {
    initKyCard();
    renderCourtHub();
    const area = el("eventsArea");
    const hint = el("eventsHint");
    if (!area) return;
    area.innerHTML = "";
    if (!state.events.length) {
      area.innerHTML = `
        <div class="emptyState">
          <div class="emptyIcon">⚡</div>
          <div class="emptyTitle">トーナメントツリーがまだありません</div>
          <div class="emptyDesc">上の① ② ③ を入力して「⚡ トーナメントツリーを作成」を押してください</div>
        </div>`;
      if (hint) hint.textContent = "";
      return;
    }
    hint.textContent = "";
    const dm = document.body.classList.contains("dayMode"), hd = hubDay();
    const docs = state.events.filter(isActiveEv).filter(e => !dm || !hd || !e.day || e.day === hd);   // 競技を入力した順（男子→女子→混合）。その日の天気で使わない種目は出さない
    const hidden = state.events.length - docs.length;
    if (hidden) hint.textContent = `${hidden}種目は${state.events.some(e => e.rain === "rain" && !isActiveEv(e)) ? "雨天用" : "晴れ用"}のため表示していません（上の「☀ 晴れの予定／☔ 雨天の予定」で切り替え）`;
    for (const e of docs) {
      const card = document.createElement("div");
      card.className = "eventCard";
      const gLabel = e.gender === "M" ? "男子" : (e.gender === "F" ? "女子" : "混合");
      const gClass = e.gender === "M" ? "male" : (e.gender === "F" ? "female" : "mixed");

      // 進行状況を計算
      const allM = e.loserMatches ? [...(e.matches || []), ...e.loserMatches] : (e.matches || []);
      const realM = allM.filter(m => !m.isBye);
      const totalM = realM.length;
      const doneM = realM.filter(m => m.state === 'final' && (m.winner || m.draw)).length;   // 引き分けも「終わった試合」に数える
      const pct = totalM > 0 ? Math.round((doneM / totalM) * 100) : 0;
      const statusBadge = totalM === 0 ? '' :
        pct === 100 ? '<span class="eventStatusBadge complete">🏆 完了</span>' :
        doneM > 0 ? `<span class="eventStatusBadge inprogress">${pct}%</span>` :
        '<span class="eventStatusBadge pending">未開始</span>';
      const progressBar = totalM > 0 ? `<div class="eventProgress"><div class="bar${pct === 100 ? ' done' : ''}" style="width:${pct}%"></div></div>` : '';

      card.innerHTML = `
        <div class="evName">${escapeHtml(e.sportName)} <span class="genderBadge ${gClass}">${gLabel}</span>${statusBadge}</div>
        <div class="evId">${doneM}/${totalM} 試合</div>
        ${progressBar}
        <div class="eventCardActions">
          <button class="btnView primary">開く</button>
          <button class="btnSettings ghost" title="設定">⚙</button>
          <button class="btnDelete ghost danger" title="削除">🗑</button>
        </div>
      `;
      card.querySelector(".btnView").onclick = () => openEvent(e.id);
      card.querySelector(".btnSettings").onclick = () => openEventSettings(e.id);
      card.querySelector(".btnDelete").onclick = () => deleteEvent(e.id);
      area.appendChild(card);
    }
    statusBar.textContent = `status: ready / events=${state.events.length}`;
    renderDashboard();
  }
  const renderHome = renderEvents;

  // イベント削除
  function deleteEvent(eventId) {
    if (!confirm("本当にこのイベントを削除しますか？\n（スコアやデータは完全に消去されます）")) return;
    state.events = state.events.filter(e => e.id !== eventId);
    saveState();
    renderEvents();
  }

  // イベント個別設定モーダル
  let editingEventId = null;
  function openEventSettings(eventId) {
    const ev = state.events.find(e => e.id === eventId);
    if (!ev) return;
    editingEventId = eventId;
    el("esTitle").textContent = `${ev.sportName} ${ev.gender === "M" ? "男子" : "女子"}`;
    el("esName").value = ev.sportName || "";
    el("esMatchMin").value = ev.settings?.matchMinutes || 10;
    el("esIntervalMin").value = ev.settings?.turnoverMinutes || 2;
    el("esCourts").value = ev.settings?.courts || "A,B";
    el("esStartTime").value = ev.settings?.startTime || "09:00";
    el("eventSettingsModal").classList.remove("hidden");
  }

  if (el("esClose")) el("esClose").onclick = () => {
    el("eventSettingsModal").classList.add("hidden");
    editingEventId = null;
  };
  if (el("esSave")) el("esSave").onclick = () => {
    if (!editingEventId) return;
    const ev = state.events.find(e => e.id === editingEventId);
    if (!ev) return;

    ev.sportName = el("esName").value.trim() || ev.sportName;
    if (!ev.settings) ev.settings = {};
    ev.settings.matchMinutes = Number(el("esMatchMin").value) || 10;
    ev.settings.turnoverMinutes = Number(el("esIntervalMin").value) || 2;
    ev.settings.courts = el("esCourts").value.trim() || "A,B";
    ev.settings.startTime = el("esStartTime").value || "09:00";

    recalcMatchTimes(ev);
    saveState();
    el("eventSettingsModal").classList.add("hidden");
    editingEventId = null;
    renderEvents();
    if (currentEvent && currentEvent.id === ev.id) {
      renderEventDetail(currentEvent.id);
      updateOngoingMatches();
    }
  };

  // ── Event detail ─────────────────────────────────────────────
  el("roundSel").onchange = () => renderMatchButtons();

  // ── 組み合わせ編集モーダル (ドラッグ＆ドロップ対応) ──────────────────────────────────
  let editingLoserMatchups = false;

  // ── 1回戦の組み合わせ編集 ───────────────────────────────────
  // 操作: クラスをタップ → 入れ替え先（別のクラス／空き枠／出場しない欄）をタップ。
  //       パソコンではドラッグ＆ドロップでも同じことができる。
  function openEditMatchupsModal(isLoser) {
    if (!currentEvent) return;
    const targetMatches = isLoser ? currentEvent.loserMatches : currentEvent.matches;
    if (!targetMatches) return;

    editingLoserMatchups = isLoser;
    const r1matches = targetMatches.filter(m => m.round === 1).sort((a, b) => a.slot - b.slot);
    const emList = el("emList");
    const emPool = el("emPool");
    if (!emList || !emPool) return;
    emList.innerHTML = "";
    emPool.innerHTML = "";

    // 参加クラス（設定クラス＋1回戦に出ているクラス）
    const allClasses = new Set(isLoser ? [] : (state.tournament.classes || []));
    const placedTeams = new Set();
    r1matches.forEach(m => {
      [m.teamA, m.teamB].forEach(t => { if (t) { allClasses.add(t); placedTeams.add(t); } });
    });
    const poolTeams = Array.from(allClasses).filter(c => !placedTeams.has(c)).sort();

    let selected = null;   // タップで選んでいるクラスの要素
    let dragged = null;    // ドラッグ中の要素
    // 抽選順モード: クラスを全部外し、引いた順にタップすると第1試合の上の枠から順に入る
    let fillMode = false, fillSlots = [];
    const nextFillSlot = () => fillSlots.find(sl => !sl.querySelector(".dd-item")) || null;
    const markNextFill = () => {
      emList.querySelectorAll(".dd-slot.nextFill").forEach(x => x.classList.remove("nextFill"));
      const n = fillMode ? nextFillSlot() : null;
      if (n) { n.classList.add("nextFill"); n.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
      el("emFill").textContent = fillMode ? "✔ 抽選順モードを終わる" : "🎫 抽選の結果を順番に入れる";
      el("emFill").classList.toggle("on", fillMode);
      document.querySelector(".emPoolLbl").innerHTML = fillMode
        ? `🎫 まだ入れていないクラス <span>（引いた順にタップ）</span>`
        : `📥 出場しないクラス <span>（ここに置いたクラスは試合に出ません）</span>`;
    };
    const fillTap = (chip) => {
      if (chip.parentNode === emPool) { const n = nextFillSlot(); if (!n) return toast("空いている枠がありません", "info", 1500); n.appendChild(chip); }
      else emPool.appendChild(chip);                          // 入れたクラスをタップ → 外す
      refreshSlots(); markNextFill(); setGuide();
      if (!emPool.querySelector(".dd-item")) { fillMode = false; markNextFill(); setGuide(); toast("全クラスを入れました。「この組み合わせで決定」を押してください", "success", 3000); }
    };
    const guide = el("emGuide");

    const setGuide = () => {
      if (!guide) return;
      guide.classList.toggle("active", !!selected || fillMode);
      if (fillMode) { const left = emPool.querySelectorAll(".dd-item").length;
        guide.innerHTML = `<b>🎫 抽選順モード</b> → 抽選で引いた順に、上のクラスを<b>タップ</b>（青い枠に入ります。あと ${left} クラス）　<span>まちがえたら、入れたクラスをタップで外せます</span>`; return; }
      guide.innerHTML = selected
        ? `<b>「${escapeHtml(formatTeamName(selected.dataset.team))}」を選択中</b> → 入れ替えたいクラス、または空き枠をタップ（もう一度タップで解除）`
        : `① 動かしたいクラスを<b>タップ</b> → ② 入れ替え先をタップ　<span>（パソコンはドラッグでもOK）</span>`;
    };
    const select = (chip) => {
      if (selected) selected.classList.remove("sel");
      selected = chip;
      if (chip) chip.classList.add("sel");
      setGuide();
    };

    // chip を zone（試合の枠 or 出場しない欄）へ。枠にクラスがいれば入れ替える
    const moveTo = (chip, zone) => {
      if (!chip || !zone || chip.parentNode === zone) return;
      const from = chip.parentNode;
      if (zone.classList.contains("dd-slot")) {
        const existing = zone.querySelector(".dd-item");
        if (existing) from.appendChild(existing);
      }
      zone.appendChild(chip);
      refreshSlots();
    };

    const makeTeamItem = (teamName) => {
      if (!teamName) return null;
      const d = document.createElement("div");
      d.className = "dd-item emChip";
      d.draggable = true;
      d.dataset.team = teamName;
      d.textContent = formatTeamName(teamName);
      d.onclick = (e) => {
        e.stopPropagation();
        if (fillMode) return fillTap(d);
        if (!selected) return select(d);
        if (selected === d) return select(null);
        // 選択中のクラスと入れ替え
        const a = selected, aParent = a.parentNode, bParent = d.parentNode;
        if (aParent.classList.contains("dd-slot") || bParent.classList.contains("dd-slot")) {
          const marker = document.createElement("span");
          aParent.replaceChild(marker, a);
          bParent.replaceChild(a, d);
          marker.replaceWith(d);
          refreshSlots();
        }
        select(null);
      };
      d.ondragstart = (e) => { dragged = d; select(null); e.dataTransfer.setData("text/plain", teamName); setTimeout(() => d.classList.add("dragging"), 0); };
      d.ondragend = () => { dragged = null; d.classList.remove("dragging"); };
      return d;
    };

    const setupZone = (zone) => {
      zone.onclick = () => { if (selected) { moveTo(selected, zone); select(null); } };
      zone.ondragover = (e) => { e.preventDefault(); zone.classList.add("over"); };
      zone.ondragleave = () => zone.classList.remove("over");
      zone.ondrop = (e) => { e.preventDefault(); zone.classList.remove("over"); if (dragged) moveTo(dragged, zone); };
    };

    setupZone(emPool);
    poolTeams.forEach(t => emPool.appendChild(makeTeamItem(t)));

    // 空き枠の表示更新と集計
    const refreshSlots = () => {
      let bye = 0, empty2 = 0, playing = 0;
      emList.querySelectorAll(".emMatch").forEach(card => {
        const slots = card.querySelectorAll(".dd-slot");
        const n = [...slots].filter(sl => sl.querySelector(".dd-item")).length;
        slots.forEach(sl => sl.classList.toggle("empty", !sl.querySelector(".dd-item")));
        card.classList.toggle("bye", n === 1);
        card.classList.toggle("none", n === 0);
        if (n === 2) playing++; else if (n === 1) bye++; else empty2++;
      });
      const pooled = emPool.querySelectorAll(".dd-item").length;
      emPool.classList.toggle("empty", pooled === 0);
      const st = el("emStats");
      if (st) st.innerHTML = `試合 <b>${playing}</b>・不戦勝 <b>${bye}</b>` + (pooled ? `・出場しない <b>${pooled}</b>` : "")
        + (empty2 ? `　<span class="warn">⚠ 両方空きの枠が${empty2}つ</span>` : "");
    };

    const emShuffle = el("emShuffle");
    if (emShuffle) emShuffle.onclick = () => {
      select(null);
      const slots = [...emList.querySelectorAll(".dd-slot")].filter(sl => sl.querySelector(".dd-item"));
      const chips = slots.map(sl => sl.querySelector(".dd-item"));
      for (let i = chips.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [chips[i], chips[j]] = [chips[j], chips[i]]; }
      slots.forEach((sl, i) => sl.appendChild(chips[i]));
      refreshSlots();
      toast("クラスを再抽選しました（まだ保存されていません）", "info", 2000);
    };
    if (el("emReset")) el("emReset").onclick = () => openEditMatchupsModal(isLoser);
    el("emFill").onclick = () => {
      select(null);
      if (fillMode) { fillMode = false; markNextFill(); setGuide(); return; }
      // いまクラスが入っている枠だけを使う（不戦勝の位置は変えない）
      fillSlots = [...emList.querySelectorAll(".dd-slot")].filter(sl => sl.querySelector(".dd-item"));
      fillSlots.forEach(sl => emPool.appendChild(sl.querySelector(".dd-item")));
      [...emPool.querySelectorAll(".dd-item")].sort((a, b) => a.dataset.team.localeCompare(b.dataset.team, "ja", { numeric: true })).forEach(c => emPool.appendChild(c));
      fillMode = true; refreshSlots(); markNextFill(); setGuide();
    };

    // 試合カード（第n試合 時刻 コート）
    r1matches.forEach(m => {
      const card = document.createElement("div");
      card.className = "emMatch";
      const head = document.createElement("div");
      head.className = "emMatchHead";
      const t = fmtTime(m.scheduledStart);
      head.innerHTML = m.matchNum
        ? `<b>第${m.matchNum}試合</b>${t ? `<span class="t">${t}</span>` : ""}${m.court ? `<span class="c">${escapeHtml(m.court)}コート</span>` : ""}`
        : `<b>${m.slot + 1}番目の枠</b><span class="t">シード枠</span>`;
      if (m.state === "final" && !m.isBye) head.innerHTML += `<span class="done">結果あり</span>`;
      card.appendChild(head);
      ["A", "B"].forEach(side => {
        const slot = document.createElement("div");
        slot.className = "dd-slot emSlot";
        slot.dataset.key = `em${side}_${m.slot}`;
        const team = side === "A" ? m.teamA : m.teamB;
        slot.dataset.wasEmpty = team ? "" : "true";
        setupZone(slot);
        const item = makeTeamItem(team);
        if (item) slot.appendChild(item);
        card.appendChild(slot);
        if (side === "A") { const vs = document.createElement("div"); vs.className = "emVs"; vs.textContent = "vs"; card.appendChild(vs); }
      });
      emList.appendChild(card);
    });

    select(null);
    refreshSlots();
    markNextFill();
    el("emTitle").textContent = `${currentEvent.sportName} ${currentEvent.gender === "M" ? "男子" : currentEvent.gender === "F" ? "女子" : "混合"}${isLoser ? "（裏トーナメント）" : ""}`;
    el("editMatchupsModal").classList.remove("hidden");
  }

  if (el("btnEditMatchups")) el("btnEditMatchups").onclick = () => openEditMatchupsModal(false);
  // 審判の自動割り当て（同じ競技の全種目＝同じコートを使う男女まとめて）
  function paintRefAutoBtn() { const b = el("btnRefAuto"); if (b && currentEvent) b.textContent = currentEvent.refAuto ? "🟨 審判: 自動 ON" : "🟨 審判: 自動 OFF"; }
  if (el("btnRefAuto")) el("btnRefAuto").onclick = () => {
    if (!currentEvent) return;
    const on = !currentEvent.refAuto;
    if (!confirm(on ? `「${currentEvent.sportName}」の審判を、そのコートで1つ前の試合に負けたクラスにします。\n（試合ごとに結果入力画面から別のクラスにも変えられます）` : `「${currentEvent.sportName}」の審判の自動割り当てをやめますか？（手で入れた審判はそのまま）`)) return;
    pushUndoState();
    state.events.forEach(e => { if (e.sportName === currentEvent.sportName) { if (on) e.refAuto = true; else delete e.refAuto; } });
    (state.tournament.sports || []).forEach(sp => { if (sp.name === currentEvent.sportName) sp.refAuto = on; });   // ③競技の設定にも反映
    saveState(); renderEventDetail(currentEvent.id);
    toast(on ? "審判を自動で割り当てました（生徒の画面に出ます）" : "審判の自動割り当てをやめました", "success", 2500);
  };
  if (el("btnEditLoserMatchups")) el("btnEditLoserMatchups").onclick = () => openEditMatchupsModal(true);

  const closeMatchups = () => el("editMatchupsModal").classList.add("hidden");
  if (el("emClose")) el("emClose").onclick = closeMatchups;
  if (el("emCancel")) el("emCancel").onclick = closeMatchups;

  if (el("emSave")) el("emSave").onclick = () => {
    if (!currentEvent) return;
    const targetMatches = editingLoserMatchups ? currentEvent.loserMatches : currentEvent.matches;
    if (!targetMatches) return;
    const r1matches = targetMatches.filter(m => m.round === 1);
    const played = r1matches.filter(m => m.state === "final" && !m.isBye).length;
    if (played && !confirm(`1回戦の結果（${played}試合分）が取り消され、組み合わせが作り直されます。よろしいですか？`)) return;
    pushUndoState();

    r1matches.forEach(m => {
      const getTeam = (key) => {
        const slot = el("emList").querySelector(`.dd-slot[data-key='${key}']`);
        if (!slot) return null;
        const item = slot.querySelector(".dd-item");
        return item ? item.dataset.team : null;
      };

      const teamA = getTeam(`emA_${m.slot}`);
      const teamB = getTeam(`emB_${m.slot}`);

      m.teamA = teamA;
      m.teamB = teamB;

      // 勝敗や状態を手動編集でリセット（一回戦のみ）
      m.scoreA = null;
      m.scoreB = null;
      m.winner = null;
      m.state = "pending";
      m.isBye = false;
    });

    // BYE auto advance R1 の再適用
    for (let i = 0; i < r1matches.length; i++) {
      const m = r1matches[i];
      if ((m.teamA && !m.teamB) || (!m.teamA && m.teamB)) {
        m.isBye = true;
        finalizeMatchLocal(targetMatches, m, m.teamA ? "A" : "B", true); // BUG-02修正: targetMatchesを使う
      } else if (!m.teamA && !m.teamB) {
        // 両方空きの場合は、親をクリア（勝者なし）
        if (m.nextMatchKey) {
          const p = findMatchByKey(targetMatches, m.nextMatchKey);
          if (m.nextSlot === "A") p.teamA = null;
          else p.teamB = null;
          p.winner = null;
          p.state = "pending";
        }
      } else {
        // 通常の試合になった場合、親の設定をクリア
        if (m.nextMatchKey) {
          const p = findMatchByKey(targetMatches, m.nextMatchKey);
          if (m.nextSlot === "A") p.teamA = null;
          else p.teamB = null;
          p.winner = null;
          p.state = "pending";
        }
      }
    }

    saveState();

    // シード変更に伴い、試合順（第〇試合）と時刻を全自動で最適化する
    if (currentEvent) {
      if (typeof window.reassignMatchesAndTimes === "function") {
        window.reassignMatchesAndTimes(currentEvent); // 既存機能があれば呼び出す
      } else {
        if (editingLoserMatchups) {
          recalcLoserMatchTimes(currentEvent);
        } else {
          resetMatchTimesLocal(currentEvent);
        }
        assignMatchNumbers(currentEvent);
      }
    }

    // 裏トーナメントがすでに存在する場合、シード構成変更に合わせて連動して再構築する（メイントーナメントツリー編集時のみ）
    if (!editingLoserMatchups && state.tournament.loserUiEnabled && currentEvent.loserMatches && currentEvent.loserMatches.length > 0) {
      const lR1 = currentEvent.matches.filter(m => m.round === 1);
      const losers = [];
      for (const m of lR1) {
        if (m.isBye) continue; // BYEによる初戦敗退チームは存在しない
        // (まだ試合が始まっていなくても、枠として確保する)
        losers.push(`__L|R1-${m.slot}__`);
      }

      const bSize = bracketSize(losers.length);
      const rounds = bracketRounds(bSize);
      const roundSizes = [];
      for (let r = 1; r <= rounds; r++) roundSizes[r] = bSize / Math.pow(2, r);

      const lMatches = [];
      for (let r = 1; r <= rounds; r++) {
        const count = roundSizes[r];
        for (let s = 0; s < count; s++) {
          const nextS = r < rounds ? Math.floor(s / 2) : null;
          const nextSlot = r < rounds ? (s % 2 === 0 ? "A" : "B") : null;
          lMatches.push({
            isLoserMatch: true, round: r, slot: s,
            teamA: null, teamB: null, scoreA: null, scoreB: null,
            winner: null, state: "pending", court: null, scheduledStart: null,
            nextMatchKey: r < rounds ? `L${r + 1}-${nextS}` : null,
            nextSlot: r < rounds ? nextSlot : null
          });
        }
      }

      // シードを分散させて割り当て
      const slots = buildBracketSeeds(bSize, [], shuffle(losers));
      for (let i = 0; i < roundSizes[1]; i++) {
        const m = lMatches.find(x => x.round === 1 && x.slot === i);
        if (m) {
          m.teamA = slots[i * 2] || null;
          m.teamB = slots[i * 2 + 1] || null;
        }
      }

      currentEvent.loserMatches = lMatches;
      saveState();
    } // end loser bracket update

    const lus = el("loserUiSection");
    if (lus) lus.style.display = "block";

    el("editMatchupsModal").classList.add("hidden");
    renderEventDetail(currentEvent.id);
    updateOngoingMatches();
    toast("組み合わせを決定しました（時刻・試合番号も更新）", "success");
  };

  if (el("btnOpenLoserModal")) el("btnOpenLoserModal").onclick = () => {
    if (!currentEvent || !currentEvent.matches) return;
    const r1 = currentEvent.matches.filter(m => m.round === 1 && !m.isBye);
    if (r1.length < 1) return alert("裏トーナメントを生成するには、1回戦の実試合が1試合以上必要です。");

    // Set default values in modal
    el("lsTeamCountSel").value = "auto";
    el("lsMatchMin").value = currentEvent.loserSettings?.matchMinutes ?? currentEvent.settings?.matchMinutes ?? 10;
    el("lsIntervalMin").value = currentEvent.loserSettings?.turnoverMinutes ?? currentEvent.settings?.turnoverMinutes ?? 2;
    el("lsCourts").value = currentEvent.loserSettings?.courts ?? currentEvent.settings?.courts ?? "A,B";
    el("lsStartTime").value = currentEvent.loserSettings?.startTime ?? "13:00";

    // ── シード試合リストを描画 ──────────────────────────────────────
    // シード = isBye=true の R1 試合（不戦勝）または R2以降でbyeから来た試合
    // 「シード初戦」= R2以降の試合のうち、片方の親がBYE試合（シードで登場）のもの
    const allM = currentEvent.matches;
    const seedList = el("lsSeedLoserList");
    seedList.innerHTML = "";

    // 保存済みの裏送り設定を読み込む
    const savedSeedLoser = new Set(currentEvent.loserSettings?.seedLoserMatchKeys || []);

    // シード試合を探す: R2以降で、「片方の親(feeder)がBYEマッチ」な試合
    const seedMatches = allM.filter(m => {
      if (m.round < 2 || m.isBye) return false;
      const key = matchKey(m);
      const feeders = allM.filter(f => f.nextMatchKey === key);
      return feeders.some(f => f.isBye);
    });

    if (seedMatches.length === 0) {
      seedList.innerHTML = '<span class="small" style="color:var(--subtle); padding:4px;">シード試合が見つかりません。トーナメントツリーにBYE（不戦勝）がある場合に表示されます。</span>';
    } else {
      seedMatches.forEach(m => {
        const key = matchKey(m);
        // シードチーム（BYEから来る側）を特定
        const feeders = allM.filter(f => f.nextMatchKey === key);
        const byeFeeder = feeders.find(f => f.isBye);
        const seedTeam = byeFeeder ? (byeFeeder.winner === "A" ? byeFeeder.teamA : byeFeeder.teamB) : null;
        const seedSlot = byeFeeder?.nextSlot || "?";
        const opponentSlot = seedSlot === "A" ? "B" : "A";
        const opponent = m[`team${opponentSlot}`];

        const roundLabel = m.round === currentEvent.matches.reduce((mx, x) => Math.max(mx, x.round), 0)
          ? "決勝" : m.round === currentEvent.matches.reduce((mx, x) => Math.max(mx, x.round), 0) - 1
          ? "準決勝" : `${m.round}回戦`;

        const chip = document.createElement("label");
        chip.className = "loserSeedChip"; chip.style.borderColor = savedSeedLoser.has(key) ? "#7c3aed" : "#e9d5ff";
        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.value = key;
        cb.checked = savedSeedLoser.has(key);
        cb.className = "loserSeedCb";
        cb.onchange = () => {
          chip.style.borderColor = cb.checked ? "#7c3aed" : "#e9d5ff";
        };

        const numLabel = m.matchNum ? `第${m.matchNum}試合` : `${roundLabel}`;
        const teamLabel = seedTeam
          ? `${formatTeamName(seedTeam) || 'シード'} の負けを裏へ`
          : `${roundLabel} (${key}) の負けを裏へ`;

        chip.appendChild(cb);
        chip.appendChild(document.createTextNode(numLabel + " — " + teamLabel));
        seedList.appendChild(chip);
      });
    }

    el("loserSetupModal").classList.remove("hidden");
  };

  if (el("lsClose")) el("lsClose").onclick = () => el("loserSetupModal").classList.add("hidden");
  if (el("lsClose2")) el("lsClose2").onclick = () => el("loserSetupModal").classList.add("hidden");

  if (el("btnExecGenerateLoser")) el("btnExecGenerateLoser").onclick = () => {
    if (!currentEvent || !currentEvent.matches) return;

    // 大会の初戦配置（ラウンド1またはシードからの登場）から全参加チームを抽出する
    // これにより、Nチーム参加の大会でN/2規模の裏トーナメントを正しく生成する
    const allTeams = new Set();
    currentEvent.matches.forEach(m => {
      if (!m.isBye) {
        if (m.teamA) allTeams.add(m.teamA);
        else allTeams.add(`__L|R${m.round}-${m.slot}__A`);

        if (m.teamB) allTeams.add(m.teamB);
        else allTeams.add(`__L|R${m.round}-${m.slot}__B`);
      }
    });

    const r1 = currentEvent.matches.filter(m => m.round === 1);
    const realR1 = r1.filter(m => !m.isBye);
    if (realR1.length < 1) {
      alert("裏トーナメントを生成するには、1回戦の実試合が1試合以上必要です。");
      return;
    }

    const getShortDesc = (m) => `${formatTeamName(m.teamA) || '?'}v${formatTeamName(m.teamB) || '?'}`;

    const losers = [];
    for (const m of realR1) {
      const desc = getShortDesc(m);
      if (m.state === "final" && m.winner) {
        losers.push(m.winner === "A" ? (m.teamB || `__L|R1-${m.slot}|${desc}__`) : (m.teamA || `__L|R1-${m.slot}|${desc}__`));
      } else {
        losers.push(`__L|R1-${m.slot}|${desc}__`);
      }
    }

    // ── シード初戦の敗者を裏に追加 ──────────────────────────────────
    // チェックされた試合キーを収集
    const seedLoserChecked = [];
    const seedCbs = el("lsSeedLoserList")?.querySelectorAll("input[type=checkbox]:checked");
    if (seedCbs) seedCbs.forEach(cb => seedLoserChecked.push(cb.value));

    for (const key of seedLoserChecked) {
      const m = currentEvent.matches.find(mm => matchKey(mm) === key);
      if (!m) continue;
      // 既にfinaleなら実際の敗者チームを追加、未決なら「第○試合の負け」プレースホルダーを追加
      if (m.state === "final" && m.winner) {
        const loserName = m.winner === "A" ? m.teamB : m.teamA;
        losers.push(loserName || `__L|${key}__`);
      } else {
        losers.push(`__L|${key}__`);
      }
    }

    const totalParicipants = currentEvent.settings?.classes?.length || (realR1.length * 2 + currentEvent.matches.filter(m => m.round === 2 && m.isBye).length);
    const activeTeamsCount = currentEvent.settings && currentEvent.settings.classes ? currentEvent.settings.classes.length : (losers.length * 2);

    let loserBracketTargetSize = Math.max(losers.length, Math.ceil(activeTeamsCount / 2));
    const selVal = el("lsTeamCountSel")?.value || "auto";
    if (selVal !== "auto") {
      loserBracketTargetSize = parseInt(selVal, 10);
    }

    const typeMsg = selVal === "auto" ? `全 ${activeTeamsCount} チーム中、半数の ${loserBracketTargetSize} チーム規模（自動設定）` : `指定された ${loserBracketTargetSize} チーム規模`;
    if (!confirm(`${typeMsg}で裏トーナメントを生成しますか？\n(既に裏トーナメントがある場合は再生成・上書きされます)`)) return;

    const bSize = bracketSize(loserBracketTargetSize);
    const rounds = bracketRounds(bSize);
    const roundSizes = [];
    for (let r = 1; r <= rounds; r++) roundSizes[r] = bSize / Math.pow(2, r);

    const lMatches = [];
    for (let r = 1; r <= rounds; r++) {
      const count = roundSizes[r];
      for (let s = 0; s < count; s++) {
        const nextS = r < rounds ? Math.floor(s / 2) : null;
        const nextSlot = r < rounds ? (s % 2 === 0 ? "A" : "B") : null;
        lMatches.push({
          isLoserMatch: true,
          round: r, slot: s,
          teamA: null, teamB: null,
          scoreA: null, scoreB: null,
          winner: null, state: "pending",
          court: null, scheduledStart: null,
          nextMatchKey: r < rounds ? `L${r + 1}-${nextS}` : null,
          nextSlot: r < rounds ? nextSlot : null
        });
      }
    }

    const slots = buildBracketSeeds(bSize, [], shuffle(losers));
    for (let i = 0; i < roundSizes[1]; i++) {
      const m = lMatches.find(x => x.round === 1 && x.slot === i);
      m.teamA = slots[i * 2] || null;
      m.teamB = slots[i * 2 + 1] || null;
    }

    for (let i = 0; i < roundSizes[1]; i++) {
      const m = lMatches.find(x => x.round === 1 && x.slot === i);
      if ((m.teamA && !m.teamB) || (!m.teamA && m.teamB)) {
        m.isBye = true;
        finalizeMatchLocal(lMatches, m, m.teamA ? "A" : "B", true);
      }
    }

    currentEvent.loserMatches = lMatches;
    currentEvent.loserSettings = {
      matchMinutes: Number(el("lsMatchMin").value) || 10,
      turnoverMinutes: Number(el("lsIntervalMin").value) || 2,
      courts: el("lsCourts").value || "A,B",
      startTime: el("lsStartTime").value || "13:00",
      seedLoserMatchKeys: seedLoserChecked   // チェックされたシード試合キーを保存
    };

    recalcLoserMatchTimes(currentEvent);
    saveState();
    el("loserSetupModal").classList.add("hidden");
    renderEventDetail(currentEvent.id);
  };

  function recalcLoserMatchTimes(event) {
    if (!event || !event.loserMatches) return;
    const s = event.loserSettings || event.settings;
    if (!s) return;
    let startObj = parseStartTimeToDate(s.startTime || "09:00");
    const lastMainStartStr = event.matches.reduce((max, m) => m.scheduledStart > max ? m.scheduledStart : max, "0000");
    const slotMin = (Number(s.matchMinutes) || 10) + (Number(s.turnoverMinutes) || 0);

    // Default to main bracket's end if no loserSettings were initially set and main is done
    if (!event.loserSettings && lastMainStartStr !== "0000") {
      startObj = new Date(lastMainStartStr);
      startObj = new Date(startObj.getTime() + slotMin * 60000);
    }

    const courts = courtList(s);
    const courtsCount = Math.max(1, courts.length);
    let k = 0;
    const allRoundsL = [...new Set(event.loserMatches.map(m => m.round))].sort((a, b) => a - b);
    for (const r of allRoundsL) {
      const rMatches = event.loserMatches.filter(m => m.round === r).sort((a, b) => a.slot - b.slot);
      for (const m of rMatches) {
        // BUG-23修正: 裏トーナメントのBYE試合もスキップする
        if (m.isBye) {
          m.scheduledStart = null;
          m.court = null;
          continue;
        }
        const slotIdx = Math.floor(k / courtsCount);
        m.scheduledStart = new Date(startObj.getTime() + slotIdx * slotMin * 60000).toISOString();
        m.court = courts[k % courtsCount] || courts[0] || "A";
        k++;
      }
    }
    assignMatchNumbers(event);
  }

  // ── エキシビション追加 ──────────────────────────────────────────
  if (el("btnAddExhibition")) el("btnAddExhibition").onclick = () => {
    if (!currentEvent || !currentEvent.matches) return;
    const teamA = prompt("チームAの名前を入力してください（例：教員チーム）");
    if (!teamA) return;
    const teamB = prompt("チームBの名前を入力してください（例：生徒会チーム）");
    if (!teamB) return;

    pushUndoState();

    const maxSlot = Math.max(0, ...currentEvent.matches.map(m => m.slot));

    currentEvent.matches.push({
      round: 99, // Special round for exhibition
      slot: maxSlot + 1,
      isExhibition: true,
      teamA: teamA,
      teamB: teamB,
      scoreA: null,
      scoreB: null,
      winner: null,
      state: "pending",
      court: "A",
      scheduledStart: currentEvent.matches[0]?.scheduledStart || new Date().toISOString()
    });

    assignMatchNumbers(currentEvent);
    saveState();
    renderEventDetail(currentEvent.id);
  };

  // ── 3位決定戦 ──────────────────────────────────────────
  if (el("btnAddThirdPlace")) el("btnAddThirdPlace").onclick = () => {
    if (!currentEvent) return;
    window.generateThirdPlaceMatch(currentEvent);
  };

  // ── タイムテーブル・順序編集モーダル ──────────────────────────────────
  // ── 試合の順番・時刻・コートの編集 ─────────────────────────────
  // 並び（配列）を唯一の正として持ち、変更のたびに描き直す。
  //  - 並びは「時間枠」ごとにまとめて表示（同じ枠に入るコート数ぶんの試合）
  //  - 順番を変えると 時刻・第○試合 は 開始時刻/所要時間/コート数 から自動で振り直す
  //  - 結果入力済みの試合は動かせない（固定）
  let esState = null;
  function esCourtsOf(str) { return String(str || "").split(",").map(x => x.trim()).filter(Boolean); }
  function esHHMM(ms) { const d = new Date(ms); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); }

  function openEditSchedule() {
    if (!currentEvent || !currentEvent.matches) return;
    const allM = currentEvent.loserMatches ? [...currentEvent.matches, ...currentEvent.loserMatches] : currentEvent.matches;
    const real = allM.filter(m => !m.isBye && !m.isExhibition);
    const sorted = [...real].sort((a, b) => (a.scheduledStart || "~").localeCompare(b.scheduledStart || "~") || (a.court || "").localeCompare(b.court || "") || (a.matchNum || 0) - (b.matchNum || 0));
    const st = currentEvent.settings || {};
    esState = {
      all: allM,
      order: sorted.map(m => matchKey(m)),
      startTime: st.startTime || "09:00",
      matchMin: Number(st.matchMinutes) || 10,
      gapMin: Number(st.turnoverMinutes) || 0,
      courts: esCourtsOf(st.courts || "A"),
      manual: {},          // 手で時刻を変えた枠 {枠番号: "HH:MM"}
      orig: sorted.map(m => matchKey(m)).join("|"),
      sel: null,
      showDone: false,
    };
    if (!esState.courts.length) esState.courts = ["A"];
    el("esStart").value = esState.startTime;
    el("esMin").value = esState.matchMin;
    el("esGap").value = esState.gapMin;
    el("esCourts").value = esState.courts.join(",");
    el("eschedTitle").textContent = `${currentEvent.sportName} ${currentEvent.gender === "M" ? "男子" : currentEvent.gender === "F" ? "女子" : "混合"}`;
    renderEsList();
    el("editScheduleModal").classList.remove("hidden");
  }

  // 並び順から 各試合の 枠番号・時刻・コート を求める
  function esCompute() {
    const S = esState, n = S.courts.length;
    const [hh, mm] = S.startTime.split(":").map(Number);
    const base = new Date(); base.setHours(hh || 0, mm || 0, 0, 0);
    const slotMs = (S.matchMin + S.gapMin) * 60000;
    const info = {};
    let cursor = base.getTime();
    S.order.forEach((key, i) => {
      const slot = Math.floor(i / n);
      if (i % n === 0) {
        if (S.manual[slot]) { const [h2, m2] = S.manual[slot].split(":").map(Number); const d = new Date(base); d.setHours(h2, m2, 0, 0); cursor = d.getTime(); }
        else if (slot > 0) cursor = (S.slotTime[slot - 1] ?? cursor) + slotMs;
        S.slotTime[slot] = cursor;
      }
      info[key] = { idx: i, slot, num: i + 1, time: esHHMM(S.slotTime[slot]), court: S.courts[i % n] };
    });
    return info;
  }

  function renderEsList() {
    const S = esState; if (!S) return;
    S.slotTime = {};
    const info = esCompute();
    const byKey = {}; S.all.forEach(m => byKey[matchKey(m)] = m);
    const box = el("eschedList");
    const scroll = box.scrollTop;
    box.innerHTML = "";
    const league = currentEvent.format === "league";
    const mainRounds = Math.max(1, ...(currentEvent.matches || []).filter(m => !m.isThirdPlace && !m.isExhibition).map(m => m.round));
    const loserRounds = Math.max(1, ...(currentEvent.loserMatches || []).map(m => m.round));
    const rName = (m) => {
      if (league) return `リーグ`;
      if (m.isThirdPlace) return "3位決定戦";
      const R = m.isLoserMatch ? loserRounds : mainRounds, d = R - m.round;
      return (m.isLoserMatch ? "裏 " : "") + (d === 0 ? "決勝" : d === 1 ? "準決勝" : d === 2 ? "準々決勝" : `${m.round}回戦`);
    };
    const n = S.courts.length;
    const isFixed = (k) => { const q = byKey[k]; return q.state === "final" || q.state === "playing"; };
    // 全試合が終了済みの枠は畳む（動かす対象は「これからの試合」）
    const slotDone = {};
    S.order.forEach((k, i) => { const sl = info[k].slot; slotDone[sl] = (slotDone[sl] ?? true) && byKey[k].state === "final"; });
    const doneSlots = Object.keys(slotDone).filter(x => slotDone[x]).map(Number);
    let doneBox = null;
    if (doneSlots.length && !S.showDone) {
      doneBox = document.createElement("button");
      doneBox.className = "esDoneBar";
      doneBox.innerHTML = `✅ 終了した ${doneSlots.length} 枠（${doneSlots.reduce((a, sl) => a + S.order.filter(k => info[k].slot === sl).length, 0)}試合）は固定です <span>タップで表示</span>`;
      doneBox.onclick = () => { S.showDone = true; renderEsList(); };
      box.appendChild(doneBox);
    }
    let lastSlot = -1, slotBox = null;
    S.order.forEach((key, i) => {
      const m = byKey[key]; const f = info[key];
      if (!S.showDone && slotDone[f.slot]) return;
      if (f.slot !== lastSlot) {
        lastSlot = f.slot;
        slotBox = document.createElement("div");
        slotBox.className = "esSlot";
        const manual = S.manual[f.slot];
        slotBox.innerHTML = `<div class="esSlotHead"><span class="esSlotNo">${f.slot + 1}つ目の時間枠</span>`
          + `<input type="time" class="esSlotTime${manual ? " manual" : ""}" value="${f.time}" data-slot="${f.slot}" aria-label="${f.slot + 1}つ目の枠の開始時刻">`
          + (manual ? `<button class="esAutoSlot" data-slot="${f.slot}" title="自動の時刻に戻す">自動に戻す</button>` : `<span class="esAuto">自動</span>`)
          + `</div>`;
        box.appendChild(slotBox);
      }
      const fixed = m.state === "final" || m.state === "playing";
      const a = displayTeam(S.all, m, "A"), b = displayTeam(S.all, m, "B");
      const row = document.createElement("div");
      row.className = "esRow" + (fixed ? " fixed" : "") + (S.sel === key ? " sel" : "");
      row.dataset.matchKey = key;
      row.innerHTML = `
        <span class="esGrip" title="つかんでドラッグ">${fixed ? "🔒" : "⠿"}</span>
        <span class="esMeta"><span class="esNum">第${f.num}試合</span><span class="esCourt">${escapeHtml(f.court)}<small>コート</small></span><span class="esRound">${escapeHtml(rName(m))}${m.state === "final" ? ' <em class="done">終了</em>' : m.state === "playing" ? ' <em class="live">試合中</em>' : ""}</span></span>
        <span class="esVs"><b>${escapeHtml(a)}</b><i>vs</i><b>${escapeHtml(b)}</b></span>
        <span class="esBtns"><button class="esUp" aria-label="1つ前へ" ${i === 0 || fixed ? "disabled" : ""}>▲</button><button class="esDn" aria-label="1つ後へ" ${i === S.order.length - 1 || fixed ? "disabled" : ""}>▼</button></span>`;
      slotBox.appendChild(row);
    });
    box.scrollTop = scroll;
    // 集計・変更有無
    const changed = S.order.join("|") !== S.orig || Object.keys(S.manual).length > 0
      || S.startTime !== (currentEvent.settings?.startTime || "09:00") || S.courts.join(",") !== esCourtsOf(currentEvent.settings?.courts || "A").join(",")
      || S.matchMin !== (Number(currentEvent.settings?.matchMinutes) || 10) || S.gapMin !== (Number(currentEvent.settings?.turnoverMinutes) || 0);
    const last = S.order.length ? info[S.order[S.order.length - 1]] : null;
    el("esStats").innerHTML = `全 <b>${S.order.length}</b> 試合・<b>${last ? last.slot + 1 : 0}</b> 枠` + (last ? `・終了 <b>${esHHMM(S.slotTime[last.slot] + S.matchMin * 60000)}</b> 頃` : "")
      + (changed ? ` <span class="chg">● 変更あり</span>` : "");
    el("eschedSave").disabled = !changed;
    const sm = el("esSumm"); if (sm) sm.textContent = `${S.startTime}〜・${S.matchMin}分＋${S.gapMin}分・${S.courts.join("/")}コート`;
    bindEsRows();
  }

  function esMove(key, delta) {
    const S = esState, i = S.order.indexOf(key), j = i + delta;
    if (i < 0 || j < 0 || j >= S.order.length) return;
    const byKey = {}; S.all.forEach(m => byKey[matchKey(m)] = m);
    const other = byKey[S.order[j]];
    if (other && (other.state === "final" || other.state === "playing")) return; // 固定の試合は飛び越えない
    [S.order[i], S.order[j]] = [S.order[j], S.order[i]];
    S.sel = key;
    renderEsList();
    el("eschedList").querySelector(`[data-match-key="${key}"]`)?.scrollIntoView({ block: "nearest" });
  }
  function esMoveTo(key, toIdx) {
    const S = esState, i = S.order.indexOf(key);
    if (i < 0 || toIdx < 0 || toIdx >= S.order.length || toIdx === i) return;
    S.order.splice(i, 1); S.order.splice(toIdx, 0, key);
    S.sel = key; renderEsList();
  }

  function bindEsRows() {
    const box = el("eschedList");
    box.querySelectorAll(".esRow").forEach(row => {
      const key = row.dataset.matchKey;
      row.querySelector(".esUp").onclick = () => esMove(key, -1);
      row.querySelector(".esDn").onclick = () => esMove(key, 1);
      row.onclick = (e) => { if (e.target.closest("button") || row.classList.contains("fixed")) return; esState.sel = esState.sel === key ? null : key; renderEsList(); };
      // ── つかんで動かす（マウス・指どちらも。ポインタイベント）
      const grip = row.querySelector(".esGrip");
      if (row.classList.contains("fixed")) return;
      grip.style.touchAction = "none";
      grip.onpointerdown = (e) => {
        e.preventDefault();
        grip.setPointerCapture(e.pointerId);
        const rows = [...box.querySelectorAll(".esRow")];
        const startIdx = rows.indexOf(row);
        row.classList.add("dragging");
        let target = startIdx;
        const rects = rows.map(r => r.getBoundingClientRect());
        const move = (ev) => {
          const y = ev.clientY;
          // 自動スクロール
          const br = box.getBoundingClientRect();
          if (y < br.top + 40) box.scrollTop -= 14; else if (y > br.bottom - 40) box.scrollTop += 14;
          let t = rows.length - 1;
          const cur = rows.map(r => r.getBoundingClientRect());
          for (let k = 0; k < cur.length; k++) { if (y < cur[k].top + cur[k].height / 2) { t = k; break; } }
          rows.forEach(r => r.classList.remove("dropBefore", "dropAfter"));
          target = t;
          if (t !== startIdx) rows[t].classList.add(t < startIdx ? "dropBefore" : "dropAfter");
          row.style.transform = `translateY(${y - (rects[startIdx].top + rects[startIdx].height / 2)}px)`;
        };
        const up = () => {
          grip.removeEventListener("pointermove", move); grip.removeEventListener("pointerup", up); grip.removeEventListener("pointercancel", up);
          row.classList.remove("dragging"); row.style.transform = "";
          const byKey = {}; esState.all.forEach(m => byKey[matchKey(m)] = m);
          const tk = esState.order[target];
          if (target !== startIdx && !(byKey[tk] && (byKey[tk].state === "final" || byKey[tk].state === "playing"))) esMoveTo(key, target);
          else renderEsList();
        };
        grip.addEventListener("pointermove", move); grip.addEventListener("pointerup", up); grip.addEventListener("pointercancel", up);
      };
    });
    box.querySelectorAll(".esSlotTime").forEach(inp => {
      inp.onchange = () => {
        const slot = Number(inp.dataset.slot);
        if (inp.value) esState.manual[slot] = inp.value; else delete esState.manual[slot];
        renderEsList();
      };
    });
    box.querySelectorAll(".esAutoSlot").forEach(b => b.onclick = () => { delete esState.manual[Number(b.dataset.slot)]; renderEsList(); });
  }

  if (el("btnEditSchedule")) el("btnEditSchedule").onclick = openEditSchedule;
  const closeSchedule = () => { el("editScheduleModal").classList.add("hidden"); esState = null; };
  if (el("eschedClose")) el("eschedClose").onclick = closeSchedule;
  if (el("esCancel")) el("esCancel").onclick = closeSchedule;

  // 設定（開始・所要・コート）の変更
  const bindEsInput = (id, fn) => { const e = el(id); if (e) e.onchange = () => { if (!esState) return; fn(e); renderEsList(); }; };
  bindEsInput("esStart", e => { if (e.value) esState.startTime = e.value; });
  bindEsInput("esMin", e => { esState.matchMin = Math.max(1, Number(e.value) || esState.matchMin); e.value = esState.matchMin; });
  bindEsInput("esGap", e => { esState.gapMin = Math.max(0, Number(e.value) || 0); e.value = esState.gapMin; });
  bindEsInput("esCourts", e => { const c = esCourtsOf(e.value); esState.courts = c.length ? c : ["A"]; e.value = esState.courts.join(","); esState.manual = {}; });

  if (el("eschedAuto")) el("eschedAuto").onclick = () => {
    if (!esState) return;
    const st = currentEvent.settings || {};
    esState.manual = {};
    esState.startTime = st.startTime || "09:00"; esState.matchMin = Number(st.matchMinutes) || 10; esState.gapMin = Number(st.turnoverMinutes) || 0;
    esState.courts = esCourtsOf(st.courts || "A"); if (!esState.courts.length) esState.courts = ["A"];
    // 回戦順（1回戦→決勝、メイン→裏）に並べ直す
    const byKey = {}; esState.all.forEach(m => byKey[matchKey(m)] = m);
    esState.order.sort((x, y) => { const a = byKey[x], b = byKey[y]; return (a.isLoserMatch ? 1 : 0) - (b.isLoserMatch ? 1 : 0) || (a.isThirdPlace ? 1 : 0) - (b.isThirdPlace ? 1 : 0) || a.round - b.round || a.slot - b.slot; });
    el("esStart").value = esState.startTime; el("esMin").value = esState.matchMin; el("esGap").value = esState.gapMin; el("esCourts").value = esState.courts.join(",");
    renderEsList();
    toast("設定どおりの順番・時刻に戻しました（まだ決定していません）", "info", 2200);
  };

  // 決定: 並び・時刻・コートを試合に反映し、設定値も更新
  const eschedSave = el("eschedSave");
  if (eschedSave) eschedSave.onclick = () => {
    if (!currentEvent || !esState) return;
    pushUndoState();
    const S = esState;
    S.slotTime = {};
    const info = esCompute();
    const dStr = state.tournament.date || new Date().toISOString().slice(0, 10);
    const byKey = {}; S.all.forEach(m => byKey[matchKey(m)] = m);
    S.order.forEach(key => {
      const m = byKey[key], f = info[key];
      const [hh, mm] = f.time.split(":").map(Number);
      const d = new Date(dStr); d.setHours(hh, mm, 0, 0);
      m.scheduledStart = d.toISOString();
      m.court = f.court;
      m.matchNum = f.num;
    });
    currentEvent.settings = Object.assign({}, currentEvent.settings, {
      startTime: S.startTime, matchMinutes: S.matchMin, turnoverMinutes: S.gapMin, courts: S.courts.join(","),
    });
    saveState();
    closeSchedule();
    renderEventDetail(currentEvent.id);
    updateOngoingMatches();
    toast("順番と時刻を更新しました", "success");
  };

  function openEvent(eventId) {
    currentEvent = state.events.find(e => e.id === eventId) || null;
    if (!currentEvent) return alert("イベントが見つかりません。生成し直してください。");
    // BUG-06修正: イベント切り替え時にUndoスタックをクリア
    undoStack.length = 0;
    updateUndoUI();

    const idx = state.events.findIndex(e => e.id === eventId);
    const btnPrev = el("btnPrevEvent");
    const btnNext = el("btnNextEvent");
    if (btnPrev) {
      btnPrev.disabled = idx <= 0;
      btnPrev.onclick = () => openEvent(state.events[idx - 1].id);
    }
    if (btnNext) {
      btnNext.disabled = idx >= state.events.length - 1;
      btnNext.onclick = () => openEvent(state.events[idx + 1].id);
    }

    // ナビゲーションチップの描画
    const chipsBox = el("eventNavChips");
    if (chipsBox) {
      chipsBox.innerHTML = "";
      const docs = [...state.events];
      docs.forEach(e => {
        const btn = document.createElement("button");
        btn.textContent = `${e.sportName} ${e.gender === "M" ? "男子" : e.gender === "F" ? "女子" : "混合"}`;
        if (e.id === eventId) btn.classList.add("active");
        btn.onclick = () => openEvent(e.id);
        chipsBox.appendChild(btn);
      });
    }

    el("eventTitle").textContent = `${currentEvent.sportName} ${currentEvent.gender === "M" ? "男子" : "女子"}`;
    el("eventMeta").textContent = `${state.tournament.name} / ${state.tournament.date || ""} / ${state.tournament.place || ""}`;

    // クイック設定に現在値を反映
    if (el("qsMatchMin")) el("qsMatchMin").value = currentEvent.settings?.matchMinutes || 10;
    if (el("qsIntervalMin")) el("qsIntervalMin").value = currentEvent.settings?.turnoverMinutes || 2;

    setDebug("");
    selectedMatchKey = null;
    show("eventView");
    setEventPane("bracket");
    renderMatchButtons();
    bindUiPanel();
    bindResultModal();

  }

  function renderEventDetail(eventId) {
    currentEvent = state.events.find(e => e.id === eventId) || null;
    renderBracket();
    renderMatchButtons();
    renderDashboard();
    renderCourtBoard();
    paintRefAutoBtn();
  }

  // 表の向き（自動 → 横型 → 縦型）。生徒用画面の初期設定にも使われる
  // 表の向きは 横型 ⇔ 縦型 の2択（自動で入れ替えることはしない）
  const ORIENT_LABEL = { h: "横型", v: "縦型" };
  function syncOrientBtn() {
    const b = el("btnOrient");
    if (b) b.textContent = "↕ 表の向き: " + ORIENT_LABEL[state.tournament?.bracketOrient === "v" ? "v" : "h"] + "（切替）";
  }
  if (el("btnOrient")) el("btnOrient").onclick = () => {
    state.tournament.bracketOrient = state.tournament.bracketOrient === "v" ? "h" : "v";
    saveState(); syncOrientBtn();
    if (currentEvent) renderBracket();
    toast("表の向き: " + ORIENT_LABEL[state.tournament.bracketOrient], "info", 1500);
  };
  syncOrientBtn();

  // 「その他」メニュー: 項目を選んだら閉じる／メニューの外をクリックしても閉じる
  document.querySelectorAll(".bracketToolbar details").forEach(d => {
    d.querySelectorAll("button").forEach(b => b.addEventListener("click", () => { d.open = false; }));
  });
  document.addEventListener("click", (e) => {
    document.querySelectorAll(".bracketToolbar details[open]").forEach(d => { if (!d.contains(e.target)) d.open = false; });
  });

  // 画面サイズが変わったらトーナメントツリーを描き直す（両側型/片側型の自動切替のため）
  let _resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(_resizeTimer);
    _resizeTimer = setTimeout(() => {
      if (currentEvent && !el("eventView")?.classList.contains("hidden") && !el("bracket")?.classList.contains("hidden")) renderBracket();
    }, 200);
  });

  // BUG-05修正: ブラウザ外でマウスを離した場合にもD&D変数をリセット
  document.addEventListener("mouseup", () => { window.__draggedTeam = null; });


  // トーナメントツリーをコンテナ幅にぴったり収まるよう寸法を計算する。
  // teamCount: 参加チーム数 / opts.containerWidth: 実測した表示領域の幅 / opts.dir: "vertical"|"horizontal"
  function autoFitBracketUI(teamCount, opts = {}) {
    const dir = opts.dir || state.tournament?.bracketDir || "vertical";
    // トーナメントツリーサイズ（2のべき乗）から1回戦の試合数を求める
    const bSize = (typeof bracketSize === "function") ? bracketSize(Math.max(2, teamCount)) : 2 ** Math.ceil(Math.log2(Math.max(2, teamCount)));
    const r1count = Math.max(1, bSize / 2);         // 1回戦の枠数（縦型では横方向に並ぶ）
    const rounds = Math.max(1, Math.log2(bSize));   // ラウンド数

    // 実測できなければ一般的な表示幅で代用
    let W = Number(opts.containerWidth) || 0;
    if (!W || W < 200) W = Math.min(window.innerWidth - 80, 1100);

    const gapX = 8, midGap = 10;

    if (dir === "horizontal") {
      // 横型: 幅はラウンド数で決まる。1ラウンドあたりの枠幅を計算
      const perRound = W / rounds;
      let totalW = Math.round(perRound - 16);
      totalW = Math.max(90, Math.min(200, totalW));
      const fontSize = Math.max(10, Math.min(16, Math.round(totalW * 0.095)));
      const boxH = Math.max(22, Math.min(40, Math.round(fontSize * 2.1)));
      return {
        fontSize, totalW, boxH, gapX, midGap,
        roundGapY: totalW + 24,            // 横型ではX方向のラウンド間隔
        branchLen: Math.round(totalW * 0.28),
        showTime: teamCount <= 32, timeFontSize: Math.max(8, fontSize - 4), timeY: 0, liveZoom: 100,
        gapY1: 0, gapY2: 0, gapY3: 0, gapY4: 0, gapX1: 0, gapX2: 0, gapX3: 0, gapX4: 0,
      };
    }

    // 縦型（デフォルト）: 1回戦がいちばん横に広がる。その総幅を W に合わせる
    // 総幅 ≈ r1count * (totalW + gapX) + ラベル/余白。ラベル分の余白を見て 92% を目標にする
    let totalW = Math.floor((W * 0.92) / r1count) - gapX;
    totalW = Math.max(72, Math.min(200, totalW));   // 読める最小72px 〜 大きすぎ防止200px
    const fontSize = Math.max(9, Math.min(16, Math.round(totalW * 0.1)));
    const boxH = Math.max(20, Math.min(38, Math.round(fontSize * 2.2)));
    // ラウンド間隔は箱の高さに比例させて縦の伸びを抑える（チーム数が多いほど詰める）
    const roundGapY = Math.max(56, Math.min(120, Math.round(boxH * (teamCount > 16 ? 2.6 : 3.2))));

    return {
      fontSize, totalW, boxH, gapX, midGap,
      roundGapY,
      branchLen: Math.max(20, Math.round(roundGapY * 0.32)),
      showTime: true,
      timeFontSize: Math.max(8, fontSize - 4),
      timeY: 0, liveZoom: 100,
      gapY1: 0, gapY2: 0, gapY3: 0, gapY4: 0,
      gapX1: 0, gapX2: 0, gapX3: 0, gapX4: 0,
    };
  }

  function uiGet() { return (state.tournament.bracketUI = state.tournament.bracketUI || {}); }
  function loserUiGet() { return (state.tournament.loserBracketUI = state.tournament.loserBracketUI || {}); }

  function applyUiToPanel() {
    const ui = uiGet();
    const sv = (id, v) => { const e = el(id); if (e) e.value = String(v ?? ""); };
    const st = (id, v) => { const e = el(id); if (e) e.textContent = String(v ?? ""); };
    sv("uiFont", ui.fontSize ?? 13); sv("uiW", ui.totalW ?? 130); sv("uiH", ui.boxH ?? 38);
    sv("uiGapY", ui.roundGapY ?? 130);
    sv("uiGapY1", ui.gapY1 ?? 0); sv("uiGapY2", ui.gapY2 ?? 0); sv("uiGapY3", ui.gapY3 ?? 0); sv("uiGapY4", ui.gapY4 ?? 0);
    sv("uiGapX", ui.gapX ?? 8);
    sv("uiGapX1", ui.gapX1 ?? 0); sv("uiGapX2", ui.gapX2 ?? 0); sv("uiGapX3", ui.gapX3 ?? 0); sv("uiGapX4", ui.gapX4 ?? 0);
    sv("uiMidGap", ui.midGap ?? 12);
    sv("uiBranch", ui.branchLen ?? 36);
    sv("uiTimeFontSize", ui.timeFontSize ?? 9);
    sv("uiTimeY", ui.timeY ?? 0);

    st("uiFontV", ui.fontSize ?? 13); st("uiWV", ui.totalW ?? 130); st("uiHV", ui.boxH ?? 38);
    st("uiGapYV", ui.roundGapY ?? 130);
    st("uiGapY1V", ui.gapY1 ?? 0); st("uiGapY2V", ui.gapY2 ?? 0); st("uiGapY3V", ui.gapY3 ?? 0); st("uiGapY4V", ui.gapY4 ?? 0);
    st("uiGapXV", ui.gapX ?? 8);
    st("uiGapX1V", ui.gapX1 ?? 0); st("uiGapX2V", ui.gapX2 ?? 0); st("uiGapX3V", ui.gapX3 ?? 0); st("uiGapX4V", ui.gapX4 ?? 0);
    st("uiMidGapV", ui.midGap ?? 12);
    st("uiBranchV", ui.branchLen ?? 36);
    st("uiTimeFontSizeV", ui.timeFontSize ?? 9);
    st("uiTimeYV", ui.timeY ?? 0);
    const cb = el("uiShowTime"); if (cb) cb.checked = !!(ui.showTime !== false);

    // 裏トーナメント用
    const lui = loserUiGet();
    const lsv = (id, v) => { const e = el(id); if (e) e.value = String(v ?? ""); };
    const lst = (id, v) => { const e = el(id); if (e) e.textContent = String(v ?? ""); };
    lsv("luiFont", lui.fontSize ?? 13); lsv("luiW", lui.totalW ?? 130); lsv("luiH", lui.boxH ?? 38);
    lsv("luiGapY", lui.roundGapY ?? 130);
    lsv("luiGapY1", lui.gapY1 ?? 0); lsv("luiGapY2", lui.gapY2 ?? 0); lsv("luiGapY3", lui.gapY3 ?? 0); lsv("luiGapY4", lui.gapY4 ?? 0);
    lsv("luiGapX", lui.gapX ?? 8); lsv("luiMidGap", lui.midGap ?? 12);
    lsv("luiBranch", lui.branchLen ?? 36);
    lst("luiFontV", lui.fontSize ?? 13); lst("luiWV", lui.totalW ?? 130); lst("luiHV", lui.boxH ?? 38);
    lst("luiGapYV", lui.roundGapY ?? 130);
    lst("luiGapY1V", lui.gapY1 ?? 0); lst("luiGapY2V", lui.gapY2 ?? 0); lst("luiGapY3V", lui.gapY3 ?? 0); lst("luiGapY4V", lui.gapY4 ?? 0);
    lst("luiGapXV", lui.gapX ?? 8); lst("luiMidGapV", lui.midGap ?? 12);
    lst("luiBranchV", lui.branchLen ?? 36);
    const loserEn = el("loserUiEnabled"); if (loserEn) loserEn.checked = !!state.tournament.loserUiEnabled;
    const loserSliders = el("loserUiSliders"); if (loserSliders) loserSliders.style.opacity = state.tournament.loserUiEnabled ? "1" : "0.4";

    // 裏トーナメントセクションの表示制御
    const loserSec = el("loserUiSection");
    if (loserSec) loserSec.style.display = (currentEvent && currentEvent.loserMatches && currentEvent.loserMatches.length > 0) ? "" : "none";
  }

  function bindUiPanel() {
    const btn = el("btnUi"), close = el("btnUiClose"), panel = el("uiPanel");
    if (btn && panel) btn.onclick = () => { panel.classList.toggle("hidden"); applyUiToPanel(); };
    if (close && panel) close.onclick = () => panel.classList.add("hidden");

    const bind = (id, key) => {
      const e = el(id);
      if (!e) return;
      e.oninput = () => {
        uiGet()[key] = Number(e.value);
        uiGet()._userTuned = true; // 手動調整したので自動調整で上書きしない
        const dispEl = el(id + "V");
        if (dispEl) dispEl.textContent = String(Number(e.value));
        normalizeState(); saveState();
        if (currentEvent) renderEventDetail(currentEvent.id);
      };
    };
    bind("uiFont", "fontSize"); bind("uiW", "totalW"); bind("uiH", "boxH");
    bind("uiLiveZoom", "liveZoom");
    bind("uiGapY", "roundGapY");
    bind("uiGapY1", "gapY1"); bind("uiGapY2", "gapY2"); bind("uiGapY3", "gapY3"); bind("uiGapY4", "gapY4");
    bind("uiGapX", "gapX");
    bind("uiGapX1", "gapX1"); bind("uiGapX2", "gapX2"); bind("uiGapX3", "gapX3"); bind("uiGapX4", "gapX4");
    bind("uiMidGap", "midGap");
    bind("uiBranch", "branchLen");
    bind("uiTimeFontSize", "timeFontSize");
    bind("uiTimeY", "timeY");

    // 裏トーナメント用
    const bindL = (id, key) => {
      const e = el(id);
      if (!e) return;
      e.oninput = () => {
        loserUiGet()[key] = Number(e.value);
        const dispEl = el(id + "V");
        if (dispEl) dispEl.textContent = String(Number(e.value));
        normalizeState(); saveState();
        if (currentEvent) renderEventDetail(currentEvent.id);
      };
    };
    bindL("luiFont", "fontSize"); bindL("luiW", "totalW"); bindL("luiH", "boxH");
    bindL("luiGapY", "roundGapY");
    bindL("luiGapY1", "gapY1"); bindL("luiGapY2", "gapY2"); bindL("luiGapY3", "gapY3"); bindL("luiGapY4", "gapY4");
    bindL("luiGapX", "gapX"); bindL("luiMidGap", "midGap");
    bindL("luiBranch", "branchLen");

    // 試合時間 ON/OFF
    const showT = el("uiShowTime");
    if (showT) showT.onchange = () => {
      uiGet().showTime = showT.checked; normalizeState(); saveState();
      if (currentEvent) renderEventDetail(currentEvent.id);
    };

    // 裏トーナメント用UI有効化トグル
    const loserEn = el("loserUiEnabled");
    if (loserEn) loserEn.onchange = () => {
      state.tournament.loserUiEnabled = loserEn.checked;
      const sliders = el("loserUiSliders");
      if (sliders) sliders.style.opacity = loserEn.checked ? "1" : "0.4";
      normalizeState(); saveState();
      if (currentEvent) renderEventDetail(currentEvent.id);
    };
  }

  function renderBracket() {
    const bracket = el("bracket");
    bracket.innerHTML = "";
    if (!currentEvent) { bracket.innerHTML = "<div class='small'>イベントがありません</div>"; return; }

    el("eventView")?.classList.toggle("isLeague", currentEvent.format === "league");
    if (currentEvent.format === "league") {
      bracket.appendChild(buildLeagueTableHTML(currentEvent));
      return;
    }

    // エキシビション試合（round≥8080）を分離
    const mainMatches = (currentEvent.matches || []).filter(m => !m.isExhibition);
    const exhibitionMatches = (currentEvent.matches || []).filter(m => m.isExhibition);

    // 新しい表示（サイズ・配置は自動）。試合カードをクリックで結果入力
    const durMin = (currentEvent.settings?.matchMinutes || 10) + (currentEvent.settings?.turnoverMinutes || 2);
    const now = new Date();
    const bvOpt = {
      orientation: state.tournament?.bracketOrient === "v" ? "v" : "h",
      maxWidth: (bracket.closest(".bracketWrap") || bracket).clientWidth,
      maxHeight: Math.max(320, window.innerHeight - Math.max(0, bracket.getBoundingClientRect().top) - 16),
      selectedKey: selectedMatchKey,
      refOf: (m) => refsOfAdmin(m, currentEvent),
      isLive: (m) => m.state === "playing",          // 時刻で自動判断しない（先生・体育委員が「試合中」にした試合だけ）
      onClick: (key) => {
        const allM = currentEvent.loserMatches ? [...currentEvent.matches, ...currentEvent.loserMatches] : currentEvent.matches;
        const m = findMatchByKey(allM, key);
        selectedMatchKey = key;
        if (m && ((m.teamA && m.teamB) || m.state === "final")) openResultModal(key);
        else toast("対戦相手がまだ決まっていません", "info", 1800);
        renderBracket(); renderMatchButtons();
      },
    };
    const mainSvg = window.BracketView.build(mainMatches, bvOpt);
    bracket.appendChild(mainSvg);
    window.BracketView.addScrollHint(bracket.closest(".bracketWrap"), bracket);
    // 試合リストを開いたままだと文字が小さくなりすぎる大きな大会では、リストを自動で畳んで表を広げる
    // （ユーザーが自分で開閉した場合はその選択を優先）
    if (!_panelUserChoice && window.innerWidth > 820 && Number(mainSvg.dataset.expectedScale) < 0.85
        && !el("adminPanel")?.classList.contains("collapsed")) {
      setAdminPanelCollapsed(true);
      return renderBracket();
    }

    // 裏トーナメント
    if (currentEvent.loserMatches && currentEvent.loserMatches.length > 0) {
      const loserSec = el("loserUiSection");
      if (loserSec) loserSec.style.display = "";
      if (el("btnEditLoserMatchups")) el("btnEditLoserMatchups").classList.remove("hidden");
      const lbl = document.createElement("div");
      lbl.className = "sectionLabel loser";
      lbl.textContent = "▊ 裏トーナメント";
      bracket.appendChild(lbl);
      bracket.appendChild(window.BracketView.build(currentEvent.loserMatches, bvOpt));
    } else {
      const loserSec = el("loserUiSection");
      if (loserSec) loserSec.style.display = "none";
      if (el("btnEditLoserMatchups")) el("btnEditLoserMatchups").classList.add("hidden");
    }

    // エキシビション試合を別セクションで表示
    if (exhibitionMatches.length > 0) {
      const exLbl = document.createElement("div");
      exLbl.className = "sectionLabel exhibition";
      exLbl.textContent = "▊ エキシビション";
      bracket.appendChild(exLbl);
      exhibitionMatches.forEach(m => {
        const card = document.createElement("div");
        card.className = "exhibitionCard";
        const stateCls = m.state === "final" ? "final" : m.state === "playing" ? "playing" : "waiting";
        const stateLabel = m.state === "final" ? "終了" : m.state === "playing" ? "試合中" : "待機";
        card.innerHTML = `
          <span class="exTeam">${escapeHtml(m.teamA || '—')}</span>
          <span class="exScore">${m.scoreA ?? ''} - ${m.scoreB ?? ''}</span>
          <span class="exTeam">${escapeHtml(m.teamB || '—')}</span>
          <span class="statusBadge ${stateCls}">${stateLabel}</span>
          <span class="small">${m.court || ''}</span>
        `;
        card.onclick = () => openResultModal(matchKey(m));
        bracket.appendChild(card);
      });
    }
  }

  // リーグ戦の1試合を results に加算する。点数があれば得失点も、無ければ勝敗(winner)だけで数える。
  // （点数が空欄の試合を 0-0 の引き分けと数えてしまわないよう、空欄は NaN 扱いにする）
  function addLeagueResult(results, m) {
    if (!m.teamA || !m.teamB || m.state !== "final") return;
    const A = results[m.teamA], B = results[m.teamB];
    if (!A || !B) return;
    const has = (v) => v !== "" && v != null && Number.isFinite(Number(v));
    let sA = null, sB = null;
    if (has(m.scoreA) && has(m.scoreB)) { sA = Number(m.scoreA); sB = Number(m.scoreB); }
    if (sA != null) { A.gf += sA; A.ga += sB; A.gd += sA - sB; B.gf += sB; B.ga += sA; B.gd += sB - sA; }
    const w = m.draw ? null : sA != null && sA !== sB ? (sA > sB ? "A" : "B") : (m.winner || null);
    if (w === "A") { A.pts += 3; A.w += 1; B.l += 1; }
    else if (w === "B") { B.pts += 3; B.w += 1; A.l += 1; }
    else if (sA != null || m.draw) { A.pts += 1; A.d += 1; B.pts += 1; B.d += 1; }
  }

  // ── リーグ戦の画面 ─────────────────────────────────────────
  // 上: これからの試合を時間順に並べ、その場で「○○の勝ち／引き分け」を1タップで確定
  // 中: 順位表   下: 星取表（マスをタップで結果入力・修正）
  function leagueStandingsAdmin(event) {
    const teams = new Set();
    event.matches.forEach(m => { if (m.teamA) teams.add(m.teamA); if (m.teamB) teams.add(m.teamB); });
    const res = {}; [...teams].forEach(t => res[t] = { team: t, pts: 0, gd: 0, gf: 0, ga: 0, w: 0, d: 0, l: 0, played: 0 });
    event.matches.forEach(m => { addLeagueResult(res, m); if (m.state === "final" && res[m.teamA] && res[m.teamB]) { res[m.teamA].played++; res[m.teamB].played++; } });
    const arr = Object.values(res).sort((a, b) => (b.pts - a.pts) || (b.gd - a.gd) || (b.gf - a.gf) || a.team.localeCompare(b.team, "ja"));
    arr.forEach((r, i) => { const p = arr[i - 1]; r.rank = p && p.pts === r.pts && p.gd === r.gd && p.gf === r.gf ? p.rank : i + 1; });
    return arr;
  }
  function quickLeague(key, winner) {
    const qm = currentEvent && findMatchByKey([...currentEvent.matches, ...(currentEvent.loserMatches || [])], key);
    if (qm && !venueAllowed(qm)) return toast(`この試合は${venueOfM(qm)}の試合です。${inputVenue}の入力係は入力できません`, "warn", 3500);
    openResultModal(key);                  // 入力欄をこの試合の内容にそろえてから確定
    const a = el("mScoreA"), b = el("mScoreB");
    if (a && b && (a.value === "" || b.value === "")) { a.value = ""; b.value = ""; }
    modalFinalize(winner);
  }
  function buildLeagueTableHTML(event) {
    const box = document.createElement("div");
    box.className = "lgAdmin";
    const nm = (t) => escapeHtml(formatTeamName(t) || t || "未定");
    const has = (v) => v !== "" && v != null && Number.isFinite(Number(v));
    const ord = (a, b) => (a.scheduledStart || "").localeCompare(b.scheduledStart || "") || (a.court || "").localeCompare(b.court || "");
    const todo = event.matches.filter(m => !m.isBye && m.teamA && m.teamB && m.state !== "final").sort(ord);
    const done = event.matches.filter(m => !m.isBye && m.state === "final").sort(ord).reverse();
    const groups = window.CMCore.groupsOf(event);
    const stand = groups.length ? [].concat(...groups.map(g => window.CMCore.standings(event, g))) : window.CMCore.standings(event);
    const total = groups.length ? 3 : Math.max(0, stand.length - 1);

    // 1) 結果入力（これからの試合）
    let h = `<div class="lgSec"><b>✍️ 結果入力</b><small>勝ったクラスをタップで確定（点数も入れるときは「点数・招集…」）</small><span class="lgCount">残り ${todo.length} 試合</span></div>`;
    if (!todo.length) h += `<div class="lgEmpty">🎉 全試合が終わりました</div>`;
    h += `<div class="lgTodo">` + todo.slice(0, 8).map(m => {
      const k = matchKey(m), st = m.state === "playing" ? "試合中" : m.state === "calling" ? "招集中" : "";
      return `<div class="lgRow ${m.state}" data-key="${k}">
        <div class="lgMeta"><b>第${m.matchNum || "?"}試合</b> 第${m.round}節 <span class="mono">${escapeHtml(fmtTime(m.scheduledStart) || "")}</span> ${escapeHtml(m.court ? m.court + "コート" : "")}${st ? ` <span class="lgSt">${st}</span>` : ""}</div>
        <div class="lgBtns">
          <button class="lgWin" data-w="A">${nm(m.teamA)}<small>の勝ち</small></button>
          ${drawOK() ? `<button class="lgDraw" data-w="D">引き分け</button>` : ""}
          <button class="lgWin" data-w="B">${nm(m.teamB)}<small>の勝ち</small></button>
          <button class="lgMore ghost" data-w="S" title="点数を入れる・招集中にする">点数…</button>
        </div></div>`;
    }).join("") + `</div>`;
    if (todo.length > 8) h += `<div class="small lgMoreNote">ほか ${todo.length - 8} 試合（下の星取表からも入力できます）</div>`;

    // 2) 順位表・星取表（リーグが複数ならリーグごと）
    const scored = event.matches.some(m => m.state === "final" && has(m.scoreA) && has(m.scoreB));
    const standTable = (rows) => `<table class="lgStandA"><thead><tr><th>順位</th><th class="l">クラス</th><th>勝点</th><th>勝</th><th>分</th><th>負</th>${scored ? "<th>得失</th><th>得</th>" : ""}<th>残り</th></tr></thead><tbody>`
      + rows.map(r => `<tr class="r${r.rank}${r.lot ? " lot" : ""}"><td class="rk">${r.rank}${r.lot ? "<small>くじ</small>" : ""}</td><td class="l nm">${nm(r.team)}</td><td class="pt">${r.pts}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td>`
        + (scored ? `<td>${r.gd > 0 ? "+" + r.gd : r.gd}</td><td>${r.gf}</td>` : "") + `<td>${Math.max(0, total - r.played)}</td></tr>`).join("") + `</tbody></table>`;
    const crossTable = (names) => {
      const find = (a, b) => event.matches.find(m => (m.teamA === a && m.teamB === b) || (m.teamA === b && m.teamB === a));
      let x = `<div class="lgCrossWrapA"><table class="lgCrossA"><thead><tr><th></th>` + names.map(n => `<th>${nm(n)}</th>`).join("") + `</tr></thead><tbody>`;
      names.forEach(a => {
        x += `<tr><th>${nm(a)}</th>`;
        names.forEach(b => {
          if (a === b) { x += `<td class="self"></td>`; return; }
          const m = find(a, b); if (!m) { x += `<td>-</td>`; return; }
          const home = m.teamA === a, my = home ? m.scoreA : m.scoreB, op = home ? m.scoreB : m.scoreA, sc = has(my) && has(op);
          let cls = "", txt;
          if (m.state === "final") {
            const r = m.draw || (!m.winner && sc && Number(my) === Number(op)) ? "d" : m.winner ? ((m.winner === "A") === home ? "w" : "l") : sc ? (Number(my) > Number(op) ? "w" : "l") : "d";
            cls = r; txt = sc ? `${my}-${op}` : r === "w" ? "○" : r === "l" ? "×" : "△";
          } else if (m.state === "playing" || m.state === "calling") { cls = "live"; txt = m.state === "playing" ? "試合中" : "招集"; }
          else txt = `<small>第${m.matchNum || "?"}</small>`;
          x += `<td class="league-cell ${cls}" data-key="${matchKey(m)}">${txt}</td>`;
        });
        x += `</tr>`;
      });
      return x + `</tbody></table></div>`;
    };
    h += `<div class="lgSec"><b>🏆 順位</b><small>勝ち3点・引き分け1点・負け0点。同じ勝点は 直接対決 → 得失点差 → 総得点 → くじ</small></div>`;
    if (groups.length) {
      h += `<div class="lgGroups">` + groups.map(g => { const st = window.CMCore.standings(event, g);
        return `<div class="lgGroup"><div class="lgGh">リーグ${g}${st[0]?.done ? " <span>✅ 終了</span>" : ""}${st.some(r => r.lot) && st[0]?.done ? ` <button class="ghost small lgLot" data-g="${g}">くじの結果を入れる</button>` : ""}</div>${standTable(st)}${crossTable(st.map(r => r.team))}</div>`; }).join("") + `</div>`;
    } else {
      h += standTable(stand) + `<div class="lgSec"><b>📋 星取表</b><small>マスをタップで結果入力・修正</small></div>` + crossTable(stand.map(r => r.team));
    }
    if (done.length) h += `<div class="small lgMoreNote">終わった試合の修正は、星取表のマスか右の一覧（すべて）から</div>`;
    box.innerHTML = h;

    box.querySelectorAll(".lgRow button").forEach(b => b.onclick = () => {
      const key = b.closest(".lgRow").dataset.key, w = b.dataset.w;
      selectedMatchKey = key;
      if (w === "S") openResultModal(key); else quickLeague(key, w);
    });
    box.querySelectorAll(".league-cell").forEach(c => c.onclick = () => { const k = c.dataset.key; selectedMatchKey = k; openResultModal(k); });
    // 同じ成績のとき: くじで決めた順位を入れる
    box.querySelectorAll(".lgLot").forEach(b => b.onclick = () => {
      const g = b.dataset.g, st = window.CMCore.standings(event, g);
      const tied = st.filter(r => r.lot).map(r => r.team);
      const ans = prompt(`くじで決めた順に、クラス名を「、」で区切って入れてください\n同じ成績: ${tied.join("、")}`, tied.join("、"));
      if (!ans) return;
      const order = ans.split(/[、,，\s]+/).map(x => x.trim()).filter(Boolean);
      if (order.length !== tied.length || order.some(t => !tied.includes(t))) return toast("クラス名が合っていません", "warn", 3000);
      pushUndoState(); event.lots = event.lots || {}; event.lots[g] = order; event.lotsTs = Date.now(); saveState(); renderEventDetail(event.id);
      toast("くじの順位を入れました", "success", 2000);
    });
    return box;
  }

  // ── Match buttons ────────────────────────────────────────────
  // 右パネル: 試合を時間順に並べ、タップで結果入力モーダルを開く
  let mlShowAll = false;
  function renderMatchButtons() {
    if (!currentEvent) return;
    const ml = el("matchList");
    if (!ml) return;
    const allM = currentEvent.loserMatches ? [...currentEvent.matches, ...currentEvent.loserMatches] : currentEvent.matches;
    const list = allM
      .filter(m => !m.isBye && (mlShowAll || m.state !== "final"))
      .sort((a, b) => (a.scheduledStart || "").localeCompare(b.scheduledStart || "") || (a.court || "").localeCompare(b.court || ""));
    ml.innerHTML = "";
    if (!list.length) {
      ml.innerHTML = `<div class="mlEmpty">${mlShowAll ? "試合がありません" : "🎉 すべての試合が終了しました"}</div>`;
      return;
    }
    const stLabel = { final: ["final", "終了"], playing: ["playing", "試合中"], calling: ["calling", "招集"] };
    for (const m of list) {
      const key = matchKey(m);
      const [cls, lbl] = stLabel[m.state] || ["waiting", "待機"];
      const ready = m.teamA && m.teamB;
      const row = document.createElement("button");
      row.className = "mlRow" + (m.state === "final" ? " done" : "") + (ready ? "" : " notReady") + (selectedMatchKey === key ? " sel" : "");
      const A = escapeHtml(formatTeamName(m.teamA) || "未定").replace("\n", " ");
      const B = escapeHtml(formatTeamName(m.teamB) || "未定").replace("\n", " ");
      const score = m.state === "final" && m.scoreA != null ? `<b>${m.scoreA}-${m.scoreB}</b>` : "vs";
      row.innerHTML = `
        <span class="mlTime">${fmtTime(m.scheduledStart) || "--:--"}<small>${escapeHtml(m.court || "")}</small></span>
        <span class="mlTeams"><span class="${m.winner === "A" ? "w" : ""}">${A}</span> <i>${score}</i> <span class="${m.winner === "B" ? "w" : ""}">${B}</span></span>
        <span class="statusBadge ${cls}">${lbl}</span>`;
      row.onclick = () => { selectedMatchKey = key; if (ready || m.state === "final") openResultModal(key); renderBracket(); renderMatchButtons(); };
      ml.appendChild(row);
    }
  }
  const setMlFilter = (all) => {
    mlShowAll = all;
    el("mlTodo")?.classList.toggle("on", !all);
    el("mlAll")?.classList.toggle("on", all);
    renderMatchButtons();
  };
  if (el("mlTodo")) el("mlTodo").onclick = () => setMlFilter(false);
  if (el("mlAll")) el("mlAll").onclick = () => setMlFilter(true);

  function selectMatch(key) {
    if (!currentEvent) return;
    selectedMatchKey = key;
    const allM = currentEvent.loserMatches ? [...currentEvent.matches, ...currentEvent.loserMatches] : currentEvent.matches;
    const m = findMatchByKey(allM, key);

    if (!m) return;
    el("pickInfo").textContent = `選択: ${key} / 予定:${fmtTime(m.scheduledStart)} ${m.court ? "(" + m.court + ")" : ""}`;
    el("tA").textContent = formatTeamName(m.teamA) ?? "—";
    el("tB").textContent = formatTeamName(m.teamB) ?? "—";
    el("sA").value = m.scoreA ?? "";
    el("sB").value = m.scoreB ?? "";
    el("timeInfo").textContent = `状態: ${m.state} / winner=${m.winner ?? "-"}`;

    renderBracket();
  }

  // Finalize
  el("btnFinalize").onclick = () => {
    if (!currentEvent || !selectedMatchKey) return alert("試合を選択してください");
    const allM = currentEvent.loserMatches ? [...currentEvent.matches, ...currentEvent.loserMatches] : currentEvent.matches;
    const m = findMatchByKey(allM, selectedMatchKey);
    let winner = null;
    if (m.teamA && !m.teamB) winner = "A";
    else if (!m.teamA && m.teamB) winner = "B";
    else {
      const sA = Number(el("sA").value), sB = Number(el("sB").value);
      if (Number.isNaN(sA) || Number.isNaN(sB)) return alert("スコアを入れてください");
      if (sA === sB) return alert("同点は不可");
      winner = sA > sB ? "A" : "B";
      m.scoreA = sA; m.scoreB = sB;
    }
    pushUndoState();
    const targetArr = m.isLoserMatch ? currentEvent.loserMatches : currentEvent.matches;
    finalizeMatchLocal(targetArr, m, winner, false);
    saveState(); renderBracket(); renderMatchButtons(); selectMatch(selectedMatchKey);
  };

  el("btnClear").onclick = () => {
    if (!currentEvent || !selectedMatchKey) return alert("試合を選択してください");
    const allM = currentEvent.loserMatches ? [...currentEvent.matches, ...currentEvent.loserMatches] : currentEvent.matches;
    const m = findMatchByKey(allM, selectedMatchKey);
    const targetArr = m.isLoserMatch ? currentEvent.loserMatches : currentEvent.matches;
    pushUndoState();
    clearFinalLocal(targetArr, m);
    saveState(); renderBracket(); renderMatchButtons(); selectMatch(selectedMatchKey);
  };

  const _bWinA = el("btnWinA"), _bWinB = el("btnWinB");
  if (_bWinA) _bWinA.onclick = () => finalizeByWinner("A");
  if (_bWinB) _bWinB.onclick = () => finalizeByWinner("B");

  function finalizeByWinner(winner) {
    if (!currentEvent || !selectedMatchKey) return alert("試合を選択してください");
    const allM = currentEvent.loserMatches ? [...currentEvent.matches, ...currentEvent.loserMatches] : currentEvent.matches;
    const m = findMatchByKey(allM, selectedMatchKey);
    if (m.teamA && !m.teamB) winner = "A";
    if (!m.teamA && m.teamB) winner = "B";
    if (!m.teamA && !m.teamB) return alert("チームが未確定です");
    m.scoreA = null; m.scoreB = null;
    pushUndoState();
    const targetArr = m.isLoserMatch ? currentEvent.loserMatches : currentEvent.matches;
    finalizeMatchLocal(targetArr, m, winner, false);
    saveState(); renderBracket(); renderMatchButtons(); selectMatch(selectedMatchKey);
  }

  el("btnReshuffle").onclick = () => {
    if (!currentEvent) return;
    if (!confirm("この競技のR1を再抽選します。既存の勝敗は消えます。よいですか？")) return;
    pushUndoState();
    for (const m of currentEvent.matches) {
      m.teamA = null; m.teamB = null;
      m.scoreA = null; m.scoreB = null;
      m.winner = null; m.state = "pending";
    }
    const classes = state.tournament.classes;
    const sport = currentEvent.settings;
    const n = Math.max(2, Math.min(classes.length, Number(sport.participants) || classes.length));
    const bSize = bracketSize(n);
    const picked = shuffle(classes).slice(0, n);
    const seeds = picked.concat(Array(bSize - picked.length).fill(null));
    const r1count = currentEvent.matches.filter(m => m.round === 1).length;
    for (let i = 0; i < r1count; i++) {
      const m = findMatch(currentEvent.matches, 1, i);
      m.teamA = seeds[i * 2] || null;
      m.teamB = seeds[i * 2 + 1] || null;
    }
    for (let i = 0; i < r1count; i++) {
      const m = findMatch(currentEvent.matches, 1, i);
      if ((m.teamA && !m.teamB) || (!m.teamA && m.teamB)) {
        finalizeMatchLocal(currentEvent.matches, m, m.teamA ? "A" : "B", true);
      }
    }
    saveState(); selectedMatchKey = null; renderBracket(); renderMatchButtons();
    el("pickInfo").textContent = "再抽選しました。試合を選択してください。";
  };

  // ── Finalize / Clear match ────────────────────────────────────
  // m の結果を取り消す/変えるとき、勝ち上がり先の試合の結果を連鎖的に取り消し、
  // 勝ち上がっていたチームを外す。先に下流を処理するのは、下流の勝者が誰だったかを
  // （チーム名を外す前に）辿れるようにするため。m.winner はまだ元の値である前提。
  function resetDownstream(matches, m, seen = new Set()) {
    if (!m) return;
    const advanced = m.winner === "A" ? m.teamA : m.winner === "B" ? m.teamB : null;
    const loser = m.winner === "A" ? m.teamB : m.winner === "B" ? m.teamA : null;
    const next = m.nextMatchKey && !seen.has(m.nextMatchKey) ? findMatchByKey(matches, m.nextMatchKey) : null;
    if (next) {
      seen.add(m.nextMatchKey);
      if (next.winner || next.state === "final") {
        resetDownstream(matches, next, seen);
        next.winner = null; next.state = "pending"; next.scoreA = null; next.scoreB = null;
        delete next.setScores;
      }
      if (advanced) {
        if (m.nextSlot === "A" && next.teamA === advanced) next.teamA = null;
        if (m.nextSlot === "B" && next.teamB === advanced) next.teamB = null;
      }
    }
    // 準決勝なら、3位決定戦に入っていた敗者も外す
    if (!m.isLoserMatch && !m.isThirdPlace && loser && currentEvent) {
      const tp = currentEvent.matches.find(x => x.isThirdPlace);
      const maxR = Math.max(...currentEvent.matches.filter(x => !x.isThirdPlace).map(x => x.round));
      if (tp && m.round === maxR - 1) {
        if (tp.teamA === loser || tp.teamB === loser) {
          tp.winner = null; tp.state = "pending"; tp.scoreA = null; tp.scoreB = null; delete tp.setScores;
          if (tp.teamA === loser) tp.teamA = null;
          if (tp.teamB === loser) tp.teamB = null;
        }
      }
    }
  }

  function finalizeMatchLocal(matches, m, winner, silent) {
    const prevWinner = m.winner;

    // 勝者が変わる場合は、勝ち上がり先の結果を連鎖的に取り消してから付け替える
    if (prevWinner) resetDownstream(matches, m);

    m.winner = winner;
    m.state = "final";
    const winTeam = winner === "A" ? m.teamA : m.teamB;
    const loseTeam = winner === "A" ? m.teamB : m.teamA;
    if (m.nextMatchKey && winTeam) {
      const next = findMatchByKey(matches, m.nextMatchKey);
      if (m.nextSlot === "A") next.teamA = winTeam;
      else next.teamB = winTeam;
    }

    // UPDATE LOSER BRACKET
    if (!m.isLoserMatch && loseTeam) {
      const lKeyPrefix = `__L|${matchKey(m)}`; // e.g. "__L|R1-0"
      if (currentEvent && currentEvent.loserMatches) {
        for (const lm of currentEvent.loserMatches) {
          if (lm.teamA && lm.teamA.startsWith(lKeyPrefix)) {
            lm._origTeamA = lm.teamA;
            lm.teamA = loseTeam;
          } else if (lm._origTeamA && lm._origTeamA.startsWith(lKeyPrefix)) {
            lm.teamA = loseTeam;
          }

          if (lm.teamB && lm.teamB.startsWith(lKeyPrefix)) {
            lm._origTeamB = lm.teamB;
            lm.teamB = loseTeam;
          } else if (lm._origTeamB && lm._origTeamB.startsWith(lKeyPrefix)) {
            lm.teamB = loseTeam;
          }
        }
      }
    }

    // UPDATE THIRD PLACE MATCH
    // 準決勝の敗者を3位決定戦に自動セット
    if (!m.isLoserMatch && loseTeam && currentEvent) {
      const allRounds = [...new Set(currentEvent.matches.map(mm => mm.round))].sort((a, b) => a - b);
      const maxRound = allRounds[allRounds.length - 1];
      const semiRound = maxRound - 1;
      if (m.round === semiRound) {
        const thirdMatch = currentEvent.matches.find(mm => mm.isThirdPlace);
        if (thirdMatch) {
          const semis = currentEvent.matches.filter(mm => mm.round === semiRound && !mm.isThirdPlace).sort((a, b) => a.slot - b.slot);
          const semiIdx = semis.indexOf(m);
          if (semiIdx === 0) thirdMatch.teamA = loseTeam;
          else if (semiIdx === 1) thirdMatch.teamB = loseTeam;
        }
      }
    }

    if (!silent) toast("確定しました（次ラウンドへ反映）");

    // Webhook Notification for Match End
    if (currentEvent) {
      const hasSc = m.scoreA != null && m.scoreB != null;
      notifyWebhook(`【試合終了】${currentEvent.sportName} 第${m.matchNum || '?'}試合: ${m.teamA || '—'}${hasSc ? ` ${m.scoreA} - ${m.scoreB} ` : ' vs '}${m.teamB || '—'} (${winner === 'A' ? m.teamA : m.teamB} の勝利)`);
    }
  }

  function notifyWebhook(message) {
    const url = state.tournament?.webhookUrl;
    if (!url) return;
    try {
      fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: message })
      }).catch(err => console.error("Webhook failed:", err));
    } catch (e) {
      console.error("Webhook error:", e);
    }
  }

  function clearFinalLocal(matches, m) {
    resetDownstream(matches, m);
    m.winner = null; m.state = "pending"; m.scoreA = null; m.scoreB = null;
    delete m.setScores;

    // CLEAR LOSER BRACKET
    if (!m.isLoserMatch) {
      const lKeyPrefix = `__L|${matchKey(m)}`;
      if (currentEvent && currentEvent.loserMatches) {
        for (const lm of currentEvent.loserMatches) {
          if (lm._origTeamA && lm._origTeamA.startsWith(lKeyPrefix)) {
            lm.teamA = lm._origTeamA;
            delete lm._origTeamA; // BUG-13修正: プレースホルダーを残さない
            clearFinalLocal(currentEvent.loserMatches, lm);
          }
          if (lm._origTeamB && lm._origTeamB.startsWith(lKeyPrefix)) {
            lm.teamB = lm._origTeamB;
            delete lm._origTeamB; // BUG-13修正: プレースホルダーを残さない
            clearFinalLocal(currentEvent.loserMatches, lm);
          }
        }
      }
    }
  }

  // ── Result Modal ─────────────────────────────────────────────
  let modalMatchKey = null;

  // ── 結果入力 ─────────────────────────────────────────────
  // 基本は「勝ったクラスのボタンを1回押す」だけ。点数は任意（入れた場合だけ記録）。
  const hasNum = (v) => v !== "" && v != null && Number.isFinite(Number(v));

  function openResultModal(matchKey) {
    if (!currentEvent) return;
    modalMatchKey = matchKey;
    const allM = currentEvent.loserMatches ? [...currentEvent.matches, ...currentEvent.loserMatches] : currentEvent.matches;
    const m = findMatchByKey(allM, matchKey);
    if (!m) return;
    if (!venueAllowed(m)) return toast(`この試合は${venueOfM(m)}の試合です。${inputVenue}の入力係は入力できません`, "warn", 3500);
    const overlay = el("resultModal");
    if (!overlay) return;

    el("mTitle").textContent = (m.matchNum ? `第${m.matchNum}試合` : `${m.isLoserMatch ? "裏" : ""}R${m.round}-${m.slot + 1}`)
      + (m.court ? `　${m.court}コート` : "") + (fmtTime(m.scheduledStart) ? `　${fmtTime(m.scheduledStart)}` : "");
    const nameA = formatTeamName(m.teamA) ?? "", nameB = formatTeamName(m.teamB) ?? "";
    const tbd = (t, side) => t || displayTeam(allM, m, side);
    for (const [id, name] of [["mTeamA", tbd(nameA, "A")], ["mTeamB", tbd(nameB, "B")], ["mScoreNameA", tbd(nameA, "A")], ["mScoreNameB", tbd(nameB, "B")]]) {
      const e = el(id); if (e) e.textContent = String(name).replace("\n", " ");
    }
    // 勝ちボタン: 相手が未定なら押せない。確定済みなら勝者を強調
    const ready = !!(m.teamA && m.teamB);
    for (const [side, id] of [["A", "mWinA"], ["B", "mWinB"]]) {
      const b = el(id);
      b.disabled = !ready;
      b.classList.toggle("won", m.winner === side);
      b.classList.toggle("lost", !!m.winner && m.winner !== side);
    }
    el("mAutoCall").checked = state.tournament.autoCall !== false;
    el("mClear").classList.toggle("hidden", m.state !== "final");     // 結果のない試合では「取り消し」を出さない
    paintRefRow(m);
    const league = currentEvent.format === "league";
    el("mDraw").classList.toggle("hidden", !league || !drawOK());
    el("mDraw").disabled = !ready;
    el("mDraw").classList.toggle("won", !!m.draw);
    el("mWinHint").textContent = m.draw ? "現在: 引き分け（押し直すと変更）" : !ready ? "対戦相手がまだ決まっていません"
      : m.winner ? `現在: ${formatTeamName(m.winner === "A" ? m.teamA : m.teamB)} の勝ち（押し直すと勝者を変更）` : "勝ったクラスをタップすると確定します";

    // 点数（任意）
    const setsC = currentEvent.settings?.sets || 1;
    const setsBox = el("mScoreSets"), scoreRow = el("mScore");
    if (setsC > 1) {
      scoreRow.classList.add("hidden"); setsBox.classList.remove("hidden"); setsBox.innerHTML = "";
      const mSets = m.setScores || [];
      for (let i = 0; i < setsC; i++) {
        const row = document.createElement("div");
        row.className = "setRowIn";
        row.innerHTML = `<span>第${i + 1}セット</span>
          <input type="number" inputmode="numeric" pattern="[0-9]*" id="mS_${i}_A" min="0" value="${mSets[i]?.scoreA ?? ""}">
          <span>-</span>
          <input type="number" inputmode="numeric" pattern="[0-9]*" id="mS_${i}_B" min="0" value="${mSets[i]?.scoreB ?? ""}">`;
        setsBox.appendChild(row);
      }
    } else {
      scoreRow.classList.remove("hidden"); setsBox.classList.add("hidden");
      el("mScoreA").value = m.scoreA ?? ""; el("mScoreB").value = m.scoreB ?? "";
    }
    const hadScore = (setsC > 1 ? (m.setScores || []).length > 0 : (m.scoreA != null && m.scoreB != null));
    el("mScoreOpt").open = !!hadScore;       // 点数が入っているときだけ開いて見せる
    updateScoreHint();
    overlay.classList.remove("hidden");
  }

  // 点数欄から「いまの入力」を読む。 {ok, a, b, sets, winner, msg}
  function readScoreInput() {
    const setsC = currentEvent?.settings?.sets || 1;
    if (setsC > 1) {
      const sets = []; let wa = 0, wb = 0, partial = false;
      for (let i = 0; i < setsC; i++) {
        const va = el(`mS_${i}_A`)?.value, vb = el(`mS_${i}_B`)?.value;
        if (hasNum(va) && hasNum(vb)) { sets.push({ scoreA: Number(va), scoreB: Number(vb) }); if (Number(va) > Number(vb)) wa++; else if (Number(vb) > Number(va)) wb++; }
        else if (hasNum(va) || hasNum(vb)) partial = true;
      }
      if (!sets.length) return { ok: false, empty: !partial, msg: partial ? "各セットは両方の点数を入れてください" : "" };
      return { ok: true, a: wa, b: wb, sets, winner: wa > wb ? "A" : wb > wa ? "B" : null };
    }
    const va = el("mScoreA")?.value, vb = el("mScoreB")?.value;
    if (hasNum(va) && hasNum(vb)) { const a = Number(va), b = Number(vb); return { ok: true, a, b, sets: null, winner: a > b ? "A" : b > a ? "B" : null }; }
    if (hasNum(va) || hasNum(vb)) return { ok: false, empty: false, msg: "点数は両方のクラス分を入れてください" };
    return { ok: false, empty: true, msg: "" };
  }
  function updateScoreHint() {
    const r = readScoreInput(), save = el("mSave"), hint = el("mHint");
    if (!save || !hint) return;
    save.disabled = !(r.ok && r.winner);
    save.textContent = r.ok && r.winner ? `この点数で確定（${formatTeamName(r.winner === "A" ? el("mTeamA").textContent : el("mTeamB").textContent)} の勝ち）` : "この点数で確定";
    hint.textContent = r.msg || (r.ok && !r.winner ? "同点です。勝ったクラスのボタンを押してください" : "点数を入れて勝ったクラスを押すと、点数も一緒に記録されます");
  }

  // ── 審判 ──（生徒用画面と同じ決まり: 試合ごとに入れたクラス、なければ自動=そのコートの前の試合で負けたクラス）
  function refsOfAdmin(m, ev) {
    if (Array.isArray(m.referees) && m.referees.length) return m.referees;
    if (!ev?.refAuto || !m.court) return [];
    const seq = [];
    state.events.forEach(e => { if (window.CMCore.venueKey(e) !== window.CMCore.venueKey(ev)) return; [...e.matches, ...(e.loserMatches || [])].forEach(x => { if (!x.isBye && x.court === m.court) seq.push(x); }); });
    seq.sort((a, b) => (a.scheduledStart || "").localeCompare(b.scheduledStart || "") || ((+a.matchNum || 0) - (+b.matchNum || 0)));
    if (ev.refAuto === "next") { const nx = seq[seq.indexOf(m) + 1]; return nx ? [nx.teamA || nx.qA || `第${nx.matchNum || "?"}試合`, nx.teamB || nx.qB || `第${nx.matchNum || "?"}試合`].filter((v, k, arr) => arr.indexOf(v) === k) : []; }
    const prev = seq[seq.indexOf(m) - 1];
    if (!prev) return [];
    if (prev.state === "final") { if (prev.draw || !prev.winner) return []; const l = prev.winner === "A" ? prev.teamB : prev.teamA; return l ? [l] : []; }
    return [`第${prev.matchNum || "?"}試合の負け`];
  }
  function paintRefRow(m) {
    const chips = el("mRefChips"), add = el("mRefAdd"); if (!chips || !add) return;
    const manual = Array.isArray(m.referees) && m.referees.length;
    const shown = refsOfAdmin(m, currentEvent);
    chips.innerHTML = shown.length
      ? shown.map(r => `<span class="refChip${manual ? "" : " auto"}">${escapeHtml(formatTeamName(r) || r)}${manual ? `<button type="button" data-r="${escapeHtml(r)}" aria-label="外す">×</button>` : ""}</span>`).join("")
        + (manual ? "" : `<small class="refAutoNote">（自動）</small>`)
      : `<small class="refAutoNote">なし</small>`;
    const used = new Set([m.teamA, m.teamB, ...(manual ? m.referees : [])]);
    add.innerHTML = `<option value="">＋ クラスを追加</option>` + (state.tournament.classes || []).filter(c => !used.has(c)).map(c => `<option>${escapeHtml(c)}</option>`).join("");
    chips.querySelectorAll("button[data-r]").forEach(b => b.onclick = () => { m.referees = m.referees.filter(x => x !== b.dataset.r); if (!m.referees.length) delete m.referees; saveState(); paintRefRow(m); renderEventDetail(currentEvent.id); });
    add.onchange = () => { const v = add.value; if (!v) return; m.referees = [...(manual ? m.referees : []), v]; saveState(); paintRefRow(m); renderEventDetail(currentEvent.id); };
  }

  function closeResultModal() {
    el("resultModal").classList.add("hidden");
    modalMatchKey = null;
  }

  // winner: "A" | "B"。点数が入っていれば一緒に記録（勝敗と食い違うときは確定しない）
  function modalFinalize(winner, fromScore = false) {
    if (!currentEvent || !modalMatchKey) return;
    const allM = currentEvent.loserMatches ? [...currentEvent.matches, ...currentEvent.loserMatches] : currentEvent.matches;
    const m = findMatchByKey(allM, modalMatchKey);
    if (!m) return;
    if (m.teamA && !m.teamB) winner = "A";
    if (!m.teamA && m.teamB) winner = "B";
    if (!m.teamA && !m.teamB) return;
    const r = readScoreInput();
    if (winner === "D") {                       // 引き分け（リーグ戦のみ）
      if (!drawOK()) { toast("引き分けは入力できません（勝ったクラスを押してください）", "warn", 3000); return; }
      if (r.ok && r.winner) { toast("点数が同点ではありません", "warn", 3000); el("mScoreOpt").open = true; return; }
      pushUndoState();
      if (r.ok) { m.scoreA = r.a; m.scoreB = r.b; if (r.sets) m.setScores = r.sets; else delete m.setScores; }
      else { m.scoreA = null; m.scoreB = null; delete m.setScores; }
      m.winner = null; m.draw = true; m.state = "final";
      afterFinalize(m, "引き分けで確定しました");
      return;
    }
    if (r.ok) {
      if (r.winner && r.winner !== winner) {
        toast("点数と勝ち負けが食い違っています（点数の多いクラスを勝ちにしてください）", "warn", 3500);
        el("mScoreOpt").open = true; return;
      }
    } else if (!r.empty && r.msg) { toast(r.msg, "warn", 3000); el("mScoreOpt").open = true; return; }
    pushUndoState();
    const targetArr = m.isLoserMatch ? currentEvent.loserMatches : currentEvent.matches;
    if (r.ok) { m.scoreA = r.a; m.scoreB = r.b; if (r.sets) m.setScores = r.sets; else delete m.setScores; }
    else { m.scoreA = null; m.scoreB = null; delete m.setScores; }
    delete m.draw;
    finalizeMatchLocal(targetArr, m, winner, true);
    afterFinalize(m, `${formatTeamName(winner === "A" ? m.teamA : m.teamB)} の勝ちで確定しました`);
  }

  // 確定後: 保存して閉じ、「元に戻す」「次の試合」を通知に出す（続けて入力しやすく）
  function afterFinalize(m, msg) {
    const called = state.tournament.autoCall !== false ? autoCallNext(m) : null;
    if (called) msg += `／第${called.matchNum || "?"}試合を招集中にしました`;
    saveState(); renderEventDetail(currentEvent.id); closeResultModal();
    const onCourt = findNextOnCourt(m, currentEvent);
    const nextEv = onCourt ? onCourt.e : currentEvent, next = onCourt ? onCourt.x : findNextMatch(m);
    const acts = [{ label: "↩ 元に戻す", fn: () => { performUndo(); renderEvents(); toast("確定を取り消しました", "info", 1500); } }];
    if (next) acts.push({ label: `次: ${nextEv !== currentEvent ? (nextEv.gender === "F" ? "女子" : nextEv.gender === "M" ? "男子" : "") : ""}第${next.matchNum || "?"}試合 ▶`, fn: () => openMatchIn(nextEv.id, matchKey(next)) });
    renderEvents();          // コートの様子に加えて、下の「種目ごとの結果」（◯/36 試合）もすぐ更新する
    toast(msg, "success", 4000, acts);
  }
  // 同じ競技・同じコートで次に行う試合を「招集中」にする（そのコートで既に試合中・招集中があれば何もしない）
  function autoCallNext(done) {
    if (!done.court) return null;
    const sport = currentEvent.sportName || "";
    const line = [];
    state.events.forEach(e => { if (window.CMCore.venueKey(e) !== window.CMCore.venueKey(currentEvent)) return; [...e.matches, ...(e.loserMatches || [])].forEach(x => { if (x !== done && x.court === done.court && !x.isBye && x.state !== "final") line.push({ e, x }); }); });
    if (line.some(o => o.x.state === "calling" || o.x.state === "playing")) return null;
    line.sort((a, b) => (a.x.scheduledStart || "").localeCompare(b.x.scheduledStart || "") || ((+a.x.matchNum || 0) - (+b.x.matchNum || 0)));
    const nx = line.find(o => o.x.teamA && o.x.teamB);
    if (!nx || line.indexOf(nx) !== 0) return null;            // 先頭の試合の相手が未定なら待つ
    nx.x.state = "calling";
    notifyWebhook(`【招集】${nx.e.sportName} 第${nx.x.matchNum || '?'}試合(${nx.x.court}) : ${nx.x.teamA} vs ${nx.x.teamB} は間もなく開始します。`);
    return nx.x;
  }
  // 次に入力する試合: 両チームが決まっていて未確定のもの（試合番号順、今の試合より後を優先）
  // 次に入力する試合: まず同じコートの次の試合（男女の種目をまたいで）。なければ同じ種目の次
  function findNextOnCourt(cur, ev) {
    if (!cur?.court) return null;
    const list = [];
    state.events.forEach(e => { if (window.CMCore.venueKey(e) !== window.CMCore.venueKey(ev)) return; [...e.matches, ...(e.loserMatches || [])].forEach(x => { if (x !== cur && !x.isBye && x.court === cur.court && x.state !== "final" && x.teamA && x.teamB) list.push({ e, x }); }); });
    list.sort((a, b) => (a.x.scheduledStart || "").localeCompare(b.x.scheduledStart || "") || ((+a.x.matchNum || 0) - (+b.x.matchNum || 0)));
    return list[0] || null;
  }
  function findNextMatch(cur) {
    if (!currentEvent) return null;
    const all = [...currentEvent.matches, ...(currentEvent.loserMatches || [])]
      .filter(x => x !== cur && x.teamA && x.teamB && x.state !== "final");
    const num = x => Number(x.matchNum) || 9999;
    all.sort((a, b) => num(a) - num(b));
    return all.find(x => num(x) > num(cur)) || all[0] || null;
  }

  function updateMatchStatus(newStatus) {
    if (!currentEvent || !modalMatchKey) return;
    const allM = currentEvent.loserMatches ? [...currentEvent.matches, ...currentEvent.loserMatches] : currentEvent.matches;
    const m = findMatchByKey(allM, modalMatchKey);
    if (!m) return;

    // Only allow changing status if not already final, or if you want to allow it anyway
    if (m.state === "final") {
      if (!confirm("既に勝敗が確定しています。進行中ステータスに戻しますか？")) return;
      m.winner = null;
      const targetArr = m.isLoserMatch ? currentEvent.loserMatches : currentEvent.matches;
      clearFinalLocal(targetArr, m);
    }
    m.state = newStatus;

    // Webhook Notification for Calling status
    if (newStatus === "calling") {
      notifyWebhook(`【招集】${currentEvent.sportName} 第${m.matchNum || '?'}試合(${m.court || '?'}) : ${m.teamA || '未定'} vs ${m.teamB || '未定'} は間もなく開始します。本部またはコートにお集まりください。`);
    }

    saveState();
    renderEventDetail(currentEvent.id);
    closeResultModal();
  }

  let resultModalBound = false;
  function bindResultModal() {
    const overlay = el("resultModal");
    if (!overlay || resultModalBound) return;          // 1回だけ（何度も呼ぶとボタンの動きが重なる）
    resultModalBound = true;
    el("mClose").onclick = closeResultModal;
    overlay.addEventListener("click", e => { if (e.target === overlay) closeResultModal(); });

    // 点数欄: 入力のたびに「確定」ボタンを更新。Enterで確定。Escで閉じる。
    overlay.addEventListener("input", (e) => { if (e.target.matches("#mScoreOpt input")) updateScoreHint(); });
    overlay.addEventListener("keydown", e => {
      if (overlay.classList.contains("hidden")) return;
      if (e.key === "Enter" && e.target.matches("#mScoreOpt input")) {
        e.preventDefault();
        const r = readScoreInput();
        if (r.ok && r.winner) modalFinalize(r.winner, true);
        else updateScoreHint();
      } else if (e.key === "Escape") {
        e.preventDefault(); closeResultModal();
      }
    });

    if (el("mStatusCalling")) el("mStatusCalling").onclick = () => updateMatchStatus("calling");
    if (el("mStatusPlaying")) el("mStatusPlaying").onclick = () => updateMatchStatus("playing");

    el("mWinA").onclick = () => modalFinalize("A");
    el("mWinB").onclick = () => modalFinalize("B");
    el("mDraw").onclick = () => modalFinalize("D");
    el("mAutoCall").onchange = (e) => { state.tournament.autoCall = e.target.checked; saveState(); };
    el("mSave").onclick = () => { const r = readScoreInput(); if (r.ok && r.winner) modalFinalize(r.winner, true); };
    el("mClear").onclick = () => {
      if (!currentEvent || !modalMatchKey) return;
      const allM = currentEvent.loserMatches ? [...currentEvent.matches, ...currentEvent.loserMatches] : currentEvent.matches;
      const m = findMatchByKey(allM, modalMatchKey);
      pushUndoState();
      const targetArr = m.isLoserMatch ? currentEvent.loserMatches : currentEvent.matches;
      clearFinalLocal(targetArr, m); delete m.draw;
      saveState(); renderEventDetail(currentEvent.id); closeResultModal(); renderCourtHub();
      toast("結果を取り消しました", "info", 5000, [{ label: "↩ 元に戻す", fn: () => { performUndo(); renderCourtHub(); } }]);
    };
  }

  // ── Boot ──────────────────────────────────────────────────
  bindClassPicker("cpGradesS", "cpPerGradeS", "cpFormatS", "cpPreviewS", "cpApplyS", "classList", "setupClassCount");

  syncFormFromState();
  renderVersionLog();
  renderEvents();
  show("setupView");
  showWizStep(state.events.length ? 4 : 1);
  if (state.events.length && !isInput()) { setDayMode(true); navOn("navDay"); renderEvents(); } else navOn("navSetup");
  applyRunBadge();
  updateHeaderMeta();
  // 先生用リンクで開いた: 同じ大会に参加して、結果を一緒に入力できるようにする
  (function joinFromLink() {
    const code = new URLSearchParams(location.search).get("t");
    const m = /(?:^|[#&])fbk=([^.&]+)\.([0-9a-f]+)/.exec(location.hash);
    if (!code || !m || !FS) return;
    const cfg = FS.decodeConfig(m[1]);
    if (!cfg) return;
    // リンクの種類でこの端末の役割が決まる（入力係リンク → 入力係、先生用リンク → 先生）
    role = new URLSearchParams(location.search).get("role") === "input" ? "input" : "admin";
    inputVenue = role === "input" ? (new URLSearchParams(location.search).get("venue") || "") : "";
    try {
      if (role === "input") localStorage.setItem(ROLE_KEY, "input"); else localStorage.removeItem(ROLE_KEY);
      if (inputVenue) localStorage.setItem(VENUE_KEY, inputVenue); else localStorage.removeItem(VENUE_KEY);
    } catch {}
    applyRole();
    const cur = state.tournament.liveShare;
    if (cur?.code && cur.code !== code && state.events.length && !confirm("この端末の大会データを、共有されている大会に切り替えます。よろしいですか？")) return;
    FS.setConfig(cfg); _live.inited = false;
    state.tournament.liveShare = { enabled: true, code, secret: m[2] };
    if (!cur || cur.code !== code) { state.tournament.structTs = 0; state.events = []; }   // 受け取った大会で置き換える
    takeSnap();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    history.replaceState(null, "", location.pathname);       // 鍵をアドレスバーに残さない
    toast(role === "input" ? (inputVenue ? `${inputVenue}の入力画面です` : "入力係として参加しました。担当のコートを選んでください") : "共有されている大会に参加しました。結果を入力すると他の先生の画面にも反映されます", "success", 4000);
  })();
  // この端末にまだ大会が無いとき: サイトの「開催中の大会」（site-config.js）をパスコードだけで開けるようにする
  (function offerDefaultJoin() {
    const D = window.CM_DEFAULT;
    if (!D || !D.code || !FS || state.tournament.liveShare?.code || state.events.length) return;
    const box = document.createElement("div");
    box.className = "joinDefault";
    box.style.cssText = "margin:0 0 16px;padding:16px;border:2px solid var(--primary);border-radius:12px;background:var(--surface2,#f8fafc)";
    box.innerHTML = `<div style="font-weight:800;font-size:16px;margin-bottom:6px">📡 開催中の大会を開く</div>`
      + `<div class="small" style="margin-bottom:8px">パスコードを入れると、作成済みの大会（リーグ・トーナメント）がこの端末に読み込まれます。<br>先生・本部用パスコード → 管理画面（全部の操作）／会場のパスコード → その会場の結果入力</div>`
      + `<div style="display:flex;gap:8px;flex-wrap:wrap"><input id="jdPass" type="text" autocomplete="off" placeholder="パスコード" style="flex:1;min-width:160px" />`
      + `<button id="jdGo" class="primary">開く</button></div><div id="jdErr" class="small" style="color:#dc2626;margin-top:6px"></div>`
      + `<div class="small" style="margin-top:8px">新しい大会を一から作るときは、この欄は使わずに下の手順で進めてください。</div>`;
    el("setupView")?.prepend(box);
    const go = async () => {
      const pass = (el("jdPass").value || "").trim(), b = el("jdGo");
      if (!pass) { el("jdErr").textContent = "パスコードを入れてください"; return; }
      b.disabled = true; b.textContent = "確認中…"; el("jdErr").textContent = "";
      try {
        await FS.init(D.fb);
        const got = await FS.unlockWithPasscode(D.code, pass);
        if (!got) { el("jdErr").textContent = "パスコードがちがいます"; return; }
        location.href = pageDir() + "admin.html?t=" + encodeURIComponent(D.code)
          + (got.venue ? "&role=input&venue=" + encodeURIComponent(got.venue) : "")
          + "#fbk=" + FS.encodeConfig(D.fb) + "." + got.secret;
      } catch (e) { el("jdErr").textContent = "確認できませんでした（通信を確認してください）"; }
      finally { b.disabled = false; b.textContent = "開く"; }
    };
    el("jdGo").onclick = go;
    el("jdPass").addEventListener("keydown", e => { if (e.key === "Enter") go(); });
  })();
  // はじめての人向けの入れ方ヒント（「わかった」で以後は出さない）
  try { if (!localStorage.getItem("cm_hint_done")) el("firstHint")?.classList.remove("hidden"); } catch {}
  if (el("firstHintClose")) el("firstHintClose").onclick = () => { el("firstHint").classList.add("hidden"); try { localStorage.setItem("cm_hint_done", "1"); } catch {} };
  bindResultModal();                                    // コート画面からも結果入力を使うので、起動時に準備
  takeSnap();
  applyRole();
  if (isInput()) { show("setupView"); showWizStep(4); }
  renderLiveUI();
  if (liveActive()) { ensureLiveConn().catch(e => setLiveStatus("error", FS.explain(e))); scheduleLivePublish(1200); }

  // ── Admin Panel Toggle ──
  // 試合リスト（右パネル）の開閉。開閉後は表の幅が変わるので描き直す
  var _panelUserChoice = false; // var: 初期化前に renderBracket から参照されても安全
  function setAdminPanelCollapsed(collapsed) {
    const panel = el("adminPanel"), btn = el("btnToggleAdmin");
    if (!panel) return;
    panel.classList.toggle("collapsed", collapsed);
    panel.closest(".grid2")?.classList.toggle("admin-collapsed", collapsed);
    if (btn) { btn.textContent = collapsed ? "◀ 試合一覧" : "隠す ▶"; btn.title = collapsed ? "試合一覧を開く" : "試合一覧を隠す"; }
  }
  if (el("btnToggleAdmin")) el("btnToggleAdmin").onclick = () => {
    _panelUserChoice = true;
    setAdminPanelCollapsed(!el("adminPanel").classList.contains("collapsed"));
    if (currentEvent) renderBracket();
  };

  // ── Bracket Direction Toggle ──
  if (el("btnAutoFit")) el("btnAutoFit").onclick = () => {
    if (!currentEvent) return;
    autoFitCurrentBracket();
    toast("トーナメントツリーを見やすく自動調整しました", "info");
  };

  // 現在のトーナメントツリーをコンテナ幅に合わせて自動調整する共通処理
  function autoFitCurrentBracket() {
    if (!currentEvent) return;
    // 参加チーム数（1回戦のBYE以外×2 ＝ 実参加数の目安）。全チーム数を優先
    const teamCount = (currentEvent.teams?.length)
      || ((currentEvent.matches || []).filter(m => m.round === 1).reduce((n, m) => n + (m.teamA ? 1 : 0) + (m.teamB ? 1 : 0), 0))
      || 8;
    // 「画面に収める」がONだと clientWidth が縮んでいるため一旦解除して実測
    const bracket = el("bracket");
    const wasFit = bracket?.classList.contains("fit-bracket");
    if (wasFit) bracket.classList.remove("fit-bracket");
    // #bracket 自体はコンテンツ幅まで広がってしまうため、スクロール親（.bracketWrap）の
    // 可視幅を測る。これがビューポート/カラム幅に収まった実際の表示領域。
    const wrap = bracket?.closest(".bracketWrap") || bracket?.parentElement;
    const cw = (wrap?.clientWidth) || (bracket?.clientWidth) || 0;
    const dir = state.tournament?.bracketDir || "vertical";
    state.tournament.bracketUI = { ...state.tournament.bracketUI, ...autoFitBracketUI(teamCount, { containerWidth: cw, dir }) };
    saveState();
    if (typeof bindUiPanel === "function") bindUiPanel();
    else if (typeof applyUiToPanel === "function") applyUiToPanel();
    renderBracket();
    if (wasFit && bracket) bracket.classList.add("fit-bracket");
  }

  const btnBracketDir = el("btnBracketDir");
  if (btnBracketDir) {
    btnBracketDir.onclick = () => {
      const cur = state.tournament?.bracketDir || "vertical";
      const next = cur === "vertical" ? "horizontal" : "vertical";
      state.tournament.bracketDir = next;
      saveState();
      btnBracketDir.textContent = next === "horizontal" ? "\u2194 横型" : "\u2195 縦型";
      btnBracketDir.classList.toggle("active-dir", next === "horizontal");
      if (currentEvent) renderEventDetail(currentEvent.id);
    };
    // 初期状態を反映
    const initDir = state.tournament?.bracketDir || "vertical";
    btnBracketDir.textContent = initDir === "horizontal" ? "\u2194 横型" : "\u2195 縦型";
    btnBracketDir.classList.toggle("active-dir", initDir === "horizontal");
  }
  // シードオプションUIのbind
  function bindSeedOptions() {
    const sNone = el("seedNone");
    const sEnabled = el("seedEnabled");
    const sWrap = el("seedCountWrap");
    const sCnt = el("seedCount");
    if (!sNone || !sEnabled || !sWrap) return;

    // 現在のクラス数からbyeCountを計算してhintを更新する
    const updateSeedHint = () => {
      const classes = parseLines(el("classList")?.value || "");
      const n = classes.length;
      if (n < 2) return;
      const bSize = bracketSize(n);
      const byes = bSize - n;
      const hint = sWrap.querySelector(".seedHint");
      if (hint) {
        if (byes > 0) {
          hint.textContent = `推奨: ${byes}（= 不戦勝チーム数）`;
          hint.style.color = "var(--ok)";
        } else {
          hint.textContent = `チーム数がちょうど${bSize}枠（全員対戦あり）`;
          hint.style.color = "var(--muted)";
        }
      }
      // シード有り選択時にbyeCountを初期値に自動設定（変更済みでなければ）
      if (sEnabled.checked && sCnt && byes > 0) {
        if (sCnt.dataset.userSet !== "1") sCnt.value = String(byes);
      }
    };

    const syncUI = () => {
      if (sEnabled.checked) {
        sWrap.classList.remove("hidden");
        sWrap.style.display = "flex";
        updateSeedHint();
      } else {
        sWrap.classList.add("hidden");
      }
    };
    sNone.onchange = syncUI;
    sEnabled.onchange = () => {
      if (sCnt) sCnt.dataset.userSet = "0"; // シード切替時はauto-setを許可
      syncUI();
    };
    if (sCnt) sCnt.addEventListener("input", () => { sCnt.dataset.userSet = "1"; });

    // classList変更時にhintも更新
    el("classList")?.addEventListener("input", () => {
      if (sEnabled.checked) updateSeedHint();
    });

    const mode = state.tournament.seedMode || "none";
    if (mode === "seeded") {
      sEnabled.checked = true;
      if (sCnt) sCnt.value = String(state.tournament.seedCount ?? 2);
    } else {
      sNone.checked = true;
    }
    syncUI();
  }
  bindSeedOptions();

  // === Overtime Tracking Loop ===
  function isMatchOvertime(m, now, durationMin) {
    if (!m.scheduledStart) return false;
    if (m.state === "final" || m.isBye || m.state !== "playing") return false;

    const startObj = parseScheduledTime(m, now);
    const overtimeObj = new Date(startObj.getTime() + (durationMin + 5) * 60000);
    return now >= overtimeObj;
  }

  // ── 定期更新ループ（進行中ハイライト + 延長チェック）──────────────
  setInterval(() => {
    if (!currentEvent) return;
    const now = new Date();
    const durationMin = (currentEvent.settings?.matchMinutes || 10) + (currentEvent.settings?.turnoverMinutes || 2);
    const allM = currentEvent.loserMatches ? [...currentEvent.matches, ...currentEvent.loserMatches] : currentEvent.matches;
    let changed = false;
    allM.forEach(m => {
      if (m.state === "playing") {
        const wasOT = !!m._isOT;
        const isOT = isMatchOvertime(m, now, durationMin);
        if (isOT !== wasOT) {
          m._isOT = isOT;
          changed = true;
        }
      }
    });
    if (changed) renderBracket();
    // 進行中ハイライト更新（1分ごとでよいが、ここで10秒ごとに統合）
    updateOngoingMatches();
  }, 10000); // 10秒ごとにチェック

  // ── 総合ランキング集計 ──────────────────────────────
  const btnSavePoints = el("btnSavePoints");
  if (btnSavePoints) {
    btnSavePoints.onclick = () => {
      state.tournament.pointRules = {
        rank1: Number(el("ptRank1")?.value || 10),
        rank2: Number(el("ptRank2")?.value || 5),
        rank3: Number(el("ptRank3")?.value || 3),
        other: Number(el("ptRankOther")?.value || 1)
      };
      saveState();
      toast("ポイント設定を保存しました");
      if (el("overallRankingArea") && el("overallRankingArea").style.display !== "none") calcOverallRanking();
    };
  }

  // 設定パネルを開くときにポイント値をロード
  const origNavSetupOnclick = el("navSetup")?.onclick;
  if (el("navSetup")) {
    el("navSetup").onclick = () => {
      if (origNavSetupOnclick) origNavSetupOnclick();
      if (state.tournament.pointRules) {
        if (el("ptRank1")) el("ptRank1").value = state.tournament.pointRules.rank1;
        if (el("ptRank2")) el("ptRank2").value = state.tournament.pointRules.rank2;
        if (el("ptRank3")) el("ptRank3").value = state.tournament.pointRules.rank3;
        if (el("ptRankOther")) el("ptRankOther").value = state.tournament.pointRules.other;
      }
    };
  }

  const btnCalcRanking = el("btnCalcRanking");
  if (btnCalcRanking) {
    btnCalcRanking.onclick = () => {
      const area = el("overallRankingArea");
      if (area && area.style.display === "block") {
        area.style.display = "none";
      } else {
        calcOverallRanking();
      }
    };
  }

  function calcOverallRanking() {
    const rules = state.tournament.pointRules || { rank1: 10, rank2: 5, rank3: 3, other: 1 };
    const classPoints = {};
    (state.tournament.classes || []).forEach(c => classPoints[c] = 0);

    (state.events || []).forEach(ev => {
      if (ev.format === "league" || !ev.matches) return; // 現状トーナメントのみの解析

      const allRounds = [...new Set(ev.matches.map(m => m.round))].sort((a, b) => b - a);
      if (allRounds.length === 0) return;
      const finalRound = allRounds[0];
      const semiRound = allRounds.length > 1 ? allRounds[1] : null;

      const finals = ev.matches.filter(m => m.round === finalRound && m.state === "final");
      const semis = semiRound ? ev.matches.filter(m => m.round === semiRound && m.state === "final") : [];

      if (finals.length === 0) return; // 決勝が終わっていない場合は加点しない

      const champion = finals[0].winner === "A" ? finals[0].teamA : (finals[0].winner === "B" ? finals[0].teamB : null);
      const runnerUp = finals[0].winner === "A" ? finals[0].teamB : (finals[0].winner === "B" ? finals[0].teamA : null);

      const thirdPlaces = [];
      semis.forEach(m => {
        const loser = m.winner === "A" ? m.teamB : (m.winner === "B" ? m.teamA : null);
        if (loser) thirdPlaces.push(loser);
      });

      const participants = new Set();
      ev.matches.forEach(m => {
        if (m.teamA) participants.add(m.teamA);
        if (m.teamB) participants.add(m.teamB);
      });

      if (champion && classPoints[champion] !== undefined) classPoints[champion] += rules.rank1;
      if (runnerUp && classPoints[runnerUp] !== undefined) classPoints[runnerUp] += rules.rank2;
      thirdPlaces.forEach(t => {
        if (classPoints[t] !== undefined) classPoints[t] += rules.rank3;
      });

      participants.forEach(t => {
        if (t !== champion && t !== runnerUp && !thirdPlaces.includes(t)) {
          if (classPoints[t] !== undefined) classPoints[t] += rules.other;
        }
      });
    });

    const rankArray = Object.keys(classPoints).map(c => ({ name: c, pt: classPoints[c] })).sort((a, b) => b.pt - a.pt);

    const tbl = el("overallRankingTable");
    if (!tbl) return;

    let html = `<table class="timetable" style="width:100%; border-radius:8px; overflow:hidden;">
      <thead>
        <tr><th style="width:60px; text-align:center;">順位</th><th>クラス</th><th style="width:80px; text-align:center;">合計点</th></tr>
      </thead>
      <tbody>`;

    let currentRank = 1;
    for (let i = 0; i < rankArray.length; i++) {
      if (i > 0 && rankArray[i].pt < rankArray[i - 1].pt) currentRank = i + 1;
      const r = rankArray[i];
      let medal = currentRank === 1 ? "🥇 " : currentRank === 2 ? "🥈 " : currentRank === 3 ? "🥉 " : "";

      html += `<tr>
        <td style="text-align:center; font-weight:bold; color:var(--muted);">${currentRank}</td>
        <td style="font-weight:600;">${medal}${escapeHtml(r.name)}</td>
        <td style="text-align:center; font-weight:900; color:var(--primary); font-size:16px;">${r.pt}</td>
      </tr>`;
    }
    html += `</tbody></table>`;

    tbl.innerHTML = html;
    el("overallRankingArea").style.display = "block";
  }

  // ── キーボードショートカット ──────────────────────────────────
  document.addEventListener('keydown', (e) => {
    // Escape でモーダルを閉じる
    if (e.key === 'Escape') {
      const modals = ['resultModal', 'editMatchupsModal', 'editScheduleModal',
        'eventSettingsModal', 'loserSetupModal', 'advSeedingModal'];
      for (const id of modals) {
        const modal = el(id);
        if (modal && !modal.classList.contains('hidden')) {
          modal.classList.add('hidden');
          e.preventDefault();
          return;
        }
      }
    }
    // Ctrl+Z で元に戻す
    if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
      if (undoStack.length > 0 && currentEvent) {
        e.preventDefault();
        performUndo();
        toast('操作を元に戻しました', 'info');
      }
    }
  });

  // ── 3位決定戦の自動生成ヘルパー ──────────────────────────────
  window.generateThirdPlaceMatch = function(event) {
    if (!event || !event.matches) return;
    const allRounds = [...new Set(event.matches.map(m => m.round))].sort((a, b) => a - b);
    const maxR = allRounds[allRounds.length - 1];
    if (maxR < 2) return;
    const semis = event.matches.filter(m => m.round === maxR - 1);
    if (semis.length !== 2) return;

    // 既に3位決定戦が存在するか確認
    const existing = event.matches.find(m => m.isThirdPlace);
    if (existing) { toast('3位決定戦は既に存在します', 'warn'); return; }

    const maxSlot = Math.max(...event.matches.map(m => m.slot));
    const thirdMatch = {
      round: maxR,
      slot: maxSlot + 1,
      isThirdPlace: true,
      teamA: null,
      teamB: null,
      scoreA: null, scoreB: null,
      winner: null, state: 'pending',
      court: event.settings?.courts?.split(',')[0]?.trim() || 'A',
      scheduledStart: null
    };

    // 準決勝の敗者を自動セット
    semis.forEach((m, i) => {
      if (m.state === 'final' && m.winner) {
        const loser = m.winner === 'A' ? m.teamB : m.teamA;
        if (i === 0) thirdMatch.teamA = loser;
        else thirdMatch.teamB = loser;
      }
    });

    event.matches.push(thirdMatch);
    // 時刻: 3位決定戦を決勝の時間枠に入れ、決勝はその次の枠へ（3位決定戦 → 決勝 の順）
    const finalM = event.matches.find(m => m.round === maxR && !m.isThirdPlace);
    if (finalM && finalM.scheduledStart) {
      const slotMin = (Number(event.settings?.matchMinutes) || 10) + (Number(event.settings?.turnoverMinutes) || 0);
      thirdMatch.scheduledStart = finalM.scheduledStart;
      thirdMatch.court = finalM.court || thirdMatch.court;
      finalM.scheduledStart = new Date(new Date(finalM.scheduledStart).getTime() + slotMin * 60000).toISOString();
    }
    assignMatchNumbers(event);
    saveState();
    toast('3位決定戦を追加しました', 'info');
    if (currentEvent && currentEvent.id === event.id) renderEventDetail(event.id);
  };

  statusBar.textContent = "status: admin ready (v1.5.0)";

})();
