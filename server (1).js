// Новогодняя викторина. Запуск: node server.js, затем открыть http://localhost:3000
const http=require('http'),os=require('os');
const PORT=process.env.PORT||3000,PUBLIC=process.env.RENDER_EXTERNAL_URL,HOST_KEY=process.env.HOST_KEY;
const ips=Object.values(os.networkInterfaces()).flat().filter(n=>n.family==='IPv4'&&!n.internal).map(n=>n.address);
const URL_JOIN=PUBLIC?PUBLIC+'/play':`http://${ips.find(a=>a.startsWith('192.168.'))||ips[0]||'localhost'}:${PORT}/play`;
// [вопрос, правильные ответы через |]
const Q=[["Какое дерево обычно наряжают на Новый год?","ель|елка|елку"],["Как зовут внучку Деда Мороза?","снегурочка"],["В каком городе находится вотчина Деда Мороза?","великий устюг|устюг"],["Сколько раз бьют куранты в полночь?","12|двенадцать"],["Какой оранжевый фрукт пахнет Новым годом?","мандарин|мандарины"],["Сколько лучей обычно у снежинки?","6|шесть"],["Кто везёт сани Санта-Клауса?","олени|северные олени|олень"],["Какой салат с горошком и майонезом стал звездой новогоднего стола?","оливье"],["Из чего обычно делают нос снеговику?","морковь|морковка|из моркови|из морковки"],["Год какого животного по восточному календарю начнётся в 2027 году?","коза|козы|овца|овцы"],["В какой стране появилась традиция наряжать ёлку?","германия|в германии"],["Как называется разноцветный бумажный дождик из хлопушки?","конфетти"]];
const pick=a=>a[Math.random()*a.length|0];
let players={},phase='lobby',i=0,who=null,locked=new Set(),timer,end=0,say={n:0,text:''},clients=new Set();
const talk=t=>say={n:say.n+1,text:t};
const wait=(s,fn)=>{clearTimeout(timer);end=Date.now()+s*1000;timer=setTimeout(fn,s*1000)};
function state(){return{phase,i:i+1,total:Q.length,q:phase==='lobby'||phase==='end'?'':Q[i][0],answer:phase==='reveal'?Q[i][1].split('|')[0]:'',who,locked:[...locked],players:Object.entries(players).map(([id,p])=>({id:p.pub,nick:p.nick,score:p.score})),left:Math.max(0,Math.ceil((end-Date.now())/1000)),say,url:URL_JOIN}}
function send(){const d=`data: ${JSON.stringify(state())}\n\n`;clients.forEach(r=>r.write(d))}
function ask(){phase='question';who=null;locked=new Set();talk(pick(['Внимание, вопрос! ','Снежинки замерли. ','Пальцы на кнопки! ','Дед Мороз интересуется. '])+Q[i][0]);wait(30,()=>reveal('Тишина, как в лесу под снегом. '));send()}
function reveal(t){phase='reveal';who=null;talk(t+'Правильный ответ: '+Q[i][1].split('|')[0]);wait(8,next);send()}
function next(){if(++i<Q.length)return ask();phase='end';const top=Object.values(players).sort((a,b)=>b.score-a.score);talk(top[0]&&top[0].score?`Побеждает ${top.filter(p=>p.score===top[0].score).map(p=>p.nick).join(' и ')}! Мандарины в студию! С Новым годом!`:'Сегодня победила дружба и салат оливье. С Новым годом!');send()}
function wrong(t){const p=Object.values(players).find(p=>p.pub===who);locked.add(who);who=null;const t2=`${p.nick}, ${t} `;
 if(locked.size>=Object.keys(players).length)return reveal(t2);
 phase='question';talk(t2+'Остальные, жмите!');wait(20,()=>reveal(''));send()}
const norm=s=>String(s).toLowerCase().replace(/ё/g,'е').replace(/[^a-zа-я0-9 ]/g,'').trim().replace(/\s+/g,' ');
function near(a,b){if(a===b)return true;if(b.length<5||Math.abs(a.length-b.length)>1)return false;let s=0;while(a[s]&&a[s]===b[s])s++;return a.slice(s+1)===b.slice(s+1)||a.slice(s)===b.slice(s+1)||a.slice(s+1)===b.slice(s)}
function act(path,d,local){
 if(path==='/join'){const nick=String(d.nick||'').trim().slice(0,16);if(players[d.id])return{pub:players[d.id].pub};
  if(!nick)return{error:'Напишите ник'};if(Object.keys(players).length>=10)return{error:'Уже 10 игроков'};
  if(Object.values(players).some(p=>p.nick.toLowerCase()===nick.toLowerCase()))return{error:'Такой ник занят'};
  const pub=Math.random().toString(36).slice(2,8);players[d.id]={nick,pub,score:0};talk(pick([`${nick} врывается на праздник!`,`Встречайте, ${nick}! Оливье уже ждёт.`,`${nick} с нами. Ёлка одобряет.`]));send();return{pub}}
 if(path==='/start'&&(local||(HOST_KEY&&d.key===HOST_KEY))&&(phase==='lobby'||phase==='end')&&Object.keys(players).length){i=0;Object.values(players).forEach(p=>p.score=0);ask();return{}}
 const p=players[d.id];if(!p)return{error:'Войдите заново'};
 if(path==='/buzz'&&phase==='question'&&!locked.has(p.pub)){phase='answer';who=p.pub;talk(`${p.nick}! Десять секунд!`);wait(10,()=>{wrong('время растаяло, как снежинка.');});send()}
 if(path==='/answer'&&phase==='answer'&&who===p.pub){const a=norm(d.text);
  if(Q[i][1].split('|').some(v=>near(a,norm(v)))){p.score+=100;reveal(pick([`Верно! ${p.nick}, плюс сто! Снегурочка аплодирует. `,`Точно! ${p.nick}, ты сегодня ярче гирлянды. `]))}
  else wrong(pick(['мимо, но очень празднично.','нет, это был салют не в ту сторону.','неверно, но Дед Мороз ценит смелость.']))}
 return{}}
const page=body=>`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Новогодняя викторина</title><style>body{margin:0;min-height:100vh;background:#0d2b45;color:#fff;font:22px system-ui,sans-serif;text-align:center;padding:20px;box-sizing:border-box}h1{color:#ffd166;font-size:2em}button,input{font:inherit;padding:14px 24px;margin:8px;border-radius:14px;border:0}button{background:#d62839;color:#fff;font-weight:700}#buzz{width:70vw;height:70vw;max-width:320px;max-height:320px;border-radius:50%;font-size:2em;border:8px solid #ffd166}#qr{display:inline-block;background:#fff;padding:16px}li{list-style:none;margin:6px}.snow{position:fixed;top:-30px;animation:f linear infinite;pointer-events:none}@keyframes f{to{transform:translateY(110vh)}}</style><body>${body}<script>for(let k=0;k<25;k++){const s=document.createElement('div');s.className='snow';s.textContent='❄';s.style.left=Math.random()*97+'vw';s.style.animationDuration=6+Math.random()*8+'s';document.body.append(s)}
function el(t,x,p){const e=document.createElement(t);e.textContent=x;p.append(e);return e}
function post(u,d){return fetch(u,{method:'POST',body:JSON.stringify(d)}).then(r=>r.json())}</script>`;
const TV=page(`<h1>🎄 Новогодняя викторина 🎅</h1><div id="lobby"><div id="qr"></div><p id="url"></p></div><h2 id="q"></h2><h2 id="info"></h2><ul id="list"></ul><button id="go">Начать игру</button>`)+`<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"></script><script>
let S,last=-1,sound=false,left=0;const $=id=>document.getElementById(id);
function speak(){if(!sound||S.say.n===last)return;last=S.say.n;speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(S.say.text);u.lang='ru-RU';u.pitch=1.1;speechSynthesis.speak(u)}
document.onclick=()=>{sound=true;speak()};
$('go').onclick=()=>post('/start',{key:new URLSearchParams(location.search).get('key')});
function draw(){const w=S.players.find(p=>p.id===S.who);
$('lobby').hidden=S.phase!=='lobby';$('go').hidden=!['lobby','end'].includes(S.phase);$('q').textContent=S.q;
$('info').textContent=S.phase==='lobby'?'Сканируйте и входите! Игроков: '+S.players.length+'/10':S.phase==='answer'?'Отвечает '+w.nick+': '+left+' с':S.phase==='reveal'?'Ответ: '+S.answer:S.phase==='question'?'Вопрос '+S.i+' из '+S.total+', осталось '+left+' с':'С Новым годом!';
$('list').textContent='';[...S.players].sort((a,b)=>b.score-a.score).forEach(p=>el('li',p.nick+': '+p.score,$('list')))}
new EventSource('/events').onmessage=e=>{S=JSON.parse(e.data);left=S.left;if(!$('url').textContent){$('url').textContent=S.url;if(window.QRCode)new QRCode($('qr'),{text:S.url,width:260,height:260})}draw();speak()};
setInterval(()=>{if(S&&left>0){left--;draw()}},1000)</script>`;
const PLAY=page(`<h1>🎄 Викторина</h1><div id="box"></div>`)+`<script>
const box=document.getElementById('box');let id=localStorage.id||(localStorage.id=Math.random().toString(36).slice(2)),me,S,key;
function draw(){const p=S.players.find(p=>p.id===me),k=[!!p,S.phase,S.who,S.i,p&&p.score,S.locked.length].join();if(k===key)return;key=k;box.textContent='';
if(!p){const n=el('input','',box);n.placeholder='Ваш ник';n.maxLength=16;el('button','Войти',box).onclick=()=>post('/join',{id,nick:n.value}).then(r=>{if(r.error)return alert(r.error);me=r.pub;key='';draw()});return}
el('p',p.nick+': '+p.score+' баллов',box);
if(S.phase==='question'){if(S.locked.includes(me))el('h2','Ждём следующий вопрос',box);else{const b=el('button','ЖМИ!',box);b.id='buzz';b.onclick=()=>post('/buzz',{id})}}
else if(S.phase==='answer'){if(S.who!==me)el('h2','Отвечает другой игрок',box);else{const a=el('input','',box);a.placeholder='Ответ, 10 секунд';a.focus();el('button','Ответить',box).onclick=()=>post('/answer',{id,text:a.value})}}
else el('h2','Смотрите на телевизор',box)}
new EventSource('/events').onmessage=e=>{S=JSON.parse(e.data);const go=()=>draw();if(!me&&S.players.length)post('/join',{id,nick:''}).then(r=>{if(r.pub)me=r.pub;go()});else go()}</script>`;
setInterval(()=>clients.forEach(c=>c.write(': ping\n\n')),20000);
http.createServer((req,res)=>{
 const path=req.url.split('?')[0];
 if(path==='/events'){res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache'});clients.add(res);res.write(`data: ${JSON.stringify(state())}\n\n`);req.on('close',()=>clients.delete(res));return}
 if(req.method==='POST'){let b='';req.on('data',c=>{b+=c;if(b.length>2000)req.destroy()});req.on('end',()=>{let out={};try{out=act(path,JSON.parse(b),!PUBLIC&&['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress))}catch(e){out={error:'Ошибка'}}res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(out))});return}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(path==='/play'?PLAY:TV)
}).listen(PORT,()=>console.log(`Телевизор: http://localhost:${PORT}\nТелефоны: ${URL_JOIN}`));
