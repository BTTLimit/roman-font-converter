/* ui-persist-smoke.js — 验证字体选择器加载/保存到 localStorage */
function El(id) {
  this.id = id || '';
  this.value = '';
  this.innerHTML = '';
  this.textContent = '';
  this.title = '';
  this.className = '';
  this.type = '';
  this.children = [];
  this.listeners = {};
  this.classList = { add: function () {}, remove: function () {} };
}
El.prototype.addEventListener = function (t, f) {
  (this.listeners[t] = this.listeners[t] || []).push(f);
};
El.prototype.appendChild = function (c) { this.children.push(c); return c; };
El.prototype.select = function () {};
El.prototype.focus = function () {};

var ids = ['input', 'output', 'chips', 'stats', 'toast', 'mode', 'blankMode', 'allowSingle',
  'showAll', 'autoSelect', 'autoSelectInput', 'fontEnglish', 'fontRoman', 'fontDigit',
  'fontMixed', 'previewEnglish', 'previewRoman', 'previewDigit', 'previewMixed',
  'resetSettings', 'appVersion', 'sampleBtn', 'copyBtn', 'clearBtn', 'resetBtn'];
var els = {};
ids.forEach(function (id) { els[id] = new El(id); });
els.mode.value = 'standard';
els.blankMode.value = 'remove';

var store = {};
global.localStorage = {
  getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
  setItem: function (k, v) { store[k] = String(v); }
};
store['roman-font-converter.settings.v1'] = JSON.stringify({
  fonts: { english: 'bold', roman: 'bold', digit: 'circled', mixed: 'bold' },
  mode: 'standard',
  blankLines: 'remove',
  allowSingle: true,
  showAll: true,
  autoSelect: true,
  autoSelectInput: true
});

global.document = {
  getElementById: function (id) { return els[id]; },
  createElement: function () { return new El(); },
  createDocumentFragment: function () { return new El(); }
};
global.navigator = {};
global.RomanCore = require('./roman-core.js');

require('./ui.js');

function fail(msg) {
  console.log('FAIL:', msg);
  process.exit(1);
}

if (els.fontEnglish.value !== 'bold') fail('english select = ' + els.fontEnglish.value);
if (els.fontRoman.value !== 'bold') fail('roman select = ' + els.fontRoman.value);
if (els.fontDigit.value !== 'circled') fail('digit select = ' + els.fontDigit.value);
if (els.fontMixed.value !== 'bold') fail('mixed select = ' + els.fontMixed.value);
if (!els.autoSelect.checked) fail('autoSelect not restored');
if (!els.autoSelectInput.checked) fail('autoSelectInput not restored');
if (els.previewEnglish.textContent === '') fail('preview empty');

var engIds = els.fontEnglish.children.map(function (c) { return c.value; });
var digitIds = els.fontDigit.children.map(function (c) { return c.value; });
if (engIds.indexOf('monospace') === -1) fail('english select missing monospace');
if (digitIds.indexOf('monospace') === -1) fail('digit select missing monospace');

els.input.value = 'World War II 2024';
els.input.listeners['input'].forEach(function (f) { f(); });

setTimeout(function () {
  var expected = RomanCore.convert('World War II 2024', {
    fonts: { english: 'bold', roman: 'bold', digit: 'circled' }
  }).output;
  if (els.output.value !== expected) {
    fail('output = ' + els.output.value + ' | expected = ' + expected);
  }

  // 改字体 -> 应写回 localStorage
  els.fontEnglish.value = 'monospace';
  els.fontEnglish.listeners['change'].forEach(function (f) { f(); });
  var saved = JSON.parse(store['roman-font-converter.settings.v1']);
  if (saved.fonts.english !== 'monospace') fail('not saved: ' + JSON.stringify(saved));

  console.log('PERSIST OK, output =', els.output.value);
}, 200);
