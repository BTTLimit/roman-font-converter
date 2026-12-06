/* test-core.js — 用 Node 验证检测逻辑 */
var core = require('./roman-core.js');
var pass = 0, fail = 0;

function check(desc, actual, expected) {
  var ok = actual === expected;
  if (ok) { pass++; }
  else { fail++; console.log('FAIL:', desc, '| actual =', JSON.stringify(actual), '| expected =', JSON.stringify(expected)); }
}

function romanFlags(text, opts) {
  var a = core.analyze(text, opts || { mode: 'standard' });
  return a.words.map(function (w) { return w.text + '=' + (w.isRoman ? 'R' : 'e') + '(' + w.score + ')'; }).join(' ');
}

function firstRoman(text, token, opts) {
  var a = core.analyze(text, opts || { mode: 'standard' });
  var w = a.words.filter(function (x) { return x.text === token; })[0];
  return w ? !!w.isRoman : null;
}

// --- 应该识别为罗马数字 ---
check('World War II', firstRoman('World War II', 'II'), true);
check('Chapter IV', firstRoman('Chapter IV', 'IV'), true);
check('Louis XIV', firstRoman('Louis XIV', 'XIV'), true);
check('Henry VIII', firstRoman('Henry VIII', 'VIII'), true);
check('Elizabeth II', firstRoman('Elizabeth II', 'II'), true);
check('Super Bowl LVII', firstRoman('Super Bowl LVII', 'LVII'), true);
check('Act V', firstRoman('Act V, Scene III', 'V'), true);
check('Scene III', firstRoman('Act V, Scene III', 'III'), true);
check('Chapter X', firstRoman('Chapter X', 'X'), true);
check('Class I', firstRoman('Class I', 'I'), true);
check('Psalm XXIII', firstRoman('Psalm XXIII', 'XXIII'), true);
check('Amendment XIV', firstRoman('Amendment XIV', 'XIV'), true);
check('Chapter iv lowercase', firstRoman('Chapter iv', 'iv'), true);
check('standalone II', firstRoman('II', 'II'), true);
check('standalone MMXXIV', firstRoman('MMXXIV', 'MMXXIV'), true);
check('roman numeral IV', firstRoman('The roman numeral IV', 'IV'), true);
check('sequence I, II, III (I)', firstRoman('I, II, III', 'I'), true);
check('sequence I, II, III (II)', firstRoman('I, II, III', 'II'), true);
check('Rocky IV', firstRoman('Rocky IV', 'IV'), true);
check('Model III', firstRoman('Model III', 'III'), true);
check('Series IV', firstRoman('Series IV', 'IV'), true);
check('World War I', firstRoman('World War I', 'I'), true);

// --- 不应该识别 ---
check('pronoun I', firstRoman('I think I am right', 'I'), false);
check('Mix word', firstRoman('Mix the ingredients', 'Mix'), false);
check('MIX upper', firstRoman('MIX', 'MIX'), false);
check('CD player', firstRoman('CD player', 'CD'), false);
check('DC motor', firstRoman('DC motor', 'DC'), false);
check('Malcolm X', firstRoman('Malcolm X', 'X'), false);
check('IV drip', firstRoman('IV drip', 'IV'), false);
check('standalone iv', firstRoman('iv', 'iv'), false);
check('standalone ii', firstRoman('ii', 'ii'), false);
check('Vitamin C', firstRoman('Vitamin C', 'C'), false);
check('Vitamin D', firstRoman('Vitamin D', 'D'), false);
check('X-Men', firstRoman('X-Men', 'X'), false);
check('iPhone X', firstRoman('iPhone X', 'X'), false);
check('Model X', firstRoman('Model X', 'X'), false);
check('Project X', firstRoman('Project X', 'X'), false);
check('mix, div list', firstRoman('mix, div', 'mix'), false);
check('lowercase mix', firstRoman('mix', 'mix'), false);
check('CD standalone', firstRoman('CD', 'CD'), false);
check('XL size', firstRoman('size XL', 'XL'), false);
check('Grade C', firstRoman('Grade C', 'C'), false);
check('Type C', firstRoman('Type C', 'C'), false);
check('Class C', firstRoman('Class C', 'C'), false);
check('Section D', firstRoman('Section D', 'D'), false);
check('Chapter I', firstRoman('Chapter I', 'I'), true);
check('Chapter V', firstRoman('Chapter V', 'V'), true);
check('sentence after II', firstRoman('World War II. I think I am right', 'I'), false);
check('II. III. list', firstRoman('II. III.', 'II'), true);
check('conservative II', firstRoman('II', 'II', { mode: 'conservative' }), false);
check('conservative World War II', firstRoman('World War II', 'II', { mode: 'conservative' }), true);
check('aggressive II', firstRoman('II', 'II', { mode: 'aggressive' }), true);
check('empty', core.convert('').output, '');

// --- 输出映射 ---
check('Hello output', core.convert('Hello, world!').output, '𝐻𝑒𝑙𝑙𝑜, 𝑤𝑜𝑟𝑙𝑑!');
check('A1B2 output', core.convert('A1B2').output, '𝙰𝟷𝙱𝟸');
check('h H output', core.convert('h H').output, 'ℎ 𝐻');
check('WWII output', core.convert('World War II').output, '𝑊𝑜𝑟𝑙𝑑 𝑊𝑎𝑟 𝙸𝙸');
check('Chapter IV output', core.convert('Chapter IV').output, '𝐶ℎ𝑎𝑝𝑡𝑒𝑟 𝙸𝚅');
check('digits output', core.convert('2024').output, '２０２４');
check('punctuation kept', core.convert('a-b_c，。！').output, '𝑎-𝑏_𝑐，。！');
check('lowercase roman mono', core.convert('Chapter iv').output, '𝐶ℎ𝑎𝑝𝑡𝑒𝑟 𝙸𝚅');

// --- 字母数字混合 → 等宽 ---
check('mix v2', core.convert('v2').output, '𝚟𝟸');
check('mix 4k60', core.convert('4k60').output, '𝟺𝚔𝟼𝟶');
check('mix 4K 60', core.convert('4K 60').output, '𝟺𝙺 𝟼𝟶');
check('mix H2O 2024', core.convert('H2O 2024').output, '𝙷𝟸𝙾 𝟸𝟶𝟸𝟺');
check('Model 3 no merge', core.convert('Model 3').output, '𝑀𝑜𝑑𝑒𝑙 ３');
check('mix H2O', core.convert('H2O').output, '𝙷𝟸𝙾');
check('mix COVID-19', core.convert('COVID-19').output, '𝙲𝙾𝚅𝙸𝙳-𝟷𝟿');
check('mix F-16', core.convert('F-16').output, '𝙵-𝟷𝟼');
check('mix v2.1', core.convert('v2.1').output, '𝚟𝟸.𝟷');
check('mix v1.2.3', core.convert('v1.2.3').output, '𝚟𝟷.𝟸.𝟹');
check('pure decimal', core.convert('3.14').output, '３.１４');
check('Ch.3 not mixed', core.convert('Ch.3').output, '𝐶ℎ.３');

// --- Unicode 罗马数字字符 / 中文后接 ---
check('unicode Ⅱ with CJK', core.convert('进程Ⅱ').output, '进程𝙸𝙸');
check('unicode Ⅳ with CJK', core.convert('第Ⅳ章').output, '第𝙸𝚅章');
check('unicode Ⅻ', core.convert('Ⅻ').output, '𝚇𝙸𝙸');
check('unicode ⅰ', core.convert('ⅰ').output, '𝙸');
check('ascii II after CJK', firstRoman('进程II', 'II'), true);
check('conservative CJK II', firstRoman('进程 II', 'II', { mode: 'conservative' }), true);
check('CD after CJK stays english', core.convert('使用 CD').output, '使用 𝐶𝐷');
check('vitamin C after CJK', core.convert('维生素C').output, '维生素𝐶');
check('CJK both sides X', core.convert('第X章').output, '第𝚇章');
check('CJK both sides IV', core.convert('第IV章').output, '第𝙸𝚅章');
check('CJK both sides V', core.convert('第V章').output, '第𝚅章');
check('CD between CJK', core.convert('使用CD播放器').output, '使用𝐶𝐷播放器');
check('进程 IV spaced', core.convert('进程 IV').output, '进程 𝙸𝚅');
check('第 IV 章 spaced', core.convert('第 IV 章').output, '第 𝙸𝚅 章');
check('使用 VI stays english', core.convert('使用 VI 编辑器').output, '使用 𝑉𝐼 编辑器');

// --- 字体可选 ---
check('font english bold', core.convert('abc', { fonts: { english: 'bold' } }).output, '𝐚𝐛𝐜');
check('font english mono', core.convert('abc', { fonts: { english: 'monospace' } }).output, '𝚊𝚋𝚌');
check('font english fullwidth', core.convert('Ab', { fonts: { english: 'fullwidth' } }).output, 'Ａｂ');
check('font roman bold', core.convert('Chapter IV', { fonts: { roman: 'bold' } }).output, '𝐶ℎ𝑎𝑝𝑡𝑒𝑟 𝐈𝐕');
check('font roman circled', core.convert('Chapter X', { fonts: { roman: 'circled' } }).output, '𝐶ℎ𝑎𝑝𝑡𝑒𝑟 Ⓧ');
check('font digit circled', core.convert('2024', { fonts: { digit: 'circled' } }).output, '②⓪②④');
check('font digit mono', core.convert('2024', { fonts: { digit: 'monospace' } }).output, '𝟸𝟶𝟸𝟺');
check('font unicode roman bold', core.convert('进程Ⅱ', { fonts: { roman: 'bold' } }).output, '进程𝐈𝐈');
check('font mixed stays mono', core.convert('v2', { fonts: { english: 'bold', digit: 'circled' } }).output, '𝚟𝟸');
check('font fallback english', core.convert('abc', { fonts: { english: 'nope' } }).output, '𝑎𝑏𝑐');
check('font fallback digit', core.convert('2024', { fonts: { digit: 'italic' } }).output, '２０２４');
check('preview english italic', core.previewFont('italic', 'english'), '𝐴𝑏𝑐');
check('preview roman mono', core.previewFont('monospace', 'roman'), '𝙸𝚅𝚇');
check('preview digit fullwidth', core.previewFont('fullwidth', 'digit'), '０１２３４５');
check('font list monospace', !!core.FONTS.monospace, true);

// --- 混合串字体可选 ---
check('font mixed bold', core.convert('v2', { fonts: { mixed: 'bold' } }).output, '𝐯𝟐');
check('font mixed circled', core.convert('4K 60', { fonts: { mixed: 'circled' } }).output, '④Ⓚ ⑥⓪');
check('font mixed fallback', core.convert('v2', { fonts: { mixed: 'italic' } }).output, '𝚟𝟸');

// --- 输入本身是伪字体：先还原再转换 ---
check('reverse italic with bold', core.convert('𝐵𝑒𝑡𝑡𝑒𝑟 𝐸𝑛𝑓𝑖𝑒𝑙𝑑 𝑁𝑒𝑥𝑡', { fonts: { english: 'bold' } }).output, '𝐁𝐞𝐭𝐭𝐞𝐫 𝐄𝐧𝐟𝐢𝐞𝐥𝐝 𝐍𝐞𝐱𝐭');
check('reverse italic default', core.convert('𝐵𝑒𝑡𝑡𝑒𝑟').output, '𝐵𝑒𝑡𝑡𝑒𝑟');
check('reverse bold digits', core.convert('𝟐𝟎𝟐𝟒', { fonts: { digit: 'monospace' } }).output, '𝟸𝟶𝟸𝟺');
check('reverse mono mixed', core.convert('𝚟𝟸').output, '𝚟𝟸');
check('reverse circled letters', core.convert('Ⓐⓑ').output, '𝐴𝑏');

// --- 中文标签后的单字母罗马数字 ---
check('CJK single mono I', core.convert('进程𝙸').output, '进程𝙸');
check('CJK single mono I bold', core.convert('进程𝙸', { fonts: { roman: 'bold' } }).output, '进程𝐈');
check('CJK single plain I', firstRoman('进程I', 'I'), true);
check('CJK single spaced I', firstRoman('进程 I', 'I'), true);
check('CJK single II still', firstRoman('进程II', 'II'), true);
check('CJK single C stays english', firstRoman('进程C', 'C'), false);

// --- 全角数字 / 全角英文也能识别 ---
check('fullwidth digits default', core.convert('１.０.１０').output, '１.０.１０');
check('fullwidth digits mono', core.convert('１.０.１０', { fonts: { digit: 'monospace' } }).output, '𝟷.𝟶.𝟷𝟶');
check('fullwidth digits circled', core.convert('１２３', { fonts: { digit: 'circled' } }).output, '①②③');
check('fullwidth letters', core.convert('ＡＢＣ').output, '𝐴𝐵𝐶');
check('fullwidth mixed', core.convert('ｖ１.０').output, '𝚟𝟷.𝟶');
check('user string with fullwidth digits', core.convert('终末地沉浸式剧情-１.０.１０支线「驰援采石场」', { fonts: { digit: 'monospace' } }).output, '终末地沉浸式剧情-𝟷.𝟶.𝟷𝟶支线「驰援采石场」');

// --- 空行 / 换行清理 ---
check('blank remove default', core.convert('a\n\n\nb').output, '𝑎\n𝑏');
check('blank collapse', core.convert('a\n\n\nb', { blankLines: 'collapse' }).output, '𝑎\n\n𝑏');
check('blank keep', core.convert('a\n\n\nb', { blankLines: 'keep' }).output, '𝑎\n\n\n𝑏');
check('crlf normalized', core.convert('a\r\nb').output, '𝑎\n𝑏');
check('nbsp normalized', core.convert('a\u00A0b').output, '𝑎 𝑏');

console.log('\n' + pass + ' passed, ' + fail + ' failed');
console.log('\n示例：World War II ->', core.convert('World War II').output);
console.log('示例：I think I am right ->', core.convert('I think I am right').output);
console.log('示例：CD player, DC motor ->', core.convert('CD player, DC motor').output);
console.log('示例：I, II, III ->', core.convert('I, II, III').output);
process.exit(fail ? 1 : 0);
