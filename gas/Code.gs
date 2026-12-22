/**
 * クラスマッチ（Googleスプレッドシート版）
 * ファイルは5つ: 管理用（これ。先生だけ）／入力用（競技ごとに1つ）／閲覧用（みんなが見る）
 * 使い方:
 *  1) 新しいスプレッドシート（＝管理用）を作る → 拡張機能 → Apps Script → このファイルの中身を全部貼って保存
 *  2) 関数「setup」を1回実行（最初だけ権限の確認が出ます）→ 入力用と閲覧用のファイルが自動で作られます
 *  3) 管理用の「リンク」シートにあるリンクを配る（入力用はその競技の体育委員にだけ）
 *  4) 入力用の黄色い欄に入れると、閲覧用の表がすべて自動で更新されます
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
  [1, '上位', 'A1', 'F2'], [2, '上位', 'B1', 'E2'], [3, '上位', 'C1', 'D2'], [4, '上位', 'D1', 'C2'], [5, '上位', 'E1', 'B2'], [6, '上位', 'F1', 'A2'],
  [7, '下位', 'A3', 'F4'], [8, '下位', 'B3', 'E4'], [9, '下位', 'C3', 'D4'], [10, '下位', 'D3', 'C4'], [11, '下位', 'E3', 'B4'], [12, '下位', 'F3', 'A4'],
  [13, '上位・敗者戦', 'L1', 'L2'], [14, '上位・敗者戦', 'L3', 'L4'], [15, '上位・敗者戦', 'L5', 'L6'],
  [16, '下位・敗者戦', 'L7', 'L8'], [17, '下位・敗者戦', 'L9', 'L10'], [18, '下位・敗者戦', 'L11', 'L12'],
  [19, '上位', 'W2', 'W3'], [20, '上位', 'W4', 'W5'], [21, '下位', 'W8', 'W9'], [22, '下位', 'W10', 'W11'],
  [23, '上位・準決勝', 'W1', 'W19'], [24, '上位・準決勝', 'W6', 'W20'], [25, '下位・準決勝', 'W7', 'W21'], [26, '下位・準決勝', 'W12', 'W22'],
  [27, '下位・決勝', 'W25', 'W26'], [28, '上位・決勝', 'W23', 'W24']
];
// 2日目のドッジ 1回戦 ①〜⑫（12/22 の表のとおり）
var DODGE2 = ['3-7,1-1', '2-4,3-1', '2-3,2-8', '1-6,3-3', '2-6,1-2', '1-7,3-6', '1-8,2-5', '3-4,2-2', '2-1,3-5', '3-8,1-3', '3-2,1-4', '2-7,1-5'];
// ドッジ（29試合）
function dodgeT_(DODGE) {
  var t = [];
  for (var i = 0; i < 12; i++) t.push([i + 1, '1回戦', DODGE[i].split(',')[0], DODGE[i].split(',')[1]]);
  for (var j = 0; j < 6; j++) t.push([13 + j, '1回戦敗者戦', 'L' + (2 * j + 1), 'L' + (2 * j + 2)]);
  t.push([19, '2回戦', 'W2', 'W3'], [20, '2回戦', 'W4', 'W5'], [21, '2回戦', 'W8', 'W9'], [22, '2回戦', 'W10', 'W11'],
    [23, '準々決勝', 'W1', 'W19'], [24, '準々決勝', 'W6', 'W20'], [25, '準々決勝', 'W7', 'W21'], [26, '準々決勝', 'W12', 'W22'],
    [27, '準決勝', 'W23', 'W24'], [28, '準決勝', 'W25', 'W26'], [29, '決勝', 'W27', 'W28']);
  return t;
}
var DODGE_T = dodgeT_(DODGE), DODGE_T2 = dodgeT_(DODGE2);
function dodgeDefs(day) { return day === 2 ? DODGE_T2 : DODGE_T; }
// 1日目リーグの結果（12/21 の記録から）。buildRows の試合順。'12-8' = 点数、'A'/'B' = 点数なしで A/B の勝ち、'D' = 引き分け
var PRESET = {
  'バスケ|女子': '2-12 2-2 2-15 6-0 0-14 4-8 16-0 2-2 2-0 2-2 14-0 4-0 0-4 6-2 6-2 2-0 4-2 2-0 10-0 0-16 0-12 6-0 6-4 0-4 12-0 0-0 10-2 6-2 10-0 0-0 0-4 4-4 8-0 14-2 10-0 0-6'.split(' '),
  '卓球|女子': '1-2 1-1 2-1 2-1 2-1 2-0 1-1 1-2 1-2 B 3-0 2-1 3-0 3-0 2-1 2-1 0-2 2-1 3-0 1-2 1-2 2-1 3-0 2-1 2-1 3-0 3-0 2-0 3-0 2-1 3-0 3-0 2-1 3-0 3-0 3-0'.split(' '),
  'バスケ|男子': '2-2 10-0 4-0 4-4 2-0 4-0 10-0 4-0 2-8 8-0 2-4 0-4 0-8 0-4 8-0 2-6 4-2 2-6 8-0 4-2 5-4 8-2 4-0 5-6 3-4 3-2 4-0 4-2 2-2 2-7 2-0 0-2 15-2 2-4 2-0 2-4'.split(' '),
  '卓球|男子': '1-2 2-1 2-1 3-0 3-0 3-0 3-0 3-0 2-0 0-3 3-0 2-1 1-2 2-1 2-1 2-1 1-2 B 2-1 2-1 2-1 2-1 1-2 0-3 2-1 3-0 0-3 2-1 2-1 2-1 2-1 2-1 2-1 1-2 2-1 1-2'.split(' ')
};
// 順位を記録のとおりに固定する（同点などで計算とちがうとき）: '種目|男女|リーグ': '1位,2位,3位,4位'
var PRESET_RANK = {
  'バスケ|男子|E': '3-5,1-2,2-3,1-8',     // 2-3 と 1-8 が同点
  'バレー|男子|C': '3-4,1-2,2-1,2-8',     // 卓球男子C: 1-2・2-1・2-8 が同点
  'バレー|女子|B': '2-7,3-7,3-4,1-7'      // 卓球女子B: 3-7 と 3-4 が同点
};
var POINTS = { '上位': [6, 5, 3], '下位': [4, 3, 2] };

// ───────── くじ引きで組み合わせを決める（シートに依存しない部分）─────────
var ORIG_ = { leagues: JSON.parse(JSON.stringify(LEAGUES)), dodge1: DODGE.slice(), dodge2: DODGE2.slice(), preset: PRESET, rank: PRESET_RANK };
/** いまの組み合わせ: { leagues: { '種目|男女': ['a,b,c,d' ×6] }, dodge1: ['a,b' ×12], dodge2: [...] } */
function currentDraw_() { return { leagues: JSON.parse(JSON.stringify(LEAGUES)), dodge1: DODGE.slice(), dodge2: DODGE2.slice() }; }
function sameDraw_(x, y) { return JSON.stringify([x.leagues, x.dodge1, x.dodge2]) === JSON.stringify([y.leagues, y.dodge1, y.dodge2]); }
/** 組み合わせを入れかえる。要項の組み合わせにもどったときだけ、記録ずみの1日目の結果（PRESET）を使う */
function applyDraw_(D) {
  if (!D) return;
  Object.keys(D.leagues || {}).forEach(function (k) { LEAGUES[k] = D.leagues[k].slice(); });
  if (D.dodge1) DODGE = D.dodge1.slice(); if (D.dodge2) DODGE2 = D.dodge2.slice();
  DODGE_T = dodgeT_(DODGE); DODGE_T2 = dodgeT_(DODGE2);
  var orig = sameDraw_(currentDraw_(), ORIG_); PRESET = orig ? ORIG_.preset : {}; PRESET_RANK = orig ? ORIG_.rank : {};
}
function shuffle_(a, rnd) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function grade_(c) { return String(c).split('-')[0]; }
function allClasses_() { var all = {}; Object.keys(ORIG_.leagues).forEach(function (k) { ORIG_.leagues[k].forEach(function (s) { s.split(',').forEach(function (c) { all[c] = 1; }); }); }); return Object.keys(all).sort(); }
/** リーグのくじ: どのリーグにも全学年が入るように、学年ごとにまぜて6つのリーグに配る */
function drawLeague_(classes, rnd) {
  var by = {}, seq = [], n = GROUPS.length, gs = [];
  classes.forEach(function (c) { (by[grade_(c)] = by[grade_(c)] || []).push(c); });
  Object.keys(by).sort().reverse().forEach(function (g) { seq = seq.concat(shuffle_(by[g], rnd)); });
  for (var i = 0; i < n; i++) gs.push([]);
  seq.forEach(function (c, i) { gs[i % n].push(c); });
  return shuffle_(gs, rnd).map(function (g) { return g.join(','); });
}
/** ドッジのくじ: 1回戦でなるべく同じ学年どうしが当たらないように組む */
function drawDodge_(classes, rnd) {
  var best = null, bad = 99;
  for (var t = 0; t < 300 && bad > 0; t++) {
    var s = shuffle_(classes, rnd), b = 0, ps = [];
    for (var i = 0; i < s.length; i += 2) { ps.push(s[i] + ',' + s[i + 1]); if (grade_(s[i]) === grade_(s[i + 1])) b++; }
    if (b < bad) { bad = b; best = ps; }
  }
  return best;
}
/** 全部のくじを引く（rnd は 0〜1 の乱数を返す関数） */
function drawPlan(rnd) {
  rnd = rnd || Math.random;
  var cs = allClasses_(), D = { leagues: {}, dodge1: null, dodge2: null };
  Object.keys(ORIG_.leagues).forEach(function (k) { D.leagues[k] = drawLeague_(cs, rnd); });
  D.dodge1 = drawDodge_(cs, rnd); D.dodge2 = drawDodge_(cs, rnd);
  return D;
}
/** 「組み合わせ」シートの表（見出し＋行）。今回使う種目だけ出す */
var DRAW_HEAD = ['種目', '男女／日', 'リーグ／試合', 'クラス', 'クラス', 'クラス', 'クラス'];
function drawRows(D) {
  var rows = [DRAW_HEAD];
  sportsOf(1).forEach(function (sp) { ['男子', '女子'].forEach(function (g) { (D.leagues[sp[1] + '|' + g] || []).forEach(function (s, i) { rows.push([sp[0], g, 'リーグ' + GROUPS[i]].concat(s.split(','))); }); }); });
  [[1, D.dodge1], [2, D.dodge2]].forEach(function (x) { if (WEATHER[x[0]] === '雨') (x[1] || []).forEach(function (s, i) { rows.push(['ドッジ', x[0] + '日目', '第' + (i + 1) + '試合'].concat(s.split(','), ['', ''])); }); });
  return rows;
}
/** 表を読んで組み合わせにする。返り値 { D, errors:[...] }（表にない種目は base のまま） */
function parseDrawRows(rows, base) {
  var D = JSON.parse(JSON.stringify(base)), errors = [], seen = {};
  rows.forEach(function (r) {
    r = r.map(function (x) { return String(x === null || x === undefined ? '' : x).trim(); });
    var lg = /^リーグ([A-F])$/.exec(r[2]), dg = /^第(\d+)試合$/.exec(r[2]);
    if (lg && r[0] !== 'ドッジ') {
      var k = lkey(r[0]) + '|' + r[1]; if (!D.leagues[k]) { errors.push('「' + r[0] + ' ' + r[1] + '」という種目はありません'); return; }
      D.leagues[k][GROUPS.indexOf(lg[1])] = r.slice(3, 7).join(','); (seen[r[0] + ' ' + r[1]] = seen[r[0] + ' ' + r[1]] || []).push.apply(seen[r[0] + ' ' + r[1]], r.slice(3, 7));
    } else if (dg && r[0] === 'ドッジ') {
      var d = /^2/.test(r[1]) ? 'dodge2' : 'dodge1', i = Number(dg[1]) - 1; if (i < 0 || i > 11) return;
      D[d][i] = r[3] + ',' + r[4]; (seen['ドッジ ' + r[1]] = seen['ドッジ ' + r[1]] || []).push(r[3], r[4]);
    }
  });
  var all = allClasses_();
  Object.keys(seen).forEach(function (k) {
    var cs = seen[k], cnt = {}; cs.forEach(function (c) { cnt[c] = (cnt[c] || 0) + 1; });
    var dup = Object.keys(cnt).filter(function (c) { return c && cnt[c] > 1; }), miss = all.filter(function (c) { return !cnt[c]; }), odd = Object.keys(cnt).filter(function (c) { return c && all.indexOf(c) < 0; });
    if (cs.some(function (c) { return !c; })) errors.push(k + ': 空いているマスがあります');
    if (dup.length) errors.push(k + ': ' + dup.join('・') + ' が2回出ています');
    if (miss.length) errors.push(k + ': ' + miss.join('・') + ' がありません');
    if (odd.length) errors.push(k + ': ' + odd.join('・') + ' というクラスはありません');
  });
  return { D: D, errors: errors };
}
function loadDraw_() { try { var v = PropertiesService.getScriptProperties().getProperty('DRAW'); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
applyDraw_(loadDraw_());      // くじで決めた組み合わせが保存されていれば、それを使う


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
        var pv = (PRESET[sp[0] + '|' + g] || [])[n] || '', sc = /^(\d+)-(\d+)/.exec(pv), pk = /([ABD])$/.exec(pv), a = L[gi][p[0]], b = L[gi][p[1]];
        rows.push([1, sp[0], g, n + 1, hhmm(n, 5), COURT[sp[0]], 'リーグ' + GROUPS[gi], a, sc ? Number(sc[1]) : '', sc ? Number(sc[2]) : '', b, pk ? (pk[1] === 'A' ? a + ' の勝ち' : pk[1] === 'B' ? b + ' の勝ち' : '引き分け') : '']);
      }
    });
  });
  if (WEATHER[1] === '雨') DODGE_T.forEach(function (d) { rows.push([1, 'ドッジ', '混合', d[0], hhmm(d[0] - 1, 6), COURT['ドッジ'], d[1], d[2], '', '', d[3], '']); });
  sportsOf(2).forEach(function (sp) {
    ['男子', '女子'].forEach(function (g) {
      DAY2.forEach(function (d) { rows.push([2, sp[0], g, d[0], hhmm(d[0] - 1, 7), COURT[sp[0]], d[1], d[2], '', '', d[3], '']); });
    });
  });
  if (WEATHER[2] === '雨') DODGE_T2.forEach(function (d) { rows.push([2, 'ドッジ', '混合', d[0], hhmm(d[0] - 1, 7), COURT['ドッジ'], d[1], d[2], '', '', d[3], '']); });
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
function standings(teams, ms, lot, fix) {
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
  // 記録で順位が決まっているときは、そのとおりに並べる
  if (fix && done && fix.length === arr.length && arr.every(function (r) { return fix.indexOf(r.team) >= 0; })) {
    arr.sort(function (x, y) { return fix.indexOf(x.team) - fix.indexOf(y.team); }); arr.forEach(function (r, i) { r.rank = i + 1; r.tie = false; });
  }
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
      var st = standings(L[gi], ms, lots[key + '|' + G], PRESET_RANK[key + '|' + G] ? PRESET_RANK[key + '|' + G].split(',') : null);
      var ok = st.length && st[0].done && !st.some(function (x) { return x.tie; });
      st.forEach(function (x, i) { if (ok) ranks[G + (i + 1)] = x.team; });
      ms.forEach(function (m, j) { var i = idx.filter(function (i) { return rows[i][6] === 'リーグ' + G; })[j]; out.results[i] = !m.res && (num(m.sa) === null) !== (num(m.sb) === null) ? '⚠ 点数が片方だけ' : m.res === 'A' ? m.a + ' の勝ち' : m.res === 'B' ? m.b + ' の勝ち' : m.res === 'D' ? '引き分け' : ''; });
      out.leagues.push({ key: key, name: disp['1|' + key] || key, group: G, teams: L[gi], st: st, ms: ms });
    });
    rankOf[key] = ranks;
  });
  // トーナメント（2日目・ドッジ）
  var pts = {}, medal = {};
  var detail = {};
  function add(t, p, tier, what) { if (!t) return; pts[t] = (pts[t] || 0) + p; (medal[t] = medal[t] || []).push(tier); (detail[t] = detail[t] || []).push(what + ' ' + p + '点'); }
  Object.keys(ev).forEach(function (k) {
    var parts = k.split('|'), day = Number(parts[0]), key = parts[1] + '|' + parts[2];
    if (day === 1 && LEAGUES[key] && /^リーグ/.test(String(rows[ev[k][0]][6]))) return;
    var idx = ev[k], byNo = {}, res = {}, nameA = {}, nameB = {};
    idx.forEach(function (i) { byNo[rows[i][3]] = i; });
    var def = parts[1] === 'ドッジ' ? dodgeDefs(day) : DAY2, ranks = rankOf[key] || {};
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
      out.results[i] = w ? (w === 'A' ? a : b) + ' の勝ち' : (a && b && num(r[C_SA]) !== null && num(r[C_SB]) !== null && num(r[C_SA]) === num(r[C_SB]) ? '⚠ 同点: 「勝ち」を選ぶ' : (num(r[C_SA]) === null) !== (num(r[C_SB]) === null) ? '⚠ 点数が片方だけ' : '');
      out.names.push({ row: i, a: a || label(d[2]), b: b || label(d[3]), ready: !!(a && b) });
      list.push({ no: d[0], time: r[4], stage: d[1], a: a || label(d[2]), b: b || label(d[3]), sa: r[C_SA], sb: r[C_SB], winner: res[d[0]] ? res[d[0]].w : '', ready: !!(a && b) });
    });
    out.tours.push({ day: day, key: disp[k] || key, list: list });
    // 総合得点（2日目だけ。ドッジは上位あつかい）
    if (day !== 2) return;
    var nm = (disp[k] || key).replace('|', '');
    if (parts[1] === 'ドッジ') {
      if (res[29]) { add(res[29].w, 6, 1, nm + ' 優勝'); add(res[29].l, 5, 2, nm + ' 2位'); } if (res[27]) add(res[27].l, 3, 3, nm + ' 3位'); if (res[28]) add(res[28].l, 3, 3, nm + ' 3位');
    } else {
      if (res[28]) { add(res[28].w, 6, 1, nm + ' 上位優勝'); add(res[28].l, 5, 2, nm + ' 上位2位'); } if (res[23]) add(res[23].l, 3, 3, nm + ' 上位3位'); if (res[24]) add(res[24].l, 3, 3, nm + ' 上位3位');
      if (res[27]) { add(res[27].w, 4, 4, nm + ' 下位優勝'); add(res[27].l, 3, 5, nm + ' 下位2位'); } if (res[25]) add(res[25].l, 2, 6, nm + ' 下位3位'); if (res[26]) add(res[26].l, 2, 6, nm + ' 下位3位');
    }
  });
  var all = {}; Object.keys(LEAGUES).forEach(function (k) { LEAGUES[k].forEach(function (s) { s.split(',').forEach(function (c) { all[c] = 1; }); }); });
  out.overall = Object.keys(all).map(function (c) { return { team: c, pts: pts[c] || 0, medal: (medal[c] || []).sort(), detail: (detail[c] || []).join('、') }; });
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

/**
 * 縦型（下にクラス、上に優勝）のトーナメント表の配置。
 * 1クラスにつき2列使い、左の列にクラス名（右よせ）、右の列に点数。線は2列のあいだを通る。
 * 返り値: { rows, cols, cells:[{r,c,text,kind,al}], v:[{c,r1,r2,k}]（列cの右の線）, h:[{r,c1,c2,k}]（行rの上の線） }
 */
function bracketLayoutV(defs, root, list) {
  var def = {}, info = {}; defs.forEach(function (d) { def[d[0]] = d; }); list.forEach(function (m) { info[m.no] = m; });
  var next = 0, maxL = 0;
  function build(tok, parentNo, side) {
    var m = /^W(\d+)$/.exec(tok), pm = info[parentNo] || {}, name = side === 'A' ? pm.a : pm.b, sc = side === 'A' ? pm.sa : pm.sb, n;
    if (m && def[m[1]]) {
      var d = def[m[1]], a = build(d[2], d[0], 'A'), b = build(d[3], d[0], 'B'), me = info[d[0]] || {};
      n = { lv: Math.max(a.lv, b.lv) + 1, x: Math.floor((a.x + b.x) / 2), text: me.winner || '', kids: [a, b], no: d[0], time: me.time || '', decided: !!me.winner };
      a.k = me.winner ? (me.winner === me.a ? 'win' : 'lose') : 'none'; b.k = me.winner ? (me.winner === me.b ? 'win' : 'lose') : 'none';
    } else { n = { lv: 0, x: next, text: name || tok, kids: null }; next += 2; }
    n.sc = parentNo === null ? '' : sc; n.pwin = pm.winner ? name === pm.winner : null;
    maxL = Math.max(maxL, n.lv); return n;
  }
  var top = build('W' + root, null, 'A'); top.k = top.text ? 'win' : 'none';
  var cells = [], v = [], h = [];
  function y(lv) { return (maxL - lv) * 3 + 1; }              // その段のクラス名の行（0行目は優勝のラベル用）
  function short(t) { return String(t).replace(/^リーグ\s*([A-F])\s*(\d)位$/, '$1$2位').replace(/^第\d+試合の(勝者|敗者)$/, ''); }
  function walk(n, parent) {
    var top0 = parent ? y(parent.lv) + 2 : 0;                    // 親の横線の行（ここから自分の名前の行まで縦線）
    v.push({ c: n.x, r1: top0, r2: y(n.lv), k: n.k });
    var kind = !n.text ? 'empty' : n === top ? 'champ' : n.pwin === true ? 'win' : n.pwin === false ? 'lose' : (/位$|試合の/.test(n.text) ? 'wait' : 'name');
    cells.push({ r: y(n.lv), c: n.x, text: (n === top && n.text ? '🏆 ' : '') + short(n.text), kind: kind, al: 'right' });
    if (n === top && !n.text) cells.push({ r: y(n.lv), c: n.x, text: '優勝', kind: 'wait', al: 'right' });
    if (n.sc !== '' && n.sc !== null && n.sc !== undefined) cells.push({ r: y(n.lv), c: n.x + 1, text: String(n.sc), kind: kind === 'win' ? 'win' : kind === 'lose' ? 'lose' : 'sc', al: 'left' });
    if (n.kids) {
      v.push({ c: n.x, r1: y(n.lv) + 1, r2: y(n.lv) + 1, k: n.decided ? 'win' : 'none' });
      cells.push({ r: y(n.lv) + 1, c: n.x + 1, text: '第' + n.no + '試合 ' + n.time, kind: 'info', al: 'left' });
      var a = n.kids[0], b = n.kids[1], bar = y(n.lv) + 2;
      if (n.x >= a.x + 1) h.push({ r: bar, c1: a.x + 1, c2: n.x, k: a.k });
      if (b.x >= n.x + 1) h.push({ r: bar, c1: n.x + 1, c2: b.x, k: b.k });
      walk(a, n); walk(b, n);
    }
  }
  walk(top, null);
  return { rows: y(0) + 1, cols: next, cells: cells, v: v, h: h };
}

/** 山型シートに並べる表の一覧: [{title, defs, root, list, losers}] */
function bracketPlan(out) {
  var plan = [];
  out.tours.slice().sort(function (x, y) { return (x.day - y.day) || (x.key < y.key ? -1 : 1); }).forEach(function (T) {
    var name = T.day + '日目 ' + T.key.replace('|', ' ');
    function losers(re) { return T.list.filter(function (m) { return re.test(m.stage); }); }
    if (T.key.indexOf('ドッジ') === 0) plan.push({ title: name, defs: dodgeDefs(T.day), root: 29, list: T.list, losers: losers(/敗者戦/) });
    else {
      plan.push({ title: name + ' 上位トーナメント', defs: DAY2, root: 28, list: T.list, losers: losers(/^上位・敗者戦/) });
      plan.push({ title: name + ' 下位トーナメント', defs: DAY2, root: 27, list: T.list, losers: losers(/^下位・敗者戦/) });
    }
  });
  return plan;
}

// ───────── モニター（出しっぱなし用の1画面レイアウト。シートに依存しない）─────────
var ACCENT = { 'バスケ': '#ea580c', '卓球': '#059669', 'バレー': '#059669', 'サッカー': '#2563eb', 'ドッジ': '#7c3aed' };
var ICON = { 'バスケ': '🏀', '卓球': '🏓', 'バレー': '🏐', 'サッカー': '⚽', 'ドッジ': '🤾' };
var NAVY = '#0f172a', INK = '#1e293b', MUTE = '#64748b', LINE = '#cbd5e1', PAPER = '#f8fafc', GOLD = '#fde68a';

/** セルの集まりを作る道具: { rows, cols, widths, heights, cells:[{r,c,rs,cs,v,bg,fc,b,sz,al}] } */
function board_(cols) {
  var P = { rows: 0, cols: cols, widths: [], heights: [], cells: [] };
  P.row = function (h) { P.heights.push(h); return P.rows++; };
  P.put = function (r, c, v, st, cs) { var o = { r: r, c: c, rs: 1, cs: cs || 1, v: v === null || v === undefined ? '' : String(v) }; st = st || {}; for (var k in st) o[k] = st[k]; P.cells.push(o); return o; };
  return P;
}
/** トーナメントの 優勝・2位・3位 と 次の試合 */
function podium_(list, fin, semi, re) {
  var by = {}; list.forEach(function (m) { by[m.no] = m; });
  function loser(m) { return m && m.winner ? (m.winner === m.a ? m.b : m.a) : ''; }
  var f = by[fin], third = semi.map(function (n) { return loser(by[n]); }).filter(String);
  var mine = list.filter(function (m) { return !re || re.test(m.stage); });
  var left = mine.filter(function (m) { return !m.winner; }), next = left.filter(function (m) { return m.ready; })[0];
  return { first: f && f.winner || '', second: loser(f), third: third, left: left.length, next: next || null };
}
function podiumText_(p) { return '🥇 ' + (p.first || '―') + '　　🥈 ' + (p.second || '―') + '　　🥉 ' + (p.third.length ? p.third.join('・') : '―'); }
function nextText_(p) { return p.first ? '全試合 終了' : p.next ? '次の試合　' + p.next.time + '　' + p.next.a + ' vs ' + p.next.b + '（' + p.next.stage.replace(/^(上位|下位)・/, '') + '）' : p.left ? 'これから（残り ' + p.left + ' 試合）' : ''; }

/** 競技ごとのモニター: 1日目のリーグ順位（男子・女子 × 6リーグ）＋ 2日目のトーナメントのようす */
function monitorPlan(out, sport, stamp) {
  var ac = ACCENT[sport] || NAVY, G = 6, per = 4, cols = G * per + (G - 1), P = board_(cols), key = lkey(sport);
  for (var g = 0; g < G; g++) { P.widths.push(44, 100, 58, 58); if (g < G - 1) P.widths.push(14); }
  var r = P.row(52); P.put(r, 0, (ICON[sport] || '') + ' ' + sport + (stamp ? '　　　更新 ' + stamp : ''), { bg: ac, fc: '#ffffff', b: 1, sz: 22, al: 'left' }, cols);
  function section(t) { var r = P.row(10); r = P.row(30); P.put(r, 0, t, { bg: NAVY, fc: '#ffffff', b: 1, sz: 13, al: 'left' }, cols); }
  var tours = out.tours.filter(function (T) { return T.key.split('|')[0] === sport; });
  if (sport === 'ドッジ') {
    // ドッジは日ごとに別のトーナメント。2日目が始まっていれば2日目、まだなら1日目を出す
    var d1 = tours.filter(function (T) { return T.day === 1; })[0], d2 = tours.filter(function (T) { return T.day === 2; })[0];
    var T = d2 && (!d1 || d2.list.some(function (m) { return m.winner; }) || d1.list.every(function (m) { return m.winner; })) ? d2 : (d1 || d2);
    if (!T) return P;
    var p = podium_(T.list, 29, [27, 28]), short = function (x) { return String(x).replace(/^第(\d+)試合の/, '($1)'); };
    section(T.day + '日目　トーナメント' + (T.day === 1 ? '' : '　　　総合得点に入ります'));
    r = P.row(6); r = P.row(50); P.put(r, 0, podiumText_(p), { bg: p.first ? GOLD : PAPER, fc: INK, b: 1, sz: 22, box: 1 }, cols);
    r = P.row(32); P.put(r, 0, nextText_(p), { bg: '#ffffff', fc: MUTE, sz: 14, box: 1 }, cols);
    [['1回戦', /^1回戦$/], ['2回戦', /^2回戦$/], ['準々決勝', /^準々決勝$/], ['準決勝 ・ 決勝', /^(準決勝|決勝)$/]].forEach(function (S) {
      var ms = T.list.filter(function (m) { return S[1].test(m.stage); }); if (!ms.length) return;
      r = P.row(8); r = P.row(24); P.put(r, 0, S[0], { bg: '#e2e8f0', fc: INK, b: 1, sz: 11, al: 'left' }, cols);
      for (var i = 0; i < ms.length; i += G) {
        r = P.row(40);
        ms.slice(i, i + G).forEach(function (m, k) {
          var done = !!m.winner, fin = m.stage === '決勝';
          P.put(r, k * (per + 1), (fin ? '🏆 ' : '') + (m.winner === m.a ? '○ ' : '') + short(m.a) + ' － ' + short(m.b) + (m.winner === m.b ? ' ○' : ''),
            { bg: done ? '#dcfce7' : m.ready ? '#ffffff' : PAPER, fc: done ? '#166534' : m.ready ? INK : '#94a3b8', b: done || m.ready ? 1 : 0, sz: m.ready ? 15 : 11, box: 1 }, per);
        });
      }
    });
    return P;
  }
  var Ls = out.leagues.filter(function (L) { return L.key.split('|')[0] === key; });
  if (Ls.length) section('1日目　リーグ戦　　　黄色 ＝ 上位トーナメントへ（1位・2位）');
  ['男子', '女子'].forEach(function (sex) {
    var mine = Ls.filter(function (L) { return L.key.split('|')[1] === sex; }); if (!mine.length) return;
    var r0 = P.row(6); r0 = P.row(32); var r1 = P.row(22), tr = [P.row(36), P.row(36), P.row(36), P.row(36)];
    mine.forEach(function (L, g) {
      var c = g * (per + 1);
      P.put(r0, c, sex + '　リーグ' + L.group, { bg: sex === '男子' ? '#1d4ed8' : '#be185d', fc: '#ffffff', b: 1, sz: 14 }, per);
      ['位', 'クラス', '勝点', '得失'].forEach(function (x, k) { P.put(r1, c + k, x, { bg: '#e2e8f0', fc: MUTE, sz: 10 }); });
      L.st.forEach(function (s, i) {
        var top = s.played && s.done && !s.tie && s.rank <= 2, bg = s.tie ? '#fed7aa' : top ? GOLD : (i % 2 ? PAPER : '#ffffff');
        P.put(tr[i], c, s.played ? (s.tie ? 'くじ' : s.rank) : '-', { bg: bg, fc: INK, b: 1, sz: s.tie ? 11 : 16, box: 1 });
        P.put(tr[i], c + 1, s.team, { bg: bg, fc: INK, b: 1, sz: 18, box: 1 });
        P.put(tr[i], c + 2, s.pts, { bg: bg, fc: '#1d4ed8', b: 1, sz: 16, box: 1 });
        P.put(tr[i], c + 3, (s.gd > 0 ? '+' : '') + s.gd, { bg: bg, fc: MUTE, sz: 13, box: 1 });
      });
    });
  });
  var d2s = tours.filter(function (T) { return T.day === 2; });
  if (d2s.length) section('2日目　トーナメント');
  var half = Math.floor(cols / 2);
  ['男子', '女子'].forEach(function (sex) {
    var T = d2s.filter(function (T) { return T.key.split('|')[1] === sex; })[0]; if (!T) return;
    var a = P.row(6); a = P.row(30); var b = P.row(44), c = P.row(30);
    [['上位', 28, [23, 24], /^上位/], ['下位', 27, [25, 26], /^下位/]].forEach(function (t, k) {
      var p = podium_(T.list, t[1], t[2], t[3]), c0 = k ? half + 1 : 0, cs = k ? cols - half - 1 : half;
      P.put(a, c0, sex + '　' + t[0] + 'トーナメント', { bg: sex === '男子' ? '#1d4ed8' : '#be185d', fc: '#ffffff', b: 1, sz: 14 }, cs);
      P.put(b, c0, podiumText_(p), { bg: p.first ? GOLD : PAPER, fc: INK, b: 1, sz: 19, box: 1 }, cs);
      P.put(c, c0, nextText_(p), { bg: '#ffffff', fc: MUTE, sz: 13, box: 1 }, cs);
    });
  });
  return P;
}

/** 総合のモニター: 8クラスずつ3列 */
function overallPlan(out, stamp) {
  var B = 3, per = Math.ceil(out.overall.length / B), cols = B * 3 + (B - 1), P = board_(cols);
  for (var g = 0; g < B; g++) { P.widths.push(110, 170, 120); if (g < B - 1) P.widths.push(36); }
  var any = out.overall.some(function (x) { return x.pts > 0; });
  var r = P.row(56); P.put(r, 0, '🏆 総合順位' + (stamp ? '　　　更新 ' + stamp : ''), { bg: NAVY, fc: '#ffffff', b: 1, sz: 24, al: 'left' }, cols);
  r = P.row(10); r = P.row(26);
  for (g = 0; g < B; g++) ['順位', 'クラス', '得点'].forEach(function (x, k) { P.put(r, g * 4 + k, x, { bg: '#e2e8f0', fc: MUTE, sz: 11 }); });
  for (var i = 0; i < per; i++) {
    r = P.row(54);
    for (g = 0; g < B; g++) {
      var x = out.overall[g * per + i]; if (!x) continue;
      var on = any && x.pts > 0, bg = on && x.rank === 1 ? GOLD : on && x.rank === 2 ? '#e2e8f0' : on && x.rank === 3 ? '#fed7aa' : (i % 2 ? PAPER : '#ffffff');
      P.put(r, g * 4, on ? (x.rank <= 3 ? ['🥇', '🥈', '🥉'][x.rank - 1] + ' ' : '') + x.rank + '位' : '-', { bg: bg, fc: INK, b: 1, sz: 18, box: 1 });
      P.put(r, g * 4 + 1, x.team, { bg: bg, fc: INK, b: 1, sz: 24, box: 1 });
      P.put(r, g * 4 + 2, x.pts, { bg: bg, fc: '#1d4ed8', b: 1, sz: 26, box: 1 });
    }
  }
  return P;
}

/** 山型のモニター（1画面）: 競技ごとに、縦型のトーナメント表を並べる（バスケ・卓球は 2×2、ドッジは1つ）。シートに依存しない */
function bracketBoard(out, sport, stamp) {
  var plans = bracketPlan(out).filter(function (P) { return P.title.split(' ')[1] === sport; });
  if (sport === 'ドッジ' && plans.length > 1) {      // 2日目が始まっていれば2日目、まだなら1日目
    var d1 = plans[0], d2 = plans[1], won = function (P) { return P.list.some(function (m) { return m.winner; }); }, all = function (P) { return P.list.every(function (m) { return m.winner; }); };
    plans = [won(d2) || all(d1) ? d2 : d1];
  }
  var B = { rows: 1, cols: 0, cells: [], v: [], h: [], titles: [], head: (ICON[sport] || '') + ' ' + sport + '　トーナメント' + (stamp ? '　　　更新 ' + stamp : ''), accent: ACCENT[sport] || NAVY };
  var sexOf = function (P) { return /男子/.test(P.title) ? 0 : 1; };
  plans = plans.map(function (P, i) { return [P, i]; }).sort(function (x, y) { return (sexOf(x[0]) - sexOf(y[0])) || (x[1] - y[1]); }).map(function (x) { return x[0]; });   // 男子を上に
  var per = plans.length > 1 ? 2 : 1, c0 = 0, r0 = 1, tall = 0;
  plans.forEach(function (P, i) {
    var L = bracketLayoutV(P.defs, P.root, P.list);
    if (i % per === 0) { c0 = 0; r0 = B.rows; tall = 0; }
    B.titles.push({ r: r0, c: c0, cs: L.cols, text: P.title.replace(/^\d日目 \S+ /, P.title.charAt(0) + '日目　').replace(' ', '　'), sex: /女子/.test(P.title) ? 'F' : /男子/.test(P.title) ? 'M' : '' });
    L.cells.forEach(function (c) { B.cells.push({ r: r0 + 1 + c.r, c: c0 + c.c, text: c.text, kind: c.kind, al: c.al }); });
    L.v.forEach(function (x) { B.v.push({ c: c0 + x.c, r1: r0 + 1 + x.r1, r2: r0 + 1 + x.r2, k: x.k }); });
    L.h.forEach(function (x) { B.h.push({ r: r0 + 1 + x.r, c1: c0 + x.c1, c2: c0 + x.c2, k: x.k }); });
    tall = Math.max(tall, L.rows); B.cols = Math.max(B.cols, c0 + L.cols); B.rows = Math.max(B.rows, r0 + 1 + tall + 1);
    c0 += L.cols + 1;
  });
  B.cols += 1;      // 右はしの「第◯試合」の文字が切れないように1列あける
  return B;
}

// ───────── ファイルとシートの読み書き ─────────
// ファイルは5つ: 管理用（このスクリプトが入っているもの・先生だけ）／入力用（競技ごと・リンクを知っている人が入力）／閲覧用（みんなが見る）
var S_BR = '山型', S_BRV = '山型（縦）', S_MON = 'モニター_', S_MONB = 'モニター山型_';
var S_IN = '入力', S_LG = 'リーグ表', S_TN = 'トーナメント', S_OV = '総合', S_LOT = 'くじ', S_HOW = '使い方', S_LINK = 'リンク', S_DRAW = '組み合わせ';
var HEAD = ['日', '種目', '男女', 'No', '時刻', '会場', '区分', 'クラスA', '点A', '点B', 'クラスB', '勝ち（選ぶ）', '結果（自動）'];
var WIDTH = [36, 64, 48, 40, 56, 78, 104, 76, 52, 52, 76, 130, 130];
var NIN = 12;   // 入力として読む列の数（13列目の「結果（自動）」はスクリプトが書く）
var FONT = 'Noto Sans JP';
var VIEW_ = null;   // 表を書く先（閲覧用ファイル）

function props_() { return PropertiesService.getScriptProperties(); }
function ids_() { try { return JSON.parse(props_().getProperty('FILES') || '{}'); } catch (e) { return {}; } }
function open_(id) { try { return id ? SpreadsheetApp.openById(id) : null; } catch (e) { return null; } }
function admin_() { var id = ids_().admin; return open_(id) || SpreadsheetApp.getActive(); }
function adm_(name) { var ss = admin_(); return ss.getSheetByName(name) || ss.insertSheet(name); }
/** 閲覧用ファイルのシート（なければ作る。山型が横に長いので列を足しておく） */
function sheet_(name) {
  var ss = VIEW_ || (VIEW_ = open_(ids_().view)); if (!ss) throw new Error('閲覧用のファイルがありません。メニュー「クラスマッチ」→「最初から作り直す」を実行してください');
  var sh = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sh.getMaxColumns() < 60) sh.insertColumnsAfter(sh.getMaxColumns(), 60 - sh.getMaxColumns());
  return sh;
}
function sportsList_(rows) { var seen = []; rows.forEach(function (r) { if (seen.indexOf(r[1]) < 0) seen.push(r[1]); }); return seen; }

function onOpen() {
  SpreadsheetApp.getUi().createMenu('クラスマッチ').addItem('表を更新する', 'recalc').addSeparator().addItem('🎲 くじを引いて組み合わせを決める（結果が消えます）', 'drawConfirm').addItem('「組み合わせ」シートのとおりに作り直す（結果が消えます）', 'applyConfirm').addItem('要項の組み合わせにもどす（結果が消えます）', 'resetDrawConfirm').addSeparator().addItem('入力用のリンクを作り直す（もれたとき）', 'relinkConfirm').addItem('最初から作り直す（結果が消えます）', 'setupConfirm').addToUi();
}
function setupConfirm() { var ui = SpreadsheetApp.getUi(); if (ui.alert('入力した結果をすべて消して作り直します（リンクは変わりません）。よろしいですか？', ui.ButtonSet.OK_CANCEL) === ui.Button.OK) setup(); }
function relinkConfirm() { var ui = SpreadsheetApp.getUi(); if (ui.alert('入力用のファイルを新しく作り直します。今のリンクは使えなくなります（入力済みの結果は引きつぎます）。よろしいですか？', ui.ButtonSet.OK_CANCEL) === ui.Button.OK) relink(); }

/** リンクを知っている人に共有する。学校の設定でできないときは false */
function share_(id, edit) {
  try { DriveApp.getFileById(id).setSharing(DriveApp.Access.ANYONE_WITH_LINK, edit ? DriveApp.Permission.EDIT : DriveApp.Permission.VIEW); return 'リンクを知っている全員'; } catch (e) { }
  try { DriveApp.getFileById(id).setSharing(DriveApp.Access.DOMAIN_WITH_LINK, edit ? DriveApp.Permission.EDIT : DriveApp.Permission.VIEW); return '学校のアカウントでリンクを知っている人'; } catch (e) { }
  return '';
}

/** 入力用ファイル1つを作りなおす（rs = その競技の行。keep = 引きつぐ入力 { '日|男女|No': [点A, 点B, 勝ち] }） */
function buildInput_(ss, sport, rs, keep) {
  var sh = ss.getSheetByName(S_IN) || ss.insertSheet(S_IN);
  try { sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).forEach(function (p) { p.remove(); }); } catch (e) { }
  sh.clear(); sh.setFrozenRows(1); sh.setTabColor(ACCENT[sport] || '#f59e0b');
  sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).clearDataValidations();
  if (keep) rs.forEach(function (r) { var k = keep[r[0] + '|' + r[2] + '|' + r[3]]; if (k) { r[C_SA] = k[0]; r[C_SB] = k[1]; r[C_PICK] = k[2]; } });
  var n = rs.length, all = sh.getRange(1, 1, n + 1, HEAD.length);
  all.setNumberFormat('@');                                              // 「3-8」が日付にならないように
  sh.getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight('bold').setBackground(NAVY).setFontColor('#ffffff');
  sh.getRange(2, 1, n, NIN).setValues(rs);
  all.setFontSize(13).setHorizontalAlignment('center').setVerticalAlignment('middle');
  try { all.setFontFamily(FONT); } catch (e) { }
  sh.setRowHeights(1, n + 1, 34);
  var bg = rs.map(function (r, i) {
    var lg = /^リーグ/.test(String(r[6])), row = [], slot = Math.floor(i / 2) % 2;       // 男子・女子の2行ごとに、うすく色を変える
    for (var c = 0; c < NIN; c++) row.push(slot ? PAPER : '#ffffff');
    row[C_SA] = row[C_SB] = lg ? '#fff3b0' : '#e2e8f0'; row[C_PICK] = lg ? '#e2e8f0' : '#fff3b0';
    row[C_A] = row[C_B] = '#dbeafe';
    return row;
  });
  sh.getRange(2, 1, n, NIN).setBackgrounds(bg);
  sh.getRange(2, 3, n, 1).setFontColors(rs.map(function (r) { return [r[2] === '男子' ? '#1d4ed8' : r[2] === '女子' ? '#be185d' : INK]; })).setFontWeight('bold');
  sh.getRange(2, C_A + 1, n, 1).setFontWeight('bold').setFontSize(15); sh.getRange(2, C_B + 1, n, 1).setFontWeight('bold').setFontSize(15);
  // 点数は 0〜99 の整数だけ（それ以外は入らない）
  sh.getRange(2, C_SA + 1, n, 2).setNumberFormat('0').setFontSize(16).setFontWeight('bold')
    .setDataValidation(SpreadsheetApp.newDataValidation().requireNumberBetween(0, 99).setAllowInvalid(false).setHelpText('0〜99 の数字を入れてください').build());
  sh.getRange(2, NIN + 1, n, 1).setFontWeight('bold');
  sh.hideColumns(2); sh.hideColumns(6);                                  // 種目・会場はこのファイルでは同じなので隠す
  WIDTH.forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
  sh.setColumnWidth(C_A + 1, 84); sh.setColumnWidth(C_B + 1, 84); sh.setColumnWidth(C_SA + 1, 60); sh.setColumnWidth(C_SB + 1, 60); sh.setColumnWidth(NIN + 1, 170);
  for (var i = 1; i < n; i++) if (rs[i][0] !== rs[i - 1][0]) sh.getRange(i + 2, 1, 1, HEAD.length).setBorder(true, null, null, null, null, null, NAVY, SpreadsheetApp.BorderStyle.SOLID_THICK);   // 日の変わり目
  ss.getSheets().forEach(function (x) { if (x.getName() !== S_IN) { try { ss.deleteSheet(x); } catch (e) { } } });
  // 黄色い欄（点A・点B・勝ち）だけ開けて、ほかは持ち主（先生）しか書けないようにする
  var pr = sh.protect().setDescription('黄色い欄だけ入力できます');
  pr.setUnprotectedRanges([sh.getRange(2, C_SA + 1, n, 2), sh.getRange(2, C_PICK + 1, n, 1)]);
  try { pr.removeEditors(pr.getEditors()); } catch (e) { }
  try { if (pr.canDomainEdit()) pr.setDomainEdit(false); } catch (e) { }
}
function sortRows_(rows, sport) { return rows.filter(function (r) { return r[1] === sport; }).sort(function (x, y) { return (x[0] - y[0]) || (x[3] - y[3]) || (x[2] < y[2] ? 1 : -1); }); }   // 日 → 試合番号 → 男子・女子

/** いま入っている結果を読む: { 競技: { '日|男女|No': [点A, 点B, 勝ち] } } */
function readKeep_() {
  var F = ids_(), keep = {};
  Object.keys(F.inputs || {}).forEach(function (sp) {
    var ss = open_(F.inputs[sp]), sh = ss && ss.getSheetByName(S_IN); if (!sh || sh.getLastRow() < 2) return;
    keep[sp] = {};
    sh.getRange(2, 1, sh.getLastRow() - 1, NIN).getDisplayValues().forEach(function (r) { if (r[C_SA] !== '' || r[C_SB] !== '' || r[C_PICK] !== '') keep[sp][Number(r[0]) + '|' + r[2] + '|' + Number(r[3])] = [r[C_SA], r[C_SB], r[C_PICK]]; });
  });
  return keep;
}

/** 最初の準備（作り直し）。入力用・閲覧用のファイルは、前に作ったものがあればそれを使う（リンクは変わらない） */
function setup() { build_(false, null); }
/** 入力用のファイルだけ新しくする（リンクがもれたとき）。結果は引きつぐ */
function relink() { build_(true, readKeep_()); }

function build_(fresh, keep) {
  var ss = SpreadsheetApp.getActive() || admin_(), rows = buildRows(), F = ids_(), sports = sportsList_(rows), title = 'クラスマッチ';
  F.admin = ss.getId(); F.inputs = F.inputs || {};
  // 閲覧用
  VIEW_ = open_(F.view); if (!VIEW_) { VIEW_ = SpreadsheetApp.create(title + ' 結果（見る用）'); F.view = VIEW_.getId(); }
  // 入力用（競技ごと）
  var inputs = {}, old = [];
  sports.forEach(function (sp) {
    var f = fresh ? null : open_(F.inputs[sp]);
    if (!f) { if (F.inputs[sp]) old.push(F.inputs[sp]); f = SpreadsheetApp.create(title + ' 入力 ' + sp); }
    inputs[sp] = f.getId();
    buildInput_(f, sp, sortRows_(rows, sp), keep ? keep[sp] : null);
  });
  Object.keys(F.inputs).forEach(function (sp) { if (!inputs[sp] && old.indexOf(F.inputs[sp]) < 0) old.push(F.inputs[sp]); });
  F.inputs = inputs; props_().setProperty('FILES', JSON.stringify(F));
  old.forEach(function (id) { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) { } });       // 古い入力用はごみ箱へ（リンクを止める）
  // 管理用: 前の版のシートを片づけて、くじ・リンク・使い方だけにする
  var lot = adm_(S_LOT); if (!fresh) { lot.clear(); }
  if (lot.getLastRow() < 1) {
    lot.getRange(1, 1, 200, 4).setNumberFormat('@');
    lot.getRange(1, 1, 3, 4).setValues([['種目', '男女', 'リーグ', 'くじで決めた順（上の順位から、「,」で区切る）'], ['（例）バスケ', '男子', 'A', '3-6,1-1'], ['', '', '', '']]);
    lot.getRange(1, 1, 1, 4).setFontWeight('bold').setBackground(NAVY).setFontColor('#ffffff'); lot.getRange(1, 1, 200, 4).setFontSize(12); lot.setColumnWidth(4, 380);
  }
  var how = adm_(S_HOW); how.clear();
  var txt = [['■ ファイルは5つあります'], ['管理用（これ。先生だけ）／入力用（競技ごとに1つ。その競技の体育委員にだけリンクをわたす）／閲覧用（生徒に見せる）。リンクは「リンク」シートにあります'],
    ['■ 入力する人（体育委員）'], ['もらったリンクを開く。時間の順に並んでいます。黄色い欄だけ入力できます'],
    ['リーグ戦（1日目）: 黄色い 点A・点B に点数を入れる（例 12 と 8）。同点は引き分け。右の「結果（自動）」で確かめる'],
    ['トーナメント: 黄色い「勝ち（選ぶ）」を押して、勝ったクラスを選ぶ（点数も入れたいときは 点A・点B に）。棄権はリーグでも「勝ち（選ぶ）」で選べます'],
    ['■ 見る人'], ['「リーグ表」「山型」「山型（縦）」「トーナメント」「総合」のほか、「モニター_◯◯」（順位）「モニター山型_◯◯」（勝ち上がり）は1画面におさまる出しっぱなし用です（F11 で全画面、表示→ズームで大きさを合わせる）'],
    ['■ 先生'], ['リーグやトーナメントの組み合わせをくじで決めるときは「組み合わせ」シートのチェックを入れる（1つめ＝くじを引く、2つめ＝その表で作り直す）'],
    ['同じ成績で順位が決まらないリーグは「くじ」と出ます。くじを引いて「くじ」シートに順番を書くと、2日目の枠が埋まります'],
    ['表が変わらないときは、メニュー「クラスマッチ」→「表を更新する」。入力用のリンクが生徒にもれたら「入力用のリンクを作り直す」']];
  how.getRange(1, 1, txt.length, 1).setValues(txt).setFontSize(13).setWrap(true); how.setColumnWidth(1, 900);
  ss.getSheets().forEach(function (x) { if ([S_LOT, S_HOW, S_LINK, S_DRAW].indexOf(x.getName()) < 0 && ss.getSheets().length > 1) { try { ss.deleteSheet(x); } catch (e) { } } });
  recalcCore_();
  // 閲覧用: いらないシートを消して並べる
  var order = [S_LG, S_BR, S_BRV, S_TN, S_OV].concat(sports.map(function (sp) { return S_MON + sp; }), sports.map(function (sp) { return S_MONB + sp; }), [S_MON + '総合']);
  VIEW_.getSheets().forEach(function (x) { if (order.indexOf(x.getName()) < 0 && VIEW_.getSheets().length > 1) { try { VIEW_.deleteSheet(x); } catch (e) { } } });
  order.forEach(function (nm, i) { var x = VIEW_.getSheetByName(nm); if (!x) return; x.setTabColor(nm.indexOf('モニター') === 0 ? '#0f172a' : '#2563eb'); try { VIEW_.setActiveSheet(x); VIEW_.moveActiveSheet(i + 1); } catch (e) { } });
  // 共有とリンクの一覧
  var link = adm_(S_LINK); link.clear();
  var data = [['だれに', 'リンク', '共有', 'メモ']], sv = share_(F.view, false);
  data.push(['みんな（見るだけ）', VIEW_.getUrl(), sv || '⚠ 自動で共有できませんでした。開いて右上の「共有」から設定してください', '生徒に配ってよいリンク']);
  sports.forEach(function (sp) { var s = share_(inputs[sp], true); data.push([sp + ' の体育委員（入力）', SpreadsheetApp.openById(inputs[sp]).getUrl(), s || '⚠ 自動で共有できませんでした。開いて右上の「共有」から「編集者」で設定してください', 'この競技の係にだけわたす。生徒全体には見せない']); });
  order.forEach(function (nm) { if (nm.indexOf('モニター') === 0) { var x = VIEW_.getSheetByName(nm); if (x) data.push(['教室・廊下の画面（' + nm.replace(S_MONB, '山型 ').replace(S_MON, '') + '）', VIEW_.getUrl() + '#gid=' + x.getSheetId(), sv, '開いたまま出しっぱなしにする。F11 で全画面']); } });
  link.getRange(1, 1, data.length, 4).setNumberFormat('@').setValues(data).setFontSize(12).setVerticalAlignment('middle').setWrap(true);
  link.getRange(1, 1, 1, 4).setFontWeight('bold').setBackground(NAVY).setFontColor('#ffffff');
  [220, 560, 260, 320].forEach(function (w, i) { link.setColumnWidth(i + 1, w); });
  writeDraw_(currentDraw_(), DRAW_MSG_ || ('✅ ' + now_() + ' いまの組み合わせです')); var fromDraw = !!DRAW_MSG_; DRAW_MSG_ = '';
  try { [S_LINK, S_DRAW, S_LOT, S_HOW].forEach(function (nm, i) { var x = ss.getSheetByName(nm); if (x) { ss.setActiveSheet(x); ss.moveActiveSheet(i + 1); } }); ss.setActiveSheet(fromDraw ? ss.getSheetByName(S_DRAW) : link); } catch (e) { }
  installTrigger_();
}

// ───────── 「組み合わせ」シート（くじ引きのボタン）─────────
var DRAW_TOP = 6;   // 表の見出しの行
/** 「組み合わせ」シートを書く（A2・A3 のチェックボックスがボタン） */
function writeDraw_(D, msg) {
  var sh = adm_(S_DRAW), rows = drawRows(D), n = rows.length;
  sh.clear(); try { sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).breakApart().clearDataValidations(); } catch (e) { }
  sh.setHiddenGridlines(true); sh.setTabColor('#7c3aed');
  sh.getRange(1, 1, DRAW_TOP + n, 7).setNumberFormat('@').setFontSize(13).setVerticalAlignment('middle');
  sh.getRange(1, 1, 1, 7).merge().setValue('🎲 組み合わせ（くじ引き）').setBackground(NAVY).setFontColor('#ffffff').setFontWeight('bold').setFontSize(18);
  sh.getRange(2, 2, 1, 6).merge().setValue('← チェックすると くじを引く（下の表をランダムに入れかえます。まだ結果が入っていなければ、そのまま入力用・閲覧用も作り直します）').setWrap(true);
  sh.getRange(3, 2, 1, 6).merge().setValue('← チェックすると この表の組み合わせで作り直す（入力した結果は消えます。表は手で書きかえてもかまいません）').setWrap(true);
  sh.getRange(2, 1, 2, 1).insertCheckboxes().setValue(false).setHorizontalAlignment('center').setBackground('#fff3b0');
  sh.getRange(4, 1, 1, 7).merge().setValue(msg || '').setFontWeight('bold').setFontColor('#166534').setWrap(true);
  sh.getRange(DRAW_TOP, 1, n, 7).setValues(rows).setHorizontalAlignment('center');
  sh.getRange(DRAW_TOP, 1, 1, 7).setBackground('#e2e8f0').setFontWeight('bold').setFontSize(11);
  var bg = rows.slice(1).map(function (r, i) {
    var c = r[0] === 'ドッジ' ? '#f5f3ff' : r[1] === '男子' ? '#eff6ff' : '#fdf2f8';
    return [c, c, c, '#ffffff', '#ffffff', r[0] === 'ドッジ' ? '#f1f5f9' : '#ffffff', r[0] === 'ドッジ' ? '#f1f5f9' : '#ffffff'];
  });
  if (n > 1) {
    sh.getRange(DRAW_TOP + 1, 1, n - 1, 7).setBackgrounds(bg).setBorder(true, true, true, true, true, true, LINE, SpreadsheetApp.BorderStyle.SOLID);
    sh.getRange(DRAW_TOP + 1, 4, n - 1, 4).setFontWeight('bold').setFontSize(15);
    for (var i = 2; i < n; i++) if (rows[i][0] !== rows[i - 1][0] || rows[i][1] !== rows[i - 1][1]) sh.getRange(DRAW_TOP + i, 1, 1, 7).setBorder(true, null, null, null, null, null, NAVY, SpreadsheetApp.BorderStyle.SOLID_MEDIUM);
  }
  [70, 90, 110, 90, 90, 90, 90].forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
  sh.setRowHeights(1, DRAW_TOP + n, 30); sh.setRowHeight(1, 44); sh.setRowHeight(2, 44); sh.setRowHeight(3, 44); sh.setFrozenRows(DRAW_TOP);
  try { sh.getRange(1, 1, DRAW_TOP + n, 7).setFontFamily(FONT); } catch (e) { }
}
function drawMsg_(msg, bad) { var sh = adm_(S_DRAW); sh.getRange(4, 1).setValue(msg).setFontColor(bad ? '#b91c1c' : '#166534'); sh.getRange(2, 1, 2, 1).setValue(false); }
function now_() { try { return Utilities.formatDate(new Date(), 'Asia/Tokyo', 'H:mm'); } catch (e) { return ''; } }
function readDrawSheet_() {
  var sh = adm_(S_DRAW), last = sh.getLastRow();
  if (last <= DRAW_TOP) return { D: currentDraw_(), errors: ['表がありません'] };
  return parseDrawRows(sh.getRange(DRAW_TOP + 1, 1, last - DRAW_TOP, 7).getDisplayValues(), currentDraw_());
}
function hasResults_() { var k = readKeep_(); return Object.keys(k).some(function (sp) { return Object.keys(k[sp]).length > 0; }); }
/** 組み合わせを保存して、入力用・閲覧用を作り直す */
function useDraw_(D, msg) {
  if (sameDraw_(D, ORIG_)) props_().deleteProperty('DRAW'); else props_().setProperty('DRAW', JSON.stringify(D));
  applyDraw_(D); DRAW_MSG_ = msg; build_(false, null);
}
var DRAW_MSG_ = '';
/** ボタン1: くじを引く。結果がまだ入っていなければ、そのまま作り直す */
function drawButton_() {
  var D = drawPlan(Math.random);
  if (!hasResults_()) { useDraw_(D, '✅ ' + now_() + ' くじを引いて、この組み合わせで入力用・閲覧用を作りました'); return; }
  writeDraw_(D, '🎲 ' + now_() + ' くじを引きました。まだ反映していません（入力ずみの結果があるため）。この組み合わせでよければ、2つめのチェックを入れてください');
}
/** ボタン2: 表のとおりに作り直す */
function applyButton_() {
  var R = readDrawSheet_();
  if (R.errors.length) { drawMsg_('⚠ 作り直せません: ' + R.errors.slice(0, 4).join(' ／ '), true); return; }
  useDraw_(R.D, '✅ ' + now_() + ' この組み合わせで入力用・閲覧用を作り直しました');
}
// メニューから
function drawConfirm() { var ui = SpreadsheetApp.getUi(); if (ui.alert('くじを引いて組み合わせを決め、入力用・閲覧用を作り直します。入力した結果はすべて消えます。よろしいですか？', ui.ButtonSet.OK_CANCEL) === ui.Button.OK) useDraw_(drawPlan(Math.random), '✅ ' + now_() + ' くじを引いて、この組み合わせで入力用・閲覧用を作りました'); }
function applyConfirm() { var ui = SpreadsheetApp.getUi(); if (ui.alert('「組み合わせ」シートの表のとおりに作り直します。入力した結果はすべて消えます。よろしいですか？', ui.ButtonSet.OK_CANCEL) === ui.Button.OK) applyButton_(); }
function resetDrawConfirm() { var ui = SpreadsheetApp.getUi(); if (ui.alert('要項の組み合わせ（1日目の記録つき）にもどして作り直します。入力した結果はすべて消えます。よろしいですか？', ui.ButtonSet.OK_CANCEL) === ui.Button.OK) useDraw_({ leagues: ORIG_.leagues, dodge1: ORIG_.dodge1, dodge2: ORIG_.dodge2 }, '✅ ' + now_() + ' 要項の組み合わせにもどしました'); }

/** 入力されたら表を更新する。setup が付ける「インストール型トリガー」で動く（先生の権限で動くので、入力用・閲覧用の両方を読み書きできる） */
function onEditTrigger(e) {
  var n = ''; try { n = e && e.range ? e.range.getSheet().getName() : ''; } catch (err) { }
  if (n === S_DRAW) {                                   // 「組み合わせ」シートのチェックボックス＝ボタン
    var a1 = e.range.getA1Notation(); if ((a1 !== 'A2' && a1 !== 'A3') || String(e.value).toUpperCase() !== 'TRUE') return;
    var lk = LockService.getScriptLock(); try { lk.waitLock(30000); } catch (err) { return; }
    try { drawMsg_('⏳ 作業中です。1〜2分かかります…'); SpreadsheetApp.flush(); if (a1 === 'A2') drawButton_(); else applyButton_(); }
    catch (err) { try { drawMsg_('⚠ エラー: ' + err, true); } catch (e2) { } }
    finally { try { lk.releaseLock(); } catch (err) { } }
    return;
  }
  if (n !== S_IN && n !== S_LOT) return;
  var P = props_(); P.setProperty('DIRTY', String(Date.now()));
  var lock = LockService.getScriptLock(); if (!lock.tryLock(800)) return;      // いま更新中なら、その更新がもう1回まわってくれる
  try { for (var k = 0; k < 5; k++) { var t = Date.now(); recalcCore_(); if (Number(P.getProperty('DIRTY') || 0) <= t) break; } } finally { try { lock.releaseLock(); } catch (err) { } }
}
function installTrigger_() {
  var F = ids_();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'onEditTrigger') ScriptApp.deleteTrigger(t); });
  [F.admin].concat(Object.keys(F.inputs || {}).map(function (k) { return F.inputs[k]; })).forEach(function (id) { if (id) ScriptApp.newTrigger('onEditTrigger').forSpreadsheet(id).onEdit().create(); });
}

/** メニューの「表を更新する」 */
function recalc() {
  var lock = LockService.getScriptLock(); try { lock.waitLock(30000); } catch (e) { return; }
  try { recalcCore_(); } finally { try { lock.releaseLock(); } catch (e) { } }
}
function recalcCore_() {
  var F = ids_(), rows = [], src = [];     // src[i] = { sp, row }（どの競技のファイルの何行目か）
  var shs = {};
  Object.keys(F.inputs || {}).forEach(function (sp) {
    var ss = open_(F.inputs[sp]), sh = ss && ss.getSheetByName(S_IN); if (!sh) return;
    var last = sh.getLastRow(); if (last < 2) return;
    shs[sp] = sh;
    sh.getRange(2, 1, last - 1, NIN).getDisplayValues().forEach(function (r, i) { r[0] = Number(r[0]); r[3] = Number(r[3]); rows.push(r); src.push({ sp: sp, row: i }); });
  });
  if (!rows.length) return;
  var lots = {}, ls = adm_(S_LOT), ll = ls.getLastRow();
  if (ll >= 2) ls.getRange(2, 1, ll - 1, 4).getDisplayValues().forEach(function (r) {
    if (!r[0] || !r[3] || String(r[0]).indexOf('（例）') === 0) return;
    lots[lkey(r[0]) + '|' + r[1] + '|' + r[2]] = String(r[3]).split(/[,、\s]+/).filter(String);
  });
  var out = compute(rows, lots);
  var nameA = rows.map(function (r) { return r[C_A]; }), nameB = rows.map(function (r) { return r[C_B]; }), ready = rows.map(function (r) { return /^リーグ/.test(String(r[6])); });
  out.names.forEach(function (n) { nameA[n.row] = n.a; nameB[n.row] = n.b; ready[n.row] = n.ready; });
  // 入力用ファイルに書きもどす: クラス名、「勝ち」の選択肢、結果（自動）
  var by = {};
  src.forEach(function (x, i) { (by[x.sp] = by[x.sp] || []).push(i); });
  Object.keys(by).forEach(function (sp) {
    var sh = shs[sp], idx = by[sp], n = idx.length;
    sh.getRange(2, C_A + 1, n, 1).setValues(idx.map(function (i) { return [nameA[i]]; }));
    sh.getRange(2, C_B + 1, n, 1).setValues(idx.map(function (i) { return [nameB[i]]; }));
    sh.getRange(2, C_PICK + 1, n, 1).setDataValidations(idx.map(function (i) {
      if (!ready[i]) return [null];
      var list = [nameA[i] + ' の勝ち', nameB[i] + ' の勝ち']; if (/^リーグ/.test(String(rows[i][6]))) list.push('引き分け');
      return [SpreadsheetApp.newDataValidation().requireValueInList(list, true).setAllowInvalid(false).build()];
    }));
    var res = idx.map(function (i) { return [out.results[i] || '']; });
    sh.getRange(2, NIN + 1, n, 1).setValues(res)
      .setBackgrounds(res.map(function (x) { return [!x[0] ? null : /^⚠/.test(x[0]) ? '#fecaca' : x[0] === '引き分け' ? '#fef9c3' : '#dcfce7']; }))
      .setFontColors(res.map(function (x) { return [/^⚠/.test(x[0]) ? '#b91c1c' : '#14532d']; }));
  });
  // 閲覧用ファイルの表
  VIEW_ = VIEW_ || open_(F.view);
  writeLeagues_(out); writeTours_(out); writeOverall_(out); writeBrackets_(out); writeBracketsV_(out);
  var stamp = ''; try { stamp = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'H:mm'); } catch (e) { }
  sportsList_(rows).forEach(function (sp) { paint_(sheet_(S_MON + sp), monitorPlan(out, sp, stamp)); });
  sportsList_(rows).forEach(function (sp) { paintBracket_(sheet_(S_MONB + sp), bracketBoard(out, sp, stamp)); });
  paint_(sheet_(S_MON + '総合'), overallPlan(out, stamp));
  [S_LG, S_TN, S_OV, S_BR, S_BRV].forEach(function (nm) { try { var x = sheet_(nm); if (x.getLastRow() && x.getLastColumn()) x.getRange(1, 1, x.getLastRow(), x.getLastColumn()).setFontFamily(FONT); } catch (e) { } });
}

/** bracketBoard の配置をシートに描く */
function paintBracket_(sh, B) {
  sh.clear(); sh.setHiddenGridlines(true);
  try { sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).breakApart(); } catch (e) { }
  if (!B.cols) return;
  var v = [], bg = [], fc = [], wt = [], sz = [], al = [];
  for (var r = 0; r < B.rows; r++) { v.push([]); bg.push([]); fc.push([]); wt.push([]); sz.push([]); al.push([]); for (var c = 0; c < B.cols; c++) { v[r].push(''); bg[r].push('#ffffff'); fc[r].push(NAVY); wt[r].push('normal'); sz[r].push(13); al[r].push('center'); } }
  v[0][0] = B.head; al[0][0] = 'left';
  B.cells.forEach(function (c) {
    v[c.r][c.c] = c.text; al[c.r][c.c] = c.al;
    if (c.kind === 'win') { wt[c.r][c.c] = 'bold'; fc[c.r][c.c] = '#b91c1c'; bg[c.r][c.c] = '#fee2e2'; }
    else if (c.kind === 'lose') fc[c.r][c.c] = '#94a3b8';
    else if (c.kind === 'wait') { fc[c.r][c.c] = MUTE; sz[c.r][c.c] = 10; }
    else if (c.kind === 'name') wt[c.r][c.c] = 'bold';
    else if (c.kind === 'info') { fc[c.r][c.c] = MUTE; sz[c.r][c.c] = 8; }
    else if (c.kind === 'champ') { wt[c.r][c.c] = 'bold'; sz[c.r][c.c] = 16; fc[c.r][c.c] = '#92400e'; }
  });
  B.titles.forEach(function (t) { v[t.r][t.c] = t.text; al[t.r][t.c] = 'left'; });
  var rg = sh.getRange(1, 1, B.rows, B.cols);
  rg.setNumberFormat('@'); rg.setValues(v);
  rg.setBackgrounds(bg).setFontColors(fc).setFontWeights(wt).setFontSizes(sz).setHorizontalAlignments(al).setVerticalAlignment('middle');
  try { rg.setFontFamily(FONT); } catch (e) { }
  var S = SpreadsheetApp.BorderStyle, KIND = { lose: ['#cbd5e1', S.SOLID], none: ['#1e3a5f', S.SOLID_MEDIUM], win: ['#dc2626', S.SOLID_THICK] };
  ['lose', 'none', 'win'].forEach(function (k) {
    var a = B.v.filter(function (x) { return x.k === k; }).map(function (x) { return colA1_(x.c) + (x.r1 + 1) + ':' + colA1_(x.c) + (x.r2 + 1); });
    var b = B.h.filter(function (x) { return x.k === k; }).map(function (x) { return colA1_(x.c1) + (x.r + 1) + ':' + colA1_(x.c2) + (x.r + 1); });
    if (a.length) sh.getRangeList(a).setBorder(null, null, null, true, null, null, KIND[k][0], KIND[k][1]);
    if (b.length) sh.getRangeList(b).setBorder(true, null, null, null, null, null, KIND[k][0], KIND[k][1]);
  });
  sh.setColumnWidths(1, B.cols, 36); sh.setRowHeights(1, B.rows, 23);
  sh.getRange(1, 1, 1, B.cols).merge().setBackground(B.accent).setFontColor('#ffffff').setFontWeight('bold').setFontSize(20); sh.setRowHeight(1, 46);
  B.titles.forEach(function (t) { sh.getRange(t.r + 1, t.c + 1, 1, t.cs).merge().setBackground(t.sex === 'F' ? '#be185d' : t.sex === 'M' ? '#1d4ed8' : NAVY).setFontColor('#ffffff').setFontWeight('bold').setFontSize(14); sh.setRowHeight(t.r + 1, 32); });
}

/** board_ で作った配置をシートに描く */
function paint_(sh, P) {
  sh.clear(); sh.setHiddenGridlines(true);
  try { sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).breakApart(); } catch (e) { }
  if (!P.rows) return;
  var v = [], bg = [], fc = [], wt = [], sz = [], al = [], boxes = [];
  for (var r = 0; r < P.rows; r++) { v.push([]); bg.push([]); fc.push([]); wt.push([]); sz.push([]); al.push([]); for (var c = 0; c < P.cols; c++) { v[r].push(''); bg[r].push('#ffffff'); fc[r].push(INK); wt[r].push('normal'); sz[r].push(12); al[r].push('center'); } }
  P.cells.forEach(function (x) {
    v[x.r][x.c] = x.v; fc[x.r][x.c] = x.fc || INK; wt[x.r][x.c] = x.b ? 'bold' : 'normal'; sz[x.r][x.c] = x.sz || 12; al[x.r][x.c] = x.al || 'center';
    for (var k = 0; k < x.cs; k++) bg[x.r][x.c + k] = x.bg || '#ffffff';
    if (x.box) boxes.push(colA1_(x.c) + (x.r + 1) + ':' + colA1_(x.c + x.cs - 1) + (x.r + 1));
  });
  var rg = sh.getRange(1, 1, P.rows, P.cols);
  rg.setNumberFormat('@'); rg.setValues(v);
  rg.setBackgrounds(bg).setFontColors(fc).setFontWeights(wt).setFontSizes(sz).setHorizontalAlignments(al).setVerticalAlignment('middle');
  try { rg.setFontFamily(FONT); } catch (e) { }
  P.cells.forEach(function (x) { if (x.cs > 1) sh.getRange(x.r + 1, x.c + 1, 1, x.cs).merge(); });
  if (boxes.length) sh.getRangeList(boxes).setBorder(true, true, true, true, null, null, LINE, SpreadsheetApp.BorderStyle.SOLID);
  P.widths.forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
  P.heights.forEach(function (h, i) { sh.setRowHeight(i + 1, h); });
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
  titles.forEach(function (r) { var sp = String(vals[r - 1][0]).replace(/^【1日目 /, '').split(' ')[0]; sh.getRange(r, 1, 1, W).merge().setBackground(ACCENT[sp] || '#1e3a5f').setFontColor('#ffffff').setFontWeight('bold').setFontSize(15).setHorizontalAlignment('left'); sh.setRowHeight(r, 38); });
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
  var sh = grid_(S_TN, data, bg); [44, 58, 116, 128, 40, 40, 128, 128].forEach(function (w, i) { sh.setColumnWidth(i + 1, w); }); sh.getRange(1, 1, data.length, 8).setFontSize(13).setVerticalAlignment('middle'); sh.setRowHeights(1, data.length, 28); sh.setHiddenGridlines(true);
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
  for (var c = 0; c < W; c++) sh.setColumnWidth(c + 1, c % 2 ? 14 : 124);
  sh.setRowHeights(1, vals.length, 23);
  titleRows.forEach(function (r) { sh.getRange(r, 1, 1, W).setBackground('#1e3a5f').setFontColor('#ffffff').setFontWeight('bold').setFontSize(14); sh.setRowHeight(r, 34); });
}

/** 縦型のトーナメント表のシート */
function colA1_(c) { var s = ''; c += 1; while (c > 0) { var m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = Math.floor((c - 1) / 26); } return s; }
function writeBracketsV_(out) {
  var sh = sheet_(S_BRV); sh.clear(); sh.setHiddenGridlines(true);
  var plan = bracketPlan(out), W = 48, vals = [], bgs = [], wts = [], cols = [], szs = [], als = [], titleRows = [];
  var hA1 = { win: [], lose: [], none: [] }, vA1 = { win: [], lose: [], none: [] };
  function line() {
    var a = [], b = [], c = [], d = [], e = [], f = [];
    for (var i = 0; i < W; i++) { a.push(''); b.push(null); c.push('normal'); d.push('#0f172a'); e.push(12); f.push('center'); }
    vals.push(a); bgs.push(b); wts.push(c); cols.push(d); szs.push(e); als.push(f); return vals.length - 1;
  }
  plan.forEach(function (P) {
    var L = bracketLayoutV(P.defs, P.root, P.list), base = line();
    vals[base][0] = '🏆 ' + P.title; als[base][0] = 'left'; titleRows.push(base + 1);
    for (var i = 0; i < L.rows; i++) line();
    L.cells.forEach(function (c) {
      var r = base + 1 + c.r; vals[r][c.c] = c.text; als[r][c.c] = c.al;
      if (c.kind === 'win') { wts[r][c.c] = 'bold'; cols[r][c.c] = '#b91c1c'; bgs[r][c.c] = '#fee2e2'; }
      else if (c.kind === 'lose') cols[r][c.c] = '#94a3b8';
      else if (c.kind === 'wait') { cols[r][c.c] = '#64748b'; szs[r][c.c] = 10; }
      else if (c.kind === 'name') wts[r][c.c] = 'bold';
      else if (c.kind === 'info') { cols[r][c.c] = '#64748b'; szs[r][c.c] = 9; }
      else if (c.kind === 'champ') { wts[r][c.c] = 'bold'; szs[r][c.c] = 14; cols[r][c.c] = '#92400e'; }
    });
    L.v.forEach(function (x) { vA1[x.k].push(colA1_(x.c) + (base + 2 + x.r1) + ':' + colA1_(x.c) + (base + 2 + x.r2)); });
    L.h.forEach(function (x) { hA1[x.k].push(colA1_(x.c1) + (base + 2 + x.r) + ':' + colA1_(x.c2) + (base + 2 + x.r)); });
    if (P.losers.length) {
      var r0 = line(); vals[r0][0] = '▼ 1回戦敗者戦'; als[r0][0] = 'left'; wts[r0][0] = 'bold'; cols[r0][0] = '#6d28d9';
      P.losers.forEach(function (m) {
        var rr = line();
        vals[rr][0] = '第' + m.no + '試合 ' + m.time + '　　' + (m.winner === m.a ? '○ ' : '') + m.a + (m.sa !== '' ? ' ' + m.sa : '') + '　vs　' + (m.winner === m.b ? '○ ' : '') + m.b + (m.sb !== '' ? ' ' + m.sb : '');
        als[rr][0] = 'left';
      });
    }
    line();
  });
  if (!vals.length) return;
  var rg = sh.getRange(1, 1, vals.length, W);
  rg.setNumberFormat('@'); rg.setValues(vals.map(function (r) { return r.map(String); }));
  rg.setBackgrounds(bgs).setFontWeights(wts).setFontColors(cols).setFontSizes(szs).setHorizontalAlignments(als).setVerticalAlignment('middle');
  var B = SpreadsheetApp.BorderStyle, LINE = { lose: ['#cbd5e1', B.SOLID], none: ['#1e3a5f', B.SOLID_MEDIUM], win: ['#dc2626', B.SOLID_THICK] };
  ['lose', 'none', 'win'].forEach(function (k) {
    if (vA1[k].length) sh.getRangeList(vA1[k]).setBorder(null, null, null, true, null, null, LINE[k][0], LINE[k][1]);
    if (hA1[k].length) sh.getRangeList(hA1[k]).setBorder(true, null, null, null, null, null, LINE[k][0], LINE[k][1]);
  });
  sh.setColumnWidths(1, W, 44); sh.setRowHeights(1, vals.length, 24);
  titleRows.forEach(function (r) { sh.getRange(r, 1, 1, W).setBackground('#1e3a5f').setFontColor('#ffffff').setFontWeight('bold').setFontSize(14); sh.setRowHeight(r, 34); });
}

/** 総合: 順位・クラス・得点・内訳。上位3クラスは金・銀・銅 */
function writeOverall_(out) {
  var sh = sheet_(S_OV); sh.clear(); sh.setHiddenGridlines(true);
  var any = out.overall.some(function (r) { return r.pts > 0; });
  var data = [['🏆 総合順位', '', '', ''], ['上位トーナメント 優勝6点・2位5点・3位3点 ／ 下位トーナメント 優勝4点・2位3点・3位2点（同点は上位の種目が多いクラスが上）', '', '', ''], ['順位', 'クラス', '得点', '内訳']];
  out.overall.forEach(function (r) { data.push([any && r.pts ? (r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] + ' ' : '') + r.rank + '位' : '-', r.team, String(r.pts), r.detail || '']); });
  var n = data.length, rg = sh.getRange(1, 1, n, 4);
  rg.setNumberFormat('@'); rg.setValues(data); rg.setFontSize(14).setVerticalAlignment('middle').setHorizontalAlignment('center');
  sh.getRange(1, 1, 1, 4).merge().setBackground('#1e3a5f').setFontColor('#ffffff').setFontWeight('bold').setFontSize(18).setHorizontalAlignment('left');
  sh.getRange(2, 1, 1, 4).merge().setFontSize(10).setFontColor('#64748b').setHorizontalAlignment('left');
  sh.getRange(3, 1, 1, 4).setBackground('#e2e8f0').setFontWeight('bold').setFontSize(12);
  sh.getRange(4, 2, n - 3, 1).setFontWeight('bold'); sh.getRange(4, 3, n - 3, 1).setFontWeight('bold').setFontColor('#1d4ed8').setFontSize(17);
  sh.getRange(4, 4, n - 3, 1).setHorizontalAlignment('left').setFontSize(11).setFontColor('#475569');
  var bg = out.overall.map(function (r, i) { var c = any && r.pts ? (r.rank === 1 ? '#fde68a' : r.rank === 2 ? '#e2e8f0' : r.rank === 3 ? '#fed7aa' : null) : null; c = c || (i % 2 ? '#f8fafc' : '#ffffff'); return [c, c, c, c]; });
  sh.getRange(4, 1, n - 3, 4).setBackgrounds(bg).setBorder(true, true, true, true, null, true, '#cbd5e1', SpreadsheetApp.BorderStyle.SOLID);
  [90, 90, 70, 520].forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
  sh.setRowHeights(1, n, 30); sh.setRowHeight(1, 40); sh.setFrozenRows(3);
}

if (typeof module !== 'undefined') module.exports = { drawPlan: drawPlan, drawRows: drawRows, parseDrawRows: parseDrawRows, applyDraw_: applyDraw_, currentDraw_: currentDraw_, sameDraw_: sameDraw_, ORIG_: ORIG_, bracketBoard: bracketBoard, monitorPlan: monitorPlan, overallPlan: overallPlan, bracketLayoutV: bracketLayoutV, bracketLayout: bracketLayout, bracketPlan: bracketPlan, buildRows: buildRows, compute: compute, standings: standings, resultOf: resultOf, DAY2: DAY2, DODGE_T: DODGE_T };
