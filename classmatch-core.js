// クラスマッチ: 管理画面・生徒用画面で共通の決まり（順位の付け方・総合得点・会場のまとめ方）
(function () {
  const has = (v) => v !== "" && v != null && Number.isFinite(Number(v));
  const allOf = (ev) => [...(ev.matches || []), ...(ev.loserMatches || [])];

  // 同じコートの試合をまとめる単位。2日制では日ごとに分ける（1日目と2日目の予定が混ざらない）
  // コート名から会場名（「体育館A」→「体育館」）。体育委員のパスコードは会場ごと
  function venueOfCourt(c) { const s = String(c || "").trim(); return s.replace(/[A-ZＡ-Ｚ0-9０-９]+$/, "") || s; }
  function venueKey(ev) { return ev.venue || ((ev.sportName || "") + "#" + (ev.day || "")); }

  // 1試合の結果を勝点表に足す（点数があれば得失点も。点数が空なら勝敗だけ）
  function addResult(res, m) {
    if (!m.teamA || !m.teamB || m.state !== "final") return;
    const A = res[m.teamA], B = res[m.teamB]; if (!A || !B) return;
    let a = null, b = null; if (has(m.scoreA) && has(m.scoreB)) { a = Number(m.scoreA); b = Number(m.scoreB); }
    if (a != null) { A.gf += a; A.ga += b; B.gf += b; B.ga += a; A.gd += a - b; B.gd += b - a; }
    const w = m.draw ? null : a != null && a !== b ? (a > b ? "A" : "B") : (m.winner || null);
    if (w === "A") { A.pts += 3; A.w++; B.l++; } else if (w === "B") { B.pts += 3; B.w++; A.l++; }
    else if (a != null || m.draw) { A.pts++; A.d++; B.pts++; B.d++; }
    A.played++; B.played++;
  }
  const blank = (t) => ({ team: t, pts: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, played: 0 });

  // リーグの順位（要項: 勝点 → 直接対決 → 得失点差 → 総得点 → それでも同じなら くじ）
  // group を渡すとそのリーグだけ。返り値は順位順の配列（rank: 同順位は同じ数字、lot: くじが必要）
  function standings(ev, group) {
    const ms = (ev.matches || []).filter(m => !m.isBye && (group == null || m.group === group));
    const teams = new Set(); ms.forEach(m => { if (m.teamA) teams.add(m.teamA); if (m.teamB) teams.add(m.teamB); });
    const res = {}; [...teams].forEach(t => res[t] = blank(t));
    ms.forEach(m => addResult(res, m));
    // 勝点が同じクラスどうしの直接対決の勝点
    const h2h = (set) => {
      const sub = {}; set.forEach(t => sub[t] = blank(t));
      ms.filter(m => set.includes(m.teamA) && set.includes(m.teamB)).forEach(m => addResult(sub, m));
      return sub;
    };
    const arr = Object.values(res);
    const byPts = {}; arr.forEach(r => (byPts[r.pts] = byPts[r.pts] || []).push(r.team));
    arr.forEach(r => { const tied = byPts[r.pts]; r.h2h = tied.length > 1 ? h2h(tied)[r.team].pts : 0; });
    const key = (r) => [r.pts, r.h2h, r.gd, r.gf];
    const cmp = (a, b) => { const x = key(a), y = key(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return y[i] - x[i]; return 0; };
    // 先生が決めたくじの順（ev.lots[group] = ["2年3組", ...]）があれば、同じ成績のときに使う
    const lot = (ev.lots && ev.lots[group == null ? "_" : group]) || [];
    arr.sort((a, b) => cmp(a, b) || ((lot.indexOf(a.team) + 1 || 99) - (lot.indexOf(b.team) + 1 || 99)) || a.team.localeCompare(b.team, "ja", { numeric: true }));
    arr.forEach((r, i) => {
      const p = arr[i - 1];
      const same = p && cmp(p, r) === 0;
      const lotDecided = same && lot.includes(p.team) && lot.includes(r.team);
      r.rank = same && !lotDecided ? p.rank : i + 1;
      if (same && !lotDecided) { r.lot = true; p.lot = true; }
    });
    const done = ms.length > 0 && ms.every(m => m.state === "final");
    arr.forEach(r => { r.group = group; r.done = done; if (!done) delete r.lot; });   // 「くじ」はリーグが終わって同じ成績のときだけ
    return arr;
  }
  function groupsOf(ev) { return [...new Set((ev.matches || []).map(m => m.group).filter(Boolean))].sort(); }

  // 総合得点（要項: 上位トーナメント 1位6・2位5・同率3位3 ／ 下位 1位4・2位3・同率3位2）
  const POINTS = { upper: [6, 5, 3], lower: [4, 3, 2] };
  function placements(ev) {
    const main = (ev.matches || []).filter(m => !m.isExhibition && !m.isThirdPlace);
    if (!main.length) return null;
    const R = Math.max(...main.map(m => m.round));
    const fin = main.find(m => m.round === R);
    const out = { first: null, second: null, thirds: [] };
    const w = (m) => m.winner === "A" ? m.teamA : m.teamB, l = (m) => m.winner === "A" ? m.teamB : m.teamA;
    if (fin && fin.state === "final" && fin.winner) { out.first = w(fin); out.second = l(fin); }
    main.filter(m => m.round === R - 1 && m.state === "final" && m.winner && !m.isBye).forEach(m => out.thirds.push(l(m)));
    return out;
  }
  // 雨天の切り替え（tournament.weather = { d1: "rain" | "sun", d2: ... }）。ev.rain が "sun" の種目は晴れの日だけ、"rain" は雨の日だけ使う
  function weatherOf(state, day) { const w = state?.tournament?.weather || {}; return w["d" + day] === "rain" ? "rain" : "sun"; }
  function isActive(ev, state) { return !ev.rain || ev.rain === weatherOf(state, ev.day); }
  function overall(state) {
    const pts = {}, medals = {};
    const add = (t, p, place) => { if (!t) return; pts[t] = (pts[t] || 0) + p; (medals[t] = medals[t] || []).push(place); };
    (state.events || []).forEach(ev => {
      if (!isActive(ev, state)) return;
      const tier = ev.pointTier || ev.tier;
      const tbl = POINTS[tier]; if (!tbl) return;
      const pl = placements(ev); if (!pl) return;
      const tierRank = tier === "upper" ? 0 : 3;            // 上位の順位ほど上（同点のときの比べ方）
      add(pl.first, tbl[0], tierRank + 1); add(pl.second, tbl[1], tierRank + 2); pl.thirds.forEach(t => add(t, tbl[2], tierRank + 3));
    });
    const classes = new Set([...(state.tournament?.classes || []), ...Object.keys(pts)]);
    const arr = [...classes].map(t => ({ team: t, pts: pts[t] || 0, medals: (medals[t] || []).sort((a, b) => a - b) }));
    // 同点は「上位の種目（順位）が多いクラス」を上に
    const cmpMed = (a, b) => { for (let i = 0; i < Math.max(a.medals.length, b.medals.length); i++) { const x = a.medals[i] ?? 99, y = b.medals[i] ?? 99; if (x !== y) return x - y; } return 0; };
    arr.sort((a, b) => (b.pts - a.pts) || cmpMed(a, b) || a.team.localeCompare(b.team, "ja", { numeric: true }));
    arr.forEach((r, i) => { const p = arr[i - 1]; r.rank = p && p.pts === r.pts && cmpMed(p, r) === 0 ? p.rank : i + 1; });
    return arr;
  }

  window.CMCore = { venueOfCourt, venueKey, standings, groupsOf, overall, placements, POINTS, addResult, weatherOf, isActive };
})();
