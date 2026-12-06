/* ui-smoke.js — 用极简 DOM 桩在 Node 里跑一遍 UI 逻辑，捕获运行时错误 */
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
El.prototype.select = function () { this.selected = true; };
El.prototype.focus = function () {};
El.prototype.setSelectionRange = function () {};

var ids = ['input', 'output', 'chips', 'stats', 'toast', 'mode', 'blankMode', 'allowSingle',
  'showAll', 'autoSelect', 'autoSelectInput', 'fontEnglish', 'fontRoman', 'fontDigit',
  'fontMixed', 'previewEnglish', 'previewRoman', 'previewDigit', 'previewMixed',
  'resetSettings', 'appVersion', 'sampleBtn', 'copyBtn', 'clearBtn', 'resetBtn'];
var els = {};
ids.forEach(function (id) { els[id] = new El(id); });
els.mode.value = 'standard';
els.blankMode.value = 'remove';
els.allowSingle.checked = true;
els.showAll.checked = true;
els.autoSelect.checked = true;
els.autoSelectInput.checked = true;

global.window = {
  listeners: {},
  addEventListener: function (t, f) {
    (this.listeners[t] = this.listeners[t] || []).push(f);
  }
};

global.document = {
  getElementById: function (id) { return els[id]; },
  createElement: function () { return new El(); },
  createDocumentFragment: function () { return new El(); }
};
global.navigator = {};
global.RomanCore = require('./roman-core.js');

require('./ui.js');

// 初始应为空
if (els.output.value !== '') {
  console.log('FAIL: initial output not empty:', JSON.stringify(els.output.value));
  process.exit(1);
}

// 模拟粘贴
els.input.listeners['paste'].forEach(function (f) { f(); });
els.input.value = 'World War II. I think I am right. CD player, DC motor. Chapter IV.';
els.input.listeners['input'].forEach(function (f) { f({ inputType: 'insertFromPaste' }); });

setTimeout(function () {
  var out = els.output.value;
  console.log('output:', out);
  var ok = out.indexOf('𝑊𝑜𝑟𝑙𝑑 𝑊𝑎𝑟 𝙸𝙸') === 0 &&
    out.indexOf('𝐼 𝑡ℎ𝑖𝑛𝑘') !== -1 &&
    out.indexOf('𝐶𝐷 𝑝𝑙𝑎𝑦𝑒𝑟') !== -1 &&
    out.indexOf('𝙸𝚅') !== -1;
  if (!ok) {
    console.log('FAIL: unexpected output');
    process.exit(1);
  }
  if (els.chips.children.length === 0) {
    console.log('FAIL: no chips rendered');
    process.exit(1);
  }
  if (!els.output.selected) {
    console.log('FAIL: output not auto-selected after paste');
    process.exit(1);
  }
  // 模拟切出窗口再切回：输入框应被选中
  els.input.selected = false;
  global.window.listeners['blur'].forEach(function (f) { f(); });
  global.window.listeners['focus'].forEach(function (f) { f(); });
  if (!els.input.selected) {
    console.log('FAIL: input not auto-selected after window refocus');
    process.exit(1);
  }
  console.log('UI smoke OK, chips =', els.chips.children.length, ', stats =', els.stats.innerHTML);
}, 200);
