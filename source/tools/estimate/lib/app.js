// يحمّل شيفرة التطبيق الفعلية من المستودع (قراءة فقط): pitch.js + contour.js + data.js
// APP_SRC يسمح لاحقاً بتوجيه الأدوات إلى نسخة معدّلة من src (للمرحلة الثانية) دون تغيير هذا الملف.
const fs = require('fs'), path = require('path');
const SRC = process.env.APP_SRC || '/home/claude/maqam/source/src';
global.performance = global.performance || require('perf_hooks').performance;
const Pitch = require(path.join(SRC, 'pitch.js'));
global.Pitch = Pitch;
global.MAQAM_DATA = (() => { global.window = {}; eval(fs.readFileSync(path.join(SRC, 'data.js'), 'utf8')); const d = global.window.MAQAM_DATA; delete global.window; return d; })();
const C = require(path.join(SRC, 'contour.js'));
const MAQAMAT = global.MAQAM_DATA.maqamat;
module.exports = { SRC, Pitch, C, CT: C.CT, MAQAMAT, IDS: MAQAMAT.map(m => m.id) };
