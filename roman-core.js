/* roman-core.js — 纯逻辑，无 DOM 依赖；浏览器与 Node 通用 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RomanCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var FULLWIDTH_DIGITS = '０１２３４５６７８９';
  var ROMAN_CHARS_RE = /^[IVXLCDM]+$/;
  var ROMAN_VALUE_RE = /^M{0,4}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/;
  var THRESHOLDS = { conservative: 5, standard: 4, aggressive: 2 };

  /* Unicode 专用罗马数字字符 → 对应的 ASCII 罗马数字 */
  var UNICODE_ROMAN = {
    '\u2160': 'I', '\u2161': 'II', '\u2162': 'III', '\u2163': 'IV',
    '\u2164': 'V', '\u2165': 'VI', '\u2166': 'VII', '\u2167': 'VIII',
    '\u2168': 'IX', '\u2169': 'X', '\u216A': 'XI', '\u216B': 'XII',
    '\u216C': 'L', '\u216D': 'C', '\u216E': 'D', '\u216F': 'M',
    '\u2170': 'I', '\u2171': 'II', '\u2172': 'III', '\u2173': 'IV',
    '\u2174': 'V', '\u2175': 'VI', '\u2176': 'VII', '\u2177': 'VIII',
    '\u2178': 'IX', '\u2179': 'X', '\u217A': 'XI', '\u217B': 'XII',
    '\u217C': 'L', '\u217D': 'C', '\u217E': 'D', '\u217F': 'M'
  };

  /* 前一个词是这些词时，后面的罗马数字可信度高 */
  var PREV_STRONG = makeSet(
    'chapter chapters ch chap ' +
    'volume volumes vol vols ' +
    'part parts pt ' +
    'book books ' +
    'section sections sec ' +
    'article articles art ' +
    'amendment amendments ' +
    'act acts scene scenes ' +
    'page pages p pp ' +
    'figure figures fig figs ' +
    'table tables plate plates pl ' +
    'appendix appendices app ' +
    'exhibit exhibits schedule schedules ' +
    'item items ' +
    'no nos num number numbers ' +
    'episode episodes ep ' +
    'season seasons ' +
    'class classes grade grades ' +
    'level levels phase phases stage stages ' +
    'type types mark marks ' +
    'round rounds game games pick picks ' +
    'war wars ' +
    'olympiad olympiads legion legions ' +
    'dynasty dynasties republic republics empire empires ' +
    'century centuries millennium millennia year years anniversary ' +
    'psalm psalms canto cantos stanza stanzas verse verses line lines ' +
    'title titles rank ranks degree degrees ' +
    'form forms category categories group groups team teams ' +
    'division divisions conference conferences ' +
    'region regions zone zones sector sectors quadrant quadrants ' +
    'layer layers tier tiers step steps style styles ' +
    'pope popes king kings queen queens prince princes princess princesses ' +
    'duke dukes duchess count counts countess baron baroness ' +
    'emperor emperors empress tsar tsars pharaoh pharaohs ' +
    'caliph caliphs sultan sultans shah shahs khan khans ' +
    'saint st sir lord lady president senator representative ' +
    'district circuit court bowl wrestlemania numeral numerals ' +
    'paragraph paragraphs para clause clauses rule rules'
  );

  /* 这些词只在候选长度 >= 2 时加分：避免 Model X / Series X / Generation X 被误判 */
  var PREV_STRONG_MULTI = makeSet(
    'series model models version versions ver edition editions ed revision rev ' +
    'variant variants release releases iteration iterations generation generations gen'
  );

  /* 下一个词是这些词时，前面的罗马数字可信度高 */
  var NEXT_STRONG = makeSet(
    'century centuries amendment amendments olympiad olympiads ' +
    'dynasty dynasties republic empire legion ' +
    'psalm psalms canto cantos book books ' +
    'part parts pt chapter chapters section sections sec ' +
    'act acts scene scenes volume volumes vol ' +
    'episode episodes season seasons ' +
    'game games round rounds pick picks ' +
    'grade grades class classes level levels phase phases stage stages ' +
    'type types mark marks ' +
    'year years anniversary millennium ' +
    'edition editions version versions ' +
    'rank ranks degree degrees form forms ' +
    'category categories group groups division divisions ' +
    'conference conferences region regions zone zones sector sectors ' +
    'layer layers tier tiers step steps style styles ' +
    'variant variants release releases generation generations ' +
    'title titles article articles schedule schedules ' +
    'exhibit exhibits appendix appendices ' +
    'figure figures table tables war wars numeral numerals'
  );

  /* 人名 / 王室名，后面常跟罗马数字 */
  var NAMES = makeSet(
    'louis henry charles elizabeth george edward william frederick ' +
    'napoleon pius john paul benedict francis philip alfonso pedro ' +
    'isabella victoria rama akbar alexander peter catherine nicholas ' +
    'alexis michael gustav carl oscar leopold ferdinand joseph franz ' +
    'wilhelm otto conrad richard james harold stephen matilda anne mary jane ' +
    'rocky rambo apollo'
  );

  /* 本身是合法罗马数字、但在英文里更常作单词/缩写的串 */
  var COMMON = makeSet(
    'iv vi cd dc cm mm md mc cc ci di mi li lv lx xc xl xx xxx dd ' +
    'civ liv div mix mil mcm mmm mmmm ccc dcc dvi cdc'
  );

  /* 夹在中文里时也不该当罗马数字的单位/缩写（CD、CM、MM…） */
  var NON_ROMAN_UNITS = makeSet(
    'cd dc cm mm md mc cc ci di mi li lv lx xc xl xx xxx dd ' +
    'dvi cdc dcc ccc mcm mmm mmmm dm ml cl dl'
  );

  /* 这些中文标签后面的罗马数字可信度高：进程 IV、第 IV 章 */
  var CJK_ROMAN_LABELS = [
    '进程', '阶段', '流程', '工序', '步骤', '版本', '型号', '部分',
    '回合', '关卡', '赛季', '第', '章', '卷', '部', '篇', '节',
    '版', '期', '级', '层', '步', '轮', '代', '世', '届'
  ];

  /* 前词大写加分时忽略的常见词 */
  var STOP = makeSet(
    'the a an this that these those my your his her its our their ' +
    'and or but if when while as of in on at to for from with by ' +
    'about into over after before between under above'
  );

  function makeSet(s) {
    return new Set(s.split(/\s+/).filter(Boolean));
  }

  /* ================= 可选字体 ================= */

  function strSeq(start, n, gaps) {
    var out = [];
    for (var i = 0; i < n; i++) {
      var cp = start + i;
      out.push(String.fromCodePoint((gaps && gaps[cp]) || cp));
    }
    return out;
  }

  var FONT_ORDER = [
    'italic', 'bold', 'boldItalic', 'script', 'boldScript', 'fraktur',
    'boldFraktur', 'doubleStruck', 'sans', 'sansBold', 'sansItalic',
    'sansBoldItalic', 'monospace', 'fullwidth', 'circled', 'negativeCircled',
    'squared', 'negativeSquared', 'regional'
  ];

  var FONTS = {
    italic: {
      name: '数学斜体',
      upper: strSeq(0x1D434, 26),
      lower: strSeq(0x1D44E, 26, { 0x1D455: 0x210E }),
      digits: ''
    },
    bold: {
      name: '数学粗体',
      upper: strSeq(0x1D400, 26),
      lower: strSeq(0x1D41A, 26),
      digits: strSeq(0x1D7CE, 10)
    },
    boldItalic: {
      name: '数学粗斜体',
      upper: strSeq(0x1D468, 26),
      lower: strSeq(0x1D482, 26),
      digits: ''
    },
    script: {
      name: '手写体 Script',
      upper: strSeq(0x1D49C, 26, {
        0x1D49D: 0x212C, 0x1D4A0: 0x2130, 0x1D4A1: 0x2131, 0x1D4A3: 0x210B,
        0x1D4A4: 0x2110, 0x1D4A7: 0x2112, 0x1D4A8: 0x2133, 0x1D4AD: 0x211B
      }),
      lower: strSeq(0x1D4B6, 26, {
        0x1D4BA: 0x212F, 0x1D4BC: 0x210A, 0x1D4C4: 0x2134
      }),
      digits: ''
    },
    boldScript: {
      name: '粗手写体',
      upper: strSeq(0x1D4D0, 26),
      lower: strSeq(0x1D4EA, 26),
      digits: ''
    },
    fraktur: {
      name: '哥特体 Fraktur',
      upper: strSeq(0x1D504, 26, {
        0x1D506: 0x212D, 0x1D50B: 0x210C, 0x1D50C: 0x2111,
        0x1D515: 0x211C, 0x1D51D: 0x2128
      }),
      lower: strSeq(0x1D51E, 26),
      digits: ''
    },
    boldFraktur: {
      name: '粗哥特体',
      upper: strSeq(0x1D56C, 26),
      lower: strSeq(0x1D586, 26),
      digits: ''
    },
    doubleStruck: {
      name: '双线体',
      upper: strSeq(0x1D538, 26, {
        0x1D53A: 0x2102, 0x1D53F: 0x210D, 0x1D545: 0x2115, 0x1D547: 0x2119,
        0x1D548: 0x211A, 0x1D549: 0x211D, 0x1D551: 0x2124
      }),
      lower: strSeq(0x1D552, 26),
      digits: strSeq(0x1D7D8, 10)
    },
    sans: {
      name: '无衬线',
      upper: strSeq(0x1D5A0, 26),
      lower: strSeq(0x1D5BA, 26),
      digits: strSeq(0x1D7E2, 10)
    },
    sansBold: {
      name: '无衬线粗体',
      upper: strSeq(0x1D5D4, 26),
      lower: strSeq(0x1D5EE, 26),
      digits: strSeq(0x1D7EC, 10)
    },
    sansItalic: {
      name: '无衬线斜体',
      upper: strSeq(0x1D608, 26),
      lower: strSeq(0x1D622, 26),
      digits: ''
    },
    sansBoldItalic: {
      name: '无衬线粗斜体',
      upper: strSeq(0x1D63C, 26),
      lower: strSeq(0x1D656, 26),
      digits: ''
    },
    monospace: {
      name: '等宽 Monospace ★',
      upper: strSeq(0x1D670, 26),
      lower: strSeq(0x1D68A, 26),
      digits: strSeq(0x1D7F6, 10)
    },
    fullwidth: {
      name: '全角',
      upper: strSeq(0xFF21, 26),
      lower: strSeq(0xFF41, 26),
      digits: strSeq(0xFF10, 10)
    },
    circled: {
      name: '带圈',
      upper: strSeq(0x24B6, 26),
      lower: strSeq(0x24D0, 26),
      digits: Array.from('⓪①②③④⑤⑥⑦⑧⑨')
    },
    negativeCircled: {
      name: '负圈',
      upper: strSeq(0x1F150, 26),
      lower: '',
      digits: Array.from('⓿❶❷❸❹❺❻❼❽❾')
    },
    squared: {
      name: '方框',
      upper: strSeq(0x1F130, 26),
      lower: '',
      digits: ''
    },
    negativeSquared: {
      name: '负方框',
      upper: strSeq(0x1F170, 26),
      lower: '',
      digits: ''
    },
    regional: {
      name: '区域指示符',
      upper: strSeq(0x1F1E6, 26),
      lower: '',
      digits: ''
    }
  };

  var DEFAULT_FONTS = { english: 'italic', roman: 'monospace', digit: 'fullwidth', mixed: 'monospace' };

  /* 反向映射：把已经带伪字体的字符还原成普通 ASCII 字母/数字 */
  var REVERSE_MAP = (function () {
    var map = {};
    function add(list, start, isDigit) {
      if (!list) return;
      for (var i = 0; i < list.length; i++) {
        var ch = list[i];
        if (!ch || map[ch]) continue;
        map[ch] = isDigit ? String.fromCharCode(48 + i) : String.fromCharCode(start + i);
      }
    }
    FONT_ORDER.forEach(function (id) {
      var f = FONTS[id];
      if (!f) return;
      add(f.upper, 65, false);
      add(f.lower, 97, false);
      add(f.digits, 48, true);
    });
    return map;
  })();

  function resolveFonts(fonts) {
    fonts = fonts || {};
    var english = FONTS[fonts.english] || FONTS[DEFAULT_FONTS.english];
    var roman = FONTS[fonts.roman] || FONTS[DEFAULT_FONTS.roman];
    var digit = FONTS[fonts.digit] || FONTS[DEFAULT_FONTS.digit];
    var mixed = FONTS[fonts.mixed] || FONTS[DEFAULT_FONTS.mixed];
    if (!english || !english.upper) english = FONTS[DEFAULT_FONTS.english];
    if (!roman || !roman.upper) roman = FONTS[DEFAULT_FONTS.roman];
    if (!digit || !digit.digits) digit = FONTS[DEFAULT_FONTS.digit];
    if (!mixed || !mixed.upper || !mixed.digits) mixed = FONTS[DEFAULT_FONTS.mixed];
    return { english: english, roman: roman, digit: digit, mixed: mixed };
  }

  function mapLetter(ch, font) {
    var c = ch.charCodeAt(0);
    if (c >= 65 && c <= 90) {
      if (font.upper) return font.upper[c - 65];
    } else if (c >= 97 && c <= 122) {
      var lower = (font.lower && font.lower.length) ? font.lower : font.upper;
      if (lower) return lower[c - 97];
    }
    return ch;
  }

  function mapRoman(ch, font) {
    var up = ch.toUpperCase();
    var c = up.charCodeAt(0);
    if (c >= 65 && c <= 90 && font.upper) return font.upper[c - 65];
    return ch;
  }

  function mapDigit(ch, font) {
    if (font.digits && font.digits.length) return font.digits[ch.charCodeAt(0) - 48];
    return ch;
  }

  function previewFont(id, kind) {
    var f = FONTS[id];
    if (!f) return '';
    if (kind === 'digit') return (f.digits || []).slice(0, 6).join('');
    if (kind === 'mixed') {
      return (f.upper ? f.upper[0] : '') + (f.digits ? f.digits[1] : '');
    }
    if (kind === 'roman') {
      if (!f.upper) return '';
      return (f.upper[8] || '') + (f.upper[21] || '') + (f.upper[23] || '');
    }
    var u = f.upper || [];
    var l = (f.lower && f.lower.length) ? f.lower : u;
    return (u[0] || '') + (l[1] || '') + (l[2] || '');
  }

  function isDigitCode(c) { return c >= 48 && c <= 57; }
  function isUpperCode(c) { return c >= 65 && c <= 90; }
  function isLowerCode(c) { return c >= 97 && c <= 122; }
  function isAlnumCode(c) { return isDigitCode(c) || isUpperCode(c) || isLowerCode(c); }
  function isAlnumToken(t) { return t.type === 'word' || t.type === 'num' || t.type === 'mix'; }

  function tokenTypeOf(raw) {
    if (/^[0-9]+$/.test(raw)) return 'num';
    if (/^[A-Za-z]+$/.test(raw)) return 'word';
    return 'mix';
  }

  /* 把 A-1 / F-16 / COVID-19 / v2.1 这类“字母+分隔+数字”的串并成一个混合 token */
  function isMixSep(sep, prevTok, nextTok) {
    if (sep.type !== 'other') return false;
    if (sep.text === '-') return true;
    if (sep.text === '.') {
      var a = prevTok.text.slice(-1);
      var b = nextTok.text.charAt(0);
      return /[0-9]/.test(a) && /[0-9]/.test(b);
    }
    return false;
  }

  function mergeMixedRuns(list) {
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var t = list[i];
      if (isAlnumToken(t) && i + 2 < list.length &&
          isAlnumToken(list[i + 2]) && isMixSep(list[i + 1], t, list[i + 2])) {
        var parts = [t.text];
        var j = i;
        while (j + 2 < list.length &&
               isAlnumToken(list[j + 2]) && isMixSep(list[j + 1], list[j], list[j + 2])) {
          parts.push(list[j + 1].text, list[j + 2].text);
          j += 2;
        }
        var joined = parts.join('');
        if (/[A-Za-z]/.test(joined) && /[0-9]/.test(joined)) {
          out.push({ type: 'mix', text: joined, start: t.start, end: list[j].end });
          i = j;
          continue;
        }
      }
      out.push(t);
    }
    return out;
  }

  /* 空格分隔的混合规格：4K 60、v2 60fps 等整体等宽 */
  function mergeSpaceMixed(list) {
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var t = list[i];
      if (t.type === 'mix') {
        var parts = [t.text];
        var j = i;
        while (j + 2 < list.length &&
               list[j + 1].type === 'other' && /^[ \t]+$/.test(list[j + 1].text) &&
               (list[j + 2].type === 'num' || list[j + 2].type === 'mix')) {
          parts.push(list[j + 1].text, list[j + 2].text);
          j += 2;
        }
        if (j > i) {
          out.push({ type: 'mix', text: parts.join(''), start: t.start, end: list[j].end });
          i = j;
          continue;
        }
      }
      out.push(t);
    }
    return out;
  }

  function tokenize(text) {
    var tokens = [];
    var i = 0;
    while (i < text.length) {
      var code = text.charCodeAt(i);
      var j;
      if (isAlnumCode(code)) {
        j = i + 1;
        while (j < text.length && isAlnumCode(text.charCodeAt(j))) j++;
        var raw = text.slice(i, j);
        tokens.push({ type: tokenTypeOf(raw), text: raw, start: i, end: j });
        i = j;
      } else if (UNICODE_ROMAN[text.charAt(i)]) {
        j = i + 1;
        while (j < text.length && UNICODE_ROMAN[text.charAt(j)]) j++;
        tokens.push({ type: 'romanish', text: text.slice(i, j), start: i, end: j });
        i = j;
      } else {
        j = i + 1;
        while (j < text.length && !isAlnumCode(text.charCodeAt(j)) && !UNICODE_ROMAN[text.charAt(j)]) j++;
        tokens.push({ type: 'other', text: text.slice(i, j), start: i, end: j });
        i = j;
      }
    }
    return mergeSpaceMixed(mergeMixedRuns(tokens));
  }

  /* 清理从 B 站复制来的文本：CRLF、行尾空格、零宽字符、空行 */
  function prepareText(text, blankMode) {
    var t = String(text == null ? '' : text);
    t = Array.from(t).map(function (ch) { return REVERSE_MAP[ch] || ch; }).join('');
    t = t.replace(/[\uFF10-\uFF19]/g, function (ch) {
      return String.fromCharCode(ch.charCodeAt(0) - 0xFF10 + 48);
    });
    t = t.replace(/[\uFF21-\uFF3A]/g, function (ch) {
      return String.fromCharCode(ch.charCodeAt(0) - 0xFF21 + 65);
    });
    t = t.replace(/[\uFF41-\uFF5A]/g, function (ch) {
      return String.fromCharCode(ch.charCodeAt(0) - 0xFF41 + 97);
    });
    t = t.replace(/\r\n?/g, '\n');
    t = t.replace(/\u00A0/g, ' ');
    t = t.replace(/[\u200B-\u200D\uFEFF]/g, '');
    t = t.replace(/[ \t]+$/gm, '');
    if (blankMode === 'remove') {
      t = t.replace(/\n{2,}/g, '\n');
    } else if (blankMode === 'collapse') {
      t = t.replace(/\n{3,}/g, '\n\n');
    }
    if (blankMode === 'remove' || blankMode === 'collapse') {
      t = t.replace(/^\n+/, '').replace(/\n+$/, '');
    }
    return t;
  }

  function analyze(text, options) {
    options = options || {};
    var mode = options.mode || 'standard';
    var allowSingle = options.allowSingle !== false;
    var overrides = options.overrides || {};
    var threshold = THRESHOLDS[mode] || THRESHOLDS.standard;
    var blankMode = options.blankLines || 'remove';
    if (blankMode !== 'remove' && blankMode !== 'collapse' && blankMode !== 'keep') blankMode = 'remove';

    var fonts = resolveFonts(options.fonts);
    var prepared = prepareText(text, blankMode);
    var tokens = tokenize(prepared);
    var words = [];
    tokens.forEach(function (t) {
      if (t.type !== 'word') return;
      words.push({
        text: t.text,
        start: t.start,
        end: t.end,
        wordIndex: words.length,
        candidate: false,
        isRoman: false,
        score: 0,
        reasons: [],
        overridden: false,
        seq: false,
        strong: false,
        baseScore: 0
      });
    });

    var uppers = words.map(function (w) { return w.text.toUpperCase(); });

    words.forEach(function (w, i) {
      var upper = uppers[i];
      if (!(upper.length > 0 && ROMAN_CHARS_RE.test(upper) && ROMAN_VALUE_RE.test(upper))) return;
      w.candidate = true;

      var prevW = i > 0 ? words[i - 1] : null;
      var nextW = i < words.length - 1 ? words[i + 1] : null;
      var prev = prevW ? prevW.text.toLowerCase() : '';
      var next = nextW ? nextW.text.toLowerCase() : '';

      var score = 2;
      var reasons = ['合法罗马数字'];
      if (w.text === upper) {
        score += 1;
      } else {
        score -= 2;
        reasons.push('小写');
      }
      if (w.text.length >= 2) {
        score += 1;
      } else {
        score -= 2;
        reasons.push('单字母');
      }

      var allowContext = !(w.text.length === 1 && !/[IVX]/.test(upper));
      if (allowContext && prev && PREV_STRONG.has(prev)) { score += 4; w.strong = true; reasons.push('前文「' + prev + '」'); }
      if (allowContext && prev && w.text.length >= 2 && PREV_STRONG_MULTI.has(prev)) { score += 4; w.strong = true; reasons.push('前文「' + prev + '」'); }
      if (allowContext && next && NEXT_STRONG.has(next)) { score += 4; w.strong = true; reasons.push('后文「' + next + '」'); }
      if (allowContext && prev && NAMES.has(prev)) { score += 3; w.strong = true; reasons.push('人名「' + prev + '」'); }
      if (prevW && /^[A-Z]/.test(prevW.text) && prevW.text.length > 1 && !STOP.has(prev)) {
        score += 2;
        reasons.push('前词大写');
      }

      // 中文后面直接跟的罗马数字：进程II、第II章 等
      var before = prepared.slice(0, w.start).replace(/[ \t]+$/, '');
      if (/[\u3400-\u9FFF\uF900-\uFAFF]/.test(before.slice(-1))) {
        score += 2;
        reasons.push('中文后接');
      }

      // 中文标签（进程、第、章…）后面的罗马数字：允许有空格，如“进程 IV”
      var labelHit = CJK_ROMAN_LABELS.some(function (label) { return before.endsWith(label); });
      var singleRomanOk = w.text.length >= 2 || /^[IVX]$/i.test(w.text);
      if (labelHit && singleRomanOk && !NON_ROMAN_UNITS.has(w.text.toLowerCase())) {
        score += 2;
        w.strong = true;
        reasons.push('中文标签');
      }

      // 中文夹注、且两侧都没有空格：第X章、第IV章、进程Ⅱ
      var beforeChar = prepared.charAt(w.start - 1);
      var afterChar = prepared.charAt(w.end);
      var cjk = /[\u3400-\u9FFF\uF900-\uFAFF]/;
      if (cjk.test(beforeChar) && cjk.test(afterChar) &&
          !NON_ROMAN_UNITS.has(w.text.toLowerCase()) &&
          (w.text.length >= 2 || /^[IVX]$/i.test(w.text))) {
        score += 4;
        w.strong = true;
        reasons.push('中文夹注');
      }

      w.baseScore = score;
      w.reasons = reasons;
    });

    // 列表序列：I, II, III / I. II. III. / IV–V 等
    var run = [];
    function flushRun() {
      if (run.length >= 2) {
        var hasAnchor = run.some(function (w) {
          return w.text.length >= 2 && !COMMON.has(w.text.toLowerCase());
        });
        if (hasAnchor) run.forEach(function (w) { w.seq = true; });
      }
      run = [];
    }
    words.forEach(function (w) {
      if (!w.candidate) { flushRun(); return; }
      if (run.length === 0) { run.push(w); return; }
      var prev = run[run.length - 1];
      var gap = prepared.slice(prev.end, w.start);
      var ok = gap.length <= 12 &&
        /^[\s,;./、，·\-–—:]+$/.test(gap) &&
        /[,;./、，·\-–—:]/.test(gap) &&
        !(w.text === 'I' && gap.indexOf('.') !== -1); // "II. I think" 是句子边界，不是列表
      if (ok) {
        run.push(w);
      } else {
        flushRun();
        run.push(w);
      }
    });
    flushRun();

    words.forEach(function (w) {
      if (!w.candidate) return;
      var score = w.baseScore;
      if (w.seq) { score += 3; w.reasons.push('列表序列'); }
      if (COMMON.has(w.text.toLowerCase())) {
        score -= (w.strong || w.seq) ? 1 : 6;
        w.reasons.push('常用词/缩写');
      }
      if (!allowSingle && w.text.length === 1) {
        score = -99;
        w.reasons.push('单字母已禁用');
      }
      w.score = score;
      w.isRoman = score >= threshold;
    });

    // 手动修正
    words.forEach(function (w) {
      if (Object.prototype.hasOwnProperty.call(overrides, w.wordIndex)) {
        w.isRoman = !!overrides[w.wordIndex];
        w.overridden = true;
      }
    });

    var decisions = words.map(function (w) { return !!w.isRoman; });
    return {
      tokens: tokens,
      words: words,
      decisions: decisions,
      threshold: threshold,
      mode: mode,
      allowSingle: allowSingle,
      blankLines: blankMode,
      fonts: fonts,
      source: prepared
    };
  }

  function render(tokens, decisions, fonts) {
    fonts = fonts || resolveFonts(null);
    var out = '';
    var wi = 0;
    for (var k = 0; k < tokens.length; k++) {
      var t = tokens[k];
      if (t.type === 'num') {
        for (var a = 0; a < t.text.length; a++) out += mapDigit(t.text.charAt(a), fonts.digit);
      } else if (t.type === 'mix') {
        for (var m = 0; m < t.text.length; m++) {
          var mc = t.text.charAt(m);
          out += isDigitCode(mc.charCodeAt(0))
            ? mapDigit(mc, fonts.mixed)
            : mapLetter(mc, fonts.mixed);
        }
      } else if (t.type === 'romanish') {
        for (var r = 0; r < t.text.length; r++) {
          var seq = UNICODE_ROMAN[t.text.charAt(r)] || '';
          for (var q = 0; q < seq.length; q++) out += mapRoman(seq.charAt(q), fonts.roman);
        }
      } else if (t.type === 'word') {
        var roman = decisions[wi++];
        for (var b = 0; b < t.text.length; b++) {
          var ch = t.text.charAt(b);
          out += roman ? mapRoman(ch, fonts.roman) : mapLetter(ch, fonts.english);
        }
      } else {
        out += t.text;
      }
    }
    return out;
  }

  function convert(text, options) {
    var analysis = analyze(text, options || {});
    var output = render(analysis.tokens, analysis.decisions, analysis.fonts);
    analysis.output = output;
    var digitCount = 0;
    analysis.tokens.forEach(function (t) {
      if (t.type !== 'num' && t.type !== 'mix') return;
      for (var i = 0; i < t.text.length; i++) {
        if (isDigitCode(t.text.charCodeAt(i))) digitCount++;
      }
    });
    analysis.counts = {
      roman: analysis.words.filter(function (w) { return w.isRoman; }).length +
        analysis.tokens.filter(function (t) { return t.type === 'romanish'; }).length,
      unicodeRoman: analysis.tokens.filter(function (t) { return t.type === 'romanish'; }).length,
      english: analysis.words.filter(function (w) { return !w.isRoman; }).length,
      mixed: analysis.tokens.filter(function (t) { return t.type === 'mix'; }).length,
      digits: digitCount
    };
    return { output: output, analysis: analysis };
  }

  return {
    convert: convert,
    analyze: analyze,
    tokenize: tokenize,
    prepareText: prepareText,
    previewFont: previewFont,
    FONTS: FONTS,
    FONT_ORDER: FONT_ORDER,
    DEFAULT_FONTS: DEFAULT_FONTS,
    THRESHOLDS: THRESHOLDS
  };
});
