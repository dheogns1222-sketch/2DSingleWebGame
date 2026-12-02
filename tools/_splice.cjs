// 임시 도구: 파일의 [시작 표시, 끝 표시) 구간을 다른 파일 내용으로 교체
const fs = require('fs');
const [file, startMark, endMark, srcFile] = process.argv.slice(2);
let s = fs.readFileSync(file, 'utf8');
const a = s.indexOf(startMark), b = s.indexOf(endMark, a + 1);
if (a < 0 || b < 0) { console.error('표시를 찾지 못함', a, b); process.exit(1); }
s = s.slice(0, a) + fs.readFileSync(srcFile, 'utf8') + '\n' + s.slice(b);
fs.writeFileSync(file, s);
console.log('교체', a, b);
