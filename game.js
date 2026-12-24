
// 古いブラウザに足りない機能の補い
(function () {
  function d(o, n, f) { if (!o[n]) Object.defineProperty(o, n, { value: f, writable: true, configurable: true }); }
  var A = Array.prototype;
  d(A, 'fill', function (v) { for (var i = 0; i < this.length; i++) this[i] = v; return this; });
  d(A, 'findIndex', function (f) { for (var i = 0; i < this.length; i++) if (f(this[i], i, this)) return i; return -1; });
  d(A, 'find', function (f) { var i = this.findIndex(f); return i < 0 ? undefined : this[i]; });
  d(A, 'includes', function (v) { return this.indexOf(v) >= 0; });
  d(A, 'flat', function () { return A.concat.apply([], this); });
  d(A, 'flatMap', function (f) { return A.concat.apply([], this.map(f)); });
  d(Object, 'values', function (o) { return Object.keys(o).map(function (k) { return o[k]; }); });
  d(Object, 'assign', function (t) { for (var i = 1; i < arguments.length; i++) for (var k in arguments[i]) t[k] = arguments[i][k]; return t; });
  d(String.prototype, 'endsWith', function (s) { return this.slice(-s.length) === s; });
})();
var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
var __spreadArray = (this && this.__spreadArray) || function (to, from, pack) {
    if (pack || arguments.length === 2) for (var i = 0, l = from.length, ar; i < l; i++) {
        if (ar || !(i in from)) {
            if (!ar) ar = Array.prototype.slice.call(from, 0, i);
            ar[i] = from[i];
        }
    }
    return to.concat(ar || Array.prototype.slice.call(from));
};
// @ts-nocheck
// 麻雀エンジン：牌・シャンテン・点数・進行・おすすめ計算（画面とは独立）
// 牌ID 0..135、種類 = id>>2（0-8萬 9-17筒 18-26索 27-30東南西北 31白 32發 33中）
var RED = { has: function (i) { return i === 16 || i === 52 || i === 88; } };
var kindOf = function (id) { return id >> 2; };
var isHonor = function (k) { return k >= 27; };
var isTerm = function (k) { return k < 27 && (k % 9 === 0 || k % 9 === 8); };
var isYaochu = function (k) { return isHonor(k) || isTerm(k); };
var doraOf = function (k) { return k < 27 ? (k % 9 === 8 ? k - 8 : k + 1) : k < 31 ? 27 + (k - 26) % 4 : 31 + (k - 30) % 3; };
var countKinds = function (ids) { var c = Array(34).fill(0); for (var _i = 0, ids_1 = ids; _i < ids_1.length; _i++) {
    var i = ids_1[_i];
    c[i >> 2]++;
} return c; };
var sum = function (a) { return a.reduce(function (x, y) { return x + y; }, 0); };
/* ---------- シャンテン数（完成まであと何枚か - 1） ---------- */
var suitMemo = {};
// 戻り値 best[頭あり?][面子数] = 搭子の最大数（-1は不可）
function suitTable(c, off, honor) {
    var key = honor ? 1 : 0;
    var n = honor ? 7 : 9;
    for (var i = 0; i < n; i++)
        key = key * 5 + c[off + i];
    key = key * 2 + (honor ? 1 : 0);
    var r = suitMemo[key];
    if (r)
        return r;
    var a = c.slice(off, off + n);
    r = [[-1, -1, -1, -1, -1], [-1, -1, -1, -1, -1]];
    var go = function (i, p, m, t) {
        while (i < n && !a[i])
            i++;
        if (i >= n) {
            if (m < 5 && r[p][m] < t)
                r[p][m] = t;
            return;
        }
        if (a[i] >= 3) {
            a[i] -= 3;
            go(i, p, m + 1, t);
            a[i] += 3;
        }
        if (a[i] >= 2) {
            a[i] -= 2;
            if (!p)
                go(i, 1, m, t);
            go(i, p, m, t + 1);
            a[i] += 2;
        }
        if (!honor) {
            if (i < n - 2 && a[i + 1] && a[i + 2]) {
                a[i]--;
                a[i + 1]--;
                a[i + 2]--;
                go(i, p, m + 1, t);
                a[i]++;
                a[i + 1]++;
                a[i + 2]++;
            }
            if (i < n - 1 && a[i + 1]) {
                a[i]--;
                a[i + 1]--;
                go(i, p, m, t + 1);
                a[i]++;
                a[i + 1]++;
            }
            if (i < n - 2 && a[i + 2]) {
                a[i]--;
                a[i + 2]--;
                go(i, p, m, t + 1);
                a[i]++;
                a[i + 2]++;
            }
        }
        var s = a[i];
        a[i] = 0;
        go(i + 1, p, m, t);
        a[i] = s;
    };
    go(0, 0, 0, 0);
    suitMemo[key] = r;
    return r;
}
function shantenNormal(c, melds) {
    if (melds === void 0) { melds = 0; }
    var cur = [[0, -1, -1, -1, -1], [-1, -1, -1, -1, -1]];
    for (var _i = 0, _a = [[0, 0], [9, 0], [18, 0], [27, 1]]; _i < _a.length; _i++) {
        var _b = _a[_i], off = _b[0], h = _b[1];
        var s = suitTable(c, off, h), nx = [[-1, -1, -1, -1, -1], [-1, -1, -1, -1, -1]];
        for (var p = 0; p < 2; p++)
            for (var m = 0; m < 5; m++) {
                if (cur[p][m] < 0)
                    continue;
                for (var q = 0; q + p < 2; q++)
                    for (var k = 0; k + m < 5; k++) {
                        if (s[q][k] < 0)
                            continue;
                        var t = cur[p][m] + s[q][k];
                        if (nx[p + q][m + k] < t)
                            nx[p + q][m + k] = t;
                    }
            }
        cur = nx;
    }
    var best = 8;
    for (var p = 0; p < 2; p++)
        for (var m = 0; m < 5; m++) {
            if (cur[p][m] < 0)
                continue;
            var M = Math.min(4, m + melds);
            best = Math.min(best, 8 - 2 * M - Math.min(cur[p][m], 4 - M) - p);
        }
    return best;
}
function shantenChiitoi(c) {
    var p = 0, k = 0;
    for (var _i = 0, c_1 = c; _i < c_1.length; _i++) {
        var n = c_1[_i];
        if (n)
            k++;
        if (n > 1)
            p++;
    }
    return 6 - p + Math.max(0, 7 - k);
}
function shantenKokushi(c) {
    var k = 0, p = 0;
    for (var i = 0; i < 34; i++)
        if (isYaochu(i) && c[i]) {
            k++;
            if (c[i] > 1)
                p = 1;
        }
    return 13 - k - p;
}
var meldKind = function (m) { return Math.min.apply(Math, m.ids.map(kindOf)); };
var meldKinds = function (m) { return m.ids.map(kindOf); };
var isClosed = function (melds) { return melds.every(function (m) { return m.type === 'ankan'; }); };
// 狙う役ごとのシャンテン。鳴いた手は「役がつく形」だけを数える
function plan(c, melds, seat, round, seen) {
    var n = melds.length, out = [];
    if (isClosed(melds)) {
        out.push({ plan: 'riichi', sh: shantenNormal(c, n) });
        if (!n) {
            out.push({ plan: 'chiitoi', sh: shantenChiitoi(c) });
            out.push({ plan: 'kokushi', sh: shantenKokushi(c) });
        }
    }
    else {
        var all = melds.flatMap(meldKinds);
        var _loop_1 = function (k) {
            if (melds.some(function (m) { return m.type !== 'chi' && meldKind(m) === k; })) {
                out.push({ plan: 'yakuhai', sh: shantenNormal(c, n), k: k });
                return "break";
            }
            if (c[k] >= 3) {
                var d = c.slice();
                d[k] -= 3;
                out.push({ plan: 'yakuhai', sh: shantenNormal(d, n + 1), k: k });
            }
            else if (c[k] === 2 && (!seen || seen[k] < 4)) {
                var d = c.slice();
                d[k] = 0;
                out.push({ plan: 'yakuhai', sh: shantenNormal(d, n + 1) + 1, k: k });
            }
        };
        for (var _i = 0, _a = [31, 32, 33, 27 + round, 27 + seat]; _i < _a.length; _i++) {
            var k = _a[_i];
            var state_1 = _loop_1(k);
            if (state_1 === "break")
                break;
        }
        if (!all.some(isYaochu))
            out.push({ plan: 'tanyao', sh: shantenNormal(c.map(function (v, i) { return isYaochu(i) ? 0 : v; }), n) });
        var _loop_2 = function (s) {
            if (all.every(function (k) { return isHonor(k) || Math.floor(k / 9) === s; }))
                out.push({ plan: 'honitsu', sh: shantenNormal(c.map(function (v, i) { return isHonor(i) || Math.floor(i / 9) === s ? v : 0; }), n), s: s });
        };
        for (var s = 0; s < 3; s++) {
            _loop_2(s);
        }
        if (melds.every(function (m) { return m.type !== 'chi'; })) {
            var t = n, p = 0;
            for (var _b = 0, c_2 = c; _b < c_2.length; _b++) {
                var v = c_2[_b];
                if (v >= 3)
                    t++;
                else if (v === 2)
                    p++;
            }
            t = Math.min(t, 4);
            out.push({ plan: 'toitoi', sh: 8 - 2 * t - Math.min(p, 5 - t) });
        }
    }
    if (!out.length)
        return { plan: 'none', sh: 9 };
    return out.reduce(function (a, b) { return b.sh < a.sh ? b : a; });
}
/* ---------- あがり判定と点数 ---------- */
function decompose(c) {
    var out = [];
    var go = function (i, a, g, pair) {
        while (i < 34 && !a[i])
            i++;
        if (i >= 34) {
            out.push({ pair: pair, groups: g.slice() });
            return;
        }
        if (a[i] >= 3) {
            a[i] -= 3;
            g.push({ s: 0, i: i });
            go(i, a, g, pair);
            g.pop();
            a[i] += 3;
        }
        if (i < 27 && i % 9 < 7 && a[i + 1] && a[i + 2]) {
            a[i]--;
            a[i + 1]--;
            a[i + 2]--;
            g.push({ s: 1, i: i });
            go(i, a, g, pair);
            g.pop();
            a[i]++;
            a[i + 1]++;
            a[i + 2]++;
        }
    };
    for (var p = 0; p < 34; p++)
        if (c[p] >= 2) {
            var a = c.slice();
            a[p] -= 2;
            go(0, a, [], p);
        }
    return out;
}
var isShape = function (c, melds) { return shantenNormal(c, melds.length) < 0 || (!melds.length && (shantenChiitoi(c) < 0 || shantenKokushi(c) < 0)); };
// x: {c 手牌(あがり牌込み), melds, win, tsumo, seat, round, riichi 0/1/2, ippatsu, last, rinshan, chankan, first, dora, ura, red}
function evalWin(x) {
    var c = x.c, melds = x.melds, win = x.win, tsumo = x.tsumo, seat = x.seat, round = x.round;
    if (!isShape(c, melds))
        return null;
    var closed = isClosed(melds), honorsYaku = function (k) { return (k >= 31 ? 1 : 0) + (k === 27 + round ? 1 : 0) + (k === 27 + seat ? 1 : 0); };
    var all = c.slice();
    for (var _i = 0, melds_1 = melds; _i < melds_1.length; _i++) {
        var m = melds_1[_i];
        for (var _a = 0, _b = meldKinds(m); _a < _b.length; _a++) {
            var k = _b[_a];
            all[k]++;
        }
    }
    var kinds = all.map(function (v, i) { return v ? i : -1; }).filter(function (i) { return i >= 0; });
    var suits = kinds.filter(function (k) { return k < 27; }).map(function (k) { return Math.floor(k / 9); }).filter(function (v, i, a) { return a.indexOf(v) === i; });
    var common = [];
    if (x.riichi)
        common.push(x.riichi === 2 ? ['ダブルリーチ', 2] : ['リーチ', 1]);
    if (x.ippatsu)
        common.push(['一発', 1]);
    if (closed && tsumo)
        common.push(['門前清自摸和（ツモ）', 1]);
    if (x.rinshan)
        common.push(['嶺上開花', 1]);
    if (x.chankan)
        common.push(['槍槓', 1]);
    if (x.last && !x.rinshan)
        common.push([tsumo ? '海底摸月' : '河底撈魚', 1]);
    if (!kinds.some(isYaochu))
        common.push(['タンヤオ', 1]);
    if (suits.length === 1)
        common.push(kinds.some(isHonor) ? ['混一色', closed ? 3 : 2] : ['清一色', closed ? 6 : 5]);
    var allYao = kinds.every(isYaochu);
    var ymBase = [];
    if (x.first)
        ymBase.push([seat === 0 ? '天和' : '地和', 1]);
    if (kinds.every(isHonor))
        ymBase.push(['字一色', 1]);
    if (kinds.every(isTerm))
        ymBase.push(['清老頭', 1]);
    if (kinds.every(function (k) { return [19, 20, 21, 23, 25, 32].includes(k); }))
        ymBase.push(['緑一色', 1]);
    var cand = [];
    var finish = function (yaku, ym, fu) {
        var dealer = seat === 0;
        var han = 0, base, list;
        if (ym.length) {
            list = ym.map(function (y) { return [y[0], 13]; });
            han = 13 * ym.length;
            base = 8000 * ym.length;
        }
        else {
            if (!yaku.length)
                return;
            list = yaku.slice();
            han = sum(yaku.map(function (y) { return y[1]; }));
            for (var _i = 0, _a = [['ドラ', x.dora], ['赤ドラ', x.red], ['裏ドラ', x.ura]]; _i < _a.length; _i++) {
                var _b = _a[_i], n = _b[0], v = _b[1];
                if (v) {
                    list.push([n, v]);
                    han += v;
                }
            }
            base = han >= 13 ? 8000 : han >= 11 ? 6000 : han >= 8 ? 4000 : han >= 6 ? 3000 : han >= 5 ? 2000 : Math.min(2000, fu * Math.pow(2, (2 + han)));
        }
        var up = function (v) { return Math.ceil(v / 100) * 100; };
        var pay = tsumo ? (dealer ? { all: up(base * 2) } : { dealer: up(base * 2), other: up(base) }) : { ron: up(base * (dealer ? 6 : 4)) };
        var total = tsumo ? (dealer ? pay.all * 3 : pay.dealer + pay.other * 2) : pay.ron;
        var rank = ym.length ? '役満' : base >= 8000 ? '数え役満' : base >= 6000 ? '三倍満' : base >= 4000 ? '倍満' : base >= 3000 ? '跳満' : base >= 2000 ? '満貫' : '';
        cand.push({ yaku: list, han: han, fu: fu, base: base, pay: pay, total: total, rank: rank, yakuman: ym.length });
    };
    if (!melds.length && shantenKokushi(c) < 0)
        finish([], __spreadArray(__spreadArray([], ymBase.filter(function (y) { return y[0].endsWith('和'); }), true), [['国士無双', 1]], false), 0);
    if (!melds.length && shantenChiitoi(c) < 0)
        finish(__spreadArray(__spreadArray(__spreadArray([], common, true), [['七対子', 2]], false), (allYao ? [['混老頭', 2]] : []), true), ymBase, 25);
    for (var _c = 0, _d = decompose(c); _c < _d.length; _c++) {
        var d = _d[_c];
        var mg = melds.map(function (m) { return ({ s: m.type === 'chi' ? 1 : 0, i: meldKind(m), open: m.type !== 'ankan', kan: m.ids.length === 4 }); });
        var spots = d.groups.map(function (g, j) { return (g.s ? win >= g.i && win <= g.i + 2 && (win < 27) : win === g.i) ? j : -1; }).filter(function (j) { return j >= 0; });
        if (d.pair === win)
            spots.push(-1);
        var _loop_3 = function (w) {
            var gs = __spreadArray(__spreadArray([], d.groups.map(function (g, j) { return (__assign(__assign({}, g), { ron: j === w && !tsumo })); }), true), mg, true);
            var seq = gs.filter(function (g) { return g.s; }), tri = gs.filter(function (g) { return !g.s; }), y = common.slice(), ym = ymBase.slice();
            var wg = w >= 0 ? d.groups[w] : null;
            var badWait = !wg || (wg.s && (win === wg.i + 1 || (win === wg.i && wg.i % 9 === 6) || (win === wg.i + 2 && wg.i % 9 === 0)));
            var pinfu = closed && seq.length === 4 && !honorsYaku(d.pair) && wg && !badWait;
            var fu = 20;
            if (closed && !tsumo)
                fu += 10;
            if (tsumo && !pinfu)
                fu += 2;
            if (badWait)
                fu += 2;
            fu += honorsYaku(d.pair) * 2;
            for (var _f = 0, tri_1 = tri; _f < tri_1.length; _f++) {
                var g = tri_1[_f];
                fu += 2 * (isYaochu(g.i) ? 2 : 1) * (g.open || g.ron ? 1 : 2) * (g.kan ? 4 : 1);
            }
            if (fu === 20 && !tsumo)
                fu = 30;
            fu = Math.ceil(fu / 10) * 10;
            if (pinfu)
                y.push(['平和', 1]);
            if (closed) {
                var s = {};
                for (var _g = 0, seq_1 = seq; _g < seq_1.length; _g++) {
                    var g = seq_1[_g];
                    s[g.i] = (s[g.i] || 0) + 1;
                }
                var p = sum(Object.values(s).map(function (v) { return v >> 1; }));
                if (p === 2)
                    y.push(['二盃口', 3]);
                else if (p === 1)
                    y.push(['一盃口', 1]);
            }
            var has = function (s, i) { return gs.some(function (g) { return g.s === s && g.i === i; }); };
            for (var _h = 0, tri_2 = tri; _h < tri_2.length; _h++) {
                var g = tri_2[_h];
                var n = ['役牌 白', '役牌 發', '役牌 中'][g.i - 31];
                if (n)
                    y.push([n, 1]);
                if (g.i === 27 + round)
                    y.push(['場風 ' + '東南西北'[round], 1]);
                if (g.i === 27 + seat)
                    y.push(['自風 ' + '東南西北'[seat], 1]);
            }
            for (var i = 0; i < 9; i++) {
                if (i < 7 && has(1, i) && has(1, i + 9) && has(1, i + 18))
                    y.push(['三色同順', closed ? 2 : 1]);
                if (has(0, i) && has(0, i + 9) && has(0, i + 18))
                    y.push(['三色同刻', 2]);
            }
            for (var s = 0; s < 27; s += 9)
                if (has(1, s) && has(1, s + 3) && has(1, s + 6))
                    y.push(['一気通貫', closed ? 2 : 1]);
            var edge = gs.every(function (g) { return g.s ? g.i % 9 === 0 || g.i % 9 === 6 : isYaochu(g.i); }) && isYaochu(d.pair);
            if (edge && seq.length)
                y.push(kinds.some(isHonor) ? ['混全帯么九（チャンタ）', closed ? 2 : 1] : ['純全帯么九（ジュンチャン）', closed ? 3 : 2]);
            if (allYao)
                y.push(['混老頭', 2]);
            if (!seq.length)
                y.push(['対々和', 2]);
            var anko = tri.filter(function (g) { return !g.open && !g.ron; }).length, kans = tri.filter(function (g) { return g.kan; }).length;
            if (anko === 3)
                y.push(['三暗刻', 2]);
            if (anko === 4)
                ym.push(['四暗刻', 1]);
            if (kans === 3)
                y.push(['三槓子', 2]);
            if (kans === 4)
                ym.push(['四槓子', 1]);
            var dr = tri.filter(function (g) { return g.i >= 31; }).length, wd = tri.filter(function (g) { return g.i >= 27 && g.i < 31; }).length;
            if (dr === 3)
                ym.push(['大三元', 1]);
            else if (dr === 2 && d.pair >= 31)
                y.push(['小三元', 2]);
            if (wd === 4)
                ym.push(['大四喜', 1]);
            else if (wd === 3 && d.pair >= 27 && d.pair < 31)
                ym.push(['小四喜', 1]);
            if (!melds.length && suits.length === 1 && !kinds.some(isHonor)) {
                var o_1 = suits[0] * 9;
                if ([3, 1, 1, 1, 1, 1, 1, 1, 3].every(function (n, i) { return c[o_1 + i] >= n; }))
                    ym.push(['九蓮宝燈', 1]);
            }
            finish(y, ym, fu);
        };
        for (var _e = 0, spots_1 = spots; _e < spots_1.length; _e++) {
            var w = spots_1[_e];
            _loop_3(w);
        }
    }
    if (!cand.length)
        return { noYaku: true, yaku: [], total: 0, han: 0 };
    return cand.reduce(function (a, b) { return b.total > a.total || (b.total === a.total && (b.han > a.han || (b.han === a.han && b.fu > a.fu))) ? b : a; });
}
/* ---------- 対局の進行 ---------- */
var seatWind = function (G, p) { return (p - G.dealer + 4) % 4; };
function newGame(level) {
    if (level === void 0) { level = 'easy'; }
    var G = { level: level, round: 0, honba: 0, sticks: 0, scores: [25000, 25000, 25000, 25000], stat: { n: 0, ok: 0 } };
    deal(G);
    return G;
}
function deal(G, wall) {
    var _a;
    if (!wall) {
        wall = [];
        for (var i = 0; i < 136; i++)
            wall.push(i);
        for (var i = 135; i > 0; i--) {
            var j = Math.floor(Math.random() * (i + 1));
            _a = [wall[j], wall[i]], wall[i] = _a[0], wall[j] = _a[1];
        }
    }
    Object.assign(G, {
        dealer: G.round % 4, dead: wall.slice(122), wall: wall.slice(52, 122), kans: 0,
        hands: [0, 1, 2, 3].map(function (p) { return wall.slice(p * 13, p * 13 + 13).sort(function (a, b) { return a - b; }); }),
        melds: [[], [], [], []], rivers: [[], [], [], []], riichi: [0, 0, 0, 0], ippatsu: [0, 0, 0, 0],
        tempF: [0, 0, 0, 0], permF: [0, 0, 0, 0], calls: 0, drawn: null, last: null, forbid: [], rinshan: false,
        passed: [[], [], [], []], result: null, phase: 'draw', asked: false,
    });
    G.turn = G.dealer;
}
var doraInd = function (G) { return G.dead.slice(4, 5 + G.kans); };
var doraKinds = function (G) { return doraInd(G).map(function (i) { return doraOf(kindOf(i)); }); };
function draw(G) {
    var p = G.turn;
    if (!G.wall.length)
        return exhaust(G);
    G.drawn = G.wall.shift();
    G.hands[p].push(G.drawn);
    G.tempF[p] = 0;
    G.rinshan = false;
    G.forbid = [];
    G.phase = 'act';
}
function winCtx(G, p, id, o) {
    if (o === void 0) { o = {}; }
    var ids = __spreadArray(__spreadArray([], G.hands[p], true), G.melds[p].flatMap(function (m) { return m.ids; }), true);
    if (!o.tsumo)
        ids.push(id);
    var cnt = function (ks) { return sum(ids.map(function (i) { return ks.filter(function (k) { return k === kindOf(i); }).length; })); };
    return {
        c: countKinds(o.tsumo ? G.hands[p] : __spreadArray(__spreadArray([], G.hands[p], true), [id], false)), melds: G.melds[p], win: kindOf(id), tsumo: !!o.tsumo,
        seat: seatWind(G, p), round: Math.floor(G.round / 4), riichi: G.riichi[p], ippatsu: G.ippatsu[p],
        last: !G.wall.length, rinshan: !!o.tsumo && G.rinshan, chankan: !!o.chankan,
        first: !!o.tsumo && !G.calls && !G.rivers[p].length,
        dora: cnt(doraKinds(G)), red: ids.filter(function (i) { return RED.has(i); }).length,
        ura: G.riichi[p] ? cnt(G.dead.slice(9, 10 + G.kans).map(function (i) { return doraOf(kindOf(i)); })) : 0,
    };
}
var good = function (r) { return r && !r.noYaku ? r : null; };
var canTsumo = function (G, p) { return G.drawn == null ? null : good(evalWin(winCtx(G, p, G.drawn, { tsumo: true }))); };
function waits(ids, melds) {
    var c = countKinds(ids), w = [];
    for (var k = 0; k < 34; k++)
        if (c[k] < 4) {
            c[k]++;
            if (isShape(c, melds))
                w.push(k);
            c[k]--;
        }
    return w;
}
var isFuriten = function (G, p) {
    if (G.tempF[p] || G.permF[p])
        return true;
    var w = waits(G.hands[p], G.melds[p]);
    return G.rivers[p].some(function (d) { return w.includes(kindOf(d.id)); });
};
function canRon(G, p, id, chankan) {
    var x = winCtx(G, p, id, { chankan: chankan });
    if (!isShape(x.c, x.melds))
        return null;
    if (isFuriten(G, p))
        return null;
    return good(evalWin(x));
}
function riichiTiles(G, p) {
    if (G.riichi[p] || !isClosed(G.melds[p]) || G.scores[p] < 1000 || G.wall.length < 4 || G.drawn == null)
        return [];
    return G.hands[p].filter(function (id, i, a) { return a.findIndex(function (x) { return kindOf(x) === kindOf(id); }) === i; })
        .filter(function (id) { return waits(G.hands[p].filter(function (x) { return x !== id; }), G.melds[p]).length; }).map(kindOf);
}
function kanOptions(G, p) {
    if (G.riichi[p] || G.kans >= 4 || !G.wall.length || G.drawn == null)
        return [];
    var c = countKinds(G.hands[p]), o = [];
    c.forEach(function (n, k) {
        if (n === 4)
            o.push({ type: 'ankan', k: k });
        if (n && G.melds[p].some(function (m) { return m.type === 'pon' && meldKind(m) === k; }))
            o.push({ type: 'kakan', k: k });
    });
    return o;
}
function discard(G, p, id, riichi) {
    G.hands[p].splice(G.hands[p].indexOf(id), 1);
    G.hands[p].sort(function (a, b) { return a - b; });
    if (G.riichi[p])
        G.ippatsu[p] = 0;
    if (riichi) {
        G.riichi[p] = !G.calls && !G.rivers[p].length ? 2 : 1;
        G.ippatsu[p] = 1;
    }
    G.rivers[p].push({ id: id, r: !!riichi, tsumogiri: id === G.drawn });
    for (var q = 0; q < 4; q++)
        if (q !== p && G.riichi[q])
            G.passed[q].push(kindOf(id));
    G.last = { p: p, id: id, riichi: !!riichi };
    G.drawn = null;
    G.forbid = [];
    G.rinshan = false;
    G.phase = 'react';
    G.asked = false;
}
function rinshanDraw(G, p) {
    G.kans++;
    G.calls++;
    G.ippatsu = [0, 0, 0, 0];
    G.wall.pop();
    G.drawn = G.dead[G.kans - 1];
    G.hands[p].push(G.drawn);
    G.rinshan = true;
    G.tempF[p] = 0;
    G.forbid = [];
    G.turn = p;
    G.phase = 'act';
}
function kan(G, p, o) {
    var ids = G.hands[p].filter(function (i) { return kindOf(i) === o.k; });
    if (o.type === 'kakan') {
        for (var d = 1; d < 4; d++) {
            var q = (p + d) % 4, r = canRon(G, q, ids[0], true);
            if (r)
                return win(G, q, p, r, ids[0]);
        }
        var m = G.melds[p].find(function (m) { return m.type === 'pon' && meldKind(m) === o.k; });
        m.type = 'kakan';
        m.ids.push(ids[0]);
    }
    else
        G.melds[p].push({ type: 'ankan', ids: ids });
    G.hands[p] = G.hands[p].filter(function (i) { return !ids.includes(i); });
    rinshanDraw(G, p);
}
// 捨て牌に対してできる鳴き
function callOptions(G, p) {
    var _a = G.last, from = _a.p, id = _a.id, k = kindOf(id), h = G.hands[p], o = [];
    if (p === from || G.riichi[p] || !G.wall.length)
        return o;
    var pick = function (kk, n) {
        if (n === void 0) { n = 1; }
        return h.filter(function (i) { return kindOf(i) === kk; }).sort(function (a, b) { return RED.has(b) - RED.has(a); }).slice(0, n);
    };
    var c = countKinds(h);
    var ok = function (ids, forbid) { return h.some(function (i) { return !ids.includes(i) && !forbid.includes(kindOf(i)); }); };
    if (c[k] >= 2 && ok(pick(k, 2), [k]))
        o.push({ type: 'pon', ids: pick(k, 2), forbid: [k] });
    if (c[k] >= 3 && G.kans < 4)
        o.push({ type: 'minkan', ids: pick(k, 3), forbid: [] });
    if (p === (from + 1) % 4 && k < 27)
        for (var _i = 0, _b = [[-2, -1], [-1, 1], [1, 2]]; _i < _b.length; _i++) {
            var _c = _b[_i], a = _c[0], b = _c[1];
            var r = k % 9;
            if (r + a < 0 || r + b > 8 || !c[k + a] || !c[k + b])
                continue;
            var forbid = [k];
            if (a === -2 && r >= 3)
                forbid.push(k - 3);
            if (a === 1 && r <= 5)
                forbid.push(k + 3);
            var ids = __spreadArray(__spreadArray([], pick(k + a), true), pick(k + b), true);
            if (ok(ids, forbid))
                o.push({ type: 'chi', ids: ids, forbid: forbid });
        }
    return o;
}
function settleRiichi(G) {
    if (G.last && G.last.riichi) {
        G.scores[G.last.p] -= 1000;
        G.sticks++;
        G.last.riichi = false;
    }
}
function doCall(G, p, o) {
    settleRiichi(G);
    var _a = G.last, from = _a.p, id = _a.id;
    G.rivers[from][G.rivers[from].length - 1].called = true;
    G.hands[p] = G.hands[p].filter(function (i) { return !o.ids.includes(i); });
    G.melds[p].push({ type: o.type, ids: __spreadArray(__spreadArray([], o.ids, true), [id], false).sort(function (a, b) { return a - b; }), called: id, from: from });
    if (o.type === 'minkan')
        return rinshanDraw(G, p);
    G.calls++;
    G.ippatsu = [0, 0, 0, 0];
    G.turn = p;
    G.drawn = null;
    G.forbid = o.forbid;
    G.rinshan = false;
    G.phase = 'act';
}
function win(G, p, from, r, id) {
    var _a;
    var tsumo = from == null, d = [0, 0, 0, 0];
    if (tsumo)
        for (var q = 0; q < 4; q++) {
            if (q === p)
                continue;
            var v = ((_a = r.pay.all) !== null && _a !== void 0 ? _a : (q === G.dealer ? r.pay.dealer : r.pay.other)) + G.honba * 100;
            d[q] -= v;
            d[p] += v;
        }
    else {
        var v = r.pay.ron + G.honba * 300;
        d[from] -= v;
        d[p] += v;
    }
    d[p] += G.sticks * 1000;
    G.sticks = 0;
    var hand = tsumo ? G.hands[p].filter(function (i) { return i !== id; }) : G.hands[p].slice();
    G.result = { type: 'win', p: p, from: from, r: r, id: id, delta: d, hand: hand, ura: G.riichi[p] ? G.dead.slice(9, 10 + G.kans) : [] };
    finishHand(G, d, p === G.dealer);
}
function exhaust(G) {
    var t = [0, 1, 2, 3].map(function (p) { return waits(G.hands[p], G.melds[p]).length > 0; }), n = t.filter(Boolean).length;
    var d = t.map(function (x) { return n % 4 === 0 ? 0 : x ? 3000 / n : -3000 / (4 - n); });
    G.result = { type: 'draw', tenpai: t, delta: d };
    finishHand(G, d, t[G.dealer], true);
}
function finishHand(G, d, stay, drawn) {
    d.forEach(function (v, i) { return G.scores[i] += v; });
    G.next = { stay: stay, honba: stay || drawn ? G.honba + 1 : 0 };
    G.phase = 'end';
    G.over = G.scores.some(function (s) { return s < 0; }) || (!stay && G.round >= 3);
}
function nextHand(G) { if (!G.next.stay)
    G.round++; G.honba = G.next.honba; deal(G); }
// 自動で1手進める。false = あなたの操作待ち
function advance(G) {
    if (G.phase === 'draw') {
        draw(G);
        return true;
    }
    if (G.phase === 'act') {
        var p = G.turn;
        if (p === 0) {
            if (G.riichi[0] && !canTsumo(G, 0)) {
                discard(G, 0, G.drawn);
                return true;
            }
            return false;
        }
        var a = advise(G, p);
        if (a.action === 'tsumo') {
            win(G, p, null, a.r, G.drawn);
            return true;
        }
        if (G.riichi[p]) {
            discard(G, p, G.drawn);
            return true;
        }
        var e = a.list[0];
        if (G.level === 'easy' && a.action !== 'riichi' && a.list[0].sh > 0 && Math.random() < .3)
            e = a.list[Math.min(a.list.length - 1, 1 + Math.floor(Math.random() * 2))];
        discard(G, p, e.id, a.action === 'riichi');
        return true;
    }
    if (G.phase === 'react')
        return react(G);
    return false;
}
function userOptions(G) {
    if (G.phase !== 'react' || G.last.p === 0)
        return null;
    var ron = canRon(G, 0, G.last.id), calls = callOptions(G, 0);
    return ron || calls.length ? { ron: ron, calls: calls } : null;
}
function react(G) {
    var _a = G.last, from = _a.p, id = _a.id, u = G.asked ? null : userOptions(G);
    for (var d = 1; d < 4; d++) {
        var q = (from + d) % 4;
        if (q === 0) {
            if (u && u.ron)
                return false;
            continue;
        }
        var r = canRon(G, q, id);
        if (r) {
            win(G, q, from, r, id);
            return true;
        }
    }
    // CPUのポンはチーより優先
    if (G.level !== 'easy')
        for (var d = 1; d < 4; d++) {
            var q = (from + d) % 4;
            if (!q)
                continue;
            var a = adviseCall(G, q, callOptions(G, q).filter(function (o) { return o.type === 'pon'; }));
            if (a.opt) {
                markPassed(G, q);
                doCall(G, q, a.opt);
                return true;
            }
        }
    if (u)
        return false;
    if (G.level !== 'easy') {
        var q = (from + 1) % 4;
        if (q) {
            var a = adviseCall(G, q, callOptions(G, q).filter(function (o) { return o.type === 'chi'; }));
            if (a.opt) {
                markPassed(G, q);
                doCall(G, q, a.opt);
                return true;
            }
        }
    }
    markPassed(G);
    settleRiichi(G);
    G.turn = (from + 1) % 4;
    G.phase = 'draw';
    return true;
}
// あがり牌を見逃したらフリテン
function markPassed(G) {
    var _a = G.last, from = _a.p, id = _a.id;
    for (var q = 0; q < 4; q++)
        if (q !== from && isShape(countKinds(__spreadArray(__spreadArray([], G.hands[q], true), [id], false)), G.melds[q])) {
            G.tempF[q] = 1;
            if (G.riichi[q])
                G.permF[q] = 1;
        }
}
/* ---------- おすすめ（コーチ兼CPUの思考） ---------- */
function seenBy(G, p) {
    var c = countKinds(G.hands[p]);
    G.melds.forEach(function (ms) { return ms.forEach(function (m) { return m.ids.forEach(function (i) { return c[kindOf(i)]++; }); }); });
    G.rivers.forEach(function (r) { return r.forEach(function (d) { if (!d.called)
        c[kindOf(d.id)]++; }); });
    doraInd(G).forEach(function (i) { return c[kindOf(i)]++; });
    return c;
}
// リーチ者qに対する危険度と理由
function danger(G, q, k, seen) {
    var riv = G.rivers[q].map(function (d) { return kindOf(d.id); });
    if (riv.includes(k))
        return { v: 0, why: 'genbutsu' };
    if (G.passed[q].includes(k))
        return { v: 0, why: 'passed' };
    if (isHonor(k)) {
        var n = seen[k];
        return { v: n >= 4 ? 0.5 : n === 3 ? 1 : n === 2 ? 3 : 6, why: 'honor', n: n };
    }
    var r = k % 9, s = riv.concat(G.passed[q]), lo = r >= 3 ? s.includes(k - 3) : null, hi = r <= 5 ? s.includes(k + 3) : null;
    var suji = (lo === null || lo) && (hi === null || hi);
    if (suji)
        return { v: r === 0 || r === 8 ? 2 : r === 1 || r === 7 ? 4 : r === 2 || r === 6 ? 5 : 3, why: 'suji' };
    if (lo || hi)
        return { v: 8, why: 'half' };
    return { v: r === 0 || r === 8 ? 8 : r === 1 || r === 7 ? 10 : r === 2 || r === 6 ? 11 : 13, why: 'none' };
}
function keepValue(G, p, k, c, dk) {
    var seat = seatWind(G, p), rw = Math.floor(G.round / 4);
    var v;
    if (isHonor(k)) {
        v = k >= 31 || k === 27 + seat || k === 27 + rw ? 2.5 : 0;
        if (c[k] === 2 && v)
            v += 5;
    }
    else {
        var r = Math.min(k % 9, 8 - k % 9);
        v = [1.5, 3, 4, 4.5, 5][r];
    }
    for (var _i = 0, dk_1 = dk; _i < dk_1.length; _i++) {
        var d = dk_1[_i];
        if (d === k)
            v += 7;
        else if (k < 27 && d < 27 && Math.floor(d / 9) === Math.floor(k / 9) && Math.abs(d - k) <= 1)
            v += 1.5;
    }
    return v;
}
function advise(G, p) {
    var _a;
    var hand = G.hands[p], melds = G.melds[p], seat = seatWind(G, p), rw = Math.floor(G.round / 4);
    var r = canTsumo(G, p);
    if (r)
        return { action: 'tsumo', r: r, list: [] };
    var seen = seenBy(G, p), c = countKinds(hand), dk = doraKinds(G), closed = isClosed(melds);
    var threats = [0, 1, 2, 3].filter(function (q) { return q !== p && G.riichi[q]; });
    var list = [], pls = {};
    var low = 9;
    for (var k = 0; k < 34; k++)
        if (c[k] && !G.forbid.includes(k)) {
            c[k]--;
            pls[k] = plan(c, melds, seat, rw, seen);
            c[k]++;
            low = Math.min(low, pls[k].sh);
        }
    var _loop_4 = function (k) {
        if (!c[k] || G.forbid.includes(k))
            return "continue";
        var same = hand.filter(function (i) { return kindOf(i) === k; }), id = (_a = same.find(function (i) { return !RED.has(i); })) !== null && _a !== void 0 ? _a : same[0];
        var d = c.slice();
        d[k]--;
        var pl = pls[k], acc = [];
        if (pl.sh === low)
            for (var t = 0; t < 34; t++) {
                var left = 4 - seen[t];
                if (left <= 0 || d[t] >= 4)
                    continue;
                d[t]++;
                if (plan(d, melds, seat, rw, seen).sh < pl.sh)
                    acc.push({ k: t, n: left });
                d[t]--;
            }
        var e = { id: id, k: k, sh: pl.sh, plan: pl, acc: acc, total: sum(acc.map(function (a) { return a.n; })), dangers: threats.map(function (q) { return (__assign({ q: q }, danger(G, q, k, seen))); }) };
        e.danger = sum(e.dangers.map(function (x) { return x.v; }));
        var sc = -e.sh * 1000 + e.total - keepValue(G, p, k, c, dk) - (RED.has(id) ? 7 : 0);
        if (e.sh === 0) {
            var rest = hand.filter(function (i) { return i !== id; }), saved = G.hands[p];
            e.furiten = G.rivers[p].some(function (x) { return acc.some(function (a) { return a.k === kindOf(x.id); }); }) || acc.some(function (a) { return a.k === k; });
            G.hands[p] = rest;
            var ev = 0;
            for (var _c = 0, acc_1 = acc; _c < acc_1.length; _c++) {
                var a = acc_1[_c];
                var x = winCtx(G, p, a.k * 4 + 3);
                x.last = false;
                x.ura = 0;
                if (closed && !x.riichi)
                    x.riichi = 1;
                var w = good(evalWin(x));
                a.pts = w ? w.total : 0;
                ev += a.n * Math.sqrt(a.pts / 1000);
            }
            G.hands[p] = saved;
            sc += ev * 3 * (e.furiten ? .5 : 1);
        }
        e.attack = sc;
        list.push(e);
    };
    for (var k = 0; k < 34; k++) {
        _loop_4(k);
    }
    list.sort(function (a, b) { return b.attack - a.attack; });
    var mode = 'attack';
    if (threats.length) {
        for (var _i = 0, list_1 = list; _i < list_1.length; _i++) {
            var e = list_1[_i];
            e.score = e.attack - e.danger * (e.sh <= 0 ? .6 : 2);
        }
        list.sort(function (a, b) { return b.score - a.score; });
        var b = list[0];
        if (!(b.sh <= 0 || (b.sh === 1 && b.danger <= 5))) {
            mode = 'fold';
            list.sort(function (a, b) { return a.danger - b.danger || b.attack - a.attack; });
        }
    }
    var best = list[0];
    if (G.riichi[p])
        return { action: 'discard', list: [__assign(__assign({}, best), { id: G.drawn, k: kindOf(G.drawn) })], mode: mode };
    var kans = kanOptions(G, p);
    if (!threats.length) {
        var _loop_5 = function (o) {
            var d = c.slice(), extra = o.type === 'ankan' ? 1 : 0;
            d[o.k] = 0;
            var m2 = extra ? __spreadArray(__spreadArray([], melds, true), [{ type: 'ankan', ids: [0, 1, 2, 3].map(function (i) { return o.k * 4 + i; }) }], false) : melds;
            var s = plan(d, m2, seat, rw, seen).sh;
            if (s <= best.sh && s <= 1)
                return { value: { action: 'kan', opt: o, list: list, mode: mode, best: best } };
        };
        for (var _b = 0, kans_1 = kans; _b < kans_1.length; _b++) {
            var o = kans_1[_b];
            var state_2 = _loop_5(o);
            if (typeof state_2 === "object")
                return state_2.value;
        }
    }
    if (mode === 'attack' && best.sh === 0 && best.total >= 2 && !best.furiten && riichiTiles(G, p).includes(best.k))
        return { action: 'riichi', list: list, mode: mode };
    return { action: 'discard', list: list, mode: mode, threats: threats };
}
function adviseCall(G, p, opts) {
    if (!opts.length)
        return { opt: null };
    var melds = G.melds[p], seat = seatWind(G, p), rw = Math.floor(G.round / 4), seen = seenBy(G, p), c = countKinds(G.hands[p]);
    var closed = isClosed(melds), cur = plan(c, melds, seat, rw, seen), threat = G.riichi.some(function (r, q) { return r && q !== p; }), k = kindOf(G.last.id);
    var best = null;
    var _loop_6 = function (o_2) {
        if (o_2.type === 'minkan')
            return "continue";
        var d = c.slice();
        o_2.ids.forEach(function (i) { return d[kindOf(i)]--; });
        var m2 = __spreadArray(__spreadArray([], melds, true), [{ type: o_2.type, ids: __spreadArray(__spreadArray([], o_2.ids, true), [G.last.id], false) }], false);
        var pl_1 = { sh: 9, plan: 'none' };
        for (var x = 0; x < 34; x++)
            if (d[x] && !o_2.forbid.includes(x)) {
                d[x]--;
                var t = plan(d, m2, seat, rw, seen);
                d[x]++;
                if (t.sh < pl_1.sh)
                    pl_1 = t;
            }
        if (!best || pl_1.sh < best.pl.sh)
            best = { o: o_2, pl: pl_1 };
    };
    for (var _i = 0, opts_1 = opts; _i < opts_1.length; _i++) {
        var o_2 = opts_1[_i];
        _loop_6(o_2);
    }
    if (!best)
        return { opt: null, why: 'kan', cur: cur };
    var o = best.o, pl = best.pl, base = { cur: cur, after: pl, type: o.type, cand: o };
    if (closed && cur.sh === 0)
        return __assign(__assign({}, base), { opt: null, why: 'tenpai' });
    var yk = o.type === 'pon' && (k >= 31 || k === 27 + seat || k === 27 + rw);
    if (threat && pl.sh > 0)
        return __assign(__assign({}, base), { opt: null, why: 'threat' });
    if (pl.sh > 5 && !yk)
        return __assign(__assign({}, base), { opt: null, why: 'noyaku' });
    if (pl.sh >= cur.sh)
        return __assign(__assign({}, base), { opt: null, why: closed && pl.sh > cur.sh ? 'noyaku' : 'nogain' });
    if (yk && pl.sh <= 3)
        return __assign(__assign({}, base), { opt: o, why: 'yakuhai' });
    if (!closed)
        return __assign(__assign({}, base), { opt: o, why: 'go' });
    if (pl.sh <= 1)
        return __assign(__assign({}, base), { opt: o, why: 'fast' });
    return __assign(__assign({}, base), { opt: null, why: 'early' });
}
// 手牌を 3・3・3・3・2 の組に分けて見せる
function blocksOf(ids, nMeld) {
    var c = countKinds(ids), n = 4 - nMeld;
    var best = null;
    var go = function (i, bl, m, t, p) {
        while (i < 34 && !c[i])
            i++;
        if (i >= 34) {
            var tt = Math.min(t, n - m), sh = 2 * m + tt + (p ? 1 : 0);
            var shape = sum(bl.map(function (b) { return b.t === 'part' && b.ks[0] + 1 === b.ks[1] && b.ks[0] % 9 > 0 && b.ks[1] % 9 < 8 ? .02 : b.t === 'part' && b.ks[0] !== b.ks[1] ? .005 : 0; }));
            if (m <= n && (!best || sh + shape > best.v))
                best = { v: sh + shape, bl: bl.map(function (b) { return (__assign({}, b)); }) };
            return;
        }
        var use = function (ks, t0, dm, dt, dp) { ks.forEach(function (k) { return c[k]--; }); bl.push({ t: t0, ks: ks }); go(i, bl, m + dm, t + dt, p || dp); bl.pop(); ks.forEach(function (k) { return c[k]++; }); };
        if (c[i] >= 3)
            use([i, i, i], 'set', 1, 0, false);
        var num = i < 27, r = i % 9;
        if (num && r < 7 && c[i + 1] && c[i + 2])
            use([i, i + 1, i + 2], 'set', 1, 0, false);
        if (c[i] >= 2) {
            if (!p)
                use([i, i], 'head', 0, 0, true);
            use([i, i], 'part', 0, 1, false);
        }
        if (num && r < 8 && c[i + 1])
            use([i, i + 1], 'part', 0, 1, false);
        if (num && r < 7 && c[i + 2])
            use([i, i + 2], 'part', 0, 1, false);
        var s = c[i];
        c[i] = 0;
        go(i + 1, bl, m, t, p);
        c[i] = s;
    };
    go(0, [], 0, 0, false);
    var bl = best.bl, sets = bl.filter(function (b) { return b.t === 'set'; });
    var q = function (b) { return b.ks[0] === b.ks[1] ? 1 : b.ks[0] + 1 === b.ks[1] && b.ks[0] % 9 > 0 && b.ks[1] % 9 < 8 ? 2 : 0; };
    var parts = bl.filter(function (b) { return b.t === 'part'; }).sort(function (a, b) { return q(b) - q(a); }).slice(0, n - sets.length), head = bl.find(function (b) { return b.t === 'head'; });
    var slots = __spreadArray(__spreadArray([], sets, true), parts, true);
    while (slots.length < n)
        slots.push({ t: 'empty', ks: [] });
    var rest = countKinds(ids);
    __spreadArray(__spreadArray([], slots, true), [head || { ks: [] }], false).forEach(function (b) { return b.ks.forEach(function (k) { return rest[k]--; }); });
    // 余りの1枚を空いている組の「種」として置く
    var spare = rest.flatMap(function (v, k) { return Array(v).fill(k); }).sort(function (a, b) { return (isHonor(a) - isHonor(b)) || Math.abs(a % 9 - 4) - Math.abs(b % 9 - 4); });
    for (var _i = 0, slots_1 = slots; _i < slots_1.length; _i++) {
        var s = slots_1[_i];
        if (s.t === 'empty' && spare.length) {
            s.ks = [spare.shift()];
            s.t = 'seed';
        }
    }
    var h = head;
    if (!h)
        h = { t: 'head', ks: spare.length ? [spare.shift()] : [] };
    return { slots: slots, head: h, spare: spare.sort(function (a, b) { return a - b; }) };
}
// 画面（古いブラウザでも動く書き方だけを使う）
(function () {
  var $ = function (i) { return document.getElementById(i); };
  var HON = ['東', '南', '西', '北', '白', '發', '中'], SU = ['マン', 'ピン', 'ソウ'], WHO = ['あなた', '右', '正面', '左'];
  var G, level = 'easy', view = 'play', hist = [], sel = null, ri = false, adv = null, opts = null, cadv = null, log = [];
  // 牌の読み方
  var YN = ['イー', 'リャン', 'サン', 'スー', 'ウー', 'ロー', 'チー', 'パー', 'キュー'], YH = ['トン', 'ナン', 'シャー', 'ペー', 'ハク', 'ハツ', 'チュン'];
  function nm(k) { return k >= 27 ? YH[k - 27] : YN[k % 9] + SU[Math.floor(k / 9)]; }
  function tile(id, cls) {
    var p = id === 16 ? 34 : id === 52 ? 35 : id === 88 ? 36 : id < 0 ? 37 : id >> 2;
    return '<i class="t ' + (cls || '') + '" style="background-position:' + (p % 10) / 9 * 100 + '% ' + Math.floor(p / 10) / 3 * 100 + '%"></i>';
  }
  function kt(k) { return tile(k * 4 + 3); }
  function btn(a, t, go) { return '<button data-a="' + a + '"' + (go ? ' class="go"' : '') + '>' + t + '</button>'; }
  function need(s) { return s <= 0 ? 'あと1枚で完成' : '完成まであと' + (s + 1) + '枚'; }
  function safe(e) { return e.danger === 0 ? '安全' : e.danger <= 5 ? '安全め' : e.danger <= 8 ? '注意' : '危険'; }
  // 手牌の読みの先頭に付ける1文字の目印
  function mark(e) { var m = e.danger === 0 ? '安' : e.danger <= 5 ? '低' : e.danger <= 8 ? '注' : '危'; return '<u' + (m === '危' ? ' class="dg"' : '') + '>' + m + '</u>'; }
  var PLAN = { riichi: '鳴かずにリーチ', chiitoi: '七対子（ペア7組）', kokushi: '国士無双', yakuhai: '役牌', tanyao: 'タンヤオ（2〜8だけ）', honitsu: '混一色（1種類と字牌）', toitoi: '対々和（同じ牌3枚を4組）', none: 'なし（あがれない形）' };
  function save() { try { localStorage.setItem('mj-lite', JSON.stringify({ G: G, level: level })); } catch (e) {} }
  function shot() { hist.push(JSON.stringify(G)); if (hist.length > 15) hist.shift(); }

  // 相手の番はまとめて進め、画面の書き換えを1回にする
  function run() {
    var n = 0, before, p;
    sel = null; ri = false; adv = opts = cadv = null; log = [];
    while (n++ < 400) {
      p = G.turn; before = G.rivers.map(function (r) { return r.length; });
      var melds = G.melds.map(function (m) { return m.length; });
      if (!advance(G)) break;
      for (var q = 0; q < 4; q++) {
        if (G.melds[q].length > melds[q]) log.push(WHO[q] + 'が' + (G.melds[q][G.melds[q].length - 1].type === 'chi' ? 'チー' : 'ポン'));
        if (G.rivers[q].length > before[q]) { var d = G.rivers[q][G.rivers[q].length - 1]; log.push(WHO[q] + '：' + nm(kindOf(d.id)) + (d.r ? '（リーチ！）' : '')); }
      }
    }
    if (G.phase === 'act') adv = advise(G, 0);
    if (G.phase === 'react') { opts = userOptions(G); if (!opts.ron) cadv = adviseCall(G, 0, opts.calls); }
    save(); render();
  }
  function meld(m) { return '<span class="g">' + (m.type === 'ankan' ? tile(-1) + tile(m.ids[1]) + tile(m.ids[2]) + tile(-1) : m.ids.map(function (i) { return tile(i); }).join('')) + '</span>'; }
  function player(p) {
    return '<div class="pl"><b>' + WHO[p] + '</b> ' + HON[seatWind(G, p)] + (p === G.dealer ? '・親' : '') + ' ' + G.scores[p] + '点' + (G.riichi[p] ? ' <em>リーチ</em>' : '') + (G.melds[p].length ? ' 鳴き ' + G.melds[p].map(meld).join('') : '') +
      '<div class="rv">' + (G.rivers[p].map(function (d, i, a) { return tile(d.id, (d.called ? 'cl ' : '') + (d.r ? 'rc ' : '')); }).join('') || '&nbsp;') + '</div></div>';
  }
  function why(e) {
    var c = countKinds(G.hands[0]), k = e.k, r = k % 9, best = adv.list[0], d = e.dangers[0], t = '';
    if (adv.mode === 'fold') {
      t = 'リーチ中の人がいて、あなたは' + need(e.sh) + '。ロンされない牌を優先します。';
      return t + (e.danger === 0 ? '通ることが分かっている牌です。' : d.why === 'suji' ? '両側で待つ形には当たらない牌です。' : '危険度は「' + safe(e) + '」です。');
    }
    if (e !== best) {
      if (e.sh > best.sh) t = '完成から' + (e.sh - best.sh) + '枚分遠ざかります。';
      else if (e.total < best.total) t = '引くと完成に近づく牌が' + best.total + '枚から' + e.total + '枚に減ります。';
      else t = '進みやすさは、おすすめと同じくらいです。';
    } else if (isHonor(k) && c[k] === 1) t = '1枚だけの字牌。連番にできず、使いにくい牌です。';
    else if (!isHonor(k) && c[k] === 1 && !(r > 0 && c[k - 1]) && !(r > 1 && c[k - 2]) && !(r < 8 && c[k + 1]) && !(r < 7 && c[k + 2])) t = '近くの数字がなく、孤立しています。';
    else t = 'これを切ると、いちばん進みやすい形が残ります。';
    t += '切ると' + need(e.sh) + (e.sh === best.sh ? '（引くと近づく牌' + e.total + '枚）' : '') + '。';
    if (e.sh === 0 && e.furiten) t += '自分で捨てた牌が待ちなので、ロンはできません。';
    return t;
  }
  var CW = { yakuhai: '3枚そろうだけで役になる牌です。', go: 'もう鳴いている手なので、進めます。', fast: '完成に大きく近づき、役も付きます。', tenpai: 'もうあと1枚です。リーチできる形を保ちます。', threat: 'リーチ中の人がいるので、手牌を減らさず守ります。', noyaku: '鳴くとリーチできず、役がなくなるおそれがあります。', nogain: '鳴いても完成に近づきません。', early: 'まだ遠い手です。鳴かずにリーチを狙います。', kan: 'カンしても完成に近づきません。' };
  var LB = { pon: 'ポン', chi: 'チー', minkan: 'カン' };

  function play() {
    var m = '', a = '', e, i, o;
    if (opts) {
      m = '<b>' + WHO[G.last.p] + 'が' + nm(kindOf(G.last.id)) + 'を捨てました。</b><br>';
      if (opts.ron) { m += 'あがれます！ ' + opts.ron.yaku.map(function (y) { return y[0]; }).join('・') + ' ' + opts.ron.total + '点'; a += btn('ron', 'ロン', 1); }
      else m += 'おすすめ：' + (cadv.opt ? LB[cadv.opt.type] : 'パス') + '。' + CW[cadv.why];
      for (i = 0; i < opts.calls.length; i++) { o = opts.calls[i]; a += btn('call' + i, LB[o.type] + '<small>' + o.ids.map(function (x) { return nm(kindOf(x)); }).join('・') + '</small>', cadv && cadv.opt === o); }
      a += btn('pass', 'パス', cadv && !cadv.opt);
    } else if (adv.action === 'tsumo') { m = '<b>完成です！</b><br>' + adv.r.yaku.map(function (y) { return y[0]; }).join('・') + ' ' + adv.r.total + '点'; a = btn('tsumo', 'ツモ', 1); }
    else {
      e = sel === null ? adv.list[0] : adv.list.filter(function (x) { return x.k === kindOf(sel); })[0];
      if (adv.action === 'kan' && sel === null) { m = '<b>おすすめ：' + nm(adv.opt.k) + 'をカン</b><br>4枚を1組にして、もう1枚引けます。'; }
      else {
        m = '<b>' + (sel === null ? 'おすすめ：' : '') + nm(e.k) + 'を切' + (sel === null ? (adv.action === 'riichi' ? 'ってリーチ' : 'る' + (adv.mode === 'fold' ? '（守る）' : '')) : 'ると？') + '</b><br>' + why(e);
        var can = riichiTiles(G, 0).indexOf(e.k) >= 0;
        if (can) a += btn('riichi', nm(e.k) + 'でリーチ', adv.action === 'riichi');
        a += btn('cut', nm(e.k) + 'を切る', !(can && adv.action === 'riichi'));
      }
      kanOptions(G, 0).forEach(function (o, i) { a += btn('kan' + i, nm(o.k) + 'をカン', adv.action === 'kan' && adv.opt.k === o.k); });
      if (sel !== null) a += btn('back', 'おすすめに戻る');
      if (adv.action !== 'kan' || sel !== null) a += btn('more', '詳しく');
    }
    var th = G.riichi.some(function (r, q) { return q && r; }), on = adv && adv.action !== 'tsumo';
    var h = G.hands[0].map(function (id) {
      var k = kindOf(id), x = on && adv.list.filter(function (y) { return y.k === k; })[0];
      return '<button class="h' + (id === sel ? ' sel' : '') + '" data-t="' + id + '"' + (x ? '' : ' disabled') + '>' + tile(id) + '<span' + (th && nm(k).length > 4 ? ' class="w"' : '') + '>' + (th && x ? mark(x) : '') + nm(k) + '</span></button>';
    }).join('');
    return '<p class="inf"><b>東' + (G.round % 4 + 1) + '局' + (G.honba ? ' ' + G.honba + '本場' : '') + '</b>　残り' + G.wall.length + '枚　ドラ ' + doraKinds(G).map(function (k) { return kt(k) + nm(k); }).join(' ') + '</p>' +
      player(3) + player(2) + player(1) + player(0) + '<p class="log">' + (log.join('　') || '対局開始') + '</p><div class="say"><p>' + m + '</p>' + a + '</div><div class="hand">' + h + '</div>';
  }
  function more() {
    var e = sel === null ? adv.list[0] : adv.list.filter(function (x) { return x.k === kindOf(sel); })[0], P = e.plan.plan, h = '<h2>' + nm(e.k) + 'を切ったあと</h2><p>' + why(e) + '</p>';
    if (P !== 'chiitoi' && P !== 'kokushi') {
      var b = blocksOf(G.hands[0].filter(function (i) { return i !== e.id; }), G.melds[0].length);
      h += '<h3>3・3・3・3・2の進み具合</h3><div>' + G.melds[0].map(function (m) { return '<div class="sl">' + meld(m) + '<br>鳴いて完成</div>'; }).join('') +
        b.slots.concat([{ ks: b.head.ks, n: 2 }]).map(function (s) { var l = (s.n || 3) - s.ks.length, x = ''; for (var i = 0; i < l; i++) x += '<i class="t em"></i>'; return '<div class="sl">' + s.ks.map(kt).join('') + x + '<br>' + (l > 0 ? 'あと' + l + '枚' : '<b>完成</b>') + '</div>'; }).join('') + '</div>';
    }
    h += '<h3>狙う役</h3><p>' + PLAN[P] + '</p>';
    if (e.acc.length) h += '<h3>' + (e.sh === 0 ? 'あがり牌' : '引くと完成に近づく牌') + '（残り' + e.total + '枚）</h3><div>' + e.acc.slice(0, 20).map(function (a) { return '<div class="ac">' + kt(a.k) + '<br>' + nm(a.k) + '<br>' + a.n + '枚</div>'; }).join('') + '</div>';
    return h + '<p>' + btn('play', '卓に戻る', 1) + '</p>';
  }
  function end() {
    var R = G.result, h;
    if (R.type === 'draw') h = '<h2>流局</h2><p>山がなくなりました。あと1枚の形だった人：' + (R.tenpai.map(function (t, p) { return t ? WHO[p] : ''; }).filter(Boolean).join('、') || 'なし') + '</p>';
    else h = '<h2>' + WHO[R.p] + 'の' + (R.from === null ? 'ツモ' : 'ロン') + '　' + R.r.total + '点</h2><p>' + (R.from === 0 ? 'あなたの捨て牌であがられました。' : '') + (R.r.rank || R.r.han + '翻' + R.r.fu + '符') + '</p><p class="win">' + R.hand.map(function (i) { return tile(i); }).join('') + ' ' + G.melds[R.p].map(meld).join('') + ' <span class="g last">' + tile(R.id) + '</span></p><ul>' + R.r.yaku.map(function (y) { return '<li>' + y[0] + '　' + (R.r.yakuman ? '役満' : y[1] + '翻') + '</li>'; }).join('') + '</ul>';
    h += '<table>' + [0, 1, 2, 3].map(function (p) { return '<tr><td>' + WHO[p] + '</td><td>' + G.scores[p] + '点</td><td>' + (R.delta[p] > 0 ? '+' : '') + R.delta[p] + '</td></tr>'; }).join('') + '</table>';
    if (G.over) h += '<h2>対局終了：あなたは' + (1 + [1, 2, 3].filter(function (p) { return G.scores[p] > G.scores[0]; }).length) + '位</h2>';
    return h + '<p>' + btn(G.over ? 'new2' : 'next', G.over ? 'もう一度' : '次の局へ', 1) + '</p>';
  }
  function menu() {
    var rd = [[0, 9], [9, 18], [18, 27], [27, 34]].map(function (g) { var o = ''; for (var k = g[0]; k < g[1]; k++) o += '<div class="ac">' + kt(k) + '<br>' + nm(k) + '</div>'; return '<div>' + o + '</div>'; }).join('');
    return '<h2>あがるための決まり</h2><p>3枚組を4つと、同じ牌2枚。3枚組は「連番」か「同じ牌3枚」です。さらに<b>役が1つ必要</b>です。迷ったら鳴かずにリーチ。</p><h3>まず覚える役</h3><ul><li><b>リーチ</b>　鳴かずにあと1枚で宣言</li><li><b>役牌</b>　白・發・中、場の風、自分の風を3枚</li><li><b>タンヤオ</b>　2〜8の数字だけ</li><li><b>平和</b>　連番だけで作り、両側で待つ（鳴き不可）</li><li><b>七対子</b>　ペアを7組（鳴き不可）</li><li><b>対々和</b>　全部を同じ牌3枚で</li><li><b>混一色</b>　数牌1種類と字牌だけ</li></ul><h3>牌の読み方</h3>' + rd + '<h3>画面の見方</h3><p>おすすめの牌は名前で書いてあります。牌を押すと、その牌を切った場合の説明に変わります。左上が黒い5は「赤い5」で、ドラと同じボーナス牌です。薄い牌は鳴かれた牌、太枠はリーチした牌です。</p><p>「引くと近づく牌」は、次に引くと完成に1枚近づく牌の残り枚数。多いほど早く進みやすい手です。</p><p>誰かがリーチすると、読みの前に印が付きます。<b>安</b>＝ロンされない、<b>低</b>＝危険は低め、<b>注</b>＝注意、<b>危</b>＝危険。</p><h3>相手の強さ</h3><p>' +
      btn('easy', 'やさしい', level === 'easy') + btn('normal', 'ふつう', level === 'normal') + '</p><p>' + btn('new', '最初から始める') + btn('play', '卓に戻る', 1) + '</p>';
  }
  function render() {
    $('app').innerHTML = view === 'menu' ? menu() : G.phase === 'end' ? end() : view === 'more' && adv && adv.list.length ? more() : play();
    $('undo').disabled = !hist.length;
  }
  function fresh() { hist = []; view = 'play'; G = newGame(level); run(); }
  document.onclick = function (ev) {
    var x = ev.target; while (x && x.nodeName !== 'BUTTON') x = x.parentNode;
    if (!x || x.disabled) return;
    var t = x.getAttribute('data-t'), a = x.getAttribute('data-a'), e;
    if (t !== null) { if (adv) { sel = +t === sel ? null : +t; render(); } return; }
    if (a === 'menu' || a === 'more' || a === 'play') { view = view === a ? 'play' : a; render(); window.scrollTo(0, 0); return; }
    if (a === 'back') { sel = null; return render(); }
    if (a === 'easy' || a === 'normal') { level = G.level = a; save(); return render(); }
    if (a === 'new') { x.innerHTML = 'もう一度押すと最初から'; x.setAttribute('data-a', 'new2'); return; }
    if (a === 'new2') return fresh();
    if (a === 'undo') { G = JSON.parse(hist.pop()); G.level = level; view = 'play'; return run(); }
    if (a === 'next') { hist = []; nextHand(G); return run(); }
    e = adv && adv.list.length ? (sel === null ? adv.list[0].id : sel) : null;
    shot(); view = 'play';
    if (a === 'cut' || a === 'riichi') discard(G, 0, e, a === 'riichi');
    else if (a === 'tsumo') win(G, 0, null, adv.r, G.drawn);
    else if (a === 'ron') win(G, 0, G.last.p, opts.ron, G.last.id);
    else if (a === 'pass') G.asked = true;
    else if (a.indexOf('call') === 0) doCall(G, 0, opts.calls[+a.slice(4)]);
    else if (a.indexOf('kan') === 0) kan(G, 0, kanOptions(G, 0)[+a.slice(3)]);
    run();
  };
  function start(d) {
    var o = d && d.G ? d : null;
    if (!o) { try { o = JSON.parse(localStorage.getItem('mj-lite')); } catch (e) {} }
    if (o && o.G && o.G.hands) { G = o.G; level = o.level || level; run(); } else fresh();
  }
  var hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(function () { return { G: G, level: level }; });
  if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
})();
