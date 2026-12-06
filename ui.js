(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  // 版本号手动记录，构建脚本只读取，不自动生成/递增
  var APP_VERSION = '1.2.0';

  var inputEl = $('input');
  var outputEl = $('output');
  var chipsEl = $('chips');
  var statsEl = $('stats');
  var toastEl = $('toast');
  var modeEl = $('mode');
  var blankEl = $('blankMode');
  var singleEl = $('allowSingle');
  var showAllEl = $('showAll');
  var autoSelectEl = $('autoSelect');
  var autoSelectInputEl = $('autoSelectInput');
  var fontEnglishEl = $('fontEnglish');
  var fontRomanEl = $('fontRoman');
  var fontDigitEl = $('fontDigit');
  var fontMixedEl = $('fontMixed');
  var previewEnglishEl = $('previewEnglish');
  var previewRomanEl = $('previewRoman');
  var previewDigitEl = $('previewDigit');
  var previewMixedEl = $('previewMixed');

  var overrides = {};
  var debounceTimer = null;
  var toastTimer = null;
  var autoSelectPending = false;

  var SAMPLE = [
    'World War II (1939–1945) was the second world war.',
    'Chapter IV, Section 3 explains the rule; see also Act V, Scene III.',
    'Louis XIV, Henry VIII and Elizabeth II are common examples.',
    'Super Bowl LVII, Psalm XXIII, Amendment XIV, Model III, Series IV.',
    'In HTML, <div> is a tag; the CD player and the DC motor are different.',
    'Mix the ingredients. I think I am right, but Malcolm X and Project X are names.',
    'Model X costs $3.14 in 2024 — also try 3.14159 and 100%.',
    '版本 v2.1，分辨率 4K 60，接口 USB-C 3.0。',
    '第Ⅱ章，阶段Ⅲ，进程Ⅱ；第2章，阶段3，进程2。',
    'I, II, III, IV, V, VI, VII, VIII, IX, X'
  ].join('\n');

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 1600);
  }

  var STORAGE_KEY = 'roman-font-converter.settings.v1';
  var DEFAULT_MODE = 'standard';
  var DEFAULT_BLANK = 'remove';

  function fillFontSelect(select, kind) {
    RomanCore.FONT_ORDER.forEach(function (id) {
      var f = RomanCore.FONTS[id];
      if (!f) return;
      if (kind === 'digit') {
        if (!f.digits || !f.digits.length) return;
      } else if (kind === 'mixed') {
        if (!f.upper || !f.upper.length || !f.digits || !f.digits.length) return;
      } else if (!f.upper || !f.upper.length) {
        return;
      }
      var opt = document.createElement('option');
      opt.value = id;
      opt.textContent = f.name + ((kind === 'english' || kind === 'mixed') && (!f.lower || !f.lower.length) ? '（仅大写）' : '');
      select.appendChild(opt);
    });
  }

  function setFontSelect(select, id, kind) {
    var fallback = kind === 'mixed' ? RomanCore.DEFAULT_FONTS.mixed
      : kind === 'digit' ? RomanCore.DEFAULT_FONTS.digit
      : (kind === 'roman' ? RomanCore.DEFAULT_FONTS.roman : RomanCore.DEFAULT_FONTS.english);
    function valid(x) {
      var f = RomanCore.FONTS[x];
      if (!f) return false;
      if (kind === 'digit') return !!(f.digits && f.digits.length);
      if (kind === 'mixed') return !!(f.upper && f.upper.length && f.digits && f.digits.length);
      return !!(f.upper && f.upper.length);
    }
    select.value = valid(id) ? id : fallback;
  }

  function updatePreviews() {
    previewEnglishEl.textContent = RomanCore.previewFont(fontEnglishEl.value, 'english');
    previewRomanEl.textContent = RomanCore.previewFont(fontRomanEl.value, 'roman');
    previewDigitEl.textContent = RomanCore.previewFont(fontDigitEl.value, 'digit');
    previewMixedEl.textContent = RomanCore.previewFont(fontMixedEl.value, 'mixed');
  }

  function currentSettings() {
    return {
      fonts: {
        english: fontEnglishEl.value,
        roman: fontRomanEl.value,
        digit: fontDigitEl.value,
        mixed: fontMixedEl.value
      },
      mode: modeEl.value,
      blankLines: blankEl.value,
      allowSingle: singleEl.checked,
      showAll: showAllEl.checked,
      autoSelect: autoSelectEl.checked,
      autoSelectInput: autoSelectInputEl.checked
    };
  }

  function saveSettings() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(currentSettings())); } catch (e) {}
  }

  function loadSettings() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function applySettings(s) {
    s = s || {};
    var f = s.fonts || {};
    setFontSelect(fontEnglishEl, f.english || RomanCore.DEFAULT_FONTS.english, 'english');
    setFontSelect(fontRomanEl, f.roman || RomanCore.DEFAULT_FONTS.roman, 'roman');
    setFontSelect(fontDigitEl, f.digit || RomanCore.DEFAULT_FONTS.digit, 'digit');
    setFontSelect(fontMixedEl, f.mixed || RomanCore.DEFAULT_FONTS.mixed, 'mixed');
    modeEl.value = (s.mode === 'conservative' || s.mode === 'aggressive') ? s.mode : DEFAULT_MODE;
    blankEl.value = (s.blankLines === 'collapse' || s.blankLines === 'keep') ? s.blankLines : DEFAULT_BLANK;
    singleEl.checked = s.allowSingle !== false;
    showAllEl.checked = s.showAll !== false;
    autoSelectEl.checked = s.autoSelect !== false;
    autoSelectInputEl.checked = s.autoSelectInput !== false;
  }

  function onSettingsChange() {
    updatePreviews();
    saveSettings();
    convertNow();
  }

  function resetSettings() {
    applySettings({
      fonts: {
        english: RomanCore.DEFAULT_FONTS.english,
        roman: RomanCore.DEFAULT_FONTS.roman,
        digit: RomanCore.DEFAULT_FONTS.digit,
        mixed: RomanCore.DEFAULT_FONTS.mixed
      },
      mode: DEFAULT_MODE,
      blankLines: DEFAULT_BLANK,
      allowSingle: true,
      showAll: true,
      autoSelect: true,
      autoSelectInput: true
    });
    onSettingsChange();
    toast('已恢复内置默认');
  }

  function convertNow() {
    var text = inputEl.value;
    var result = RomanCore.convert(text, {
      mode: modeEl.value,
      blankLines: blankEl.value,
      allowSingle: singleEl.checked,
      fonts: {
        english: fontEnglishEl.value,
        roman: fontRomanEl.value,
        digit: fontDigitEl.value,
        mixed: fontMixedEl.value
      },
      overrides: overrides
    });
    outputEl.value = result.output;
    renderStats(result);
    renderChips(result);
    if (autoSelectPending) {
      autoSelectPending = false;
      outputEl.focus();
      outputEl.select();
    }
  }

  function renderStats(result) {
    var a = result.analysis;
    var c = a.counts;
    statsEl.innerHTML = '罗马数字 <b>' + c.roman + '</b> · 英文词 <b>' + c.english +
      '</b> · 混合 <b>' + c.mixed + '</b> · 数字 <b>' + c.digits +
      '</b> · 输出 <b>' + a.output.length + '</b> 字符';
  }

  function renderChips(result) {
    var a = result.analysis;
    var list = a.words.filter(function (w) { return w.candidate; });
    if (!showAllEl.checked) {
      list = list.filter(function (w) {
        return w.overridden || (w.score >= 0 && w.score <= 5);
      });
    }

    chipsEl.innerHTML = '';
    if (!list.length) {
      var empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = '没有候选罗马数字。';
      chipsEl.appendChild(empty);
      return;
    }

    var frag = document.createDocumentFragment();
    list.forEach(function (w) {
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip ' + (w.isRoman ? 'roman' : 'eng') + (w.overridden ? ' overridden' : '');

      var before = a.source.slice(Math.max(0, w.start - 6), w.start);
      var after = a.source.slice(w.end, Math.min(a.source.length, w.end + 6));
      chip.title = '…' + before + '【' + w.text + '】' + after + '…\n分数 ' + w.score +
        (w.reasons.length ? '：' + w.reasons.join('、') : '') +
        (w.overridden ? '\n（已手动修正，点击恢复自动判定）' : '\n点击切换判定');

      var tok = document.createElement('span');
      tok.className = 'tok';
      tok.textContent = w.text;

      var sc = document.createElement('span');
      sc.className = 'score';
      sc.textContent = (w.isRoman ? '✓' : '·') + ' ' + w.score;

      chip.appendChild(tok);
      chip.appendChild(sc);
      chip.addEventListener('click', function () {
        if (Object.prototype.hasOwnProperty.call(overrides, w.wordIndex)) {
          delete overrides[w.wordIndex];
        } else {
          overrides[w.wordIndex] = !w.isRoman;
        }
        convertNow();
      });
      frag.appendChild(chip);
    });
    chipsEl.appendChild(frag);
  }

  function schedule() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(convertNow, 80);
  }

  var pastePending = false;
  inputEl.addEventListener('paste', function () {
    pastePending = true;
  });
  inputEl.addEventListener('input', function (e) {
    overrides = {};
    var isPaste = pastePending ||
      (e && typeof e.inputType === 'string' && e.inputType.indexOf('insertFromPaste') === 0);
    pastePending = false;
    if (isPaste) autoSelectPending = autoSelectEl.checked;
    schedule();
  });
  autoSelectEl.addEventListener('change', onSettingsChange);
  autoSelectInputEl.addEventListener('change', onSettingsChange);

  // 切出窗口后，回来时自动选中输入框，方便直接 Ctrl+V 覆盖旧内容
  var blurLeft = false;
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('blur', function () {
      blurLeft = true;
      try { inputEl.setSelectionRange(0, inputEl.value.length); } catch (e) {}
    });
    window.addEventListener('focus', function () {
      if (!blurLeft) return;
      blurLeft = false;
      if (autoSelectInputEl.checked) {
        inputEl.focus();
        inputEl.select();
      }
    });
  }
  // 切换标签页时 window blur/focus 不一定触发，补一个 visibilitychange
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') {
        blurLeft = true;
      } else if (blurLeft) {
        blurLeft = false;
        if (autoSelectInputEl.checked) {
          inputEl.focus();
          inputEl.select();
        }
      }
    });
  }
  fontEnglishEl.addEventListener('change', onSettingsChange);
  fontRomanEl.addEventListener('change', onSettingsChange);
  fontDigitEl.addEventListener('change', onSettingsChange);
  fontMixedEl.addEventListener('change', onSettingsChange);
  modeEl.addEventListener('change', onSettingsChange);
  blankEl.addEventListener('change', onSettingsChange);
  singleEl.addEventListener('change', onSettingsChange);
  showAllEl.addEventListener('change', onSettingsChange);

  $('copyBtn').addEventListener('click', function () {
    var text = outputEl.value;
    if (!text) { toast('没有可复制的内容'); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('已复制'); }, fallbackCopy);
    } else {
      fallbackCopy();
    }
  });

  function fallbackCopy() {
    outputEl.focus();
    outputEl.select();
    try { document.execCommand('copy'); toast('已复制'); }
    catch (e) { toast('复制失败，请手动选择'); }
  }

  $('sampleBtn').addEventListener('click', function () {
    inputEl.value = SAMPLE;
    overrides = {};
    convertNow();
  });

  $('clearBtn').addEventListener('click', function () {
    inputEl.value = '';
    overrides = {};
    convertNow();
  });

  $('resetBtn').addEventListener('click', function () {
    overrides = {};
    convertNow();
    toast('已重置手动修正');
  });

  $('resetSettings').addEventListener('click', resetSettings);

  fillFontSelect(fontEnglishEl, 'english');
  fillFontSelect(fontRomanEl, 'roman');
  fillFontSelect(fontDigitEl, 'digit');
  fillFontSelect(fontMixedEl, 'mixed');

  applySettings(loadSettings());

  var versionEl = $('appVersion');
  if (versionEl) versionEl.textContent = 'v' + APP_VERSION;

  if (typeof location !== 'undefined' && location.hash === '#demo') {
    inputEl.value = SAMPLE;
  }

  updatePreviews();
  convertNow();
})();
