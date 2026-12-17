/* Lee el libro «Cuentas Casa» (estructura de hojas mensuales) y lo convierte en datos.
   Funciona en el navegador (window.CCParse) y en Node (module.exports). Necesita SheetJS (XLSX). */
(function (root) {
  const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  // Etiquetas de la zona «Cuentas» que se leen (el valor está en la celda de la derecha)
  const ACCT = new Set(['Cuenta corriente','Efectivo','Cuenta ahorro','Ahorro - Adelantos','TOTAL','TOTAL (a usar)','En efectivo','Otra cuenta']);

  function colL(n){let s='';while(n>0){const r=(n-1)%26;s=String.fromCharCode(65+r)+s;n=(n-r-1)/26}return s}
  const r2=v=>+(+v).toFixed(2), r4=v=>+(+v).toFixed(4);
  const pad=n=>String(n).padStart(2,'0');
  function jv(v){
    if(v instanceof Date)return v.getFullYear()+'-'+pad(v.getMonth()+1)+'-'+pad(v.getDate());
    if(typeof v==='number')return Number.isInteger(v)?v:r4(v);
    return v;
  }
  const num=v=>typeof v==='number'?r2(v):null;
  function parts(f){
    if(typeof f!=='string'||!f.startsWith('='))return null;
    const body=f.slice(1).replace(/ /g,'');
    if(!/^[0-9.+\-()]+$/.test(body))return null;
    const out=[],st=[1];let sign=1,i=0;
    while(i<body.length){const c=body[i];
      if(c==='+'){sign=1;i++}else if(c==='-'){sign=-1;i++}
      else if(c==='('){st.push(st[st.length-1]*sign);sign=1;i++}
      else if(c===')'){st.pop();i++}
      else{const m=body.slice(i).match(/^[0-9.]+/);if(!m)return null;out.push(r2(st[st.length-1]*sign*parseFloat(m[0])));i+=m[0].length;sign=1}}
    return out.length>1?out:null;
  }

  function sheetAccess(ws, XLSX){
    const rg=ws['!ref']?XLSX.utils.decode_range(ws['!ref']):{e:{r:-1,c:-1}};
    const R=rg.e.r+1,C=rg.e.c+1;
    const cell=(r,c)=>(r<1||c<1||r>R||c>C)?undefined:ws[colL(c)+r];
    const g=(r,c)=>{const x=cell(r,c);if(!x||x.v===undefined||x.v===null)return null;let v=x.t==='d'||x.v instanceof Date?x.v:x.v;if(x.t==='e')return null;if(typeof v==='string'){v=v.trim();if(v==='')return null}return v};
    const fo=(r,c)=>{const x=cell(r,c);return x&&x.f?'='+x.f:null};
    return {R,C,g,fo,cell};
  }

  function raw(ws, XLSX){
    const {R,C,cell}=sheetAccess(ws,XLSX),cells={};
    for(let r=1;r<=R;r++)for(let c=1;c<=C;c++){const x=cell(r,c);if(!x)continue;
      const hasV=x.v!==undefined&&x.v!==null&&x.v!==''&&x.t!=='z';if(!hasV&&!x.f)continue;
      const d={v:x.t==='e'?null:(hasV?jv(x.v):null)};if(x.f)d.f='='+x.f;cells[colL(c)+r]=d}
    return {rows:R,cols:C,cells};
  }

  function monthKey(name){
    const m=name.trim().match(/^([A-Za-zÁÉÍÓÚáéíóúñÑ]+)\s+(\d{4})/);
    if(!m)return null;const i=MESES.indexOf(m[1].toLowerCase());
    return i<0?null:[+m[2],i+1];
  }

  function parseMonth(name, ws, XLSX){
    const {R,C,g,fo}=sheetAccess(ws,XLSX);
    const out={sheet:name,ingresos:[],bloques:[],cuentas:[],adelantos:[],bloqueado:[],resumen:{},notas:[]};
    // Ingresos
    for(let r=2;r<10;r++){const lab=g(r,1);
      if(lab==='Total'){out.resumen.ingresos_total=num(g(r,2));break}
      if(typeof lab==='string'&&lab)out.ingresos.push({concepto:lab,importe:num(g(r,2)),desglose:parts(fo(r,2))})}
    // Resumen de gastos
    for(let r=1;r<4;r++)for(let c=1;c<12;c++)if(g(r,c)==='Total Gastos'){
      for(let cc=c+1;cc<c+6;cc++){const h=g(1,cc);if(typeof h==='string'&&num(g(r,cc))!==null)out.resumen[h.replace(/\n/g,' ')]=num(g(r,cc))}}
    for(let r=1;r<8;r++)for(let c=4;c<10;c++){const x=g(r,c);if(typeof x==='string'&&(x.includes('Todo va bien')||x.includes('reducir gastos')))out.resumen.estado=x}
    // Ahorro
    for(let r=1;r<3;r++)for(let c=1;c<=C;c++){
      if(g(r,c)==='Ahorro del Mes'){const vals=[r+1,r+2].map(rr=>num(g(rr,c))).filter(v=>v!==null);out.resumen.ahorro_mes=vals.length?r2(vals.reduce((a,b)=>a+b,0)):null;out.resumen.ahorro_mes_partes=vals}
      if(g(r,c)==='Ahorros'){for(let rr=r+1;rr<r+5;rr++)if(typeof g(rr,c)==='string')out.cuentas.push({cuenta:g(rr,c),importe:num(g(rr,c+1))})}}
    // Cuentas
    let hdr=null;for(let c=1;c<=C;c++)if(g(1,c)==='Cuentas')hdr=c;
    if(hdr)for(let r=2;r<9;r++)for(let c=hdr;c<=Math.min(C,hdr+8);c++){const lab=g(r,c);
      if(typeof lab==='string'&&ACCT.has(lab)&&num(g(r,c+1))!==null)out.cuentas.push({cuenta:lab,importe:num(g(r,c+1)),desglose:parts(fo(r,c+1)),formula:fo(r,c+1)})}
    // Cantidad bloqueada
    for(let c=1;c<=C;c++){const h=g(1,c);if(typeof h==='string'&&h.startsWith('Cantidad Bloqueada'))
      for(let r=2;r<6;r++)if(typeof g(r,c)==='string'&&num(g(r,c+1))!==null)out.bloqueado.push({concepto:g(r,c),importe:num(g(r,c+1))})}
    // Adelantos
    for(let r=1;r<=R;r++)for(let c=1;c<=C;c++){const n1=g(r,c+1);
      if(g(r,c)==='Adelanto'&&typeof n1==='string'&&n1.includes('Devuelto')){
        const heads=[0,1,2,3,4].map(i=>g(r,c+i));
        for(let rr=r+1;rr<r+12;rr++){const lab=g(rr,c-1);if(typeof lab!=='string'||!lab)continue;
          const row={concepto:lab};heads.forEach((h,i)=>{const k=String(h||'').trim();if(k)row[k]=num(g(rr,c+i))});
          if(lab.trim().toUpperCase()==='TOTAL')out.resumen.adelantos_total=row;else out.adelantos.push(row)}}}
    // Bloques con «Costo Previsto»
    for(let r=1;r<=R;r++)for(let c=1;c<=C;c++){
      if(g(r,c)!=='Costo Previsto')continue;
      const anual=g(r,c-1)==='Gasto Anual Fijo',labc=anual?c-2:c-1;
      let title=null;for(const up of [1,2]){const t=g(r-up,labc);if(typeof t==='string'&&t){title=t;break}}
      if(title===null)title=g(r,labc);
      const extraH=g(r,c+2),items=[];let tot=null;
      for(let rr=r+1;rr<r+16;rr++){const lab=g(rr,labc);
        if(lab==='Costo Previsto')break;
        if(lab==='Total'){tot=anual?{anual:num(g(rr,c-1)),previsto:num(g(rr,c)),real:num(g(rr,c+1))}:{previsto:num(g(rr,c)),real:num(g(rr,c+1))};break}
        if(typeof lab!=='string'||!lab)continue;
        if(g(rr,c)===null&&g(rr,c+1)===null&&g(rr+1,c)==='Costo Previsto')break;
        const it={concepto:lab,previsto:num(g(rr,c)),real:num(g(rr,c+1)),desglose:parts(fo(rr,c+1)),f_prev:fo(rr,c),f_real:fo(rr,c+1)};
        if(anual){it.anual=num(g(rr,c-1));it.mes_pago=g(rr,c+2)}
        else if(typeof extraH==='string'&&extraH!=='Costo Real'&&g(rr,c+2)!==null)it.nota=g(rr,c+2);
        items.push(it)}
      out.bloques.push({titulo:title,tipo:anual?'anual':'normal',items,total:tot,pos:colL(c)+r})}
    // Bloque anual antiguo: «Gasto Anual Fijo» + «Costo Real»
    for(let r=1;r<=R;r++)for(let c=1;c<=C;c++){
      if(!(g(r,c)==='Gasto Anual Fijo'&&g(r,c+1)==='Costo Real'))continue;
      const title=g(r-1,c-1),items=[];let tot=null;
      for(let rr=r+1;rr<r+12;rr++){const lab=g(rr,c-1);
        if(lab==='Total'){tot={anual:num(g(rr,c)),previsto:null,real:num(g(rr,c+1))};break}
        if(typeof lab==='string'&&lab)items.push({concepto:lab,anual:num(g(rr,c)),previsto:null,real:num(g(rr,c+1)),mes_pago:g(rr,c+2),desglose:parts(fo(rr,c+1))})}
      out.bloques.push({titulo:title,tipo:'anual',items,total:tot,pos:colL(c)+r})}
    // Ocio y previsión de ocio
    for(let r=1;r<=R;r++)for(let c=1;c<=C;c++){const t=g(r,c);
      if(t==='Ocio'){const items=[];let tot=null;
        for(let rr=r+1;rr<r+10;rr++){const lab=g(rr,c);if(lab==='Total'){tot=num(g(rr,c+1));break}
          if(typeof lab==='string'&&lab&&num(g(rr,c+1))!==null)items.push({concepto:lab,real:num(g(rr,c+1)),desglose:parts(fo(rr,c+1))})}
        if(items.length)out.bloques.push({titulo:'Ocio',tipo:'simple',items,total:{previsto:null,real:tot},pos:colL(c)+r})}
      if(typeof t==='string'&&(t.startsWith('Previsión Gasto Ocio')||t==='Posible Gasto Ocio')){const items=[];let tot=null;
        for(let rr=r+1;rr<r+10;rr++){const lab=g(rr,c);if(lab==='Total'){tot=num(g(rr,c+1));break}
          if(typeof lab==='string'&&lab)items.push({concepto:lab,importe:num(g(rr,c+1)),texto:num(g(rr,c+1))===null?g(rr,c+1):null})}
        out.prevision_ocio={titulo:t,items,total:tot}}}
    return out;
  }

  function clean(o){ // quita null/undefined de los conceptos, como en la versión anterior
    for(const b of o.bloques)for(const i of b.items)for(const k of Object.keys(i))if(i[k]===null||i[k]===undefined)delete i[k];
    return o;
  }

  function parseWorkbook(XLSX, wb){
    const order=wb.SheetNames.slice(),rawAll={},months=[];
    for(const n of order){const ws=wb.Sheets[n];rawAll[n]=raw(ws,XLSX);
      const k=monthKey(n);if(k){const m=clean(parseMonth(n,ws,XLSX));m.year=k[0];m.month=k[1];months.push(m)}}
    months.sort((a,b)=>a.year-b.year||a.month-b.month);
    // Cuentas Totales
    const totales=[];const ctName=order.find(n=>n.trim().toLowerCase()==='cuentas totales');
    if(ctName){const {R,g}=sheetAccess(wb.Sheets[ctName],XLSX);
      for(let r=1;r<=R;r++){const a=g(r,1);
        if(typeof a==='number'&&a>2000&&a<2100){let e=null;for(const rr of [r,r+1])if(typeof g(rr,5)==='number')e=g(rr,5);totales.push({year:a|0,ahorrado_ano:num(e),meses:[]})}
        else if(typeof a==='string'&&MESES.includes(a.trim().toLowerCase())&&totales.length)totales[totales.length-1].meses.push({mes:a.trim(),gastado:num(g(r,2)),ahorrado:num(g(r,3))})}}
    // Luz
    const luz=[];const lzName=order.find(n=>n.trim().toLowerCase()==='luz');
    if(lzName){const {R,g}=sheetAccess(wb.Sheets[lzName],XLSX);let marker=null;
      for(let r=1;r<=R;r++){const a=g(r,1);const isY=typeof a==='number'&&a>2000&&a<2100;
        if(isY){marker=a|0;continue}
        if(a==='Mes Pagado'){luz.push({year:marker,headers:[1,2,3,4,5,6].map(c=>g(r,c)),rows:[]});continue}
        if(luz.length&&a!==null){const b=luz[luz.length-1],row={};b.headers.forEach((h,i)=>{if(h){const v=g(r,i+1);row[h]=v===null?null:jv(v)}});b.rows.push(row)}}
      // bloques sin año marcado: el siguiente año marcado + 1
      for(let i=0;i<luz.length;i++)if(luz[i].year===null){const nx=luz.slice(i+1).find(b=>b.year!==null);luz[i].year=nx?nx.year+1:new Date().getFullYear()}}
    return {sheet_order:order,months,cuentas_totales:totales,luz,raw:rawAll};
  }

  const api={parseWorkbook,MESES};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.CCParse=api;
})(typeof window!=='undefined'?window:globalThis);
