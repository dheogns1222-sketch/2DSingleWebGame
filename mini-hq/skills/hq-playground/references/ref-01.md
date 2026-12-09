# 놀이터 뼈대 (복사해서 채운다)

구조: 왼쪽 손잡이 / 오른쪽 미리보기 / 아래 출력. 상태 객체 `S` 하나가 모든 것의 근원이다.

```html
<!doctype html><meta charset="utf-8"><title>놀이터 — (대상)</title>
<style>
 :root{--bg:#14151a;--panel:#1d1f27;--ink:#e8e9ee;--dim:#8d91a0;--acc:#7aa2ff}
 body{margin:0;display:grid;grid-template-columns:320px 1fr;grid-template-rows:1fr auto;height:100vh;
   background:var(--bg);color:var(--ink);font:14px system-ui}
 #ctl{padding:16px;overflow:auto;background:var(--panel)}
 #ctl label{display:block;margin:10px 0 2px}
 #ctl output,#out{font-family:ui-monospace,Consolas,monospace}
 #view{display:grid;place-items:center}
 #outbox{grid-column:1/3;padding:12px 16px;background:var(--panel);border-top:1px solid #2a2d38}
 #out{white-space:pre-wrap;margin:0 0 8px}
</style>
<div id="ctl"></div><div id="view"><canvas id="cv" width="480" height="300"></canvas></div>
<div id="outbox"><pre id="out"></pre><button id="copy">복사</button> <button id="reset">시작값</button></div>
<script>
// 손잡이 표 = 이 배열. [키, 이름, 최소, 최대, 눈금, 시작값]
const KNOBS=[["stop","정지 시간(초)",0,0.2,0.01,0.06],["shake","흔들림(px)",0,16,1,5]];
const PRESETS={가볍게:{stop:0.03,shake:2},기본:{stop:0.06,shake:5},묵직하게:{stop:0.12,shake:10}};
const DEF=Object.fromEntries(KNOBS.map(k=>[k[0],k[5]])); let S={...DEF};
function build(){const c=document.getElementById('ctl');c.innerHTML='';
 for(const [k,n,lo,hi,st] of KNOBS){const l=document.createElement('label');
  l.innerHTML=`${n} <output id="o_${k}"></output><input type="range" id="i_${k}" min="${lo}" max="${hi}" step="${st}" style="width:100%">`;
  c.append(l);l.querySelector('input').oninput=e=>{S[k]=+e.target.value;all()}}
 for(const p in PRESETS){const b=document.createElement('button');b.textContent=p;b.onclick=()=>{S={...DEF,...PRESETS[p]};sync();all()};c.append(b)}}
function sync(){for(const k in S){document.getElementById('i_'+k).value=S[k];document.getElementById('o_'+k).textContent=S[k]}}
function render(){/* S를 읽어 canvas에 그린다. "때리기" 버튼이 있으면 requestAnimationFrame 루프로 */}
function text(){const diff=KNOBS.filter(k=>S[k[0]]!==k[5]).map(k=>`${k[1]} ${S[k[0]]}`);
 return KNOBS.map(k=>`const ${k[0].toUpperCase()} = ${S[k[0]]};`).join('\n')+'\n// 지시문: '+(diff.length?diff.join(', ')+'(으)로 바꿔 줘.':'변경 없음')}
function all(){sync();render();document.getElementById('out').textContent=text()}
document.getElementById('copy').onclick=async e=>{await navigator.clipboard.writeText(text());e.target.textContent='복사됨';setTimeout(()=>e.target.textContent='복사',1200)};
document.getElementById('reset').onclick=()=>{S={...DEF};all()};
build();all();
</script>
```

채울 곳 두 군데: `KNOBS`/`PRESETS`(손잡이 표에서), `render()`(미리보기 장면). 나머지는 그대로 쓴다.
복사 실패(파일로 열면 클립보드 권한이 막히는 브라우저)에 대비해 출력 `<pre>`는 선택 가능한 채로 둔다.
