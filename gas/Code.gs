/**
 * クラスマッチ（Googleスプレッドシート版）
 * 使い方:
 *  1) 新しいスプレッドシートを作る → 拡張機能 → Apps Script → このファイルの中身を全部貼って保存
 *  2) 関数「setup」を1回実行（最初だけ権限の確認が出ます）→ シートが自動で作られます
 *  3) 「結果入力」シートの 点A・点B（同点のトーナメントは「勝ち」に A か B）を入れると、
 *     「リーグ表」「トーナメント」「総合」が自動で更新されます
 */

// ───────── 大会の中身（マニュアルの表と同じ）─────────
var START = [9, 10];                       // 9:10 開始
// ★天気: 日ごとに '雨' か '晴'。変えたら setup をもう一度実行（結果は消えます）
//   雨: バスケ・卓球・ドッジボール ／ 晴: バスケ・バレー・サッカー
var WEATHER = { 1: '雨', 2: '雨' };
// 行の並び（結果入力シートの列）
var C_A = 7, C_SA = 8, C_SB = 9, C_B = 10, C_PICK = 11;
function sportsOf(day) { return WEATHER[day] === '雨' ? [['バスケ', 'バスケ'], ['卓球', 'バレー']] : [['バスケ', 'バスケ'], ['バレー', 'バレー'], ['サッカー', 'サッカー']]; }   // [表示名, リーグの組の名前]
function lkey(sp) { return sp === '卓球' ? 'バレー' : sp; }
var GROUPS = ['A', 'B', 'C', 'D', 'E', 'F'];
var PAIRS = [[0, 1], [1, 2], [2, 3], [0, 2], [1, 3], [0, 3]];   // A-B, B-C, C-D, A-C, B-D, A-D
// リーグの組（A,B,C,D の順）
var LEAGUES = {
  'バスケ|男子': ['3-6,3-8,2-8,1-1', '3-4,3-7,2-7,1-7', '3-1,2-5,2-6,1-6', '3-2,2-1,2-2,1-5', '3-5,2-3,1-2,1-8', '3-3,2-4,1-3,1-4'],
  'バスケ|女子': ['3-7,3-6,2-1,1-5', '3-5,3-2,2-3,1-4', '3-8,2-7,2-6,1-6', '3-4,2-4,2-5,1-7', '3-3,2-2,1-1,1-8', '3-1,2-8,1-3,1-2'],
  'バレー|男子': ['3-5,3-6,2-5,1-4', '3-2,3-3,2-6,1-3', '3-4,2-1,2-8,1-2', '3-1,2-2,2-3,1-6', '3-8,2-7,1-7,1-8', '3-7,2-4,1-5,1-1'],
  'バレー|女子': ['3-6,3-8,2-8,1-8', '3-7,3-4,2-7,1-7', '3-5,2-5,2-3,1-3', '3-2,2-6,2-1,1-1', '3-1,2-2,1-5,1-4', '3-3,2-4,1-2,1-6'],
  'サッカー|男子': ['3-8,3-7,2-4,1-4', '3-1,3-5,2-5,1-7', '3-4,2-2,2-7,1-8', '3-6,2-3,2-8,1-1', '3-3,2-6,1-3,1-2', '3-2,2-1,1-5,1-6'],
  'サッカー|女子': ['3-4,3-3,2-4,1-1', '3-8,3-6,2-3,1-4', '3-1,2-2,2-7,1-5', '3-5,2-1,2-5,1-2', '3-7,2-8,1-8,1-7', '3-2,2-6,1-6,1-3']
};
var COURT = { 'バスケ': '体育館', 'バレー': 'テニスコート', '卓球': '卓球場', 'サッカー': 'グラウンド', 'ドッジ': '武道場' };
// ドッジボール（雨天・男女混合）1回戦 ①〜⑫
var DODGE = ['3-8,2-4', '1-4,2-5', '1-7,3-7', '3-1,2-2', '2-7,1-8', '2-3,3-5', '3-4,2-8', '1-1,2-6', '1-3,3-6', '3-3,1-2', '2-1,1-5', '1-6,3-2'];
// 2日目（上位・下位あわせて28試合）: [番号, 区分, A, B]  A1=リーグA1位 / W3=第3試合の勝者 / L3=第3試合の敗者
var DAY2 = [
  [1, '上位', 'A1', 'B2'], [2, '上位', 'C1', 'D2'], [3, '上位', 'E1', 'F2'], [4, '上位', 'A2', 'B1'], [5, '上位', 'C2', 'D1'], [6, '上位', 'E2', 'F1'],
  [7, '下位', 'A3', 'B4'], [8, '下位', 'C3', 'D4'], [9, '下位', 'E3', 'F4'], [10, '下位', 'A4', 'B3'], [11, '下位', 'C4', 'D3'], [12, '下位', 'E4', 'F3'],
  [13, '上位・敗者戦', 'L1', 'L2'], [14, '上位・敗者戦', 'L3', 'L4'], [15, '上位・敗者戦', 'L5', 'L6'],
  [16, '下位・敗者戦', 'L7', 'L8'], [17, '下位・敗者戦', 'L9', 'L10'], [18, '下位・敗者戦', 'L11', 'L12'],
  [19, '上位', 'W2', 'W3'], [20, '上位', 'W4', 'W5'], [21, '下位', 'W8', 'W9'], [22, '下位', 'W10', 'W11'],
  [23, '上位・準決勝', 'W1', 'W19'], [24, '上位・準決勝', 'W6', 'W20'], [25, '下位・準決勝', 'W7', 'W21'], [26, '下位・準決勝', 'W12', 'W22'],
  [27, '下位・決勝', 'W25', 'W26'], [28, '上位・決勝', 'W23', 'W24']
];
// ドッジ（29試合）
var DODGE_T = (function () {
  var t = [];
  for (var i = 0; i < 12; i++) t.push([i + 1, '1回戦', DODGE[i].split(',')[0], DODGE[i].split(',')[1]]);
  for (var j = 0; j < 6; j++) t.push([13 + j, '1回戦敗者戦', 'L' + (2 * j + 1), 'L' + (2 * j + 2)]);
  t.push([19, '2回戦', 'W2', 'W3'], [20, '2回戦', 'W4', 'W5'], [21, '2回戦', 'W8', 'W9'], [22, '2回戦', 'W10', 'W11'],
    [23, '準々決勝', 'W1', 'W19'], [24, '準々決勝', 'W6', 'W20'], [25, '準々決勝', 'W7', 'W21'], [26, '準々決勝', 'W12', 'W22'],
    [27, '準決勝', 'W23', 'W24'], [28, '準決勝', 'W25', 'W26'], [29, '決勝', 'W27', 'W28']);
  return t;
})();
var POINTS = { '上位': [6, 5, 3], '下位': [4, 3, 2] };

// ───────── 計算（シートに依存しない部分）─────────
function hhmm(n, step) { var m = START[0] * 60 + START[1] + n * step; return Math.floor(m / 60) + ':' + ('0' + (m % 60)).slice(-2); }
function num(v) { return v === '' || v === null || v === undefined || isNaN(Number(v)) ? null : Number(v); }

/** 入力シートの最初の中身（見出しをのぞく行の配列）を作る */
function buildRows() {
  var rows = [];   // [日, 種目, 男女, No, 時刻, 会場, 区分, A, 点A, 点B, B, 結果]
  sportsOf(1).forEach(function (sp) {
    ['男子', '女子'].forEach(function (g) {
      var L = LEAGUES[sp[1] + '|' + g].map(function (x) { return x.split(','); });
      for (var n = 0; n < 36; n++) {
        var gi = n % 6, p = PAIRS[Math.floor(n / 6)];
        rows.push([1, sp[0], g, n + 1, hhmm(n, 5), COURT[sp[0]], 'リーグ' + GROUPS[gi], L[gi][p[0]], '', '', L[gi][p[1]], '']);
      }
    });
  });
  if (WEATHER[1] === '雨') DODGE_T.forEach(function (d) { rows.push([1, 'ドッジ', '混合', d[0], hhmm(d[0] - 1, 6), COURT['ドッジ'], d[1], d[2], '', '', d[3], '']); });
  sportsOf(2).forEach(function (sp) {
    ['男子', '女子'].forEach(function (g) {
      DAY2.forEach(function (d) { rows.push([2, sp[0], g, d[0], hhmm(d[0] - 1, 7), COURT[sp[0]], d[1], d[2], '', '', d[3], '']); });
    });
  });
  if (WEATHER[2] === '雨') DODGE_T.forEach(function (d) { rows.push([2, 'ドッジ', '混合', d[0], hhmm(d[0] - 1, 7), COURT['ドッジ'], d[1], d[2], '', '', d[3], '']); });
  return rows;
}

/** 1試合の結果: 'A' | 'B' | 'D'(引き分け) | null(まだ)。
 *  pick=「結果」の欄（「3-6 の勝ち」「引き分け」）が最優先。空なら点数（点A・点B）で決める。allowDraw=リーグ */
function resultOf(pick, a, b, sa, sb, allowDraw) {
  pick = String(pick === null || pick === undefined ? '' : pick).trim();
  if (pick) {
    if (/^引き分け|^△/.test(pick)) return allowDraw ? 'D' : null;
    var nm = pick.replace(/\s*の勝ち$/, '').trim();
    if (nm === String(a)) return 'A'; if (nm === String(b)) return 'B';
    if (/^A$/i.test(nm)) return 'A'; if (/^B$/i.test(nm)) return 'B';
    return null;                                   // 古い名前が残っている（前の試合の結果が変わった）→ 未入力あつかい
  }
  sa = num(sa); sb = num(sb);
  if (sa !== null && sb !== null) { if (sa > sb) return 'A'; if (sb > sa) return 'B'; if (allowDraw) return 'D'; }
  return null;
}

/** リーグの順位（勝点 → 直接対決 → 得失点差 → 総得点 → くじ）。ms=[{a,b,sa,sb,res}] */
function standings(teams, ms, lot) {
  function table(ts, list) {
    var t = {}; ts.forEach(function (x) { t[x] = { team: x, pts: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, played: 0 }; });
    list.forEach(function (m) {
      if (!m.res || !t[m.a] || !t[m.b]) return;
      var A = t[m.a], B = t[m.b], sa = num(m.sa), sb = num(m.sb);
      if (sa !== null && sb !== null) { A.gf += sa; A.ga += sb; B.gf += sb; B.ga += sa; }
      if (m.res === 'A') { A.pts += 3; A.w++; B.l++; } else if (m.res === 'B') { B.pts += 3; B.w++; A.l++; } else { A.pts++; B.pts++; A.d++; B.d++; }
      A.played++; B.played++;
    });
    return t;
  }
  var t = table(teams, ms), arr = teams.map(function (x) { return t[x]; });
  arr.forEach(function (r) {
    var tied = arr.filter(function (o) { return o.pts === r.pts; }).map(function (o) { return o.team; });
    r.h2h = tied.length > 1 ? table(tied, ms.filter(function (m) { return tied.indexOf(m.a) >= 0 && tied.indexOf(m.b) >= 0; }))[r.team].pts : 0;
    r.gd = r.gf - r.ga;
  });
  lot = lot || [];
  function cmp(x, y) { return (y.pts - x.pts) || (y.h2h - x.h2h) || (y.gd - x.gd) || (y.gf - x.gf); }
  function lotPos(x) { var i = lot.indexOf(x.team); return i < 0 ? 99 : i; }
  arr.sort(function (x, y) { return cmp(x, y) || (lotPos(x) - lotPos(y)) || (teams.indexOf(x.team) - teams.indexOf(y.team)); });
  var done = ms.length > 0 && ms.every(function (m) { return !!m.res; });
  arr.forEach(function (r, i) {
    var p = arr[i - 1], same = p && cmp(p, r) === 0, decided = same && lotPos(p) < 99 && lotPos(r) < 99;
    r.rank = same && !decided ? p.rank : i + 1;
    r.tie = false; if (same && !decided && done) { r.tie = true; p.tie = true; }
    r.done = done;
  });
  return arr;
}

/** 全部の計算。rows=入力シートの行、lots={ '種目|男女|A': ['3-6','1-1',...] } */
function compute(rows, lots) {
  lots = lots || {};
  var out = { names: [], leagues: [], tours: [], overall: [], results: {} };
  var ev = {};   // '日|種目|男女' → 行の番号の配列
  var disp = {};   // 表示用の種目名
  rows.forEach(function (r, i) { var k = r[0] + '|' + lkey(r[1]) + '|' + r[2]; (ev[k] = ev[k] || []).push(i); disp[k] = r[1] + '|' + r[2]; });
  var rankOf = {};   // '種目|男女' → { A1: '3-6', ... }
  // 1日目リーグ
  Object.keys(LEAGUES).forEach(function (key) {
    var idx = ev['1|' + key] || [], L = LEAGUES[key].map(function (s) { return s.split(','); }), ranks = {};
    if (!idx.length) { rankOf[key] = ranks; return; }
    GROUPS.forEach(function (G, gi) {
      var ms = idx.filter(function (i) { return rows[i][6] === 'リーグ' + G; }).map(function (i) {
        var r = rows[i]; return { a: r[C_A], b: r[C_B], sa: r[C_SA], sb: r[C_SB], res: resultOf(r[C_PICK], r[C_A], r[C_B], r[C_SA], r[C_SB], true), no: r[3], time: r[4] };
      });
      var st = standings(L[gi], ms, lots[key + '|' + G]);
      var ok = st.length && st[0].done && !st.some(function (x) { return x.tie; });
      st.forEach(function (x, i) { if (ok) ranks[G + (i + 1)] = x.team; });
      ms.forEach(function (m, j) { var i = idx.filter(function (i) { return rows[i][6] === 'リーグ' + G; })[j]; out.results[i] = m.res === 'A' ? m.a + ' の勝ち' : m.res === 'B' ? m.b + ' の勝ち' : m.res === 'D' ? '引き分け' : ''; });
      out.leagues.push({ key: key, name: disp['1|' + key] || key, group: G, teams: L[gi], st: st, ms: ms });
    });
    rankOf[key] = ranks;
  });
  // トーナメント（2日目・ドッジ）
  var pts = {}, medal = {};
  function add(t, p, tier) { if (!t) return; pts[t] = (pts[t] || 0) + p; (medal[t] = medal[t] || []).push(tier); }
  Object.keys(ev).forEach(function (k) {
    var parts = k.split('|'), day = Number(parts[0]), key = parts[1] + '|' + parts[2];
    if (day === 1 && LEAGUES[key] && /^リーグ/.test(String(rows[ev[k][0]][6]))) return;
    var idx = ev[k], byNo = {}, res = {}, nameA = {}, nameB = {};
    idx.forEach(function (i) { byNo[rows[i][3]] = i; });
    var def = parts[1] === 'ドッジ' ? DODGE_T : DAY2, ranks = rankOf[key] || {};
    function resolve(tok) {
      var m = /^([WL])(\d+)$/.exec(tok); if (m) { var r = res[m[2]]; if (!r) return null; return m[1] === 'W' ? r.w : r.l; }
      if (/^[A-F][1-4]$/.test(tok)) return ranks[tok] || null;
      return tok;
    }
    function label(tok) {
      var m = /^([WL])(\d+)$/.exec(tok); if (m) return '第' + m[2] + '試合の' + (m[1] === 'W' ? '勝者' : '敗者');
      if (/^[A-F][1-4]$/.test(tok)) return 'リーグ' + tok[0] + ' ' + tok[1] + '位';
      return tok;
    }
    var list = [];
    def.slice().sort(function (x, y) { return x[0] - y[0]; }).forEach(function (d) {
      var i = byNo[d[0]]; if (i === undefined) return;
      var a = resolve(d[2]), b = resolve(d[3]), r = rows[i], w = a && b ? resultOf(r[C_PICK], a, b, r[C_SA], r[C_SB], false) : null;
      if (w) res[d[0]] = { w: w === 'A' ? a : b, l: w === 'A' ? b : a };
      out.results[i] = w ? (w === 'A' ? a : b) + ' の勝ち' : '';
      out.names.push({ row: i, a: a || label(d[2]), b: b || label(d[3]), ready: !!(a && b) });
      list.push({ no: d[0], time: r[4], stage: d[1], a: a || label(d[2]), b: b || label(d[3]), sa: r[C_SA], sb: r[C_SB], winner: res[d[0]] ? res[d[0]].w : '' });
    });
    out.tours.push({ day: day, key: disp[k] || key, list: list });
    // 総合得点（2日目だけ。ドッジは上位あつかい）
    if (day !== 2) return;
    if (parts[1] === 'ドッジ') {
      if (res[29]) { add(res[29].w, 6, 1); add(res[29].l, 5, 2); } if (res[27]) add(res[27].l, 3, 3); if (res[28]) add(res[28].l, 3, 3);
    } else {
      if (res[28]) { add(res[28].w, 6, 1); add(res[28].l, 5, 2); } if (res[23]) add(res[23].l, 3, 3); if (res[24]) add(res[24].l, 3, 3);
      if (res[27]) { add(res[27].w, 4, 4); add(res[27].l, 3, 5); } if (res[25]) add(res[25].l, 2, 6); if (res[26]) add(res[26].l, 2, 6);
    }
  });
  var all = {}; Object.keys(LEAGUES).forEach(function (k) { LEAGUES[k].forEach(function (s) { s.split(',').forEach(function (c) { all[c] = 1; }); }); });
  out.overall = Object.keys(all).map(function (c) { return { team: c, pts: pts[c] || 0, medal: (medal[c] || []).sort() }; });
  function cmpM(x, y) { for (var i = 0; i < 12; i++) { var p = x.medal[i] || 99, q = y.medal[i] || 99; if (p !== q) return p - q; } return 0; }
  out.overall.sort(function (x, y) { return (y.pts - x.pts) || cmpM(x, y) || (x.team < y.team ? -1 : 1); });
  out.overall.forEach(function (r, i) { var p = out.overall[i - 1]; r.rank = p && p.pts === r.pts && cmpM(p, r) === 0 ? p.rank : i + 1; });
  return out;
}

/**
 * 山型のトーナメント表の配置を作る（シートに依存しない）。
 * defs=[番号,区分,A,B]、root=決勝の番号、list=compute の tours[].list
 * 返り値: { rows, cols, cells:[{r,c,text,kind}], h:[{r,c1,c2}], v:[{c,r1,r2}] }  ※ r,c は 0 から。名前の列は偶数、線の列は奇数
 */
function bracketLayout(defs, root, list) {
  var def = {}, info = {}; defs.forEach(function (d) { def[d[0]] = d; }); list.forEach(function (m) { info[m.no] = m; });
  var next = 0, cells = [], h = [], v = [], maxCol = 0;
  function node(tok, parentNo, side) {
    var m = /^W(\d+)$/.exec(tok), pm = info[parentNo] || {}, name = side === 'A' ? pm.a : pm.b, sc = side === 'A' ? pm.sa : pm.sb;
    var win = pm.winner && name === pm.winner, n;
    if (m && def[m[1]]) {
      var d = def[m[1]], a = node(d[2], d[0], 'A'), b = node(d[3], d[0], 'B'), col = Math.max(a.col, b.col) + 1, row = Math.floor((a.row + b.row) / 2), me = info[d[0]] || {};
      // 線の種類: win=勝ち上がった側（赤・太）／lose=負けた側（うすい灰色・細）／none=まだ
      var ka = me.winner ? (me.winner === me.a ? 'win' : 'lose') : 'none', kb = me.winner ? (me.winner === me.b ? 'win' : 'lose') : 'none';
      h.push({ r: a.row, c1: a.col * 2, c2: col * 2 - 1, k: ka }); h.push({ r: b.row, c1: b.col * 2, c2: col * 2 - 1, k: kb });
      if (row >= a.row + 1) v.push({ c: col * 2 - 1, r1: a.row + 1, r2: row, k: ka });
      if (b.row >= row + 1) v.push({ c: col * 2 - 1, r1: row + 1, r2: b.row, k: kb });
      cells.push({ r: row + 1, c: col * 2, text: '第' + d[0] + '試合 ' + (me.time || ''), kind: 'info' });
      n = { col: col, row: row, text: me.winner || '' };
    } else { n = { col: 0, row: next, text: name || tok }; next += 2; }
    maxCol = Math.max(maxCol, n.col);
    if (parentNo !== null) cells.push({ r: n.row, c: n.col * 2, text: n.text + (n.text && sc !== '' && sc !== null && sc !== undefined ? '　' + sc : ''), kind: !n.text ? 'empty' : win ? 'win' : (pm.winner ? 'lose' : (/位$|試合の/.test(n.text) ? 'wait' : 'name')) });
    return n;
  }
  var top = node('W' + root, null, 'A');
  h.push({ r: top.row, c1: top.col * 2, c2: top.col * 2, k: top.text ? 'win' : 'none' });
  cells.push({ r: top.row, c: top.col * 2, text: top.text ? '🏆 ' + top.text : '', kind: 'champ' });
  return { rows: next, cols: maxCol * 2 + 1, cells: cells, h: h, v: v };
}

/** 山型シートに並べる表の一覧: [{title, defs, root, list, losers}] */
function bracketPlan(out) {
  var plan = [];
  out.tours.slice().sort(function (x, y) { return (x.day - y.day) || (x.key < y.key ? -1 : 1); }).forEach(function (T) {
    var name = T.day + '日目 ' + T.key.replace('|', ' ');
    function losers(re) { return T.list.filter(function (m) { return re.test(m.stage); }); }
    if (T.key.indexOf('ドッジ') === 0) plan.push({ title: name, defs: DODGE_T, root: 29, list: T.list, losers: losers(/敗者戦/) });
    else {
      plan.push({ title: name + ' 上位トーナメント', defs: DAY2, root: 28, list: T.list, losers: losers(/^上位・敗者戦/) });
      plan.push({ title: name + ' 下位トーナメント', defs: DAY2, root: 27, list: T.list, losers: losers(/^下位・敗者戦/) });
    }
  });
  return plan;
}

// ───────── シートの読み書き ─────────
var S_BR = '山型';
var S_IN = '結果入力', S_LG = 'リーグ表', S_TN = 'トーナメント', S_OV = '総合', S_LOT = 'くじ', S_HOW = '使い方';
var HEAD = ['日', '種目', '男女', 'No', '時刻', '会場', '区分', 'クラスA', '点A', '点B', 'クラスB', '勝ち（選ぶ）', '結果（自動）'];
var WIDTH = [36, 64, 48, 40, 56, 78, 104, 76, 52, 52, 76, 130, 130];
var NIN = 12;   // 入力として読む列の数（13列目の「結果（自動）」はスクリプトが書く）

function onOpen() { SpreadsheetApp.getUi().createMenu('クラスマッチ').addItem('表を更新する', 'recalc').addItem('最初から作り直す（結果が消えます）', 'setupConfirm').addToUi(); }
function setupConfirm() { var ui = SpreadsheetApp.getUi(); if (ui.alert('入力した結果をすべて消して作り直します。よろしいですか？', ui.ButtonSet.OK_CANCEL) === ui.Button.OK) setup(); }
function sheet_(name) { var ss = SpreadsheetApp.getActive(); return ss.getSheetByName(name) || ss.insertSheet(name); }

function setup() {
  var sh = sheet_(S_IN); sh.clear(); sh.setFrozenRows(1);
  var rows = buildRows();
  sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).clearDataValidations();     // 前の版の選択肢が残らないように
  // 「3-8」が日付（3月8日）に変わらないよう、先に「書式なしテキスト」にしてから書く
  sh.getRange(1, 1, rows.length + 1, HEAD.length).setNumberFormat('@');
  sh.getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight('bold').setBackground('#1e3a5f').setFontColor('#ffffff');
  sh.getRange(2, 1, rows.length, NIN).setValues(rows);
  var all = sh.getRange(1, 1, rows.length + 1, HEAD.length);
  all.setFontSize(12).setHorizontalAlignment('center').setVerticalAlignment('middle');
  sh.getRange(1, 1, 1, HEAD.length).setFontSize(11);
  sh.setRowHeights(1, rows.length + 1, 30);
  // 入れる所を黄色に: リーグは点A・点B、トーナメントは「勝ち」。もう片方はうすい灰色（使ってもよい）
  var bg = rows.map(function (r) {
    var lg = /^リーグ/.test(String(r[6])), row = []; for (var c = 0; c < NIN; c++) row.push(null);
    row[C_SA] = row[C_SB] = lg ? '#fff3b0' : '#f1f5f9'; row[C_PICK] = lg ? '#f1f5f9' : '#fff3b0';
    row[C_A] = row[C_B] = '#eef4ff';
    return row;
  });
  sh.getRange(2, 1, rows.length, NIN).setBackgrounds(bg);
  sh.getRange(2, NIN + 1, rows.length, 1).setFontWeight('bold');
  sh.getRange(2, C_A + 1, rows.length, 1).setFontWeight('bold'); sh.getRange(2, C_B + 1, rows.length, 1).setFontWeight('bold');
  sh.getRange(2, C_SA + 1, rows.length, 2).setFontSize(14).setFontWeight('bold');
  if (sh.getFilter()) sh.getFilter().remove();
  all.createFilter();
  WIDTH.forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
  var lot = sheet_(S_LOT); lot.clear();
  lot.getRange(1, 1, 200, 4).setNumberFormat('@');
  lot.getRange(1, 1, 3, 4).setValues([['種目', '男女', 'リーグ', 'くじで決めた順（上の順位から、「,」で区切る）'], ['（例）バスケ', '男子', 'A', '3-6,1-1'], ['', '', '', '']]);
  lot.getRange(1, 1, 1, 4).setFontWeight('bold'); lot.setColumnWidth(4, 360);
  var how = sheet_(S_HOW); how.clear();
  how.getRange(1, 1, 9, 1).setValues([
    ['■ 入力する人（体育委員）'], ['リーグ戦（1日目）: 「結果入力」シートの黄色い 点A・点B に点数を入れる（例 12 と 8）。同点は引き分けになります'],
    ['トーナメント: 黄色い「勝ち（選ぶ）」を押して、勝ったクラスを選ぶ（点数も入れたいときは 点A・点B に）'], ['点数なしの棄権は、リーグでも「勝ち（選ぶ）」で勝ったクラスを選べます。上のフィルタで「種目」「日」をしぼると探しやすい'],
    ['■ 見る人'], ['「リーグ表」… 1日目の星取表と順位　／　「トーナメント」… 2日目・ドッジの勝ち上がり　／　「山型」… 山型のトーナメント表　／　「総合」… 総合得点'],
    ['■ 先生'], ['同じ成績で順位が決まらないリーグは、リーグ表に「くじ」と出ます。くじを引いて「くじ」シートに順番を書くと、2日目の枠が埋まります'],
    ['表が変わらないときは、上のメニュー「クラスマッチ」→「表を更新する」']]);
  how.setColumnWidth(1, 900); how.getRange(1, 1, 9, 1).setFontSize(12).setWrap(true);
  recalc();
}

function onEdit(e) {
  try { var n = e && e.range ? e.range.getSheet().getName() : ''; if (n === S_IN || n === S_LOT) recalc(); } catch (err) { }
}

function recalc() {
  var lock = null; try { lock = LockService.getDocumentLock(); lock.waitLock(20000); } catch (e) { lock = null; }
  try {
    var sh = sheet_(S_IN), last = sh.getLastRow(); if (last < 2) return;
    var rows = sh.getRange(2, 1, last - 1, NIN).getDisplayValues();     // 見えている文字のまま読む（日付に化けない）
    rows.forEach(function (r) { r[4] = String(r[4]); r[0] = Number(r[0]); r[3] = Number(r[3]); });
    var lots = {}, ls = sheet_(S_LOT), ll = ls.getLastRow();
    if (ll >= 2) ls.getRange(2, 1, ll - 1, 4).getDisplayValues().forEach(function (r) {
      if (!r[0] || !r[3] || String(r[0]).indexOf('（例）') === 0) return;
      lots[r[0] + '|' + r[1] + '|' + r[2]] = String(r[3]).split(/[,、\s]+/).filter(String);
    });
    var out = compute(rows, lots);
    // トーナメントの行に、決まったクラス名を書きもどす（H列・K列）
    var colA = rows.map(function (r) { return [r[C_A]]; }), colB = rows.map(function (r) { return [r[C_B]]; }), ready = rows.map(function (r) { return /^リーグ/.test(String(r[6])); });
    out.names.forEach(function (n) { colA[n.row] = [n.a]; colB[n.row] = [n.b]; ready[n.row] = n.ready; });
    sh.getRange(2, C_A + 1, rows.length, 1).setValues(colA); sh.getRange(2, C_B + 1, rows.length, 1).setValues(colB);
    // 「結果」の欄の選択肢を、その試合のクラス名にする（リーグは引き分けも選べる）
    var rules = rows.map(function (r, i) {
      if (!ready[i]) return [null];
      var list = [colA[i][0] + ' の勝ち', colB[i][0] + ' の勝ち']; if (/^リーグ/.test(String(r[6]))) list.push('引き分け');
      return [SpreadsheetApp.newDataValidation().requireValueInList(list, true).setAllowInvalid(true).build()];
    });
    sh.getRange(2, C_PICK + 1, rows.length, 1).setDataValidations(rules);
    // 「結果（自動）」: 点数や「勝ち」から決まった結果を、その行に出す
    var resCol = rows.map(function (r, i) { return [out.results[i] || '']; });
    sh.getRange(2, NIN + 1, rows.length, 1).setValues(resCol)
      .setBackgrounds(resCol.map(function (x) { return [x[0] ? (x[0] === '引き分け' ? '#fef9c3' : '#dcfce7') : null]; }));
    writeLeagues_(out); writeTours_(out); writeOverall_(out); writeBrackets_(out);
  } finally { if (lock) { try { lock.releaseLock(); } catch (e) { } } }
}

function grid_(name, data, bgs) {
  var sh = sheet_(name); sh.clear();
  if (!data.length) return sh;
  var w = Math.max.apply(null, data.map(function (r) { return r.length; }));
  data = data.map(function (r) { r = r.slice(); while (r.length < w) r.push(''); return r; });
  var rg = sh.getRange(1, 1, data.length, w); rg.setNumberFormat('@'); rg.setValues(data.map(function (r) { return r.map(String); })).setHorizontalAlignment('center');
  if (bgs) { bgs = bgs.map(function (r) { r = r.slice(); while (r.length < w) r.push(null); return r; }); rg.setBackgrounds(bgs); }
  return sh;
}

/** リーグ表: リーグごとに 星取表（○×と点数）＋ 勝・分・負・勝点・得失・総得点・順位 */
function writeLeagues_(out) {
  var W = 12, vals = [], bgs = [], wts = [], cols = [], szs = [], boxes = [], titles = [], heads = [], lastKey = '';
  function line() {
    var a = [], b = [], c = [], d = [], e = [];
    for (var i = 0; i < W; i++) { a.push(''); b.push(null); c.push('normal'); d.push('#0f172a'); e.push(13); }
    vals.push(a); bgs.push(b); wts.push(c); cols.push(d); szs.push(e); return vals.length - 1;
  }
  out.leagues.forEach(function (L) {
    if (L.key !== lastKey) { var t = line(); vals[t][0] = '【1日目 ' + L.name.replace('|', ' ') + ' リーグ戦】'; titles.push(t + 1); lastKey = L.key; }
    var hr = line(); heads.push(hr + 1);
    ['リーグ' + L.group].concat(L.teams, ['勝', '分', '負', '勝点', '得失', '総得点', '順位']).forEach(function (x, c) {
      vals[hr][c] = x; wts[hr][c] = 'bold'; bgs[hr][c] = c === 0 ? '#1e3a5f' : c <= 4 ? '#dbeafe' : '#e2e8f0'; if (c === 0) cols[hr][c] = '#ffffff';
    });
    var by = {}; L.st.forEach(function (x) { by[x.team] = x; });
    L.teams.forEach(function (a) {
      var r = line(); vals[r][0] = a; wts[r][0] = 'bold'; bgs[r][0] = '#dbeafe';
      L.teams.forEach(function (c, k) {
        var col = k + 1;
        if (a === c) { vals[r][col] = '＼'; bgs[r][col] = '#cbd5e1'; cols[r][col] = '#94a3b8'; return; }
        var m = L.ms.filter(function (x) { return (x.a === a && x.b === c) || (x.a === c && x.b === a); })[0]; if (!m) return;
        if (!m.res) { vals[r][col] = m.time; cols[r][col] = '#94a3b8'; szs[r][col] = 11; return; }
        var home = m.a === a, my = home ? m.sa : m.sb, op = home ? m.sb : m.sa, res = m.res === 'D' ? '△' : ((m.res === 'A') === home ? '○' : '×');
        vals[r][col] = res + (num(my) !== null && num(op) !== null ? '  ' + my + '-' + op : ''); wts[r][col] = 'bold';
        bgs[r][col] = res === '○' ? '#dcfce7' : res === '×' ? '#fee2e2' : '#fef9c3'; cols[r][col] = res === '○' ? '#166534' : res === '×' ? '#991b1b' : '#854d0e';
      });
      var st = by[a];
      [st.w, st.d, st.l, st.pts, (st.gd > 0 ? '+' : '') + st.gd, st.gf, st.played ? st.rank + '位' + (st.tie ? ' くじ' : '') : '-'].forEach(function (x, k) { vals[r][5 + k] = x; });
      wts[r][8] = 'bold'; cols[r][8] = '#1d4ed8'; szs[r][8] = 15;                       // 勝点
      wts[r][11] = 'bold'; szs[r][11] = 15;                                              // 順位
      if (st.tie) { bgs[r][11] = '#fed7aa'; cols[r][11] = '#9a3412'; }
      else if (st.played && st.done && st.rank <= 2) { bgs[r][11] = '#fde68a'; cols[r][11] = '#92400e'; }   // 上位トーナメントへ（1位・2位）
    });
    boxes.push('A' + (hr + 1) + ':L' + (hr + 5));
    line();
  });
  var sh = sheet_(S_LG); sh.clear(); sh.setHiddenGridlines(true);
  if (!vals.length) return;
  var rg = sh.getRange(1, 1, vals.length, W);
  rg.setNumberFormat('@'); rg.setValues(vals.map(function (r) { return r.map(String); }));
  rg.setBackgrounds(bgs).setFontWeights(wts).setFontColors(cols).setFontSizes(szs).setHorizontalAlignment('center').setVerticalAlignment('middle');
  if (boxes.length) sh.getRangeList(boxes).setBorder(true, true, true, true, true, true, '#94a3b8', SpreadsheetApp.BorderStyle.SOLID);
  [80, 92, 92, 92, 92, 44, 44, 44, 60, 60, 66, 84].forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
  sh.setRowHeights(1, vals.length, 32);
  titles.forEach(function (r) { sh.getRange(r, 1, 1, W).merge().setBackground('#1e3a5f').setFontColor('#ffffff').setFontWeight('bold').setFontSize(15).setHorizontalAlignment('left'); sh.setRowHeight(r, 38); });
}

function writeTours_(out) {
  var data = [], bg = [];
  out.tours.sort(function (x, y) { return (x.day - y.day) || (x.key < y.key ? -1 : 1); }).forEach(function (T) {
    data.push(['【' + T.day + '日目 ' + T.key.replace('|', ' ') + '】']); bg.push(['#1e3a5f']);
    data.push(['No', '時刻', '区分', 'クラスA', '点', '点', 'クラスB', '勝ち']); bg.push(['#e2e8f0', '#e2e8f0', '#e2e8f0', '#e2e8f0', '#e2e8f0', '#e2e8f0', '#e2e8f0', '#e2e8f0']);
    T.list.forEach(function (m) {
      var fin = /決勝$/.test(m.stage) && !/準/.test(m.stage);
      data.push([m.no, m.time, m.stage, m.a, m.sa, m.sb, m.b, m.winner ? (fin ? '🏆 ' : '') + m.winner : '']);
      bg.push([null, null, fin ? '#fde68a' : /準決勝/.test(m.stage) ? '#ffedd5' : null, m.winner && m.winner === m.a ? '#dcfce7' : null, null, null, m.winner && m.winner === m.b ? '#dcfce7' : null, m.winner ? (fin ? '#fde68a' : '#dcfce7') : null]);
    });
    data.push(['']); bg.push([]);
  });
  var sh = grid_(S_TN, data, bg); [44, 60, 120, 150, 48, 48, 150, 120].forEach(function (w, i) { sh.setColumnWidth(i + 1, w); }); sh.getRange(1, 1, data.length, 8).setFontSize(12).setVerticalAlignment('middle'); sh.setRowHeights(1, data.length, 28);
  data.forEach(function (r, i) { if (String(r[0]).indexOf('【') === 0) sh.getRange(i + 1, 1, 1, 8).setFontColor('#ffffff').setFontWeight('bold').setBackground('#1e3a5f').setHorizontalAlignment('left'); });
}

/** 山型のトーナメント表（線は罫線で引く） */
function writeBrackets_(out) {
  var sh = sheet_(S_BR); sh.clear(); sh.setHiddenGridlines(true);
  var plan = bracketPlan(out), W = 11, vals = [], bgs = [], wts = [], cols = [], szs = [], hA1 = { win: [], lose: [], none: [] }, vA1 = { win: [], lose: [], none: [] }, titleRows = [], smallRows = [];
  function line() {
    var a = [], b = [], c = [], d = [], e = [];
    for (var i = 0; i < W; i++) { a.push(''); b.push(null); c.push('normal'); d.push('#0f172a'); e.push(13); }
    vals.push(a); bgs.push(b); wts.push(c); cols.push(d); szs.push(e); return vals.length - 1;
  }
  function a1(r, c) { return String.fromCharCode(65 + c) + (r + 1); }
  plan.forEach(function (P) {
    var L = bracketLayout(P.defs, P.root, P.list), base = line();
    vals[base][0] = '🏆 ' + P.title; titleRows.push(base + 1);
    for (var i = 0; i <= L.rows; i++) line();
    L.cells.forEach(function (c) {
      var r = base + 1 + c.r; vals[r][c.c] = c.text;
      if (c.kind === 'win') { bgs[r][c.c] = '#fee2e2'; wts[r][c.c] = 'bold'; cols[r][c.c] = '#b91c1c'; }
      else if (c.kind === 'lose') { cols[r][c.c] = '#94a3b8'; }
      else if (c.kind === 'wait') { cols[r][c.c] = '#64748b'; szs[r][c.c] = 11; bgs[r][c.c] = '#f1f5f9'; }
      else if (c.kind === 'name') { wts[r][c.c] = 'bold'; bgs[r][c.c] = '#eef4ff'; }
      else if (c.kind === 'info') { cols[r][c.c] = '#64748b'; szs[r][c.c] = 10; }
      else if (c.kind === 'champ') { if (c.text) { bgs[r][c.c] = '#fcd34d'; wts[r][c.c] = 'bold'; szs[r][c.c] = 15; } else { vals[r][c.c] = '優勝'; cols[r][c.c] = '#b45309'; bgs[r][c.c] = '#fef3c7'; } }
    });
    L.h.forEach(function (x) { hA1[x.k].push(a1(base + 1 + x.r, x.c1) + ':' + a1(base + 1 + x.r, x.c2)); });
    L.v.forEach(function (x) { vA1[x.k].push(a1(base + 1 + x.r1, x.c) + ':' + a1(base + 1 + x.r2, x.c)); });
    if (P.losers.length) {
      var r0 = line(); vals[r0][0] = '▼ 1回戦敗者戦'; wts[r0][0] = 'bold'; cols[r0][0] = '#6d28d9';
      P.losers.forEach(function (m) {
        var rr = line();
        vals[rr][0] = '第' + m.no + '試合 ' + m.time; cols[rr][0] = '#64748b'; szs[rr][0] = 11;
        vals[rr][2] = m.a + (m.sa !== '' ? '　' + m.sa : ''); vals[rr][4] = m.b + (m.sb !== '' ? '　' + m.sb : '');
        [2, 4].forEach(function (c) {
          var nm = c === 2 ? m.a : m.b;
          if (m.winner) { if (m.winner === nm) { bgs[rr][c] = '#fee2e2'; wts[rr][c] = 'bold'; cols[rr][c] = '#b91c1c'; vals[rr][c] = '○ ' + vals[rr][c]; } else cols[rr][c] = '#94a3b8'; }
          else if (/試合の/.test(nm)) { cols[rr][c] = '#64748b'; szs[rr][c] = 11; bgs[rr][c] = '#f1f5f9'; } else { wts[rr][c] = 'bold'; bgs[rr][c] = '#eef4ff'; }
        });
        vals[rr][3] = 'vs'; cols[rr][3] = '#94a3b8'; szs[rr][3] = 9;
      });
    }
    smallRows.push(line() + 1);
  });
  if (!vals.length) return;
  var rg = sh.getRange(1, 1, vals.length, W);
  rg.setNumberFormat('@'); rg.setValues(vals.map(function (r) { return r.map(String); }));
  rg.setBackgrounds(bgs).setFontWeights(wts).setFontColors(cols).setFontSizes(szs).setVerticalAlignment('middle').setHorizontalAlignment('left');
  // 線: 負けた側（細い灰色）→ まだ（紺・中）→ 勝ち上がり（赤・太）の順に引く（勝ちの線がいちばん上になる）
  var B = SpreadsheetApp.BorderStyle, LINE = { lose: ['#cbd5e1', B.SOLID], none: ['#1e3a5f', B.SOLID_MEDIUM], win: ['#dc2626', B.SOLID_THICK] };
  ['lose', 'none', 'win'].forEach(function (k) {
    if (hA1[k].length) sh.getRangeList(hA1[k]).setBorder(null, null, true, null, null, null, LINE[k][0], LINE[k][1]);
    if (vA1[k].length) sh.getRangeList(vA1[k]).setBorder(null, null, null, true, null, null, LINE[k][0], LINE[k][1]);
  });
  for (var c = 0; c < W; c++) sh.setColumnWidth(c + 1, c % 2 ? 22 : 150);
  sh.setRowHeights(1, vals.length, 26);
  titleRows.forEach(function (r) { sh.getRange(r, 1, 1, W).setBackground('#1e3a5f').setFontColor('#ffffff').setFontWeight('bold').setFontSize(14); sh.setRowHeight(r, 34); });
}

function writeOverall_(out) {
  var data = [['順位', 'クラス', '得点'], ['上位トーナメント 1位6点・2位5点・3位3点 ／ 下位トーナメント 1位4点・2位3点・3位2点', '', '']];
  out.overall.forEach(function (r) { data.push([r.pts ? r.rank : '-', r.team, r.pts]); });
  var sh = grid_(S_OV, data); sh.getRange(1, 1, 1, 3).setFontWeight('bold').setBackground('#1e3a5f').setFontColor('#ffffff');
  sh.getRange(2, 1, 1, 3).merge().setHorizontalAlignment('left').setFontSize(10); sh.getRange(3, 1, Math.max(1, data.length - 2), 3).setFontSize(13); sh.setColumnWidth(1, 60); sh.setColumnWidth(2, 110); sh.setColumnWidth(3, 70); sh.setRowHeights(1, data.length, 28);
}

if (typeof module !== 'undefined') module.exports = { bracketLayout: bracketLayout, bracketPlan: bracketPlan, buildRows: buildRows, compute: compute, standings: standings, resultOf: resultOf, DAY2: DAY2, DODGE_T: DODGE_T };
