{
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=new Intl.NumberFormat('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2});
const nf0=new Intl.NumberFormat('es-ES',{maximumFractionDigits:0});
const eur=v=>v==null||Number.isNaN(v)?'—':nf.format(v)+' €';const eur0=v=>v==null?'—':nf0.format(v)+' €';
const MES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const mlab=m=>cap(MES[m.month-1])+' '+m.year;const mshort=m=>cap(MES[m.month-1].slice(0,3))+' '+String(m.year).slice(2);
const norm=t=>({'DEPORTE':'Deporte','Seguro':'Seguros'})[t]||t;
const mid=(y,m)=>y+'-'+String(m).padStart(2,'0');
const clone=o=>JSON.parse(JSON.stringify(o));
const r2=v=>Math.round(v*100)/100;
/* ---------- importes ocultos: se ven al tocarlos ---------- */
let PRIV=true;
const AMT_RE=/-?\d[\d.]*,\d{2}(?:\s?€)?|-?\d[\d.]*\s?€/g, CODE_RE=/(?<![A-Za-z$\d])\d+(?:[.,]\d+)?/g;
function maskIn(root){
  if(!PRIV||!root)return;
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode(n){const p=n.parentElement;
    if(!p||!n.nodeValue||!/\d/.test(n.nodeValue))return NodeFilter.FILTER_REJECT;
    if(p.closest('.amt,script,style,textarea,input,select,option,svg,#toast,[data-nomask]'))return NodeFilter.FILTER_REJECT;
    return NodeFilter.FILTER_ACCEPT}});
  const list=[];while(w.nextNode())list.push(w.currentNode);
  for(const t of list){const re=t.parentElement.closest('code')?CODE_RE:AMT_RE;re.lastIndex=0;const txt=t.nodeValue;let m,last=0;const frag=document.createDocumentFragment();let hit=false;
    while((m=re.exec(txt))){hit=true;if(m.index>last)frag.append(txt.slice(last,m.index));const sp=document.createElement('span');sp.className='amt';sp.textContent=m[0];frag.append(sp);last=m.index+m[0].length}
    if(!hit)continue;if(last<txt.length)frag.append(txt.slice(last));t.replaceWith(frag)}
  // las pistas al pasar el ratón también podrían enseñar cifras
  root.querySelectorAll&&root.querySelectorAll('[title]').forEach(el=>{if(/\d[\d.]*,\d{2}|=\S*\d/.test(el.title)){el.dataset.t=el.title;el.removeAttribute('title')}});
}
const mo=new MutationObserver(recs=>{if(!PRIV)return;mo.disconnect();for(const r of recs){if(r.type==='characterData')maskIn(r.target.parentElement);else r.addedNodes.forEach(n=>maskIn(n.nodeType===3?n.parentElement:n))}watch()});
const watch=()=>mo.observe(document.body,{childList:true,subtree:true,characterData:true});
function setPriv(on){PRIV=on;document.body.classList.toggle('priv',on);const b=document.getElementById('btn-priv');if(b){b.textContent=on?'Mostrar importes':'Ocultar importes';b.setAttribute('aria-pressed',String(!on))}
  document.querySelectorAll('[data-t]').forEach(el=>{if(!on){el.title=el.dataset.t}});
  if(on){maskIn(document.body);watch()}else{mo.disconnect();document.querySelectorAll('.amt.show').forEach(a=>a.classList.remove('show'))}}
// primer toque: destapa ese importe (y no hace nada más); el segundo ya edita o navega
document.addEventListener('click',e=>{if(!PRIV)return;const a=e.target.closest&&e.target.closest('.amt');if(a&&!a.classList.contains('show')){a.classList.add('show');e.preventDefault();e.stopImmediatePropagation()}},true);
document.addEventListener('keydown',e=>{if(!PRIV||(e.key!=='Enter'&&e.key!==' '))return;const a=e.target.querySelector&&e.target.querySelector('.amt:not(.show)');if(a){a.classList.add('show');e.preventDefault();e.stopImmediatePropagation()}},true);
const ro=new ResizeObserver(es=>es.forEach(e=>e.target._draw&&e.target._draw()));
const store={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
/* número o suma escrita a mano: "12,5+3,20-1" */
function parseNum(s){s=String(s??'').trim().replace(/\s/g,'').replace(/€/g,'');if(s==='')return null;if(/^-?[\d.,]+$/.test(s)&&!/[+]/.test(s))return toN(s);
  if(!/^[-+]?[\d.,]+([+-][\d.,]+)*$/.test(s))return NaN;let t=0;for(const m of s.matchAll(/([+-]?)([\d.,]+)/g)){const n=toN(m[2]);if(Number.isNaN(n))return NaN;t+=m[1]==='-'?-n:n}return r2(t)}
function toN(x){if(x.includes(','))x=x.replace(/\./g,'').replace(',','.');const n=Number(x);return Number.isFinite(n)?n:NaN}
function partsOf(s){s=String(s??'').replace(/\s/g,'').replace(/€/g,'');if(!/[+-].*\d/.test(s.replace(/^-/,'')))return null;const p=[...s.matchAll(/([+-]?)([\d.,]+)/g)].map(m=>r2((m[1]==='-'?-1:1)*toN(m[2])));return p.length>1?p:null}

let D={cuentas_totales:[],luz:[]},HOJAS=null,BASE={},OVER={},DOCS={},APTS=[],VM=[],cur=0,B=null,canWrite=false,editing=null,IMP=null;
const fbErr=e=>{const c=e&&e.code||'';return c.includes('permission-denied')?'Tu cuenta no tiene permiso: revisa los correos de firestore.rules.':c.includes('unavailable')?'Sin conexión: se guardará al volver la red.':c.includes('resource-exhausted')?'Firebase ha llegado a su límite gratuito de hoy.':'No se pudo guardar ('+(c||'error')+').'};

/* ---------- cálculo: fórmulas propias; con base Excel se aplica solo la diferencia ---------- */
const SPECIAL=new Set(['Entretenimiento','Ocio']);
// Cuentas que se calculan solas (el resto se escriben a mano)
const ACC={'Cuenta corriente':'sab','Efectivo':'ef','TOTAL':'tot','TOTAL (a usar)':'totU','Cuenta ahorro':'ahSab','Ahorro - Adelantos':'ahSabAd'};
const accVal=(m,n)=>{const c=m.cuentas.find(c=>c.cuenta===n);return c?c.importe:null};
const sum=a=>a.reduce((x,y)=>x+(y||0),0);
function F(m,prev){
  const o={blocks:{},adel:{}};let p=0,r=0,x=0;
  for(const b of m.bloques){const t=norm(b.titulo);const bp=sum(b.items.map(i=>i.previsto)),br=sum(b.items.map(i=>i.real));o.blocks[t]={p:bp,r:br};if(SPECIAL.has(t))x+=br;else{p+=bp;r+=br}}
  if(m.prevision_ocio)p+=sum(m.prevision_ocio.items.map(i=>i.importe));
  Object.assign(o,{prev:p,real:r,rx:r+x,ing:sum(m.ingresos.map(i=>i.importe)),ah:m.resumen.ahorro_mes||0,ef:accVal(m,'Efectivo')||0,bloq:sum(m.bloqueado.map(b=>b.importe))});
  o.sab=o.ing-o.rx-o.ah-o.ef;o.tot=o.sab+o.ef;o.totU=o.tot-o.bloq;o.ahSab=(prev&&prev.ahSab!=null?prev.ahSab:0)+o.ah;
  const T={ad:0,pi:0,pf:0,dt:0,q:0};
  for(const a of m.adelantos){const c=a.concepto.trim(),pi=a['Devuelto principio mes']??a['Devuelto mes']??0,pf=a['Devuelto final mes']||0,ad=a.Adelanto||0;const dt=((prev&&prev.adel[c]&&prev.adel[c].dt)||0)+pi+pf;
    o.adel[c]={ad,pi,pf,dt,q:ad-dt};T.ad+=ad;T.pi+=pi;T.pf+=pf;T.dt+=dt;T.q+=ad-dt}
  o.adT=T;o.ahSabAd=o.ahSab-T.ad+T.dt-(accVal(m,'En efectivo')||0);return o}
function E(m){const r=m.resumen,o={blocks:{},adel:{}};
  for(const b of m.bloques)o.blocks[norm(b.titulo)]={p:b.total?b.total.previsto:null,r:b.total?b.total.real:null};
  Object.assign(o,{prev:r.Previsto,real:r.Real,rx:r['Real + Gastos Extras'],ing:r.ingresos_total,ah:r.ahorro_mes,ef:accVal(m,'Efectivo')});
  for(const [n,k] of Object.entries(ACC))if(k!=='ef')o[k]=accVal(m,n);
  for(const a of m.adelantos)o.adel[a.concepto.trim()]={ad:a.Adelanto,pi:a['Devuelto principio mes']??a['Devuelto mes'],pf:a['Devuelto final mes'],dt:a['Devuelto total'],q:a['Queda por pagar']};
  const at=r.adelantos_total;o.adT=at?{ad:at.Adelanto,pi:at['Devuelto principio mes'],pf:at['Devuelto final mes'],dt:at['Devuelto total'],q:at['Queda por pagar']}:{};return o}
function comb(e,c,b,isNew){const o={};for(const k in c){const cv=c[k];if(cv&&typeof cv==='object')o[k]=comb(e&&e[k],cv,b&&b[k],isNew||!(e&&e[k]));
  else if(isNew)o[k]=cv;else{const ev=e?e[k]:null;o[k]=ev==null?null:r2(ev+(cv-((b&&b[k])||0)))}}return o}

function withTickets(m,tk){const v=clone(m);for(const a of tk){let b=v.bloques.find(b=>norm(b.titulo)===a.bloque);if(!b){b={titulo:a.bloque,tipo:'normal',items:[],total:null};v.bloques.push(b)}
  let it=b.items.find(i=>i.concepto.trim()===a.concepto);if(!it){it={concepto:a.concepto,previsto:null,real:0};b.items.push(it)}
  it.real=r2((it.real||0)+a.importe);(it.apuntes=it.apuntes||[]).push(a)}return v}

function build(){
  const ids=[...new Set([...Object.keys(BASE),...Object.keys(OVER)])].sort();
  let prevD=null,prevE=null;VM=[];
  for(const id of ids){const base=BASE[id],over=OVER[id],src=over||base;if(!src)continue;
    const tk=APTS.filter(a=>a.mes===id);const v=withTickets(src,tk);
    const cF=F(v,prevD);let d;
    if(base){const bF=F(base,prevE);d=comb(E(base),cF,bF,false);prevE=E(base)}else{d=comb(null,cF,null,true);if(prevD&&prevD.ahSab==null)d.ahSab=null}
    // vista: el mes con los importes ya calculados
    v.id=id;v.src=over?(base?'editado':'nuevo'):'excel';v.d=d;v.ntk=tk.length;
    for(const b of v.bloques){const t=d.blocks[norm(b.titulo)];if(t){b.total=Object.assign({},b.total||{},{previsto:b.tipo==='simple'?null:t.p,real:t.r})}}
    Object.assign(v.resumen,{ingresos_total:d.ing,Previsto:d.prev,Real:d.real,'Real + Gastos Extras':d.rx,ahorro_mes:d.ah,estado:d.ing!=null&&d.prev!=null?(d.ing>d.prev?'Todo va bien por ahora':'Hay que reducir gastos'):v.resumen.estado});
    for(const c of v.cuentas){const k=ACC[c.cuenta];if(k&&k!=='ef'&&d[k]!==undefined)c.importe=d[k]}
    for(const a of v.adelantos){const x=d.adel[a.concepto.trim()];if(x){a['Devuelto total']=x.dt;a['Queda por pagar']=x.q}}
    if(v.adelantos.length){const T=d.adT;v.resumen.adelantos_total={concepto:'TOTAL',Adelanto:T.ad,'Devuelto principio mes':T.pi,'Devuelto final mes':T.pf,'Devuelto total':T.dt,'Queda por pagar':T.q}}
    VM.push(v);prevD=d}
}
const spent=m=>m.resumen['Real + Gastos Extras'],inc=m=>m.resumen.ingresos_total,acct=(m,n)=>accVal(m,n);

/* ---------- gráfico ---------- */
function chart(fig,{labels,bars,line,sel,onPick,fmt=eur0,lineLabel}){
  const s=fig.querySelector('svg');
  fig._draw=()=>{const W=s.clientWidth,H=s.clientHeight;if(!W)return;const n=labels.length,small=W<520,hid=PRIV;
    const pl=small?8:56,pr=8,pt=10,pb=28,iw=W-pl-pr,ih=H-pt-pb;
    const mx=Math.max(1,...bars.map(v=>v||0),...(line||[]).map(v=>v||0))*1.08;
    const y=v=>pt+ih-(Math.max(0,v)/mx)*ih,bw=iw/n;let o='';
    const step=mx>4000?1000:mx>1500?500:mx>400?100:mx>100?25:5;
    if(!small)for(let v=0;v<=mx;v+=step)o+=hid?`<line x1="${pl}" x2="${W-pr}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/>`:`<line x1="${pl}" x2="${W-pr}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${pl-6}" y="${y(v)+4}" text-anchor="end" font-size="11" fill="var(--mute)">${esc(nf0.format(v))}</text>`;
    bars.forEach((v,i)=>{const x=pl+i*bw+bw*.15,h=Math.max(0,pt+ih-y(v||0));
      o+=`<rect x="${x}" y="${y(v||0)}" width="${Math.max(1,bw*.7)}" height="${h}" rx="2" fill="${i===sel?'var(--acc)':'var(--bar)'}"/>`;
      o+=`<rect data-i="${i}" x="${pl+i*bw}" y="${pt}" width="${bw}" height="${ih}" fill="transparent" style="cursor:${onPick?'pointer':'default'}"><title>${esc(labels[i])}${hid?'':': '+esc(fmt(v))+(line&&line[i]!=null?' · '+esc(lineLabel||'')+' '+esc(fmt(line[i])):'')}</title></rect>`});
    if(line){let p='';line.forEach((v,i)=>{if(v==null)return;p+=(p?'L':'M')+(pl+i*bw+bw/2)+','+y(v)});o+=`<path d="${p}" fill="none" stroke="var(--mute)" stroke-width="2" pointer-events="none"/>`}
    const every=Math.ceil(n/(W/(small?46:60)));
    labels.forEach((l,i)=>{if(i%every&&i!==sel)return;o+=`<text x="${pl+i*bw+bw/2}" y="${H-8}" text-anchor="middle" font-size="11" fill="${i===sel?'var(--acc)':'var(--mute)'}">${esc(l)}</text>`});
    if(!hid&&sel!=null&&bars[sel]!=null)o+=`<text x="${Math.min(W-40,Math.max(40,pl+sel*bw+bw/2))}" y="${Math.max(12,y(bars[sel])-6)}" text-anchor="middle" font-size="12" font-weight="600" fill="var(--acc)" pointer-events="none">${esc(fmt(bars[sel]))}</text>`;
    s.innerHTML=o};
  s.onclick=e=>{const i=e.target.dataset.i;if(i!=null&&onPick)onPick(+i)};
  ro.observe(fig);fig._draw();
}
function drawMain(){chart($('#mainfig'),{labels:VM.map(mshort),bars:VM.map(spent),line:VM.map(inc),lineLabel:'ingresos',sel:cur,onPick:i=>{go(i);if(location.hash!=='#mes')location.hash='mes'}})}

/* ---------- cabecera ---------- */
function header(){
  const last=VM[VM.length-1],y=last.year,ym=VM.filter(m=>m.year===y);
  $('#rango').textContent=`Cuentas Casa · ${mlab(VM[0]).toLowerCase()} – ${mlab(last).toLowerCase()}`;
  const tot=sum(ym.map(spent)),closed=ym.slice(0,-1),avg=closed.length?sum(closed.map(spent))/closed.length:spent(last);
  if(ym.length>1)$('#headline').textContent=`En ${y} lleváis ${eur0(tot)} gastados, unos ${eur0(avg)} al mes`;
  else{const py=VM.filter(m=>m.year===y-1);$('#headline').textContent=`${mlab(last)} acaba de empezar; en ${y-1} gastasteis ${eur0(sum(py.map(spent)))}`}
  const c=VM[VM.length-2],p=VM[VM.length-3];
  if(c&&p){const dif=spent(c)-spent(p);$('#sub').textContent=`${mlab(c)} cerró en ${eur(spent(c))}, ${dif>=0?eur(dif)+' más':eur(-dif)+' menos'} que ${MES[p.month-1]}. ${mlab(last)} sigue en curso.`}
  const pend=(last.resumen.adelantos_total||{})['Queda por pagar'];
  $('#kpis').innerHTML=[[eur(spent(last)),`Gastado en ${MES[last.month-1]} de ${eur0(last.resumen.Previsto)} previstos`],[eur(inc(last)),`Ingresos de ${MES[last.month-1]}`],
    [eur(acct(last,'Cuenta ahorro')),'Cuenta ahorro'],[eur(pend),'Adelantos pendientes de devolver']].map(([b,s])=>`<div class="kpi"><b>${esc(b)}</b><span>${esc(s)}</span></div>`).join('');
}

/* ---------- Resumen ---------- */
function vResumen(){
  const years=[...new Set(VM.map(m=>m.year))];const blocks=[...new Set(VM.flatMap(m=>m.bloques.map(b=>norm(b.titulo))))];
  const row=(m,t)=>{const b=m.bloques.find(b=>norm(b.titulo)===t);return b&&b.total?b.total.real:null};
  let h=`<div class="grid">`;
  for(const y of years){const ym=VM.filter(m=>m.year===y),ct=D.cuentas_totales.find(c=>c.year===y);
    h+=`<div class="card"><h3><span>${y}</span><span class="mute small">${ym.length} meses</span></h3><table class="stack"><thead><tr><th>Mes</th><th class="n">Ingresos</th><th class="n">Gastado</th><th class="n">Ahorro mes</th></tr></thead><tbody>${ym.map(m=>`<tr><td><a href="#mes" data-m="${VM.indexOf(m)}">${esc(cap(MES[m.month-1]))}</a>${m.src!=='excel'||m.ntk?' <span class="tag">'+(m.src==='nuevo'?'nuevo':'editado')+'</span>':''}</td><td class="n">${eur(inc(m))}</td><td class="n">${eur(spent(m))}</td><td class="n">${eur(m.resumen.ahorro_mes)}</td></tr>`).join('')}
      <tr><td><b>Total</b></td><td class="n"><b>${eur(sum(ym.map(inc)))}</b></td><td class="n"><b>${eur(sum(ym.map(spent)))}</b></td><td class="n">${ct&&ct.ahorrado_ano!=null?'<b>'+eur(ct.ahorrado_ano)+'</b>':''}</td></tr></tbody></table>
      ${ct&&ct.ahorrado_ano!=null?`<p class="small mute" style="margin:8px 0 0">«Ahorrado año» según la hoja Cuentas Totales del Excel: ${eur(ct.ahorrado_ano)}.</p>`:''}</div>`}
  h+=`</div><h2 style="margin-top:28px">En qué se va el dinero, por bloque y mes</h2><p class="mute small">Coste real de cada bloque. Cuanto más intenso el color, más gasto respecto al máximo de ese bloque.</p><div class="scroll card" style="padding:0"><table style="font-size:13px"><thead><tr><th>Bloque</th>${VM.map(m=>`<th class="n">${esc(mshort(m))}</th>`).join('')}</tr></thead><tbody>${blocks.map(t=>{const vals=VM.map(m=>row(m,t));const mx=Math.max(1,...vals.map(v=>v||0));
    return `<tr><td style="white-space:nowrap">${esc(t)}</td>${vals.map(v=>`<td class="n" style="background:color-mix(in srgb,var(--acc) ${v>0?Math.round(v/mx*55):0}%,transparent)">${v==null?'':'<span class="amt">'+esc(nf0.format(v))+'</span>'}</td>`).join('')}</tr>`}).join('')}</tbody></table></div>`;
  $('#v-resumen').innerHTML=h;
}

/* ---------- Mes a mes ---------- */
const ticks=d=>d&&d.length?`<div class="tk">${d.map(x=>`<span${x<0?' class="d-dn"':''}>${esc(nf.format(x))}</span>`).join('')}</div>`:'';
const W_=()=>canWrite?'':' disabled';
function vMes(){
  if(editing&&editing.id===VM[cur].id)return vEdit();
  const m=VM[cur],r=m.resumen,last=cur===VM.length-1,S=srcOf(m.id)||{};
  const has=(p)=>getP(S,p)!==undefined;
  /* valor editable: muestra el importe calculado y, al tocarlo, edita el dato guardado en «p» */
  const ev=(p,shown,kind='num',hint='')=>canWrite&&has(p.split('.').slice(0,-1).join('.'))?`<span class="ev" tabindex="0" role="button" data-ep="${esc(p)}" data-k="${kind}" title="${esc(hint||'Toca para editar')}">${shown}</span>`:shown;
  const noteBtn=(p,cur)=>canWrite&&has(p.split('.').slice(0,-1).join('.'))?(cur?`<div class="nota ev" tabindex="0" role="button" data-ep="${esc(p)}" data-k="note" title="Toca para editar la nota">${esc(cur)}</div>`:`<button class="ib btn-ghost addnote" data-ep="${esc(p)}" data-k="note" aria-label="Añadir nota">＋ nota</button>`):(cur?`<div class="nota">${esc(cur)}</div>`:'');
  const opts=VM.map((x,i)=>`<option value="${i}"${i===cur?' selected':''}>${esc(mlab(x))}</option>`).join('');
  let h=`<div class="bar"><button id="pv" aria-label="Mes anterior">←</button><select id="msel" aria-label="Mes">${opts}</select><button id="nx" aria-label="Mes siguiente">→</button>
    <button class="btn-acc" data-act="apuntar"${W_()}>＋ Apuntar gasto</button><button data-act="editar"${W_()}>Añadir o quitar filas</button>${last?`<button data-act="nuevo"${W_()}>Crear ${esc(mlab(nextYM(m)).toLowerCase())}</button>`:''}
    <span class="mute small">${m.src==='excel'?`Hoja «${esc(m.sheet)}»`:m.src==='nuevo'?'Mes creado en la aplicación':`Hoja «${esc(m.sheet)}», editada en la aplicación`}${m.ntk?` · ${m.ntk} apuntes`:''}</span>
    ${m.src==='editado'?`<button class="btn-ghost small" data-act="restaurar"${W_()}>Volver a los datos del Excel</button>`:''}${m.src==='nuevo'&&last?`<button class="btn-ghost small" data-act="borrarmes"${W_()}>Borrar este mes</button>`:''}</div>`;
  if(canWrite)h+=`<p class="small mute" style="margin:-6px 0 14px">Toca cualquier importe, concepto o nota subrayados para cambiarlo. Admite sumas como 12,50+3,20.</p>`;
  const dif=(r.Previsto??0)-(spent(m)??0);
  h+=`<div class="grid"><div class="card"><h3><span>Resumen del mes</span>${r.estado?`<span class="small ${r.estado.includes('bien')?'d-dn':'d-up'}">${esc(r.estado)}</span>`:''}</h3><table><tbody>
    <tr><td>Previsto</td><td class="n">${eur(r.Previsto)}</td></tr><tr><td>Real</td><td class="n">${eur(r.Real)}</td></tr>
    <tr><td><b>Real + gastos extras</b></td><td class="n"><b>${eur(spent(m))}</b></td></tr>
    <tr><td>Margen sobre lo previsto</td><td class="n ${dif>=0?'d-dn':'d-up'}">${eur(dif)}</td></tr><tr><td>Ahorro del mes</td><td class="n">${ev('resumen.ahorro_mes',eur(r.ahorro_mes))}</td></tr></tbody></table></div>`;
  h+=`<div class="card"><h3>Notas del mes</h3>${canWrite?`<textarea id="nmes" rows="4" maxlength="2000" placeholder="Apunta aquí lo que quieras recordar de este mes…" aria-label="Notas del mes">${esc(S.nota_mes||'')}</textarea><div class="bar" style="margin:8px 0 0"><button data-act="nmes">Guardar nota</button><span class="small mute" id="nmes-st"></span></div>`:(S.nota_mes?`<p style="white-space:pre-wrap;margin:0">${esc(S.nota_mes)}</p>`:'<p class="mute small">Sin notas.</p>')}</div>`;
  h+=`<div class="card"><h3><span>Ingresos</span><span>${eur(inc(m))}</span></h3><table><tbody>${m.ingresos.map((i,k)=>`<tr><td>${ev(`ingresos.${k}.concepto`,esc(i.concepto),'text')}${ticks(i.desglose)}${noteBtn(`ingresos.${k}.nota`,i.nota)}</td><td class="n">${ev(`ingresos.${k}.importe`,eur(i.importe))}</td></tr>`).join('')}</tbody></table></div>`;
  if(m.cuentas.length)h+=`<div class="card"><h3>Cuentas</h3><table><tbody>${m.cuentas.map((c,k)=>{const auto=ACC[c.cuenta]&&ACC[c.cuenta]!=='ef';return `<tr><td>${esc(c.cuenta)}${auto?' <span class="small mute">· se calcula</span>':''}${c.formula&&m.src==='excel'?`<div class="small mute"><code>${esc(c.formula)}</code></div>`:''}${noteBtn(`cuentas.${k}.nota`,c.nota)}</td><td class="n">${auto?eur(c.importe):ev(`cuentas.${k}.importe`,eur(c.importe))}</td></tr>`}).join('')}</tbody></table></div>`;
  if(m.bloqueado.length)h+=`<div class="card"><h3>Cantidad bloqueada</h3><table><tbody>${m.bloqueado.map((c,k)=>`<tr><td>${ev(`bloqueado.${k}.concepto`,esc(c.concepto),'text')}${noteBtn(`bloqueado.${k}.nota`,c.nota)}</td><td class="n">${ev(`bloqueado.${k}.importe`,eur(c.importe))}</td></tr>`).join('')}</tbody></table></div>`;
  m.bloques.forEach((b,bi)=>{const t=b.total||{},an=b.tipo==='anual',sim=b.tipo==='simple',bt=norm(b.titulo);
    h+=`<div class="card"><h3><span>${esc(bt)}</span><span>${eur(t.real)}${!sim&&t.previsto!=null?` <span class="mute small">/ ${eur0(t.previsto)}</span>`:''}</span></h3>
    <table><thead><tr><th>Concepto</th>${an?'<th class="n">Anual</th>':''}${sim?'':'<th class="n">Previsto</th>'}<th class="n">Real</th></tr></thead><tbody>${b.items.map((i,ii)=>{const over=i.previsto!=null&&i.real>i.previsto;const pct=i.previsto?Math.min(100,(i.real||0)/i.previsto*100):0;const P=`bloques.${bi}.items.${ii}`;
      const aps=i.apuntes||[];const baseReal=getP(S,P+'.real');
      return `<tr><td>${ev(P+'.concepto',esc(i.concepto),'text')}${i.mes_pago?` <span class="small mute">· ${esc(i.mes_pago)}</span>`:''}${noteBtn(P+'.nota',i.nota)}${!sim&&i.previsto?`<div class="meter"><i class="${over?'over':''}" style="width:${pct}%"></i></div>`:''}${i.desglose?`<details><summary class="small mute"><span class="has-d">${i.desglose.length} importes sumados</span></summary>${ticks(i.desglose)}</details>`:''}${i.f_real&&!i.desglose&&m.src==='excel'?`<div class="small mute"><code>${esc(i.f_real)}</code></div>`:''}
        ${aps.map(a=>`<div class="apt"><span class="ev-apt" tabindex="0" role="button" data-aid="${esc(a.id)}" title="Toca para editar el apunte"><span class="tag">${esc(nf.format(a.importe))}</span> ${esc(a.nota||'')} <span class="mute">${esc(fdate(a.fecha))}</span></span><button class="ib btn-ghost" data-act="delapt" data-id="${esc(a.id)}" aria-label="Borrar apunte"${W_()}>×</button></div>`).join('')}</td>${an?`<td class="n">${ev(P+'.anual',eur(i.anual))}</td>`:''}${sim?'':`<td class="n">${ev(P+'.previsto',eur(i.previsto))}</td>`}<td class="n${over?' d-up':''}">${ev(P+'.real',eur(i.real),'num',aps.length?`Toca para editar. Sin contar los ${aps.length} apuntes de la app (${nf.format(baseReal||0)} €)`:'')} <button class="ib btn-ghost" data-act="apuntar" data-b="${esc(bt)}" data-c="${esc(i.concepto.trim())}" aria-label="Apuntar gasto en ${esc(i.concepto)}"${W_()}>+</button></td></tr>`}).join('')}</tbody></table></div>`});
  if(m.prevision_ocio)h+=`<div class="card"><h3><span>${esc(m.prevision_ocio.titulo)}</span><span>${eur(sum(m.prevision_ocio.items.map(i=>i.importe)))}</span></h3><table><tbody>${m.prevision_ocio.items.map((i,k)=>`<tr><td>${ev(`prevision_ocio.items.${k}.concepto`,esc(i.concepto),'text')}${noteBtn(`prevision_ocio.items.${k}.nota`,i.nota)}</td><td class="n">${i.importe!=null||i.texto==null?ev(`prevision_ocio.items.${k}.importe`,eur(i.importe)):esc(i.texto??'')}</td></tr>`).join('')}</tbody></table></div>`;
  if(m.adelantos.length){const at=r.adelantos_total;const old=m.adelantos.some(a=>'Devuelto mes' in a);
    const heads=old?['Adelanto','Devuelto mes','Devuelto total','Queda por pagar']:['Adelanto','Devuelto principio mes','Devuelto final mes','Devuelto total','Queda por pagar'];
    const editable=new Set(['Adelanto','Devuelto mes','Devuelto principio mes','Devuelto final mes']);
    h+=`<div class="card" style="grid-column:1/-1"><h3>Adelantos</h3><table class="stack"><thead><tr><th>Concepto</th>${heads.map(x=>`<th class="n">${esc(x)}</th>`).join('')}</tr></thead><tbody>${m.adelantos.concat(at?[at]:[]).map((a,k)=>a===at?`<tr><td><b>Total</b></td>${heads.map(x=>`<td class="n">${eur(a[x])}</td>`).join('')}</tr>`:`<tr><td>${ev(`adelantos.${k}.concepto`,esc(a.concepto),'text')}${noteBtn(`adelantos.${k}.nota`,a.nota)}</td>${heads.map(x=>`<td class="n">${editable.has(x)?ev(`adelantos.${k}.${x}`,eur(a[x])):eur(a[x])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`}
  h+=`</div>`;$('#v-mes').innerHTML=h;
  $('#msel').onchange=e=>go(+e.target.value);$('#pv').onclick=()=>go(Math.max(0,cur-1));$('#nx').onclick=()=>go(Math.min(VM.length-1,cur+1));
}

/* ---------- edición directa sobre la tabla ---------- */
let inl=null;
function startInline(el){
  if(inl||!canWrite)return;const p=el.dataset.ep,k=el.dataset.k,id=VM[cur].id,S=srcOf(id);
  const ks=p.split('.'),f=ks.pop(),obj=getP(S,ks.join('.'))||{};
  let val=obj[f];
  if(k==='num')val=(f==='real'||f==='importe')&&obj.desglose&&obj.desglose.length?fmtIn(obj):(val==null?'':String(val).replace('.',','));
  const x=document.createElement('input');x.className='inl'+(k==='num'?'':' inl-t');x.value=val??'';
  if(k==='num'){x.inputMode='decimal';x.setAttribute('aria-label','Importe')}else{x.maxLength=k==='note'?500:120;x.placeholder=k==='note'?'Escribe una nota…':'';x.setAttribute('aria-label',k==='note'?'Nota':'Texto')}
  el.replaceWith(x);x.focus();x.select();inl={x,done:false};
  const finish=async save=>{if(inl.done)return;inl.done=true;
    if(save){const ok=await saveField(id,p,x.value,k);if(ok===false){inl.done=false;x.style.borderColor='var(--bad)';x.focus();return}}
    inl=null;render()};
  x.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();finish(true)}else if(e.key==='Escape'){e.preventDefault();finish(false)}};
  x.onblur=()=>finish(true);
}
async function saveField(id,path,raw,kind){
  const before=srcOf(id),m=clone(before),ks=path.split('.'),f=ks.pop(),obj=getP(m,ks.join('.'));if(!obj)return true;
  if(kind==='num'){const v=parseNum(raw);if(Number.isNaN(v)){toast('Ese importe no es válido. Ejemplo: 12,50 o 4,10+3,25');return false}
    obj[f]=v;if(f==='real'||f==='importe'){const ps=partsOf(raw);if(ps)obj.desglose=ps;else delete obj.desglose;delete obj.f_real}}
  else{const t=String(raw).trim().slice(0,kind==='note'?500:120);if(kind==='note'){if(t)obj[f]=t;else delete obj[f]}else{if(!t){toast('El nombre no puede quedar vacío.');return false}obj[f]=t}}
  if(JSON.stringify(m)===JSON.stringify(before))return true;
  const sb=spentOf(id),ok=await write(()=>B.setMonthData(id,m),'Guardado');
  if(ok&&kind==='num'){const name=(obj.concepto||obj.cuenta||'').trim();afterSpend(id,sb,`Importe cambiado${name?' en '+name:''}: ${fv(getP(before,path))} → ${fv(obj[f])} €`)}
  return ok;
}
async function saveMonthNote(){const id=VM[cur].id,m=clone(srcOf(id)),t=$('#nmes').value.slice(0,2000);if((m.nota_mes||'')===t){$('#nmes-st').textContent='Sin cambios';return}
  if(t.trim())m.nota_mes=t;else delete m.nota_mes;$('#nmes-st').textContent='Guardando…';
  if(await write(()=>B.setMonthData(id,m),'Nota guardada'))$('#nmes-st').textContent='Guardada'}
function dlgEditApunte(a){const m=VM[cur];const blocks=m.bloques.map(x=>norm(x.titulo));
  const items=bl=>((m.bloques.find(x=>norm(x.titulo)===bl)||{items:[]}).items).map(i=>i.concepto.trim());
  open(`<h2>Editar apunte</h2><form id="fe"><label for="eb">Bloque</label><select id="eb">${blocks.map(x=>`<option${x===a.bloque?' selected':''}>${esc(x)}</option>`).join('')}</select>
    <label for="ec">Concepto</label><select id="ec"></select><label for="ei">Importe (€)</label><input id="ei" inputmode="decimal" value="${esc(String(a.importe).replace('.',','))}" required>
    <label for="en">Nota</label><input id="en" maxlength="200" value="${esc(a.nota||'')}"><label for="ef">Fecha</label><input id="ef" type="date" value="${esc(a.fecha||today())}">
    <p id="ee" class="small d-up" style="min-height:1.2em;margin:8px 0"></p><div class="bar" style="margin:0"><button class="btn-acc" type="submit">Guardar</button><button type="button" data-act="cerrar">Cancelar</button></div></form>`);
  const fill=sel=>{$('#ec').innerHTML=items($('#eb').value).map(x=>`<option${x===sel?' selected':''}>${esc(x)}</option>`).join('')};fill(a.concepto);$('#eb').onchange=()=>fill();
  $('#fe').onsubmit=async e=>{e.preventDefault();const v=parseNum($('#ei').value);if(v==null||Number.isNaN(v)||v===0){$('#ee').textContent='Escribe un importe válido, por ejemplo 12,50.';return}
    const d={mes:a.mes,bloque:$('#eb').value,concepto:$('#ec').value,importe:v,nota:$('#en').value.trim().slice(0,200),fecha:$('#ef').value||a.fecha||today(),creado:a.creado||Date.now()};
    const before=spentOf(a.mes);if(await write(()=>B.setApunte(a.id,d),'Apunte guardado')){close();afterSpend(a.mes,before,`Gasto modificado: ${eur(a.importe)} → ${eur(v)} en ${d.bloque} › ${d.concepto}${d.nota?' ('+d.nota+')':''}`)}}}
document.addEventListener('click',e=>{const el=e.target.closest('#v-mes .ev, #v-mes .addnote');if(el){e.preventDefault();return startInline(el)}
  const ap=e.target.closest('#v-mes .ev-apt');if(ap&&canWrite){const a=APTS.find(x=>x.id===ap.dataset.aid);if(a)dlgEditApunte(a);return}
  const b=e.target.closest('[data-act="nmes"]');if(b)saveMonthNote()});
document.addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;const el=e.target.closest&&e.target.closest('#v-mes .ev');if(el){e.preventDefault();startInline(el)}
  const ap=e.target.closest&&e.target.closest('#v-mes .ev-apt');if(ap&&canWrite){e.preventDefault();const a=APTS.find(x=>x.id===ap.dataset.aid);if(a)dlgEditApunte(a)}});
const fdate=s=>s&&/^\d{4}-\d\d-\d\d$/.test(s)?s.slice(8)+'/'+s.slice(5,7):'';
function go(i){cur=i;store.set('cc-mes2',VM[i].id);render()}
const nextYM=m=>m.month===12?{year:m.year+1,month:1}:{year:m.year,month:m.month+1};

/* ---------- Edición de un mes (borrador) ---------- */
const srcOf=id=>OVER[id]||BASE[id];
function startEdit(){const id=VM[cur].id;editing={id,m:clone(srcOf(id))};vMes()}
const inp=(path,val,cls='w',ph='')=>`<input class="${cls}" data-p="${esc(path)}" value="${esc(typeof val==='number'?String(val).replace('.',','):val??'')}" inputmode="${cls==='w'?'decimal':'text'}" placeholder="${esc(ph)}" aria-label="${esc(ph||path)}">`;
const NUMF=new Set(['importe','previsto','real','anual','Adelanto','Devuelto mes','Devuelto principio mes','Devuelto final mes','ahorro_mes']);
function vEdit(){
  const m=editing.m;
  let h=`<div class="bar"><b>Editando ${esc(mlab(VM[cur]))}</b><button class="btn-acc" data-act="guardar">Guardar cambios</button><button data-act="cancelar">Cancelar</button><span class="mute small">Los importes admiten sumas: 12,50+3,20. Los totales, la cuenta corriente y lo devuelto se recalculan solos.</span></div><div class="grid ed">`;
  h+=`<div class="card"><h3>Ingresos</h3><table><tbody>${m.ingresos.map((i,k)=>`<tr><td>${inp(`ingresos.${k}.concepto`,i.concepto,'t','Concepto')}</td><td>${inp(`ingresos.${k}.importe`,fmtIn(i))}</td><td><button class="ib btn-ghost" data-act="del" data-l="ingresos" data-k="${k}" aria-label="Quitar">×</button></td></tr>`).join('')}</tbody></table><button class="ib" data-act="add" data-l="ingresos">＋ Ingreso</button>
    <p style="margin:12px 0 4px" class="small mute">Ahorro del mes</p>${inp('resumen.ahorro_mes',m.resumen.ahorro_mes)}</div>`;
  h+=`<div class="card"><h3>Cuentas</h3><table><tbody>${m.cuentas.map((c,k)=>{const auto=ACC[c.cuenta]&&ACC[c.cuenta]!=='ef';return `<tr><td>${esc(c.cuenta)}</td><td>${auto?'<span class="small mute">se calcula</span>':inp(`cuentas.${k}.importe`,c.importe)}</td></tr>`}).join('')}</tbody></table></div>`;
  h+=`<div class="card"><h3>Cantidad bloqueada</h3><table><tbody>${m.bloqueado.map((c,k)=>`<tr><td>${inp(`bloqueado.${k}.concepto`,c.concepto,'t','Concepto')}</td><td>${inp(`bloqueado.${k}.importe`,c.importe)}</td><td><button class="ib btn-ghost" data-act="del" data-l="bloqueado" data-k="${k}" aria-label="Quitar">×</button></td></tr>`).join('')}</tbody></table><button class="ib" data-act="add" data-l="bloqueado">＋ Cantidad</button></div>`;
  m.bloques.forEach((b,bi)=>{const an=b.tipo==='anual',sim=b.tipo==='simple';
    h+=`<div class="card"><h3>${esc(norm(b.titulo))}</h3><table><thead><tr><th>Concepto</th>${an?'<th>Anual</th>':''}${sim?'':'<th>Previsto</th>'}<th>Real</th><th></th></tr></thead><tbody>${b.items.map((i,k)=>`<tr><td>${inp(`bloques.${bi}.items.${k}.concepto`,i.concepto,'t','Concepto')}</td>${an?`<td>${inp(`bloques.${bi}.items.${k}.anual`,i.anual)}</td>`:''}${sim?'':`<td>${inp(`bloques.${bi}.items.${k}.previsto`,i.previsto)}</td>`}<td>${inp(`bloques.${bi}.items.${k}.real`,fmtIn(i))}</td><td><button class="ib btn-ghost" data-act="del" data-l="bloques.${bi}.items" data-k="${k}" aria-label="Quitar">×</button></td></tr>`).join('')}</tbody></table><button class="ib" data-act="add" data-l="bloques.${bi}.items">＋ Concepto</button></div>`});
  if(m.prevision_ocio)h+=`<div class="card"><h3>${esc(m.prevision_ocio.titulo)}</h3><table><tbody>${m.prevision_ocio.items.map((i,k)=>`<tr><td>${esc(i.concepto)}</td><td>${inp(`prevision_ocio.items.${k}.importe`,i.importe)}</td></tr>`).join('')}</tbody></table></div>`;
  h+=`<div class="card" style="grid-column:1/-1"><h3>Adelantos</h3><table><thead><tr><th>Concepto</th><th>Adelanto</th><th>Devuelto principio mes</th><th>Devuelto final mes</th><th></th></tr></thead><tbody>${m.adelantos.map((a,k)=>`<tr><td>${inp(`adelantos.${k}.concepto`,a.concepto,'t','Concepto')}</td><td>${inp(`adelantos.${k}.Adelanto`,a.Adelanto)}</td>${'Devuelto mes' in a?`<td>${inp(`adelantos.${k}.Devuelto mes`,a['Devuelto mes'],'w','Devuelto mes')}</td><td></td>`:`<td>${inp(`adelantos.${k}.Devuelto principio mes`,a['Devuelto principio mes'])}</td><td>${inp(`adelantos.${k}.Devuelto final mes`,a['Devuelto final mes'])}</td>`}<td><button class="ib btn-ghost" data-act="del" data-l="adelantos" data-k="${k}" aria-label="Quitar">×</button></td></tr>`).join('')}</tbody></table><button class="ib" data-act="add" data-l="adelantos">＋ Adelanto</button></div>`;
  h+=`</div>`;$('#v-mes').innerHTML=h;
}
const fmtIn=i=>{const v=i.importe!==undefined?i.importe:i.real;if(i.desglose&&i.desglose.length)return i.desglose.map((x,j)=>(j&&x>=0?'+':'')+nf.format(x).replace(/\./g,'')).join('');return v==null?'':String(v).replace('.',',')};
function getP(o,path){return path.split('.').reduce((a,k)=>a==null?a:a[k],o)}
function setField(path,raw){const ks=path.split('.'),f=ks.pop(),obj=getP(editing.m,ks.join('.'));if(!obj)return true;
  if(NUMF.has(f)){const v=parseNum(raw);if(Number.isNaN(v))return false;obj[f]=v;if(f==='real'||f==='importe'){const p=partsOf(raw);if(p)obj.desglose=p;else delete obj.desglose;delete obj.f_real}}
  else obj[f]=String(raw).slice(0,120);return true}
function readForm(){let ok=true;document.querySelectorAll('#v-mes input[data-p]').forEach(el=>{const good=setField(el.dataset.p,el.value);el.style.borderColor=good?'':'var(--bad)';if(!good)ok=false});return ok}
function addRow(l){readForm();const arr=getP(editing.m,l);if(!arr)return;
  const tpl={ingresos:{concepto:'',importe:0},bloqueado:{concepto:'',importe:0},adelantos:{concepto:'',Adelanto:0,'Devuelto principio mes':0,'Devuelto final mes':0,'Devuelto total':0,'Queda por pagar':0}}[l]||{concepto:'',previsto:0,real:0};
  arr.push(clone(tpl));vEdit()}
function delRow(l,k){readForm();const arr=getP(editing.m,l);if(arr)arr.splice(+k,1);vEdit()}
async function saveEdit(){if(!readForm()){toast('Revisa los importes marcados en rojo.');return}
  const m=editing.m,id=editing.id,sb=spentOf(id);m.updatedAt=Date.now();
  if(await write(()=>B.setMonthData(id,clone(m)),'Cambios guardados')){editing=null;render();afterSpend(id,sb)}}

/* ---------- Crear mes ---------- */
function newMonthFrom(v){const src=clone(srcOf(v.id)),ny=nextYM(v);const m={year:ny.year,month:ny.month,sheet:cap(MES[ny.month-1])+' '+ny.year,creado:Date.now()};
  m.ingresos=src.ingresos.map(i=>({concepto:i.concepto,importe:i.concepto==='Inicio Mes'?(v.d.tot!=null?r2(v.d.tot):0):i.concepto==='Extras'?0:i.importe}));
  m.bloques=src.bloques.map(b=>({titulo:b.titulo,tipo:b.tipo,items:b.items.map(i=>{const o={concepto:i.concepto,previsto:i.previsto??null,real:0};if(i.anual!=null)o.anual=i.anual;if(i.mes_pago)o.mes_pago=i.mes_pago;if(i.nota)o.nota=i.nota;return o}),total:null}));
  m.cuentas=src.cuentas.map(c=>({cuenta:c.cuenta,importe:c.cuenta==='Efectivo'?(v.d.ef??c.importe):c.importe}));
  m.bloqueado=clone(src.bloqueado);m.adelantos=src.adelantos.filter(a=>(v.d.adel[a.concepto.trim()]||{}).q!==0).map(a=>({concepto:a.concepto,Adelanto:a.Adelanto,'Devuelto principio mes':0,'Devuelto final mes':0}));
  m.resumen={ahorro_mes:src.resumen.ahorro_mes??0};if(src.prevision_ocio)m.prevision_ocio=clone(src.prevision_ocio);m.notas=[];return m}

/* ---------- Apuntar gasto ---------- */
function dlgApunte(b,c){const m=VM[cur];const blocks=m.bloques.map(x=>norm(x.titulo));b=b||store.get('cc-lastb')||'Gastos Necesarios';if(!blocks.includes(b))b=blocks[0];
  const items=bl=>((m.bloques.find(x=>norm(x.titulo)===bl)||{items:[]}).items).map(i=>i.concepto.trim());
  open(`<h2>Apuntar gasto · ${esc(mlab(m))}</h2><form id="fa"><label for="ab">Bloque</label><select id="ab">${blocks.map(x=>`<option${x===b?' selected':''}>${esc(x)}</option>`).join('')}</select>
    <label for="ac">Concepto</label><select id="ac"></select><label for="ai">Importe (€)</label><input id="ai" inputmode="decimal" autocomplete="off" placeholder="12,50 o 4,10+3,25" required>
    <label for="an">Nota (opcional)</label><input id="an" maxlength="80" placeholder="Súper, gasolinera…"><label for="af">Fecha</label><input id="af" type="date" value="${today()}">
    <p id="ae" class="small d-up" style="min-height:1.2em;margin:8px 0"></p><div class="bar" style="margin:0"><button class="btn-acc" type="submit">Guardar apunte</button><button type="button" data-act="cerrar">Cancelar</button></div></form>`);
  const fill=sel=>{$('#ac').innerHTML=items($('#ab').value).map(x=>`<option${x===sel?' selected':''}>${esc(x)}</option>`).join('')};fill(c);$('#ab').onchange=()=>fill();setTimeout(()=>{const x=$('#ai');if(x)x.focus()},30);
  $('#fa').onsubmit=async e=>{e.preventDefault();const raw=$('#ai').value,v=parseNum(raw);if(v==null||Number.isNaN(v)||v===0){$('#ae').textContent='Escribe un importe válido, por ejemplo 12,50.';return}
    const ps=partsOf(raw);const docs=(ps||[v]).map((x,j)=>({mes:m.id,bloque:$('#ab').value,concepto:$('#ac').value,importe:x,nota:$('#an').value.trim().slice(0,80),fecha:$('#af').value||today(),creado:Date.now()+j}));
    store.set('cc-lastb',$('#ab').value);const before=spentOf(m.id),tot=sum(docs.map(d=>d.importe)),nota=docs[0].nota;
    const ok=await write(async()=>{for(const d of docs)await B.addApunte(d)},docs.length>1?`${docs.length} apuntes guardados`:'Apunte guardado');
    if(ok){close();afterSpend(m.id,before,`Nuevo gasto: ${eur(tot)} en ${docs[0].bloque} › ${docs[0].concepto}${nota?' ('+nota+')':''}`)}}}

/* ---------- diálogos, avisos, escritura ---------- */
function open(html){$('#dlg').innerHTML=html;$('#ov').classList.add('on')}
function close(){const was=$('#ov').classList.contains('on');$('#ov').classList.remove('on');$('#dlg').innerHTML='';if(was)render()}
function ask(title,text,okLabel,fn){open(`<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="bar" style="margin:0"><button class="btn-acc" id="okb">${esc(okLabel)}</button><button data-act="cerrar">Cancelar</button></div>`);$('#okb').onclick=async()=>{close();await fn()}}
let tt;function toast(msg,undo){clearTimeout(tt);const t=$('#toast');t.innerHTML=`<span>${esc(msg)}</span>${undo?'<button id="undo">Deshacer</button>':''}`;t.classList.add('on');if(undo)$('#undo').onclick=()=>{t.classList.remove('on');undo()};tt=setTimeout(()=>t.classList.remove('on'),undo?7000:3500)}
async function write(fn,okMsg){if(!B||!canWrite){toast('No se puede guardar ahora: no hay sesión con permiso de escritura.');return false}
  try{await fn();if(okMsg)toast(okMsg);return true}catch(e){console.error(e);if(String(e&&e.code).includes('permission-denied')){canWrite=false;setSync('bad','Solo lectura: tu cuenta no tiene permiso')}toast(fbErr(e));return false}}

document.addEventListener('click',async e=>{const a=e.target.closest('[data-m]');if(a){cur=+a.dataset.m;store.set('cc-mes2',VM[cur].id)}
  const b=e.target.closest('[data-act]');if(!b)return;const act=b.dataset.act;
  if(act==='cerrar')return close();
  if(act==='apuntar')return dlgApunte(b.dataset.b,b.dataset.c);
  if(act==='editar')return startEdit();
  if(act==='cancelar'){editing=null;return vMes()}
  if(act==='guardar')return saveEdit();
  if(act==='add')return addRow(b.dataset.l);
  if(act==='del')return delRow(b.dataset.l,b.dataset.k);
  if(act==='nuevo'){const v=VM[cur],nm=newMonthFrom(v);return ask(`Crear ${mlab(nm).toLowerCase()}`,`Se copia la estructura y lo previsto de ${mlab(v).toLowerCase()}, con los gastos reales a cero. «Inicio Mes» será ${eur(nm.ingresos.find(i=>i.concepto==='Inicio Mes')?.importe)} y el efectivo, ${eur(v.d.ef)}.`,'Crear mes',async()=>{const id=mid(nm.year,nm.month);if(await write(()=>B.setMonth(id,{year:nm.year,month:nm.month,sheet:nm.sheet,base:null,data:nm,creado:Date.now()}),'Mes creado')){store.set('cc-mes2',id);build();cur=VM.findIndex(x=>x.id===id);render()}})}
  if(act==='restaurar'){const id=VM[cur].id,old=OVER[id];return ask('Volver a los datos del Excel',`Se descartan los cambios hechos a mano en ${mlab(VM[cur]).toLowerCase()}. Los apuntes sueltos se mantienen.`,'Descartar cambios',async()=>{if(await write(()=>B.setMonthData(id,null)))toast('Mes restaurado',()=>write(()=>B.setMonthData(id,clone(old)),'Cambios recuperados'))})}
  if(act==='borrarmes'){const id=VM[cur].id,old=OVER[id],n=APTS.filter(x=>x.mes===id).length;return ask('Borrar este mes',`Se borra ${mlab(VM[cur]).toLowerCase()}${n?` y sus ${n} apuntes`:''}.`,'Borrar mes',async()=>{const aps=APTS.filter(x=>x.mes===id);const full=clone(DOCS[id]);if(await write(async()=>{await B.deleteMonth(id);for(const x of aps)await B.deleteApunte(x.id)})){cur=Math.max(0,cur-1);toast('Mes borrado',()=>write(async()=>{await B.setMonth(id,full);for(const x of aps){const {id:i,...rest}=x;await B.setApunte(i,rest)}},'Mes recuperado'))}})}
  if(act==='delapt'){const x=APTS.find(a=>a.id===b.dataset.id);if(!x)return;const {id,...rest}=x;if(await write(()=>B.deleteApunte(id)))toast('Apunte borrado',()=>write(()=>B.setApunte(id,rest),'Apunte recuperado'))}
});
$('#ov').addEventListener('click',e=>{if(e.target.id==='ov')close()});
addEventListener('keydown',e=>{if(e.key==='Escape')close()});

/* ---------- Categorías ---------- */
let catSel=null;
function vCategorias(){
  const keys=[],seen=new Set();VM.forEach(m=>m.bloques.forEach(b=>b.items.forEach(i=>{const k=norm(b.titulo)+' › '+i.concepto.trim();if(!seen.has(k)){seen.add(k);keys.push(k)}})));
  keys.sort((a,b)=>a.localeCompare(b,'es'));
  if(!catSel||!seen.has(catSel))catSel=seen.has(store.get('cc-cat'))?store.get('cc-cat'):(keys.find(k=>k.endsWith('› Comida'))||keys[0]);
  const find=m=>{for(const b of m.bloques)for(const i of b.items)if(norm(b.titulo)+' › '+i.concepto.trim()===catSel)return i;return null};
  const vals=VM.map(find),reals=vals.map(i=>i?i.real??null:null),prev=vals.map(i=>i?i.previsto??null:null),have=reals.filter(v=>v!=null),s=sum(have);
  $('#v-categorias').innerHTML=`<div class="bar"><select id="csel" aria-label="Categoría" style="max-width:100%">${keys.map(k=>`<option${k===catSel?' selected':''}>${esc(k)}</option>`).join('')}</select></div>
  <h2>${esc(catSel)}</h2><p class="mute">Total ${eur(s)} en ${have.length} meses · media ${eur(have.length?s/have.length:null)} al mes. La línea gris es lo previsto.</p>
  <div class="card"><div class="fig" id="catfig"><svg></svg></div></div>
  <div class="card scroll" style="margin-top:16px"><table class="stack"><thead><tr><th>Mes</th><th class="n">Previsto</th><th class="n">Real</th><th>Apuntes</th></tr></thead><tbody>${VM.map((m,i)=>vals[i]?`<tr><td>${esc(mlab(m))}</td><td class="n">${eur(prev[i])}</td><td class="n">${eur(reals[i])}</td><td>${ticks((vals[i].desglose||[]).concat((vals[i].apuntes||[]).map(a=>a.importe)))||(vals[i].f_real&&m.src==='excel'?`<code class="small">${esc(vals[i].f_real)}</code>`:'')}</td></tr>`:'').join('')}</tbody></table></div>`;
  $('#csel').onchange=e=>{catSel=e.target.value;store.set('cc-cat',catSel);vCategorias()};
  chart($('#catfig'),{labels:VM.map(mshort),bars:reals,line:prev.some(v=>v!=null)?prev:null,lineLabel:'previsto',fmt:eur});
}

/* ---------- Cuentas y ahorro ---------- */
function vCuentas(){
  const names=[...new Set(VM.flatMap(m=>m.cuentas.map(c=>c.cuenta)))],ad=VM.filter(m=>m.adelantos.length),cs=[...new Set(ad.flatMap(m=>m.adelantos.map(a=>a.concepto.trim())))];
  $('#v-cuentas').innerHTML=`<h2>Cuenta ahorro, mes a mes</h2><div class="card"><div class="fig" id="ahfig"><svg></svg></div></div>
  <h2 style="margin-top:28px">Saldo de cada cuenta</h2><div class="card scroll" style="padding:0"><table style="font-size:13px"><thead><tr><th>Mes</th>${names.map(n=>`<th class="n">${esc(n)}</th>`).join('')}<th class="n">Ahorro del mes</th></tr></thead><tbody>${VM.map(m=>`<tr><td style="white-space:nowrap">${esc(mlab(m))}</td>${names.map(n=>`<td class="n">${acct(m,n)!=null?eur(acct(m,n)):''}</td>`).join('')}<td class="n">${eur(m.resumen.ahorro_mes)}</td></tr>`).join('')}</tbody></table></div>
  ${ad.length?`<h2 style="margin-top:28px">Adelantos: lo que queda por devolver</h2><div class="card scroll" style="padding:0"><table style="font-size:13px"><thead><tr><th>Mes</th>${cs.map(c=>`<th class="n">${esc(c)}</th>`).join('')}<th class="n">Total</th></tr></thead><tbody>${ad.map(m=>`<tr><td style="white-space:nowrap">${esc(mlab(m))}</td>${cs.map(c=>{const a=m.adelantos.find(a=>a.concepto.trim()===c);return `<td class="n">${a?eur(a['Queda por pagar']):''}</td>`}).join('')}<td class="n">${eur((m.resumen.adelantos_total||{})['Queda por pagar'])}</td></tr>`).join('')}</tbody></table></div>`:''}
  <h2 style="margin-top:28px">Hoja «Cuentas Totales» del Excel</h2><div class="grid">${D.cuentas_totales.map(y=>`<div class="card"><h3><span>${y.year}</span><span class="small mute">Ahorrado año ${eur(y.ahorrado_ano)}</span></h3><table><thead><tr><th>Mes</th><th class="n">Gastado</th><th class="n">Ahorrado</th></tr></thead><tbody>${y.meses.map(r=>`<tr><td>${esc(r.mes)}</td><td class="n">${eur(r.gastado)}</td><td class="n">${eur(r.ahorrado)}</td></tr>`).join('')}</tbody></table></div>`).join('')}</div>`;
  chart($('#ahfig'),{labels:VM.map(mshort),bars:VM.map(m=>acct(m,'Cuenta ahorro')),fmt:eur});
}

/* ---------- Luz ---------- */
function vLuz(){
  let h=`<h2>Recibos de la luz</h2><div class="card"><div class="fig" id="luzfig"><svg></svg></div><p class="small mute" style="margin:4px 0 0">Importe de cada recibo, por orden. La línea gris son los kWh de cada recibo divididos entre 5, cuando constan.</p></div><div class="grid" style="margin-top:16px">`;const all=[];
  for(const b of [...D.luz].sort((a,b)=>a.year-b.year)){const hs=b.headers.filter(Boolean);
    h+=`<div class="card"><h3>${b.year}</h3><div class="scroll"><table class="stack"><thead><tr>${hs.map(x=>`<th${x==='Importe'||x==='Kws'?' class="n"':''}>${esc(x)}</th>`).join('')}</tr></thead><tbody>${b.rows.map(r=>`<tr>${hs.map(x=>{const v=r[x];return `<td${x==='Importe'||x==='Kws'?' class="n"':''}>${x==='Importe'?eur(v):typeof v==='boolean'?(v?'Sí':'No'):esc(typeof v==='number'?nf.format(v):v)}</td>`}).join('')}</tr>`).join('')}</tbody></table></div></div>`;
    b.rows.forEach(r=>{if(r.Importe!=null){const mm=String(r['Mes Pagado']);all.push({l:(/^\d{4}-/.test(mm)?cap(MES[+mm.slice(5,7)-1].slice(0,3))+' '+mm.slice(2,4):cap(mm.toLowerCase().slice(0,3))+' '+String(b.year).slice(2)),v:r.Importe,k:r.Kws??null})}})}
  $('#v-luz').innerHTML=h+'</div>';
  chart($('#luzfig'),{labels:all.map(a=>a.l),bars:all.map(a=>a.v),line:all.some(a=>a.k)?all.map(a=>a.k==null?null:a.k/5):null,lineLabel:'kWh ÷ 5',fmt:eur});
}

/* ---------- Hojas originales ---------- */
let shSel=null;
function colL(n){let s='';while(n>0){const r=(n-1)%26;s=String.fromCharCode(65+r)+s;n=(n-r-1)/26}return s}
const fmtCell=v=>typeof v==='number'?nf.format(v):typeof v==='boolean'?(v?'VERDADERO':'FALSO'):v;
function vHojas(){
  if(HOJAS===null){HOJAS='cargando';B.loadHojas().then(h=>{HOJAS=h;if(location.hash==='#hojas')vHojas()}).catch(e=>{HOJAS=null;$('#v-hojas').innerHTML=`<div class="card">${esc(fbErr(e))}</div>`})}
  if(HOJAS==='cargando'){$('#v-hojas').innerHTML='<p class="mute">Cargando las hojas del último Excel importado…</p>';return}
  if(!HOJAS.order.length){$('#v-hojas').innerHTML='<div class="card"><h3>Aún no hay hojas</h3><p class="mute">Aquí verás el último Excel que importes, celda a celda. <a href="#importar">Importar Excel</a></p></div>';return}
  const R=HOJAS.raw,names=HOJAS.order;if(!R[shSel])shSel=R[store.get('cc-sh')]?store.get('cc-sh'):(VM[cur]&&R[VM[cur].sheet]?VM[cur].sheet:names[0]);
  const sh=R[shSel];let lc=0,lr=0;for(const k in sh.cells){const m=k.match(/^([A-Z]+)(\d+)$/);let c=0;for(const ch of m[1])c=c*26+ch.charCodeAt(0)-64;lc=Math.max(lc,c);lr=Math.max(lr,+m[2])}
  let g=`<table class="sheet"><thead><tr><th></th>${Array.from({length:lc},(_,i)=>`<th>${colL(i+1)}</th>`).join('')}</tr></thead><tbody>`;
  for(let r=1;r<=lr;r++){g+=`<tr><th>${r}</th>`;for(let c=1;c<=lc;c++){const a=colL(c)+r,x=sh.cells[a];g+=x?`<td data-a="${a}" class="${x.f?'f':''}${typeof x.v==='number'?' n':''}" title="${esc(x.f||fmtCell(x.v))}">${esc(fmtCell(x.v))}</td>`:'<td></td>'}g+='</tr>'}
  g+='</tbody></table>';const n=Object.keys(sh.cells).length,nfo=Object.values(sh.cells).filter(x=>x.f).length;
  $('#v-hojas').innerHTML=`<div class="bar"><select id="ssel" aria-label="Hoja">${names.map(s=>`<option${s===shSel?' selected':''}>${esc(s)}</option>`).join('')}</select><input id="q" type="search" placeholder="Buscar en todas las hojas…" aria-label="Buscar" style="flex:1;min-width:200px"></div>
  <div id="hits"></div><p class="mute small">El último Excel importado, tal como llegó (sin los cambios hechos en la aplicación). ${n} celdas con datos, ${nfo} con fórmula (esquina naranja). Toca una celda para ver su fórmula.</p>
  <div class="cellbar" id="cb">Selecciona una celda.</div><div class="card scroll" style="padding:0;max-height:70vh;overflow:auto">${g}</div>`;
  $('#ssel').onchange=e=>{shSel=e.target.value;store.set('cc-sh',shSel);vHojas()};
  $('#v-hojas .sheet').onclick=e=>{const td=e.target.closest('td[data-a]');if(!td)return;document.querySelectorAll('.sheet td.sel').forEach(t=>t.classList.remove('sel'));td.classList.add('sel');const x=sh.cells[td.dataset.a];
    $('#cb').innerHTML=`<b>${esc(td.dataset.a)}</b> · valor: ${esc(fmtCell(x.v))}${x.f?` · fórmula: <code>${esc(x.f)}</code>`:''}`};
  $('#q').oninput=e=>{const q=e.target.value.trim().toLowerCase();if(q.length<2){$('#hits').innerHTML='';return}const out=[];
    for(const s of names)for(const [a,x] of Object.entries(R[s].cells)){const t=String(fmtCell(x.v)).toLowerCase();if(t.includes(q)||(x.f||'').toLowerCase().includes(q))out.push([s,a,x])}
    $('#hits').innerHTML=`<div class="card hits" style="margin-bottom:12px"><p class="small mute" style="margin:0 0 6px">${out.length} resultados${out.length>300?' (se muestran 300)':''}</p><table><tbody>${out.slice(0,300).map(([s,a,x])=>`<tr><td><a href="#hojas" data-s="${esc(s)}" data-c="${esc(a)}">${esc(s)} · ${esc(a)}</a></td><td>${esc(fmtCell(x.v))}</td></tr>`).join('')}</tbody></table></div>`};
  $('#hits').onclick=e=>{const l=e.target.closest('a[data-s]');if(!l)return;e.preventDefault();shSel=l.dataset.s;const c=l.dataset.c,q=$('#q').value;vHojas();$('#q').value=q;$('#q').dispatchEvent(new Event('input'));const td=document.querySelector(`td[data-a="${c}"]`);if(td){td.click();td.scrollIntoView({block:'center',inline:'center'})}};
}

/* ---------- Importar Excel: detectar cambios y aplicarlos ---------- */
const pl=(n,a,b)=>n+' '+(n===1?a:b);
const fv=v=>v==null?'—':typeof v==='number'?nf.format(v):String(v);
function flat(m){const o={};if(!m)return o;
  (m.ingresos||[]).forEach(i=>o['Ingresos › '+i.concepto.trim()]=i.importe??null);
  (m.bloques||[]).forEach(b=>{const t=norm(b.titulo);(b.items||[]).forEach(i=>{const c=t+' › '+i.concepto.trim();
    if(b.tipo==='simple')o[c]=i.real??null;else{if(i.previsto!=null)o[c+' (previsto)']=i.previsto;o[c+' (real)']=i.real??null;if(i.anual!=null)o[c+' (anual)']=i.anual}})});
  (m.cuentas||[]).forEach(c=>o['Cuentas › '+c.cuenta]=c.importe??null);
  (m.bloqueado||[]).forEach(c=>o['Bloqueado › '+c.concepto.trim()]=c.importe??null);
  (m.adelantos||[]).forEach(a=>['Adelanto','Devuelto principio mes','Devuelto final mes'].forEach(k=>o['Adelantos › '+a.concepto.trim()+' ('+k.toLowerCase()+')']=a[k]??null));
  if(m.prevision_ocio)(m.prevision_ocio.items||[]).forEach(i=>o['Previsión ocio › '+i.concepto]=i.importe??i.texto??null);
  o['Ahorro del mes']=(m.resumen||{}).ahorro_mes??null;return o}
function diff(a,b){const A=flat(a),Bf=flat(b),out=[];for(const k of new Set([...Object.keys(A),...Object.keys(Bf)])){const x=A[k],y=Bf[k];
  const same=(x==null&&y==null)||(typeof x==='number'&&typeof y==='number'?Math.abs(x-y)<0.005:x===y);if(!same)out.push({k,a:k in A?x:undefined,b:k in Bf?y:undefined})}return out}
async function readExcel(file){
  if(!file)return;if(!/\.(xlsx|xlsm|xls)$/i.test(file.name)){toast('Ese archivo no es un Excel (.xlsx).');return}
  if(!window.XLSX||!window.CCParse){toast('No se ha podido cargar el lector de Excel. Revisa la conexión y recarga.');return}
  toast('Leyendo «'+file.name+'»…');
  let P;try{const buf=await file.arrayBuffer();const wb=XLSX.read(new Uint8Array(buf),{type:'array',cellFormula:true,cellDates:true});P=CCParse.parseWorkbook(XLSX,wb)}
  catch(e){console.error(e);toast('No he podido leer ese Excel.');return}
  if(!P.months.length){toast('No encuentro hojas de meses («Enero 2026», «Mayo 2025»…) en este archivo.');return}
  const rows=P.months.map(m=>{const id=mid(m.year,m.month);m.id=id;const doc=DOCS[id],old=BASE[id],over=OVER[id],nApt=APTS.filter(a=>a.mes===id).length;
    let st,ch=[];if(!doc)st='nuevo';else if(!old){st='app';ch=diff(over,m)}else{ch=diff(old,m);st=ch.length?'cambios':'igual'}
    return {id,m,st,ch,over:!!over,nApt,apply:st!=='igual',dropApt:false,oldTot:old?old.resumen['Real + Gastos Extras']:null}});
  const ex={cuentas_totales:P.cuentas_totales,luz:P.luz};
  const exCh=JSON.stringify(ex)!==JSON.stringify({cuentas_totales:D.cuentas_totales,luz:D.luz});
  const inExcel=new Set(rows.map(r=>r.id)),onlyApp=VM.filter(v=>!inExcel.has(v.id));
  IMP={name:file.name,P,rows,ex,exCh,applyEx:exCh,onlyApp};
  if(location.hash!=='#importar')location.hash='importar';else vImportar();
}
function vImportar(){
  if(!IMP){$('#v-importar').innerHTML=`<h2>Importar el Excel</h2>
    <p class="mute">Elige o arrastra tu «Cuentas Casa.xlsx». La aplicación lo compara con lo guardado, te enseña mes a mes qué ha cambiado (meses nuevos, importes modificados, conceptos añadidos o quitados) y solo aplica lo que confirmes.</p>
    <label class="drop" id="drop" for="file"><b>Arrastra aquí el Excel</b><br><span class="mute small">o toca para elegirlo · .xlsx</span></label><input id="file" type="file" accept=".xlsx,.xlsm,.xls" hidden>
    ${B&&B.demo?`<div class="card" style="margin-top:20px"><h3>Prueba la importación</h3><p class="mute small">Descarga el Excel de ejemplo, cambia algún importe o añade una hoja nueva copiando la última (por ejemplo «Enero 2027») y vuelve a importarlo: la app te enseñará exactamente qué ha cambiado.</p><a href="ejemplo/cuentas-ejemplo.xlsx" download><button type="button">Descargar Excel de ejemplo</button></a></div>`:''}
    <div class="card" style="margin-top:20px"><h3>Copia de seguridad</h3><p class="mute small">Descarga todo lo guardado (meses, ediciones y apuntes) en un archivo JSON.</p><button data-act="backup"${VM.length?'':' disabled'}>Descargar copia</button></div>`;
    $('#file').onchange=e=>readExcel(e.target.files[0]);return}
  const R=IMP.rows,cnt=k=>R.filter(r=>r.st===k).length;
  const badge={nuevo:'<span class="st new">nuevo</span>',cambios:'<span class="st chg">con cambios</span>',app:'<span class="st chg">ya creado en la app</span>',igual:'<span class="st">sin cambios</span>'};
  const line=c=>`<li><b>${esc(c.k)}</b>: ${c.a===undefined?'nuevo → '+esc(fv(c.b)):c.b===undefined?esc(fv(c.a))+' → quitado':esc(fv(c.a))+' → '+esc(fv(c.b))}</li>`;
  const rowH=(r,i)=>`<div class="imp-row"><label><input type="checkbox" data-imp="${i}"${r.apply?' checked':''}${r.st==='igual'?' disabled':''}><span><b>${esc(mlab(r.m))}</b>${badge[r.st]}
      <span class="small mute"> · gastado ${r.oldTot!=null&&r.st==='cambios'?esc(eur(r.oldTot))+' → ':''}${esc(eur(r.m.resumen['Real + Gastos Extras']))}</span></span></label>
    ${r.ch.length?`<details class="chg"${r.ch.length<=6?' open':''}><summary class="mute">${pl(r.ch.length,'cambio','cambios')}</summary><ul>${r.ch.slice(0,60).map(line).join('')}${r.ch.length>60?`<li class="mute">y ${r.ch.length-60} más</li>`:''}</ul></details>`:''}
    ${r.st!=='nuevo'&&(r.over||r.nApt)&&r.st!=='igual'?`<p class="chg d-up">${r.over?'Este mes tiene ediciones hechas en la app: si aplicas el Excel, se sustituyen. ':''}${r.nApt?`Tiene ${r.nApt} apuntes de la app.`:''}</p>`:''}
    ${r.nApt&&r.st!=='igual'?`<label class="chg"><input type="checkbox" data-dapt="${i}"${r.dropApt?' checked':''}> Borrar también sus ${r.nApt} apuntes (márcalo si ya los pasaste al Excel, para no contarlos dos veces)</label>`:''}</div>`;
  const order=['nuevo','cambios','app','igual'];const idx=R.map((r,i)=>i).sort((a,b)=>order.indexOf(R[a].st)-order.indexOf(R[b].st)||R[a].id.localeCompare(R[b].id));
  const nApply=R.filter(r=>r.apply).length;
  $('#v-importar').innerHTML=`<div class="bar"><h2 style="margin:0">«${esc(IMP.name)}»</h2></div>
    <p>${R.length} meses en el Excel: <b>${pl(cnt('nuevo'),'nuevo','nuevos')}</b>, <b>${cnt('cambios')} con cambios</b>${cnt('app')?`, ${cnt('app')} que ya habíais creado en la app`:''} y ${cnt('igual')} sin cambios.${IMP.onlyApp.length?` En la app hay ${IMP.onlyApp.length} meses que no están en el Excel (${esc(IMP.onlyApp.map(v=>mlab(v).toLowerCase()).join(', '))}); no se tocan.`:''}</p>
    <div class="bar"><button class="btn-acc" data-act="aplicar"${nApply||IMP.applyEx?'':' disabled'}>Aplicar ${nApply} meses${IMP.applyEx?' y hojas de resumen':''}</button><button data-act="impcancel">Cancelar</button></div>
    ${IMP.exCh?`<div class="card" style="margin-bottom:12px"><label style="display:flex;gap:10px"><input type="checkbox" data-ex${IMP.applyEx?' checked':''} style="width:20px;height:20px;min-height:0;accent-color:var(--acc)"> Actualizar también «Cuentas Totales» y «Luz»</label></div>`:''}
    <div class="card">${idx.map(i=>rowH(R[i],i)).join('')}</div>`;
}
async function applyImport(){
  const I=IMP,now=Date.now(),months=[],del=[];
  for(const r of I.rows){if(!r.apply)continue;months.push([r.id,{year:r.m.year,month:r.m.month,sheet:r.m.sheet,base:clone(r.m),data:null,importado:now}]);if(r.dropApt)APTS.filter(a=>a.mes===r.id).forEach(a=>del.push(a.id))}
  const extra=I.applyEx?Object.assign(clone(I.ex),{importado:now}):null;
  const hojas={order:I.P.sheet_order,raw:I.P.raw};
  toast('Guardando…');
  if(await write(()=>B.applyImport({months,extra,hojas,deleteApuntes:del}),`Importado: ${months.length} meses actualizados`)){IMP=null;HOJAS=null;location.hash='resumen'}
}
function backup(){const data={app:'Cuentas Casa',exportado:new Date().toISOString(),meses:DOCS,apuntes:APTS,extra:D};
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,1)],{type:'application/json'}));a.download='cuentas-casa-copia-'+today()+'.json';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)}
document.addEventListener('change',e=>{const t=e.target;if(!IMP)return;
  if(t.dataset.imp!==undefined){IMP.rows[+t.dataset.imp].apply=t.checked;vImportar()}
  else if(t.dataset.dapt!==undefined){IMP.rows[+t.dataset.dapt].dropApt=t.checked}
  else if(t.hasAttribute('data-ex')){IMP.applyEx=t.checked;vImportar()}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act;
  if(a==='aplicar')applyImport();if(a==='impcancel'){IMP=null;vImportar()}if(a==='backup')backup()});
addEventListener('dragover',e=>{if($('#app').hidden)return;e.preventDefault();const d=$('#drop');if(d)d.classList.add('on')});
addEventListener('dragleave',()=>{const d=$('#drop');if(d)d.classList.remove('on')});
addEventListener('drop',e=>{if($('#app').hidden)return;e.preventDefault();const f=e.dataTransfer&&e.dataTransfer.files[0];if(f)readExcel(f)});

/* ---------- Avisos por Telegram ---------- */
let TG=null,TGD=null,tgDirty=false;
const tgCfg=()=>Object.assign({token:'',chats:[],umbral:200,activo:false,avisoIngresos:true,avisoPrevisto:true},TG||{});
const tgView=()=>Object.assign(tgCfg(),TGD||{});
async function tgSend(token,chat,text){
  const r=await fetch('https://api.telegram.org/bot'+encodeURIComponent(token)+'/sendMessage',{method:'POST',body:new URLSearchParams({chat_id:String(chat),text})});
  let j=null;try{j=await r.json()}catch(e){}if(!r.ok||(j&&j.ok===false))throw new Error((j&&j.description)||('HTTP '+r.status));return true}
const spentOf=id=>{const v=VM.find(x=>x.id===id);return v?spent(v)||0:0};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
/* Se llama después de cada cambio que puede subir el gasto (apunte nuevo o editado, importe editado).
   Si el gasto del mes ha subido y está por encima de lo previsto o cerca/por encima de los ingresos, avisa. */
async function afterSpend(id,before,what){
  const c=tgCfg();if(!c.activo||!c.token||!c.chats.length)return;
  await sleep(400);build();
  const m=VM.find(x=>x.id===id);if(!m)return;const g=spent(m),i=inc(m),prev=m.resumen.Previsto;
  if(g==null||!(g>before+0.004))return;
  const um=+c.umbral||200,margin=r2((i||0)-g),lines=[];
  if(c.avisoPrevisto!==false&&prev>0&&g>prev)lines.push(`🟠 Por encima de lo previsto (${eur(prev)}) en ${eur(g-prev)}`);
  if(c.avisoIngresos!==false&&i!=null){if(margin<=0)lines.push(`🔴 Supera los ingresos (${eur(i)}) en ${eur(-margin)}`);else if(margin<=um)lines.push(`⚠️ Quedan ${eur(margin)} hasta los ingresos (${eur(i)})`)}
  if(!lines.length)return;
  const txt=`🧾 Cuentas Casa · ${mlab(m)}\n${what||'Gasto añadido: +'+eur(g-before)}\n\nGastado este mes: ${eur(g)}\n${lines.join('\n')}`;
  const res=await Promise.allSettled(c.chats.map(ch=>tgSend(c.token,ch.id,txt)));
  if(res.some(x=>x.status==='rejected'))toast('No se pudo enviar el aviso de Telegram: revisa la pestaña Avisos.');else toast('Aviso enviado por Telegram')}
function vAvisos(){
  const c=tgView(),m=VM[VM.length-1];let estado='';
  if(m){const g=spent(m),i=inc(m),pv=m.resumen.Previsto,mg=r2((i||0)-(g||0));estado=`<p>${esc(mlab(m))}: gastado <b>${esc(eur(g))}</b>. Ingresos <b>${esc(eur(i))}</b> (margen <b class="${mg<=(+c.umbral||200)?'d-up':'d-dn'}">${esc(eur(mg))}</b>). Previsto <b>${esc(eur(pv))}</b> (${g>pv?`<b class="d-up">pasado en ${esc(eur(g-pv))}</b>`:`<b class="d-dn">quedan ${esc(eur((pv||0)-(g||0)))}</b>`}).</p>`}
  $('#v-avisos').innerHTML=`<h2>Avisos por Telegram</h2>${estado}
  <div class="grid">
  <div class="card"><h3>Configuración</h3>
    <label class="small mute" for="tg-on" style="display:flex;gap:10px;align-items:center;margin-bottom:12px"><input id="tg-on" type="checkbox"${c.activo?' checked':''} style="width:20px;height:20px;min-height:0;accent-color:var(--acc)"> Avisos activados</label>
    <p class="small mute" style="margin:0 0 6px">Avisar cuando…</p>
    <label for="tg-ai" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:8px"><input id="tg-ai" type="checkbox"${c.avisoIngresos!==false?' checked':''} style="width:20px;height:20px;min-height:0;accent-color:var(--acc)"> el margen con los ingresos baje a <input id="tg-um" inputmode="decimal" value="${esc(String(c.umbral).replace('.',','))}" style="width:90px" aria-label="Margen en euros"> € o menos (y si se superan)</label>
    <label for="tg-ap" style="display:flex;gap:10px;align-items:center;margin-bottom:14px"><input id="tg-ap" type="checkbox"${c.avisoPrevisto!==false?' checked':''} style="width:20px;height:20px;min-height:0;accent-color:var(--acc)"> el gastado supere lo previsto del mes</label>
    <label class="small mute" for="tg-tk">Token del bot</label>
    <input id="tg-tk" type="password" autocomplete="off" value="${esc(c.token)}" placeholder="123456789:ABC…" style="width:100%;margin:4px 0 12px">
    <p class="small mute" style="margin:0 0 4px">Chats que reciben los avisos</p>
    <div id="tg-chats">${c.chats.length?c.chats.map((ch,k)=>`<div class="apt"><span>${esc(ch.nombre||'Chat')} <span class="mute">· ${esc(ch.id)}</span></span><button class="ib btn-ghost" data-tg="del" data-k="${k}" aria-label="Quitar chat">×</button></div>`).join(''):'<p class="small mute">Ninguno todavía.</p>'}</div>
    <div class="bar" style="margin:12px 0 0"><button data-tg="buscar">Buscar chats</button><button class="btn-acc" data-tg="guardar"${W_()}>Guardar</button><button data-tg="prueba">Enviar prueba</button></div>
    <p id="tg-msg" class="small" style="min-height:1.3em;margin:8px 0 0"></p></div>
  <div class="card"><h3>Cómo crear el bot</h3><ol style="margin:0;padding-left:20px">
    <li>En Telegram, abre <b>@BotFather</b>, escribe <code>/newbot</code> y elige un nombre. Te dará un <b>token</b>.</li>
    <li>Pega el token aquí y pulsa <b>Guardar</b>.</li>
    <li>Abre tu bot en Telegram y pulsa <b>Iniciar</b> (o escribe <code>/start</code>). Que lo haga también quien quiera recibir los avisos.</li>
    <li>Pulsa <b>Buscar chats</b>, luego <b>Guardar</b> y <b>Enviar prueba</b>.</li></ol>
    <p class="small mute">Cada vez que alguien añade un gasto (o sube un importe) se revisa ese mes: si está por encima de lo previsto, a ${esc(eur0(+c.umbral||200))} o menos de los ingresos o por encima de ellos, llega un mensaje con el gasto añadido y cómo queda el mes. Si todo está en orden, no se envía nada.</p></div>
  </div>`;
  ['tg-on','tg-ai','tg-ap','tg-um','tg-tk'].forEach(id=>$('#'+id).addEventListener(/^tg-(on|ai|ap)$/.test(id)?'change':'input',()=>{tgDirty=true;TGD=tgForm()}));
}
function tgForm(){const c=tgView();const um=parseNum($('#tg-um').value);return {token:$('#tg-tk').value.trim(),umbral:Number.isNaN(um)||um==null?200:Math.abs(um),activo:$('#tg-on').checked,avisoIngresos:$('#tg-ai').checked,avisoPrevisto:$('#tg-ap').checked,chats:c.chats.slice()}}
const tgMsg=(t,bad)=>{const p=$('#tg-msg');if(p){p.textContent=t;p.className='small '+(bad?'d-up':'d-dn')}};
document.addEventListener('click',async e=>{const b=e.target.closest('[data-tg]');if(!b)return;const a=b.dataset.tg;
  if(a==='del'){const f=tgForm();f.chats=f.chats.filter((_,k)=>k!==+b.dataset.k);TGD=f;tgDirty=true;vAvisos();tgMsg('Pulsa Guardar para confirmar.');return}
  if(a==='buscar'){const tk=$('#tg-tk').value.trim();if(!tk){tgMsg('Pega primero el token del bot.',true);return}tgMsg('Buscando…');
    try{const r=await fetch('https://api.telegram.org/bot'+encodeURIComponent(tk)+'/getUpdates');const j=await r.json();if(!j.ok)throw new Error(j.description||'error');
      const f=tgForm(),have=new Set(f.chats.map(c=>String(c.id)));let n=0;
      for(const u of j.result||[]){const ch=(u.message||u.edited_message||u.my_chat_member||{}).chat;if(!ch||have.has(String(ch.id)))continue;have.add(String(ch.id));f.chats.push({id:String(ch.id),nombre:String(ch.title||[ch.first_name,ch.last_name].filter(Boolean).join(' ')||ch.username||'Chat').slice(0,60)});n++}
      TGD=f;tgDirty=true;vAvisos();
      tgMsg(n?`${pl(n,'chat nuevo','chats nuevos')}. Pulsa Guardar.`:'No hay chats nuevos. Abre el bot en Telegram, pulsa Iniciar y vuelve a buscar.',!n)}
    catch(er){tgMsg('No se pudo consultar Telegram: '+er.message+'. Revisa el token.',true)}return}
  if(a==='guardar'){const f=tgForm();if(f.activo&&(!f.token||!f.chats.length)){tgMsg('Para activar los avisos hacen falta el token y al menos un chat.',true);return}
    if(await write(()=>B.saveTelegram(f),'Avisos guardados')){TG=f;TGD=null;tgDirty=false;vAvisos();tgMsg('Guardado.')}return}
  if(a==='prueba'){const f=tgForm();if(!f.token||!f.chats.length){tgMsg('Hacen falta el token y al menos un chat.',true);return}
    const r=await Promise.allSettled(f.chats.map(c=>tgSend(f.token,c.id,'✅ Cuentas Casa: los avisos funcionan. Te escribiré cuando el gasto del mes se acerque a los ingresos.')));
    const bad=r.filter(x=>x.status==='rejected');tgMsg(bad.length?'Falló el envío: '+bad[0].reason.message:'Mensaje de prueba enviado.',!!bad.length)}
});

/* ---------- navegación ---------- */
const V={resumen:vResumen,mes:vMes,categorias:vCategorias,cuentas:vCuentas,luz:vLuz,importar:vImportar,avisos:vAvisos,hojas:vHojas};
const NEED=new Set(['resumen','mes','categorias','cuentas','luz']);
function render(){if(editing&&document.querySelector('#v-mes input[data-p]'))readForm();
  const v=V[location.hash.slice(1)]?location.hash.slice(1):'resumen';
  document.querySelectorAll('.view').forEach(s=>s.classList.toggle('on',s.id==='v-'+v));
  document.querySelectorAll('#tabs a').forEach(a=>a.getAttribute('href')==='#'+v?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  $('#mainband').hidden=!VM.length;
  if(!VM.length){$('#headline').textContent=loaded?'Importa tu Excel para empezar':'Cargando las cuentas…';$('#sub').textContent=loaded?'Todavía no hay datos guardados en tu Firebase.':'';$('#kpis').innerHTML='';
    if(NEED.has(v)){$('#v-'+v).innerHTML=loaded?`<div class="card"><h3>Aún no hay datos</h3><p class="mute">Importa «Cuentas Casa.xlsx» para cargar todos los meses. Luego podréis apuntar gastos, editar y crear meses nuevos desde aquí.</p><a href="#importar"><button class="btn-acc">Importar Excel</button></a></div>`:'<p class="mute">Cargando…</p>';return}
    return V[v]()}
  header();if(!(v==='avisos'&&tgDirty))V[v]();drawMain()}
addEventListener('hashchange',render);
function setSync(c,t){const s=$('#sync');s.className='pill '+c;s.textContent=t}
function refresh(){const id=VM[cur]&&VM[cur].id;build();const i=VM.findIndex(x=>x.id===id);
  if(i>=0)cur=i;else{const s=store.get('cc-mes2'),j=VM.findIndex(x=>x.id===s);cur=j>=0?j:Math.max(0,VM.length-1)}
  if($('#ov').classList.contains('on'))return;if(location.hash==='#importar'&&IMP)return;if(inl)return;render()}
function normMonth(x){if(!x||!Array.isArray(x.bloques)||!Array.isArray(x.ingresos)||!+x.year||!+x.month)return null;const m=clone(x);m.year=+m.year;m.month=+m.month;m.sheet=String(m.sheet||'');
  for(const k of ['cuentas','bloqueado','adelantos'])if(!Array.isArray(m[k]))m[k]=[];if(!m.resumen||typeof m.resumen!=='object')m.resumen={};m.bloques=m.bloques.filter(b=>b&&Array.isArray(b.items));
  m.bloques.forEach(b=>b.items.forEach(i=>{if(typeof i.concepto!=='string')i.concepto=String(i.concepto??'')}));m.ingresos.forEach(i=>{i.concepto=String(i.concepto??'')});return m}

/* ---------- arranque con Firebase ---------- */
let loaded=false;
function start(b){if(B)return;B=b;
  if(B.demo){$('#demo').hidden=false;$('#btn-demo-reset').onclick=()=>ask('Restablecer la demo','Se borran los cambios que hayas hecho y se vuelven a cargar los datos ficticios de ejemplo.','Restablecer',()=>B.reset());$('#btn-out').hidden=true;setPriv(false)}
  $('#fl').onsubmit=async e=>{e.preventDefault();$('#login-err').textContent='';$('#btn-login').disabled=true;
    try{await B.signIn($('#le').value.trim(),$('#lp').value);$('#lp').value=''}catch(er){console.error(er);loginErr(er&&er.code||'error')}finally{$('#btn-login').disabled=false}};
  $('#btn-reset').onclick=async()=>{const em=$('#le').value.trim();if(!em){$('#login-err').textContent='Escribe tu correo arriba y vuelve a pulsar.';$('#le').focus();return}
    try{await B.resetPassword(em)}catch(er){console.error(er)}$('#login-err').textContent='Si ese correo tiene cuenta, te llegará un email para cambiar la contraseña (mira también en spam).'};
  $('#btn-out').onclick=()=>B.signOut();
  $('#btn-priv').onclick=()=>{setPriv(!PRIV);render()};
  let unsub=null;
  B.onAuth(u=>{if(unsub){unsub();unsub=null}
    if(!u){$('#login').hidden=false;$('#app').hidden=true;BASE={};OVER={};DOCS={};APTS=[];loaded=false;build();return}
    $('#login').hidden=true;$('#app').hidden=false;$('#who').textContent=u.email||'';canWrite=true;setSync('','Conectando…');
    const got={m:false,a:false,e:false};const to=setTimeout(()=>setSync('bad','Firebase no responde todavía…'),10000);
    const ready=()=>{if(got.m&&got.a&&got.e){clearTimeout(to);loaded=true;setSync(canWrite?'ok':'bad',canWrite?'Guardado en Firebase':'Solo lectura');refresh()}};
    unsub=B.listen({
      months:(docs,fromCache)=>{DOCS=docs;BASE={};OVER={};for(const [id,d] of Object.entries(docs)){const bm=normMonth(d.base),om=normMonth(d.data);if(bm)BASE[id]=bm;if(om)OVER[id]=om}if(!fromCache)got.m=true;ready();refresh()},
      apuntes:(list,fromCache)=>{APTS=list.map(x=>({id:String(x.id),mes:String(x.mes||''),bloque:String(x.bloque||''),concepto:String(x.concepto||''),importe:Number(x.importe)||0,nota:String(x.nota||''),fecha:String(x.fecha||''),creado:+x.creado||0})).sort((a,b)=>a.creado-b.creado);if(!fromCache)got.a=true;ready();refresh()},
      config:x=>{TG=x;if(location.hash==='#avisos'&&!tgDirty&&!$('#ov').classList.contains('on'))vAvisos()},
      extra:(x,fromCache)=>{D={cuentas_totales:Array.isArray(x&&x.cuentas_totales)?x.cuentas_totales:[],luz:Array.isArray(x&&x.luz)?x.luz:[]};if(!fromCache)got.e=true;ready();refresh()},
      error:e=>{clearTimeout(to);console.error(e);const pd=String(e&&e.code).includes('permission-denied');canWrite=!pd&&canWrite;
        setSync('bad',pd?'Sin permiso':'Error de Firebase');if(pd){$('#headline').textContent='Esta cuenta no tiene permiso';$('#sub').textContent=`Añade ${u.email} a la lista de correos de firestore.rules y vuelve a desplegar las reglas.`}}});
    render()});
}
const LOGIN_MSG={'auth/invalid-credential':'Correo o contraseña incorrectos.','auth/wrong-password':'Correo o contraseña incorrectos.','auth/user-not-found':'Correo o contraseña incorrectos.','auth/invalid-email':'Ese correo no es válido.','auth/user-disabled':'Esta cuenta está desactivada.','auth/too-many-requests':'Demasiados intentos. Espera unos minutos o cambia la contraseña.','auth/network-request-failed':'Sin conexión a internet.','auth/operation-not-allowed':'Falta activar «Correo electrónico/contraseña» en Authentication → Método de acceso.','auth/configuration-not-found':'Falta activar Authentication en la consola de Firebase.','auth/invalid-api-key':'La apiKey de firebase-config.js no es correcta.'};
const loginErr=c=>{$('#login-err').textContent=LOGIN_MSG[c]||'No se pudo entrar ('+c+').'};
addEventListener('cc-backend-error',e=>{$('#login').hidden=false;$('#app').hidden=true;$('#btn-login').disabled=true;$('#login-err').textContent=e.detail||'Falta configurar Firebase.'});
setPriv(true);
if(window.CCB)start(window.CCB);else addEventListener('cc-backend',()=>start(window.CCB));
setTimeout(()=>{if(!B){$('#login').hidden=false;$('#btn-login').disabled=true;$('#login-err').textContent='No se ha podido cargar Firebase. Revisa firebase-config.js y la conexión.'}},10000);

}
