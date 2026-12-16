'use strict';
const assets = {
  SPY: ['S&P 500','Una cesta de grandes empresas estadounidenses. En vez de escoger una sola, compras una parte de todas.'],
  URTH: ['MSCI World','Reúne grandes y medianas empresas de países desarrollados, como EE. UU., Japón y Alemania. No incluye mercados emergentes.'],
  QQQ: ['Nasdaq-100','Agrupa 100 grandes empresas no financieras que cotizan en el Nasdaq. La tecnología suele pesar mucho.'],
  EEM: ['MSCI Emergentes','Empresas grandes y medianas de mercados emergentes, como India, China y Brasil. Sus bolsas y monedas pueden moverse de forma distinta.'],
  VGK: ['Bolsa de Europa','Empresas de mercados europeos desarrollados, incluidos Reino Unido y Suiza. La referencia es el fondo de Vanguard ligado a FTSE Developed Europe All Cap.'],
  GLD: ['Oro','El metal, no las acciones de mineras. No paga dividendos: el resultado depende de cómo cambie el precio.'],
  BTC: ['Bitcoin','Un activo digital que no depende de un banco central y cuyo precio puede variar mucho. Simulamos comprar bitcoin directamente, no un fondo.'],
  ETH: ['Ethereum','Ether es el activo que se usa en la red Ethereum para pagar operaciones. Simulamos comprar ether directamente, sin intereses ni recompensas por staking.']
};
const byId = id => document.getElementById(id);
const $amount = byId('amount'), $start = byId('start'), $end = byId('end'), $status = byId('status');
const dateFmt = new Intl.DateTimeFormat('es',{timeZone:'UTC',dateStyle:'medium'});
const date = d => dateFmt.format(new Date(d+'T00:00:00Z'));
const usd = v => 'US$ '+new Intl.NumberFormat('es',{maximumFractionDigits:0}).format(v);
const percent = v => new Intl.NumberFormat('es',{style:'percent',maximumFractionDigits:1}).format(v);
const palette = ['#63605d','#111111','#a33c10'];
let data, chartData, cursor, curves, comparison = false, limits;
const svg = byId('chart'), scrub = byId('scrub'), entry = byId('entry'), useStart = byId('use-start');
let entryDates = [];
const sets = ['A','B'].map((name,i) => {
  const box = document.createElement('fieldset');
  box.innerHTML = '<legend>Cartera '+name+'</legend><div></div><p class="sim-total"></p><button type="button">+ Añadir activo</button>';
  byId('mixes').append(box); box.hidden = i===1;
  const list = box.children[1], total = box.children[2], add = box.children[3];
  function row(ticker, weight){
    const div = document.createElement('div'); div.className = 'sim-mix';
    const choices = Object.entries(assets).map(([v,[n]])=>'<option value="'+v+'">'+n+'</option>').join('');
    div.innerHTML = '<select aria-label="Activo de cartera '+name+'">'+choices+'<option value="">Quitar activo</option></select><label class="sim-weight"><input type="number" aria-label="Porcentaje en cartera '+name+'" min="0" max="100" step="1" inputmode="numeric"><span aria-hidden="true">%</span></label>';
    list.append(div); const sel = div.querySelector('select'), inp = div.querySelector('input');
    sel.value = ticker; inp.value = weight;
    sel.addEventListener('change',()=>{if(!sel.value){if(list.children.length>1)div.remove();else sel.value=ticker;add.disabled=false;} update();});
    inp.addEventListener('input',update); add.disabled=list.children.length>=8;
  }
  add.addEventListener('click',()=>{const used=[...list.querySelectorAll('select')].map(e=>e.value);row(Object.keys(assets).find(t=>!used.includes(t))||'SPY',0);list.lastElementChild.querySelector('select').focus();update();});
  row(i?'URTH':'SPY',100);
  return {box,list,total,name};
});
byId('compare').onclick = () => {
  comparison = !comparison; sets[1].box.hidden = !comparison;
  byId('compare').setAttribute('aria-pressed',String(comparison));
  byId('compare').textContent = comparison ? 'Quitar segunda cartera' : '+ Comparar otra cartera';
  update();
};
const isCrypto = t => t === 'BTC' || t === 'ETH';
byId('guide').innerHTML = Object.entries(assets).map(([t,[n,d]])=>{
  const href = isCrypto(t) ? 'https://github.com/coinmetrics/data' : 'https://etfiq.com/data/series/'+t.toLowerCase()+'.json';
  const label = isCrypto(t) ? 'Serie de precios de Coin Metrics' : 'Serie del fondo '+t;
  return '<article><h3>'+n+'</h3><p>'+d+'</p><a href="'+href+'">'+label+'</a></article>';
}).join('');
function normalize(set){
  const entries = [...set.list.children].map(d=>[d.querySelector('select').value,d.querySelector('input')]);
  const total = entries.reduce((s,[,f])=>s+Number(f.value),0);
  const fieldsValid = entries.every(([,f])=>f.validity.valid && f.value !== '');
  const valid = fieldsValid && total <= 100;
  const detail = !fieldsValid ? 'Usa porcentajes enteros entre 0% y 100%.' : total > 100 ? 'Reduce '+(total-100)+' puntos para no superar el 100%.' : total < 100 ? 'El '+(100-total)+'% restante queda sin invertir.' : 'Todo el dinero está asignado.';
  set.total.textContent = 'Asignado: '+total+'%. '+detail;
  set.total.classList.toggle('bad',!valid);
  return valid ? {positions:entries.filter(([,f])=>Number(f.value)>0).map(([t,f])=>[t,Number(f.value)/100]),cash:(100-total)/100} : null;
}
function message(txt, suggestedStart){
  $status.textContent=txt;$status.classList.add('bad');byId('visual').hidden=true;byId('scores').replaceChildren();
  useStart.hidden=!suggestedStart;
  useStart.onclick=suggestedStart ? ()=>{$start.value=suggestedStart;update();} : null;
  if(suggestedStart)useStart.textContent='Usar primera fecha disponible: '+date(suggestedStart);
}
function update(){
  if(!data)return;
  const mixes=sets.slice(0,comparison?2:1).map(normalize);
  if(mixes.some(m=>!m))return message('Revisa los porcentajes de la cartera '+sets[mixes.findIndex(m=>!m)].name+'. Puedes invertir menos del 100%, pero no más.');
  const amount=Number($amount.value);
  if(!$amount.validity.valid||!amount)return message('Introduce un monto inicial entre US$ 1 y US$ 1.000.000.000.');
  if(!$start.value||!$end.value||$start.value>$end.value)return message('Elige fechas de inicio y fin en ese orden.');
  const selected=[...new Set(mixes.flatMap(m=>m.positions.map(([t])=>t)))];
  const active=selected.length ? selected : ['SPY'];
  entryDates=data[active[0]].dates.filter(d=>d < $end.value && active.every(t=>data[t].map.has(d)));
  entry.disabled=entryDates.length<2;
  entry.max=Math.max(0,entryDates.length-1);
  entry.value=Math.max(0,entryDates.findIndex(d=>d >= $start.value));
  if(entryDates.length)entry.setAttribute('aria-valuetext',date(entryDates[Number(entry.value)]));
  const early=active.filter(t=>data[t].dates[0]>$start.value);
  if(early.length){
    const first=data[active[0]].dates.filter(d=>d<=$end.value && active.every(t=>data[t].map.has(d)));
    return message('No hay datos para esa fecha: '+early.map(t=>assets[t][0]+' desde '+date(data[t].dates[0])).join('; ')+'. '+(first.length>=2?'Puedes empezar en la primera fecha con datos para todos.':'Elige un período posterior o quita esos activos.'),first.length>=2 ? first[0] : null);
  }
  const latest=active.map(t=>data[t].dates.at(-1)).sort()[0];
  if($end.value>latest)return message('La última fecha disponible para esta combinación es '+date(latest)+'.');
  const dates=data[active[0]].dates.filter(d=>d >= $start.value && d <= $end.value && active.every(t=>data[t].map.has(d)));
  if(dates.length<2)return message('Elige un período con al menos dos días de cotización comunes.');
  const starts=Object.fromEntries(active.map(t=>[t,data[t].map.get(dates[0])]));
  curves=[[...dates].map(()=>amount),...mixes.map(m=>dates.map(d=>amount*(m.cash+m.positions.reduce((sum,[t,w])=>sum+w*data[t].map.get(d)/starts[t],0))))];
  chartData=dates;
  const names=['Sin invertir','Cartera A','Cartera B'];
  byId('scores').innerHTML=curves.map((line,i)=>{
    let hi=amount, fall=0;
    for(const v of line){hi=Math.max(hi,v);fall=Math.min(fall,v/hi-1);}
    const end=line.at(-1), diff=end/amount-1;
    return '<div class="sim-score" style="--series:'+palette[i]+'"><span>'+names[i]+'</span><strong>'+usd(end)+'</strong><small>'+(i?'Cambio: '+(diff>0?'+':'')+percent(diff)+'<br>Peor caída: '+percent(fall):'Sin intereses')+'</small></div>';
  }).join('');
  byId('legend').innerHTML=curves.map((_,i)=>'<span style="--series:'+palette[i]+'">'+names[i]+'</span>').join('');
  useStart.hidden=true;
  $status.classList.remove('bad');$status.textContent=date(dates[0])+' a '+date(dates.at(-1))+' · En USD';
  scrub.max=dates.length-1; scrub.value=scrub.max;
  byId('visual').hidden=false;
  draw(); spotlight();
}
function node(tag,attrs={},str){
  const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
  Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,v)); if(str)n.textContent=str; svg.append(n);return n;
}
function draw(){
  [...svg.children].slice(1).forEach(n=>n.remove());
  let lo=Infinity,hi=-Infinity;
  for(const line of curves)for(const v of line){lo=Math.min(lo,v);hi=Math.max(hi,v);}
  const spread=hi-lo || hi*.1;
  limits=[Math.max(0,lo-spread*.08),hi+spread*.08];
  for(let i=0;i<5;i++){
    const v=limits[0]+(limits[1]-limits[0])*i/4, y=pointY(v);
    node('line',{x1:94,x2:621,y1:y,y2:y,stroke:'#ded7c9'});
    const format=new Intl.NumberFormat('es',{notation:'compact',maximumFractionDigits:1}).format(v);
    node('text',{x:87,y:y+5,'text-anchor':'end'},format);
  }
  const years=[0,Math.floor((chartData.length-1)/2),chartData.length-1];
  years.forEach((v,i)=>node('text',{x:pointX(v),y:312,'text-anchor':['start','middle','end'][i]},chartData[v].slice(0,7)));
  curves.forEach((line,i)=>node('polyline',{points:line.map((v,j)=>pointX(j).toFixed(2)+','+pointY(v).toFixed(2)).join(' '),fill:'none',stroke:palette[i],'stroke-width':i?2.3:1.6,'stroke-dasharray':i?'none':'6 5','vector-effect':'non-scaling-stroke'}));
  cursor=node('line',{y1:16,y2:284,stroke:'#777','stroke-width':1});
}
function pointX(i){return 94+527*i/(chartData.length-1);}
function pointY(v){return 284-268*(v-limits[0])/(limits[1]-limits[0]);}
function spotlight(){
  if(!cursor)return;
  const i=Number(scrub.value), x=pointX(i);
  cursor.setAttribute('x1',x);cursor.setAttribute('x2',x);
  byId('at-date').textContent=date(chartData[i])+' · '+curves.map((c,j)=>['Sin invertir','A','B'][j]+': '+usd(c[i])).join(' / ');
}
scrub.oninput=spotlight;
entry.oninput=()=>{const d=entryDates[Number(entry.value)];if(d){$start.value=d;update();}};

svg.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch'||!chartData)return;
  const r=svg.getBoundingClientRect(), fraction=((e.clientX-r.left)/r.width*640-94)/527;
  scrub.value=Math.round(Math.min(1,Math.max(0,fraction))*(chartData.length-1));spotlight();
});
[$amount,$start,$end].forEach(el=>el.addEventListener('input',update));
document.querySelectorAll('[data-years]').forEach(b=>b.onclick=()=>{
  if(!$end.value)return;
  const d=new Date($end.value+'T00:00:00Z');d.setUTCFullYear(d.getUTCFullYear()-Number(b.dataset.years));$start.value=d.toISOString().slice(0,10);update();
});
async function loadAsset(t){
  const res=await fetch('./datos/'+t.toLowerCase()+'.json.gz');
  if(!res.ok)throw Error('Datos');
  const bytes=await res.arrayBuffer();
  const raw=new Uint8Array(bytes);
  const payload=raw[0]===31 && raw[1]===139 ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json() : JSON.parse(new TextDecoder().decode(raw));
  return [t,payload];
}
Promise.all(Object.keys(assets).map(loadAsset)).then(entries=>{
  const source=Object.fromEntries(entries);
  for(const t of Object.keys(assets)){const d=source[t];d.map=new Map(d.dates.map((day,i)=>[day,d.tri[i]]));}
  const asOf=Object.values(source).map(d=>d.dates.at(-1)).sort()[0];
  $end.value=asOf;byId('source-date').dateTime=asOf;byId('source-date').textContent=date(asOf);data=source;update();
}).catch(()=>message('No se pudieron cargar los datos históricos. Intenta actualizar la página.'));
