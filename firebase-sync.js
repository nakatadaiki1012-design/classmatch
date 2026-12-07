// クラスマッチ: Firebase Realtime Database によるリアルタイム共有（admin.html / viewer.html 共通）
// 管理画面が public/ に書き込み、生徒用画面が購読する。SDK は必要になった時に読み込む。
(function () {
  const SDK_VERSION = "10.14.1";
  const SDK = [
    `https://www.gstatic.com/firebasejs/${SDK_VERSION}/firebase-app-compat.js`,
    `https://www.gstatic.com/firebasejs/${SDK_VERSION}/firebase-database-compat.js`,
  ];
  const CFG_KEY = "cm_fb_config";
  const APP_NAME = "classmatch";

  // Realtime Database のセキュリティルール（管理者の鍵を持つ人だけが書き込める）
  // Realtime Database のセキュリティルール
  // ・public（結果）は誰でも読めるが、書けるのは「鍵（secret）」を知っている端末だけ
  //   書くときは同じ更新の中で auth/k（鍵）と auth/ts（サーバー時刻 now）も書く。
  //   auth は読めないので、鍵を知らない人は public を書き換えられない
  // ・keys/{パスコードのハッシュ} に鍵を置く。パスコードを知っている人だけがその場所を読めて、鍵を受け取れる
  const RULES = `{
  "rules": {
    "tournaments": {
      "$code": {
        "secret": {
          ".read": false,
          ".write": "!data.exists() || data.val() === newData.val()"
        },
        "auth": {
          ".read": false,
          ".write": "newData.child('k').val() === (data.parent().child('secret').exists() ? data.parent().child('secret').val() : newData.parent().child('secret').val())"
        },
        "public": {
          ".read": true,
          ".write": "newData.parent().child('auth/ts').val() === now && newData.parent().child('auth/k').val() === newData.parent().child('secret').val()",
          ".validate": "!newData.exists() || newData.hasChildren(['tournament'])"
        },
        "keys": {
          "$h": {
            ".read": true,
            ".write": "newData.parent().parent().child('auth/ts').val() === now && newData.parent().parent().child('auth/k').val() === newData.parent().parent().child('secret').val()"
          }
        }
      }
    }
  }
}`;

  let app = null, db = null, sdkPromise = null;

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src; s.async = false;
      s.onload = resolve; s.onerror = () => reject(new Error("Firebase SDKを読み込めません（インターネット接続を確認してください）"));
      document.head.appendChild(s);
    });
  }
  function loadSdk() {
    if (window.firebase && window.firebase.database) return Promise.resolve();
    if (!sdkPromise) sdkPromise = SDK.reduce((p, src) => p.then(() => loadScript(src)), Promise.resolve()).catch(e => { sdkPromise = null; throw e; });
    return sdkPromise;
  }

  // ── 設定 ─────────────────────────────────────
  function normalize(cfg) {
    const c = Object.assign({}, cfg);
    if (!c.databaseURL && c.projectId) c.databaseURL = `https://${c.projectId}-default-rtdb.firebaseio.com`;
    return c;
  }
  function validate(cfg) {
    if (!cfg || typeof cfg !== "object") return "設定を読み取れませんでした";
    if (!cfg.apiKey) return "apiKey が見つかりません";
    if (!cfg.projectId) return "projectId が見つかりません";
    return "";
  }
  // Firebase コンソールの「const firebaseConfig = { ... };」や JSON を読み取る（evalは使わない）
  function parseConfigText(text) {
    const src = String(text || "");
    // 設定の { } を探す。コンソールの完全版には import { initializeApp } などの { } も含まれるので、
    // 「apiKey」を含む { } を起点にする
    let start = -1;
    const k = src.search(/["']?apiKey["']?\s*:/);
    if (k >= 0) start = src.lastIndexOf("{", k);
    else start = src.indexOf("{");
    if (start < 0) return null;
    // 対応する } まで（文字列の中の { } は数えない）
    let depth = 0, end = -1, q = null;
    for (let i = start; i < src.length; i++) {
      const c = src[i];
      if (q) { if (c === "\\") i++; else if (c === q) q = null; continue; }
      if (c === '"' || c === "'") { q = c; continue; }
      if (c === "/" && src[i + 1] === "/") { while (i < src.length && src[i] !== "\n") i++; continue; }
      if (c === "{") depth++;
      else if (c === "}") { depth--; if (depth === 0) { end = i; break; } }
    }
    if (end < 0) return null;
    const body = src.slice(start, end + 1);
    // 1文字ずつ読み、文字列の外だけを整える（"https://..." の // をコメントと誤認しない）
    let out = "", i = 0;
    while (i < body.length) {
      const ch = body[i];
      if (ch === '"' || ch === "'") {                       // 文字列はそのまま（ダブルクォートに統一）
        const qq = ch; let j = i + 1, str = "";
        while (j < body.length && body[j] !== qq) { if (body[j] === "\\") { str += body[j] + (body[j + 1] || ""); j += 2; } else { str += body[j]; j++; } }
        out += '"' + str.replace(/"/g, '\\"') + '"'; i = j + 1; continue;
      }
      if (ch === "/" && body[i + 1] === "/") { while (i < body.length && body[i] !== "\n") i++; continue; }          // 行コメント
      if (ch === "/" && body[i + 1] === "*") { const e = body.indexOf("*/", i + 2); i = e < 0 ? body.length : e + 2; continue; }  // ブロックコメント
      out += ch; i++;
    }
    out = out.replace(/([{,]\s*)([A-Za-z_$][\w$]*)\s*:/g, '$1"$2":').replace(/,\s*([}\]])/g, "$1");   // キーに引用符・末尾カンマ除去
    try { return JSON.parse(out); } catch { return null; }
  }
  function getConfig() {
    try { const c = JSON.parse(localStorage.getItem(CFG_KEY) || "null"); return c && !validate(c) ? normalize(c) : null; } catch { return null; }
  }
  function setConfig(cfg) { localStorage.setItem(CFG_KEY, JSON.stringify(normalize(cfg))); }
  function clearConfig() { localStorage.removeItem(CFG_KEY); }
  // 生徒用リンクに入れる（URLセーフなbase64）。設定値は公開前提の値でパスワードではない
  function encodeConfig(cfg) {
    const c = normalize(cfg), keep = {};
    ["apiKey", "authDomain", "databaseURL", "projectId", "appId"].forEach(k => { if (c[k]) keep[k] = c[k]; });
    return btoa(unescape(encodeURIComponent(JSON.stringify(keep)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function decodeConfig(s) {
    try {
      const b = String(s).replace(/-/g, "+").replace(/_/g, "/"); const pad = "=".repeat((4 - b.length % 4) % 4);
      const c = JSON.parse(decodeURIComponent(escape(atob(b + pad)))); return validate(c) ? null : normalize(c);
    } catch { return null; }
  }

  // ── 接続 ─────────────────────────────────────
  async function init(cfg) {
    cfg = normalize(cfg || getConfig());
    const err = validate(cfg); if (err) throw new Error(err);
    await loadSdk();
    const fb = window.firebase;
    app = fb.apps.find(a => a.name === APP_NAME) || fb.initializeApp(cfg, APP_NAME);
    db = app.database();
    return db;
  }
  const need = () => { if (!db) throw new Error("Firebaseに接続していません"); return db; };

  function makeCode() {
    const abc = "abcdefghjkmnpqrstuvwxyz23456789";   // 紛らわしい文字(i l o 0 1)を除く
    const a = new Uint32Array(8); crypto.getRandomValues(a);
    return Array.from(a, x => abc[x % abc.length]).join("");
  }
  function makeSecret() {
    const a = new Uint8Array(18); crypto.getRandomValues(a);
    return Array.from(a, x => x.toString(16).padStart(2, "0")).join("");
  }

  // 生徒に見せてよい内容だけを取り出す（管理PIN・Webhook・鍵などは含めない）
  function publicState(state) {
    const t = state.tournament || {};
    const pub = {
      tournament: {
        name: t.name || "", date: t.date || "", place: t.place || "",
        classes: t.classes || [], bracketOrient: t.bracketOrient === "v" ? "v" : "h",
        tickerText: t.tickerText || "", updatedAt: t.updatedAt || "", structTs: t.structTs || 0,
        weather: t.weather || {}, weatherTs: t.weatherTs || 0,
        noDraw: !!t.noDraw, noDrawTs: t.noDrawTs || 0,
        showDay: Number(t.showDay) || 0, showDayTs: t.showDayTs || 0,   // 先生が決めた「見せる日」（0 は日付で自動）     // 体育委員の画面に「引き分け」を出さない設定
        days: t.days || [], mode: t.mode || "",
        run: t.run === "practice" ? "practice" : "", runTs: t.runTs || 0, practiceClock: t.practiceClock || "", practiceAt: t.practiceAt || 0,
      },
      events: state.events || [],
    };
    return JSON.parse(JSON.stringify(pub));          // undefined を除く（Firebaseは undefined を拒否する）
  }

  // 管理側: 公開データを書き込む。secret が一致しない/ルール未設定の場合は reject
  function publish(code, secret, state) {
    const pub = publicState(state);
    pub.pubAt = window.firebase.database.ServerValue.TIMESTAMP;   // サーバー時刻（端末の時計に依存しない）
    const TS = window.firebase.database.ServerValue.TIMESTAMP;
    return need().ref("tournaments/" + code).update({ secret, public: pub, "auth/k": secret, "auth/ts": TS });
  }

  // ── 体育委員の入力パスコード ──
  // パスコードから場所の名前（ハッシュ）を作る。大会ごとに違う値になるよう共有コードも混ぜる
  async function passHash(code, pass) {
    const txt = "classmatch:" + code + ":" + String(pass || "").trim();
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(txt));
    return Array.from(new Uint8Array(buf), x => x.toString(16).padStart(2, "0")).join("");
  }
  // 先生: パスコードを設定（前のパスコードは使えなくする）
  // venue を渡すと「その会場だけ」のパスコード（入力画面がその会場の試合だけになる）
  async function setPasscode(code, secret, pass, oldHash, venue) {
    const h = await passHash(code, pass);
    const TS = window.firebase.database.ServerValue.TIMESTAMP;
    const upd = { secret, "auth/k": secret, "auth/ts": TS };
    upd["keys/" + h] = venue ? { s: secret, v: venue } : secret;
    if (oldHash && oldHash !== h) upd["keys/" + oldHash] = null;
    await need().ref("tournaments/" + code).update(upd);
    return h;
  }
  async function clearPasscode(code, secret, oldHash) {
    if (!oldHash) return;
    const TS = window.firebase.database.ServerValue.TIMESTAMP;
    await need().ref("tournaments/" + code).update({ secret, "auth/k": secret, "auth/ts": TS, ["keys/" + oldHash]: null });
  }
  // 体育委員: パスコードが合っていれば { secret, venue } が返る（違えば null）
  async function unlockWithPasscode(code, pass) {
    const h = await passHash(code, pass);
    const snap = await need().ref("tournaments/" + code + "/keys/" + h).once("value");
    const v = snap.val();
    if (typeof v === "string" && v) return { secret: v, venue: "" };
    if (v && typeof v.s === "string" && v.s) return { secret: v.s, venue: String(v.v || "") };
    return null;
  }

  // 生徒側: 公開データの購読。返り値は購読解除関数
  function subscribe(code, onData, onError) {
    const ref = need().ref("tournaments/" + code + "/public");
    const h = ref.on("value", snap => onData(snap.val()), err => onError && onError(err));
    return () => ref.off("value", h);
  }
  function onConnection(cb) {
    const ref = need().ref(".info/connected");
    const h = ref.on("value", s => cb(!!s.val()));
    return () => ref.off("value", h);
  }
  function onServerOffset(cb) {
    const ref = need().ref(".info/serverTimeOffset");
    const h = ref.on("value", s => cb(Number(s.val()) || 0));
    return () => ref.off("value", h);
  }

  // エラーを日本語の案内にする
  function explain(e) {
    const m = String((e && (e.code || e.message)) || e);
    if (/PERMISSION_DENIED|permission/i.test(m)) return "書き込みが拒否されました。Realtime Database の「ルール」に表示のルールを貼り付けて公開（Publish）してください。";
    if (/network|offline|Failed to fetch/i.test(m)) return "インターネットに接続できません。";
    if (/databaseURL|Can't determine Firebase Database URL/i.test(m)) return "databaseURL が見つかりません。Realtime Database を作成してから、設定をコピーし直してください。";
    return m;
  }

  window.FirebaseSync = {
    RULES, init, publish, subscribe, passHash, setPasscode, clearPasscode, unlockWithPasscode, onConnection, onServerOffset, publicState,
    getConfig, setConfig, clearConfig, parseConfigText, encodeConfig, decodeConfig, validate,
    makeCode, makeSecret, explain, get connected() { return !!db; },
    // 後方互換: 以前のコードが参照していた enabled / save は使わない
    enabled: false,
  };
})();
