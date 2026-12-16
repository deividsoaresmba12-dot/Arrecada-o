/*!
 * Top GC Interior — interface
 * Abre vazio. Os dados vêm de uma pasta local escolhida pelo usuário e são processados só no navegador.
 * Nenhum dado é enviado para servidor e nenhum dado é salvo no navegador (só a referência da última pasta).
 * Cálculos em js/calculos.js.
 */
'use strict';
const C=window.Calculos;
const {PRIOS,NOMES_MES,NOMES_MES_LONGO,norm,mcNome,clsDe}=C;
const CRIT={
  'CRÍTICA':'% arrecadado < 50% ou saldo vencido (sem parcelamento) ≥ R$ 1.000.000,00, exceto quem arrecadou ≥ 95%',
  'ALTA':'% arrecadado de 50% a 74,9% ou saldo vencido ≥ R$ 300.000,00, exceto quem arrecadou ≥ 95%',
  'MÉDIA':'% arrecadado de 75% a 94,9% ou saldo vencido ≥ R$ 100.000,00 (inclui quem arrecadou ≥ 95% com saldo vencido alto)',
  'BAIXA':'% arrecadado ≥ 95%, saldo vencido < R$ 100 mil e mais de 1 fatura não parcelada em aberto',
  'REGULAR':'% arrecadado ≥ 95%, saldo vencido < R$ 100 mil e até 1 fatura não parcelada em aberto'
};
const ACAO={
  'CRÍTICA':'Gestor em 48h, notificação e acordo.',
  'ALTA':'Contato em 7 dias e plano de pagamento.',
  'MÉDIA':'Lembrete preventivo e acompanhamento quinzenal.',
  'BAIXA':'Régua automática e monitoramento mensal.',
  'REGULAR':'Manter relacionamento; sem cobrança.'
};
const fmt=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL',minimumFractionDigits:2,maximumFractionDigits:2});
const fmtK=v=>{const a=Math.abs(v);return a>=1e6?'R$ '+(v/1e6).toLocaleString('pt-BR',{maximumFractionDigits:1})+' mi':a>=1e3?'R$ '+(v/1e3).toLocaleString('pt-BR',{maximumFractionDigits:0})+' mil':'R$ '+v.toLocaleString('pt-BR')};
const R=v=>fmt.format(v||0);
const P=v=>isFinite(v)?(v*100).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+'%':'—';
const N=v=>(v||0).toLocaleString('pt-BR');
const N1=v=>(v||0).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1});
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const sum=C.sum;
const dtBR=d=>d.toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
const $=id=>document.getElementById(id);
const VZ='—', MSG_VAZIO='Nenhuma pasta conectada.';

/* ---------- estado ---------- */
let DATA=[], MONTHS=[], META={}, MESES=[], PERIODO='', PARCIAL=false, AJUSTES={}, VAZIO=true;
let DS_ATUAL=null;
function prep(ds){
  DS_ATUAL=ds;
  const ok=new Set(ds.months||[]); [...SEL.mes].forEach(k=>{if(!ok.has(k))SEL.mes.delete(k);});
  calcular();
}
/* recalcula com o filtro de mês; DS_ATUAL continua sendo a base inteira */
function calcular(){
  const ds=DS_ATUAL;
  const r=C.preparar(C.recortarMeses(ds,SEL.mes),ds.ajustes||{},ds.months);
  DATA=r.DATA; MONTHS=r.MONTHS; MESES=r.MESES; PERIODO=r.PERIODO; PARCIAL=r.PARCIAL; META=ds.meta||{}; AJUSTES=ds.ajustes||{};
  VAZIO=!DATA.length;
  $('refMes').textContent=r.refMes;
  $('lblCol').textContent=VAZIO?'Mensal · Δ = diferença vs mês anterior (R$ mi)':`Mensal ${PERIODO} · Δ = diferença vs mês anterior (R$ mi)`;
  $('lblTop').textContent=VAZIO?'Ordenado por faturamento acumulado':`Ordenado por faturamento acumulado ${PERIODO}`;
  $('btnResumo').disabled=VAZIO;
  podarSel(); msRefresh(); status(); gaps(); render();
}
const VAZIO_DS={months:[],rows:[],meta:{}};
const pctClass=p=>p<0.5?'pct-low':p<0.95?'pct-mid':'pct-ok';

/* ---------- filtros ---------- */
const SEL={mes:new Set(),mun:new Set(),cls:new Set(),mat:new Set()};
const fMun={get value(){return [...SEL.mun].join(', ');}};
const fMat={get value(){return [...SEL.mat].join(', ');}};
const fCls={get value(){return [...SEL.cls].join(', ');}};
const MS={mes:{id:'msMes',label:'Mês',todos:'Todos os meses'},mun:{id:'msMun',label:'Município',todos:'Todos os municípios'},cls:{id:'msCls',label:'Classificação',todos:'Todas as classificações'},mat:{id:'msMat',label:'Matrícula',todos:'Todas as matrículas'}};
const passa=(d,skip)=>C.passa(d,SEL,skip);
const mesLbl=k=>`${C.NOMES_MES[+k.slice(5)-1]}/${k.slice(0,4)}`;
function msOpcoes(key){
  if(key==='mes') return ((DS_ATUAL&&DS_ATUAL.months)||[]).map(k=>({v:k,l:mesLbl(k),n:null}));
  if(key==='mun'){const b=DATA.filter(d=>passa(d,'mun'));return [...new Set(DATA.map(d=>d.c))].sort().map(v=>({v,l:v,n:b.filter(d=>d.c===v).length}));}
  if(key==='cls'){const b=DATA.filter(d=>(!SEL.mun.size||SEL.mun.has(d.c)));return [...new Set(DATA.map(clsDe))].sort().map(v=>({v,l:v,n:b.filter(d=>clsDe(d)===v).length}));}
  return DATA.filter(d=>(!SEL.mun.size||SEL.mun.has(d.c))&&(!SEL.cls.size||SEL.cls.has(clsDe(d)))).sort((a,b)=>b.F-a.F).map(d=>({v:String(d.m),l:`${d.m} – ${d.n}`,n:null}));
}
function podarSel(){
  const muns=new Set(DATA.map(d=>d.c)), cls=new Set(DATA.map(clsDe));
  [...SEL.mun].forEach(v=>{if(!muns.has(v))SEL.mun.delete(v);}); [...SEL.cls].forEach(v=>{if(!cls.has(v))SEL.cls.delete(v);});
  const ok=new Set(msOpcoes('mat').map(o=>o.v)); [...SEL.mat].forEach(v=>{if(!ok.has(v))SEL.mat.delete(v);});
}
const CARET='<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
function msTexto(key){
  const s=SEL[key]; if(!s.size) return MS[key].todos;
  if(key==='mes'&&s.size===1) return mesLbl([...s][0]);
  if(s.size===1){const v=[...s][0]; if(key==='mat'){const d=DATA.find(x=>String(x.m)===v); return d?`${d.m} – ${d.n}`:v;} return v;}
  return `${s.size} selecionad${key==='mun'||key==='mes'?'os':'as'}`;
}
function msRefresh(){Object.keys(MS).forEach(k=>{const r=$(MS[k].id); const b=r.querySelector('.ms-btn'); b.querySelector('.ms-txt').textContent=msTexto(k); b.classList.toggle('on',SEL[k].size>0); b.title=SEL[k].size?msTexto(k)+': '+[...SEL[k]].join(', '):MS[k].todos; if(!r.querySelector('.ms-pop').hidden) msLista(k);});}
function msLista(key){
  const r=$(MS[key].id), q=r.querySelector('.ms-q').value.trim().toLowerCase();
  const ops=msOpcoes(key).filter(o=>!q||o.l.toLowerCase().includes(q));
  r.querySelector('.ms-list').innerHTML=ops.length?ops.map(o=>`<label class="ms-opt"><input type="checkbox" value="${esc(o.v)}"${SEL[key].has(o.v)?' checked':''}><span title="${esc(o.l)}">${esc(o.l)}</span>${o.n!=null?`<em>${o.n}</em>`:''}</label>`).join(''):`<div class="ms-vazio">${VAZIO?MSG_VAZIO:'Nada encontrado'}</div>`;
}
function msFechar(except){Object.keys(MS).forEach(k=>{if(k===except)return;const r=$(MS[k].id);r.querySelector('.ms-pop').hidden=true;r.querySelector('.ms-btn').setAttribute('aria-expanded','false');});}
function msMudou(key){ if(key==='mes'){msRefresh(); if(DS_ATUAL) calcular(); return;} if(key!=='mat'){const ok=new Set(msOpcoes('mat').map(o=>o.v));[...SEL.mat].forEach(v=>{if(!ok.has(v))SEL.mat.delete(v);});} msRefresh(); render(); }
Object.keys(MS).forEach(key=>{
  const r=$(MS[key].id);
  r.innerHTML=`<span class="ms-lbl">${MS[key].label}</span><button type="button" class="ms-btn" aria-haspopup="listbox" aria-expanded="false"><span class="ms-txt"></span>${CARET}</button><div class="ms-pop" hidden><input class="ms-q" type="search" placeholder="Buscar ${MS[key].label.toLowerCase()}…" autocomplete="off" aria-label="Buscar ${MS[key].label.toLowerCase()}"><div class="ms-acts"><button type="button" data-a="all">Marcar todos</button><button type="button" data-a="none">Limpar</button></div><div class="ms-list" role="listbox" aria-multiselectable="true"></div></div>`;
  const btn=r.querySelector('.ms-btn'), pop=r.querySelector('.ms-pop'), q=r.querySelector('.ms-q');
  btn.addEventListener('click',()=>{const abrir=pop.hidden; msFechar(key); pop.hidden=!abrir; btn.setAttribute('aria-expanded',String(abrir)); if(abrir){q.value='';msLista(key);q.focus();}});
  q.addEventListener('input',()=>msLista(key));
  r.querySelector('.ms-list').addEventListener('change',e=>{const c=e.target; if(c.type!=='checkbox')return; c.checked?SEL[key].add(c.value):SEL[key].delete(c.value); msMudou(key);});
  r.querySelector('.ms-acts').addEventListener('click',e=>{const a=e.target.dataset.a; if(!a)return; if(a==='none') SEL[key].clear(); else {const qq=q.value.trim().toLowerCase(); msOpcoes(key).filter(o=>!qq||o.l.toLowerCase().includes(qq)).forEach(o=>SEL[key].add(o.v));} msLista(key); msMudou(key);});
});
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.ms'))msFechar();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.querySelector('.ms-pop:not([hidden])')){msFechar();}});
function filtered(){
  let rows=DATA.filter(d=>passa(d));
  return rows;
}

/* ---------- gráficos ---------- */
let chCol, chLin, PARETO_M='s';
const deltaCurto=x=>x>=1e6?(x/1e6).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+' mi':x>=1e3?Math.round(x/1e3).toLocaleString('pt-BR')+' mil':Math.round(x).toLocaleString('pt-BR');
function charts(rows){
  if(!window.Chart) return;
  Chart.defaults.font.family="'IBM Plex Sans','Segoe UI',Arial,sans-serif";
  const n=MONTHS.length;
  const f=[...Array(n)].map((_,i)=>sum(rows.map(d=>d.f[i]))), a=[...Array(n)].map((_,i)=>sum(rows.map(d=>d.a[i])));
  {const nm=f.filter(v=>v).length||1, mF=sum(f)/nm, mA=sum(a)/nm;
   $('colNota').innerHTML=VAZIO?MSG_VAZIO:`Média mensal ${PERIODO}: <b>Faturado ${R(mF)}</b> · <b>Arrecadado ${R(mA)}</b> · arrecadação média de <b>${P(mF?mA/mF:0)}</b> do faturado (${nm} meses)`;}
  const labels=MESES.map((m,i)=>i===n-1&&PARCIAL?m+'*':m);
  const tick={color:'#5b6578',font:{family:'IBM Plex Sans',size:12}};
  const grid={color:'rgba(18,58,122,.08)'};
  const leg={labels:{color:'#05050D',font:{family:'IBM Plex Sans',size:13}}};
  if(chCol){chCol.data.labels=labels;chCol.data.datasets[0].data=f;chCol.data.datasets[1].data=a;chCol.update();}
  else chCol=new Chart($('cCol'),{type:'bar',data:{labels,datasets:[
    {label:'Faturado',data:f,backgroundColor:'#123A7A',borderRadius:3,maxBarThickness:28},
    {label:'Arrecadado',data:a,backgroundColor:'#4A86D2',borderRadius:3,maxBarThickness:28}]},
    options:{responsive:true,maintainAspectRatio:false,layout:{padding:{top:4}},plugins:{legend:leg,tooltip:{callbacks:{label:c=>` ${c.dataset.label}: ${R(c.raw)}`,afterLabel:c=>{const i=c.dataIndex;if(!i)return '';const ant=c.dataset.data[i-1]||0,v=c.raw||0,dv=v-ant;return `   Δ vs ${MESES[i-1]}: ${dv>=0?'+':'−'}${R(Math.abs(dv))}${ant?` (${dv>=0?'+':'−'}${P(Math.abs(dv/ant))})`:''}`;}}}},
    scales:{x:{ticks:tick,grid:{display:false}},y:{grace:'6%',ticks:{...tick,callback:v=>fmtK(v)},grid}}},
    plugins:[{id:'espacoDelta',beforeInit(ch){const fit=ch.legend.fit;ch.legend.fit=function(){fit.call(this);this.height+=40;};}},{id:'deltaMes',afterDatasetsDraw(ch){
      const ctx=ch.ctx, ca=ch.chartArea, ds=ch.data.datasets; if(ds.length<2) return;
      const mf=ch.getDatasetMeta(0), ma=ch.getDatasetMeta(1), n=ch.data.labels.length;
      const largura=(ca.right-ca.left)/Math.max(1,n), dec=largura<46?1:2, fs=largura<34?8.5:largura<46?9.5:11;
      const linhas=[{lbl:'Δ Fat →',cor:'#123A7A',d:ds[0].data,y:ca.top-30},{lbl:'Δ Arr →',cor:'#4A86D2',d:ds[1].data,y:ca.top-13}];
      ctx.save(); ctx.textBaseline='middle';
      linhas.forEach(L=>{
        ctx.font="700 10.5px 'IBM Plex Sans','Segoe UI',Arial,sans-serif"; ctx.fillStyle=L.cor; ctx.textAlign='right'; ctx.fillText(L.lbl,ca.left-6,L.y);
        ctx.font=`600 ${fs}px 'IBM Plex Sans','Segoe UI',Arial,sans-serif`; ctx.textAlign='center';
        for(let i=0;i<n;i++){ const x=((mf.data[i]?.x??0)+(ma.data[i]?.x??0))/2;
          if(!i||L.d[i]==null||L.d[i-1]==null){ctx.fillStyle='#9aa3b2';ctx.fillText('–',x,L.y);continue;}
          const dv=L.d[i]-L.d[i-1];
          ctx.fillStyle=dv>=0?'#1f8a70':'#B42318';
          ctx.fillText((dv>=0?'+':'−')+Math.abs(dv/1e6).toLocaleString('pt-BR',{minimumFractionDigits:dec,maximumFractionDigits:dec}),x,L.y); }
      });
      ctx.restore();}}]});
  /* ---- Pareto 80/20 por macro cluster ---- */
  const met=PARETO_M, val=d=>met==='n'?1:met==='sv'?(d.sv||0):(d.s||0);
  const g={}; rows.forEach(d=>{const k=mcNome(d.mc); g[k]=(g[k]||0)+val(d);});
  const ent=Object.entries(g).filter(e=>e[1]>0).sort((x,y)=>y[1]-x[1]);
  const tot=sum(ent.map(e=>e[1])); let ac=0; const cum=ent.map(e=>{ac+=e[1];return tot?ac/tot*100:0;});
  const vital=ent.map((e,i)=>i===0||cum[i-1]<80);
  const pl=ent.map(e=>e[0]), pv=ent.map(e=>e[1]), bg=vital.map(v=>v?'#123A7A':'#A9C2E6');
  const nomeMet=met==='n'?'Matrículas':met==='sv'?'Saldo vencido':'Saldo de conta';
  const nv=vital.filter(Boolean).length;
  $('paretoNota').innerHTML=VAZIO?MSG_VAZIO:ent.length?`<b>${nv} de ${ent.length}</b> macro clusters (${P(ent.length?nv/ent.length:0)}) concentram <b>${P(nv?cum[nv-1]/100:0)}</b> ${met==='n'?'das matrículas':'do '+nomeMet.toLowerCase()} · barras escuras = grupo que chega a 80% · clique numa barra para ver as matrículas`:'Sem dados no filtro atual.';
  if(chLin){const d0=chLin.data.datasets[0];chLin.data.labels=pl;d0.data=pv;d0.backgroundColor=bg;d0.label=nomeMet;chLin.data.datasets[1].data=cum;chLin.update();}
  else chLin=new Chart($('cLin'),{type:'bar',data:{labels:pl,datasets:[
    {type:'bar',label:nomeMet,data:pv,backgroundColor:bg,borderRadius:3,maxBarThickness:58,order:2},
    {type:'line',label:'% acumulado',data:cum,yAxisID:'y2',borderColor:'#E8710A',backgroundColor:'#E8710A',pointRadius:3.5,borderWidth:2,tension:0,order:1}]},
    options:{responsive:true,maintainAspectRatio:false,layout:{padding:{top:18}},
      onClick:(e,els)=>{const el=els.find(x=>x.datasetIndex===0)||els[0]; if(el) abrirPrio(null,null,chLin.data.labels[el.index]);},
      onHover:(e,els)=>{e.native&&(e.native.target.style.cursor=els.length?'pointer':'default');},
      plugins:{legend:leg,tooltip:{callbacks:{label:c=>{if(c.datasetIndex===1)return ` % acumulado: ${P(c.raw/100)}`;const t2=sum(c.dataset.data);return PARETO_M==='n'?` ${N(c.raw)} matrículas (${P(t2?c.raw/t2:0)})`:` ${c.dataset.label}: ${R(c.raw)} (${P(t2?c.raw/t2:0)})`;}}}},
      scales:{x:{ticks:{...tick,autoSkip:false,maxRotation:0,font:{family:'IBM Plex Sans',size:11}},grid:{display:false}},
        y:{grace:'12%',ticks:{...tick,callback:v=>PARETO_M==='n'?v:fmtK(v)},grid},
        y2:{position:'right',min:0,max:100,ticks:{...tick,stepSize:20,callback:v=>v+'%'},grid:{display:false}}}},
    plugins:[{id:'paretoRotulos',afterDatasetsDraw(ch){
      const ctx=ch.ctx, y2=ch.scales.y2, ca=ch.chartArea; ctx.save();
      ctx.textBaseline='bottom'; ctx.textAlign='center';
      const b=ch.getDatasetMeta(0), l=ch.getDatasetMeta(1);
      b.data.forEach((bar,i)=>{const v=ch.data.datasets[0].data[i]; ctx.fillStyle='#123A7A'; ctx.font="600 10.5px 'IBM Plex Sans','Segoe UI',Arial,sans-serif";
        ctx.fillText(PARETO_M==='n'?N(v):deltaCurto(v),bar.x,bar.y-3);});
      l.data.forEach((pt,i)=>{const v=ch.data.datasets[1].data[i]; ctx.fillStyle='#C2560C'; ctx.font="600 10px 'IBM Plex Sans','Segoe UI',Arial,sans-serif";
        const by=b.data[i]?b.data[i].y-15:pt.y; ctx.fillText(P(v/100),pt.x,Math.min(pt.y-6,by));});
      ctx.restore();}}]});
}

/* ---------- cartões ---------- */
function kpisVazio(){
  $('refNote').textContent=MSG_VAZIO;
  $('kpis').innerHTML=`
  <div class="kb-row">
    <div class="kb-head"><span class="kb-l">ARREC x FAT. ACUMULADO <small></small></span><span class="kb-v" title="${MSG_VAZIO}">${VZ}</span></div>
    <div class="kb-wrap" tabindex="0" data-tip="${MSG_VAZIO}"><div class="kb-track kb-acc" role="img" aria-label="${MSG_VAZIO}"><i class="m2" style="width:0%"></i></div></div>
  </div>
  <div class="kb-cards">
    <div class="kb-card fat"><div class="lbl">Faturado do mês</div><div class="val">${VZ}</div><div class="note">${MSG_VAZIO}</div></div>
    <div class="kb-card arr"><div class="lbl">Arrecadado do mês</div><div class="val">${VZ}</div><div class="note">${VZ}</div></div>
    <div class="kb-card sal"><div class="lbl">Saldo em aberto · saldo de conta</div><div class="val">${VZ}</div><div class="note">${VZ}</div></div>
    <div class="kb-card ven"><div class="lbl">Saldo vencido · faturas vencidas</div><div class="val">${VZ}</div><div class="note">${VZ}</div></div>
  </div>
  <div class="kb-foot">
    <span>Matrículas <b>${VZ}</b></span>
    <span>Atualização cadastral <b>${VZ}</b></span>
  </div>`;
  return {F:0,A:0,S:0,fm:0,am:0,p:0};
}
/* ---------- meta recuperável do mês ----------
   Meta = saldo vencido das matrículas no momento em que a meta foi definida (botão "Definir meta com esta base").
   Recuperado = arrecadação dessas matrículas no mês da meta depois dessa data
   (arrecadado do mês agora – arrecadado do mês na definição), limitado à meta de cada matrícula.
   A meta fica guardada neste navegador; o retrato HTML leva a meta junto. */
const META_KEY='topgc_interior_meta_rec';
function metaAtual(){try{const s=localStorage.getItem(META_KEY); if(s) return {...JSON.parse(s),local:true};}catch(e){} return (META&&META.metaRec)||null;}
function metaLinhas(rows){
  const mr=metaAtual(); if(!mr||!DS_ATUAL) return null;
  const im=(DS_ATUAL.months||[]).indexOf(mr.mes), byM=new Map(DS_ATUAL.rows.map(d=>[d.m,d])), vis=new Map(rows.map(d=>[d.m,d]));
  const it=mr.itens.filter(x=>vis.has(x.m)).map(x=>{const o=byM.get(x.m)||{}, d=vis.get(x.m), an=im>=0&&o.a?(o.a[im]||0):0;
    const rec=Math.max(0,Math.min(x.v,an-(x.a0||0))); return {...x,n:o.n||'',c:o.c||'',cl:o.cl||'',pr:d.pr,svNow:d.sv??null,an,rec:Math.round(rec*100)/100,falta:Math.round((x.v-rec)*100)/100};});
  return {mr,it,im,meta:sum(it.map(x=>x.v)),rec:sum(it.map(x=>x.rec)),pag:it.filter(x=>x.rec>0).length};
}
function metaBar(rows){
  const b=$('btnMetaPub'); if(b) b.hidden=!metaAtual()?.local;
  const g=metaLinhas(rows);
  if(!g) return `<div class="mr-box vazio"><div class="mr-head"><span class="mr-l">META RECUPERÁVEL NO MÊS x RECUPERADO</span></div><div class="mr-foot">Meta do mês ainda não definida. No início do mês, carregue a base e clique em <b>Definir meta com esta base</b>: as matrículas com saldo vencido passam a ser a meta, e as próximas bases mostram quanto já foi recuperado.</div></div>`;
  const {mr,it,meta,rec,pag,im}=g, p=meta?rec/meta:0, ate=(META.ultPag||'').slice(0,5)||'—';
  const mesC=`${NOMES_MES[+mr.mes.slice(5)-1]}/${mr.mes.slice(2,4)}`;
  const fmt=v=>v>=1e6?'R$ '+(v/1e6).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})+' mi':'R$ '+(v/1e3).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+' mil';
  return `<div class="mr-box click" role="button" tabindex="0" aria-haspopup="dialog" data-open="meta" title="Ver as matrículas da meta">
    <div class="mr-head"><span class="mr-l">META RECUPERÁVEL NO MÊS x RECUPERADO ATÉ ${ate} <small>· ${mesC}</small></span><span class="mr-v" title="Recuperado ${R(rec)} de ${R(meta)}">${fmt(rec)} de ${fmt(meta)} <b>${P(p)}</b></span></div>
    <div class="mr-track" role="img" aria-label="Recuperado ${P(p)} da meta"><i style="width:${Math.min(100,p*100)}%"></i></div>
    <div class="mr-foot">${N(it.length)} matrículas com saldo vencido em ${esc(mr.data)} · <b>${N(pag)}</b> já pagaram · falta <b>${R(Math.max(0,meta-rec))}</b>${im<0?' · <b>a base atual não tem a arrecadação desse mês</b>':''} · ver matrículas ›</div>
  </div>`;
}
function abrirMeta(){
  if(VAZIO) return; const g=metaLinhas(filtered()); if(!g) return;
  dMode='meta'; dSt=''; $('dBusca').value=''; dRows=g.it.sort((a,b)=>b.falta-a.falta||b.v-a.v);
  const dlg=$('dlg'); dlg.style.setProperty('--lvl','#1BA39C');
  $('dTit').textContent=`Meta recuperável · ${N(dRows.length)} matrículas`;
  $('dSub').innerHTML=`Saldo vencido em ${esc(g.mr.data)} (${esc(g.mr.fonte||'')}) x arrecadado no mês até ${esc(META.ultPag||'—')}`;
  const st=[['Meta (vencido na definição)',R(g.meta)],['Recuperado',R(g.rec)],['% recuperado',P(g.meta?g.rec/g.meta:NaN)],['Falta',R(Math.max(0,g.meta-g.rec))],
    ['Matrículas na meta',N(dRows.length)],['Já pagaram',N(g.pag)],['Sem pagamento',N(dRows.length-g.pag)],['Vencido hoje',R(sum(dRows.map(x=>x.svNow||0)))]];
  $('dStats').innerHTML=st.map(([l,v])=>`<div class="ds"><div class="l">${l}</div><div class="v">${v}</div></div>`).join('');
  const n1=dRows.filter(x=>x.rec>=x.v-0.01).length, n2=dRows.filter(x=>x.rec>0&&x.rec<x.v-0.01).length, n3=dRows.filter(x=>x.rec<=0).length;
  $('dChips').innerHTML=`<button type="button" class="chip on" data-k="">Todas (${dRows.length})</button>`+[['ok','Recuperada',n1],['par','Parcial',n2],['nao','Sem pagamento',n3]].filter(x=>x[2]).map(([k,t,n])=>`<button type="button" class="chip" data-k="${k}">${t} (${n})</button>`).join('');
  $('dNote').innerHTML=`<b>Meta:</b> saldo vencido de cada matrícula quando a meta foi definida. <b>Recuperado:</b> arrecadação da matrícula no mês da meta depois dessa data, limitada ao valor da meta. <b>Vencido hoje:</b> saldo vencido na base atual.`;
  dTabela();
  if(!dlg.open){ try{dlg.showModal();}catch(e){dlg.setAttribute('open','');} }
  dlg.scrollTop=0; $('dTabWrap').scrollTop=0;
}
function metaTabela(){
  const q=$('dBusca').value.trim().toLowerCase(), sk=x=>x.rec>=x.v-0.01?'ok':x.rec>0?'par':'nao';
  const rows=dRows.filter(x=>(!dSt||sk(x)===dSt)&&(!q||String(x.m).includes(q)||x.n.toLowerCase().includes(q)));
  const el=$('dTab'); if(!rows.length){el.innerHTML='<tbody><tr><td class="empty">Nenhuma matrícula com esse filtro.</td></tr></tbody>';return;}
  const tx={ok:['s-acima','Recuperada'],par:['s-parcial','Parcial'],nao:['s-zero','Sem pagamento']};
  el.innerHTML=`<thead><tr><th>Matrícula</th><th>Cliente</th><th>Situação</th><th class="n">Meta (vencido)</th><th class="n">Recuperado</th><th class="n">Falta</th><th class="n">% recuperado</th><th class="n">Vencido hoje</th><th>Prioridade</th><th>Município</th><th>Classificação</th></tr></thead><tbody>`+
   rows.map(x=>{const k=sk(x);return `<tr><td class="mono">${x.m}</td><td class="name" title="${esc(x.n)}">${esc(x.n)}</td><td><span class="sa ${tx[k][0]}">${tx[k][1]}</span></td><td class="n">${R(x.v)}</td><td class="n"><b>${R(x.rec)}</b></td><td class="n">${R(x.falta)}</td><td class="n">${P(x.v?x.rec/x.v:NaN)}</td><td class="n">${x.svNow==null?'—':R(x.svNow)}</td><td>${x.pr?`<span class="pill p-${x.pr}">${x.pr}</span>`:'—'}</td><td>${esc(x.c)}</td><td>${esc(x.cl)}</td></tr>`;}).join('')+
   `</tbody><tfoot><tr><td colspan="3">Total (${rows.length})</td><td class="n">${R(sum(rows.map(x=>x.v)))}</td><td class="n">${R(sum(rows.map(x=>x.rec)))}</td><td class="n">${R(sum(rows.map(x=>x.falta)))}</td><td class="n">${P(sum(rows.map(x=>x.v))?sum(rows.map(x=>x.rec))/sum(rows.map(x=>x.v)):NaN)}</td><td class="n">${R(sum(rows.map(x=>x.svNow||0)))}</td><td colspan="3"></td></tr></tfoot>`;
}
function definirMeta(){
  if(VAZIO||!DS_ATUAL){toast('Carregue uma base antes de definir a meta.');return;}
  const im=DS_ATUAL.months.length-1, mes=DS_ATUAL.months[im];
  const itens=DS_ATUAL.rows.filter(d=>(d.tv??0)>0).map(d=>({m:d.m,v:d.tv,a0:d.a[im]||0})).sort((a,b)=>b.v-a.v);
  const mr={mes,data:META.ultPag||dtBR(new Date()),fonte:META.file||'',itens};
  try{localStorage.setItem(META_KEY,JSON.stringify(mr)); toast(`Meta definida: ${itens.length} matrículas, ${R(sum(itens.map(x=>x.v)))}.`);}catch(e){toast('Não foi possível guardar a meta neste navegador.');}
  render();
}
function limparMeta(){try{localStorage.removeItem(META_KEY);}catch(e){} toast('Meta guardada neste navegador removida.'); render();}

function kpis(rows){
  if(VAZIO) return kpisVazio();
  const F=sum(rows.map(d=>d.F)),A=sum(rows.map(d=>d.A)),S=sum(rows.map(d=>d.s)),fm=sum(rows.map(d=>d.fm)),am=sum(rows.map(d=>d.am));
  const last=MONTHS.length-1, nFat=rows.filter(d=>d.f[last]).length;
  const p=F?A/F:0, mesLbl=$('refMes').textContent.charAt(0)+$('refMes').textContent.slice(1).toLowerCase();
  $('refNote').textContent=PARCIAL?`Mês parcial: ${nFat} de ${rows.length} matrículas faturadas`:`${nFat} de ${rows.length} matrículas faturadas no mês`;
  const mi=v=>'R$ '+(v/1e6).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+' Mi';
  const mil=v=>'R$ '+(v/1e3).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+' mil';
  const pm=fm?am/fm:0, nCad=rows.filter(d=>d.pend.length).length;
  const mesTxt=PARCIAL?`mês parcial (${nFat} de ${rows.length} faturadas)`:`${nFat} de ${rows.length} faturadas`;
  $('kpis').innerHTML=`
  <div class="kb-row">
    <div class="kb-head"><span class="kb-l">ARREC x FAT. ACUMULADO <small>· ${PERIODO}</small></span><span class="kb-v" title="Arrecadado ${R(A)} de faturado ${R(F)}">${mi(A)} de ${mi(F)} · <b>${P(p)}</b></span></div>
    <div class="kb-wrap" tabindex="0" data-tip="Arrecadado ${R(A)} de ${R(F)} faturado · faltam ${R(Math.max(0,F-A))} para 100%"><div class="kb-track kb-acc" role="img" aria-label="Arrecadado acumulado ${P(p)} do faturado"><i class="m2" style="width:${Math.min(100,p*100)}%"></i></div></div>
  </div>
  ${metaBar(rows)}
  <div class="kb-cards">
    <div class="kb-card fat"><div class="lbl">Faturado do mês · ${mesLbl}</div><div class="val">${R(fm)}</div><div class="note">${nFat} de ${rows.length} matrículas faturadas${PARCIAL?' · mês parcial':''}</div></div>
    <div class="kb-card arr"><div class="lbl">Arrecadado do mês · ${mesLbl}</div><div class="val">${R(am)}</div><div class="note"><b>${P(pm)}</b> do faturado do mês${pm>1?' · inclui faturas anteriores e parcelamentos':''}</div></div>
    <div class="kb-card sal"><div class="lbl">Saldo em aberto · saldo de conta</div><div class="val" title="${R(S)}">${mil(S)}</div><div class="note">parcelado ${mil(sum(rows.map(d=>d.sp)))} · a vencer ${mil(sum(rows.map(d=>d.av)))} · vencido ${mil(sum(rows.map(d=>d.sv)))} · ${N(sum(rows.map(d=>d.qv)))} faturas em aberto · ${N(sum(rows.map(d=>d.pq||0)))} parcelas futuras</div></div>
    <div class="kb-card ven click" role="button" tabindex="0" aria-haspopup="dialog" data-open="ven" title="Ver as matrículas com saldo vencido"><div class="kb-top"><div class="lbl">Saldo vencido</div><button class="dl dl-ven" type="button" data-dl="VENCIDO" title="Baixar matrículas com saldo vencido em Excel" aria-label="Baixar as matrículas com saldo vencido em Excel">${ICON_DL}</button></div><div class="val" title="${R(sum(rows.map(d=>d.sv)))}">${mil(sum(rows.map(d=>d.sv)))}</div><div class="note"><b>${P(S?sum(rows.map(d=>d.sv))/S:0)}</b> do saldo de conta · ${N(rows.filter(d=>d.sv>0).length)} matrículas com vencido · ${N(rows.filter(d=>d.pt==='Vencida').length)} com fatura "Vencida"</div><span class="go">Ver matrículas ›</span></div>
  </div>
  <div class="kb-foot">
    <span>Matrículas <b>${N(rows.length)}</b></span>
    <span class="click" role="button" tabindex="0" aria-haspopup="dialog" data-open="cad">Atualização cadastral <b>${N(nCad)}</b> matrícula${nCad===1?'':'s'} ›</span>
  </div>`;
  return {F,A,S,fm,am,p};
}

/* ---------- tabelas ---------- */
let CLS_DIM='mc';
function tabCls(rows){
  const g={}, nm=MONTHS.length||1;
  $('clsTit').textContent=CLS_DIM==='mc'?'Resumo por macro cluster':'Resumo por classificação';
  rows.forEach(d=>{const k=CLS_DIM==='mc'?mcNome(d.mc):(d.cl||'(sem classificação)');(g[k]??={n:0,ec:0,q:0,s:0,F:0,A:0});const o=g[k];o.n++;o.ec+=d.ec||0;o.q+=d.qv||0;o.s+=d.s||0;o.F+=d.F;o.A+=d.A;});
  const list=Object.entries(g).sort((a,b)=>b[1].s-a[1].s);
  const T=list.reduce((t,[,o])=>({n:t.n+o.n,ec:t.ec+o.ec,q:t.q+o.q,s:t.s+o.s,F:t.F+o.F,A:t.A+o.A}),{n:0,ec:0,q:0,s:0,F:0,A:0});
  const el=$('tCls');
  if(!list.length){el.innerHTML=`<tbody><tr><td class="empty">${VAZIO?MSG_VAZIO:'Nenhuma matrícula no filtro.'}</td></tr></tbody>`;return;}
  el.innerHTML=`<thead><tr><th>${CLS_DIM==='mc'?'Macro cluster':'Classificação'}</th><th class="n">Qtd matrículas</th><th class="n">Economia média</th><th class="n">Fat. médio/mês por matrícula</th><th class="n" title="NFC + NFA, sem parcelas futuras">Faturas em aberto</th><th class="n">Saldo de conta</th><th>% do saldo</th><th class="n">% arrecadado</th></tr></thead><tbody>`+
  list.map(([k,o])=>`<tr class="rclick" data-cl="${esc(k)}" role="button" tabindex="0" aria-haspopup="dialog" title="Ver matrículas de ${esc(k)}"><td><b>${esc(k)}</b> <span class="go">›</span></td><td class="n">${N(o.n)}</td><td class="n">${N1(o.ec/o.n)}</td><td class="n">${R(o.F/o.n/nm)}</td><td class="n">${N(o.q)}</td><td class="n">${R(o.s)}</td><td><div style="display:flex;gap:6px;align-items:center"><div class="bar" style="flex:1"><i style="width:${T.s?o.s/T.s*100:0}%"></i></div><span class="mono">${P(T.s?o.s/T.s:0)}</span></div></td><td class="n ${pctClass(o.F?o.A/o.F:1)}">${P(o.F?o.A/o.F:NaN)}</td></tr>`).join('')+
  `</tbody><tfoot><tr><td>Total</td><td class="n">${N(T.n)}</td><td class="n">${N1(T.ec/T.n)}</td><td class="n">${R(T.F/T.n/nm)}</td><td class="n">${N(T.q)}</td><td class="n">${R(T.s)}</td><td class="mono">100,0%</td><td class="n">${P(T.F?T.A/T.F:NaN)}</td></tr></tfoot>`;
}
let TOP_PR='';
const LEG={
  'CRÍTICA':{cor:'#B42318',bg:'#FDEEEC',pct:'< 50%',sal:'≥ R$ 1 mi',con:'ou'},
  'ALTA':{cor:'#E8710A',bg:'#FFF2E7',pct:'50% a 74,9%',sal:'≥ R$ 300 mil',con:'ou'},
  'MÉDIA':{cor:'#D99A12',bg:'#FEF7E4',pct:'75% a 94,9%',sal:'≥ R$ 100 mil',con:'ou'},
  'BAIXA':{cor:'#4A86D2',bg:'#EBF3FC',pct:'≥ 95%',sal:'< R$ 100 mil',fat:'mais de 1',con:'e'},
  'REGULAR':{cor:'#123A7A',bg:'#E9EFF8',pct:'≥ 95%',sal:'< R$ 100 mil',fat:'até 1',con:'e'}};
function legendaCriterios(rows){
  rows=rows||filtered(); const tot=rows.length||1;
  const TXT={'CRÍTICA':'% arrecadado < 50% ou saldo vencido ≥ R$ 1 mi','ALTA':'% arrecadado de 50% a 74,9% ou saldo vencido ≥ R$ 300 mil','MÉDIA':'% arrecadado de 75% a 94,9% ou saldo vencido ≥ R$ 100 mil','BAIXA':'% arrecadado ≥ 95%, saldo vencido < R$ 100 mil e mais de 1 fatura não parcelada','REGULAR':'% arrecadado ≥ 95%, saldo vencido < R$ 100 mil e até 1 fatura não parcelada'};
  $('critLeg').innerHTML=`<p><b>Critérios de prioridade:</b> usa o % arrecadado (arrecadado ÷ faturado${VAZIO?'':', '+PERIODO}) e o <b>saldo vencido</b> = saldo de conta – saldo parcelado ("Saldo PARC"). Matrículas que arrecadaram 95% ou mais do faturado nunca ficam acima de MÉDIA.</p><ul>`+
    PRIOS.map(p=>{const n=rows.filter(d=>d.pr===p).length; return `<li><b>${p}</b> (${VAZIO?VZ:`${N(n)} matrículas · ${P(n/tot)}`}): ${TXT[p]}.</li>`;}).join('')+
    `<li>Matrículas com <b>ajuste manual</b> da gestão aparecem com a etiqueta "ajuste manual" na lista de matrículas.</li></ul>`;
}
function tabTop(rows){
  const top=rows.filter(d=>!TOP_PR||d.pr===TOP_PR).sort((a,b)=>b.F-a.F).slice(0,20), el=$('tTop');
  if(!top.length){el.innerHTML=`<tbody><tr><td class="empty">${VAZIO?MSG_VAZIO:'Nenhuma matrícula no filtro.'}</td></tr></tbody>`;return;}
  el.innerHTML=`<thead><tr><th class="n">#</th><th>Matrícula</th><th>Cliente</th><th>Município</th><th>Macro cluster</th><th class="n">Faturado</th><th class="n">Arrecadado</th><th class="n">% Arrec.</th><th class="n">Saldo (fat – arr)</th><th class="n">Saldo de conta</th><th class="n" title="NFC + NFA, sem parcelas futuras">Fat. em aberto</th><th>Prioridade</th></tr></thead><tbody>`+
  top.map((d,i)=>`<tr><td class="n">${i+1}</td><td class="mono">${d.m}</td><td class="name" title="${esc(d.n)}">${esc(d.n)}</td><td>${esc(d.c)}</td><td>${esc(mcNome(d.mc))}</td><td class="n">${R(d.F)}</td><td class="n">${R(d.A)}</td><td class="n ${pctClass(d.pct)}">${P(d.pct)}</td><td class="n">${R(d.sa)}</td><td class="n">${R(d.s)}</td><td class="n">${N(d.qv)}</td><td>${pillPr(d)}</td></tr>`).join('')+'</tbody>';
}
function prio(rows){
  const tot=sum(rows.map(d=>d.s));
  const card=p=>{const r=rows.filter(d=>d.pr===p);const s=sum(r.map(d=>d.s));
    if(VAZIO) return `<div class="pc ${p}" title="Critério: ${CRIT[p]}"><div class="pch"><h3>${p}</h3></div><div><span class="big">${VZ}</span> matrículas</div><div><b>${VZ}</b></div><div class="pctm" style="margin:0">parcelado ${VZ} · vencido ${VZ}</div><div class="crit"><b>Critério:</b> ${CRIT[p]}</div><div class="acao"><b>Ação sugerida:</b> ${ACAO[p]}</div></div>`;
    return `<div class="pc ${p}" data-p="${p}" title="Critério: ${CRIT[p]}" role="button" tabindex="0" aria-haspopup="dialog" aria-label="Ver as ${r.length} matrículas de prioridade ${p}"><div class="pch"><h3>${p}</h3><button type="button" class="dl" data-dl="${p}" title="Baixar matrículas ${p} em Excel" aria-label="Baixar as ${r.length} matrículas ${p} em Excel">${ICON_DL}</button></div><div><span class="big">${N(r.length)}</span> matrículas <span class="pctm">${P(rows.length?r.length/rows.length:0)} do total</span></div><div><b>${R(s)}</b> <span class="mono">(${P(tot?s/tot:0)})</span></div><div class="pctm" style="margin:0">parcelado ${R(sum(r.map(d=>d.sp)))} · vencido ${R(sum(r.map(d=>d.sv)))}</div><div class="crit"><b>Critério:</b> ${CRIT[p]}</div><div class="acao"><b>Ação sugerida:</b> ${ACAO[p]}</div><div class="ver">Ver matrículas ›</div></div>`};
  $('prioTop').innerHTML=PRIOS.slice(0,3).map(card).join('');
  $('prio').innerHTML=PRIOS.slice(3).map(card).join('');
}
function resumo(rows,k){
  const ul=$('resumo');
  if(VAZIO){ul.innerHTML=`<li>${MSG_VAZIO} Clique em <b>Conectar pasta</b> e escolha a pasta com a planilha Top GC do Interior. Os dados são lidos só neste navegador.</li>`;return;}
  if(!rows.length){ul.innerHTML='<li>Nenhuma matrícula no filtro selecionado.</li>';return;}
  const cr=rows.filter(d=>d.pr==='CRÍTICA'), sc=sum(cr.map(d=>d.s));
  const zero=rows.filter(d=>d.A===0&&d.F>0);
  const g={};rows.forEach(d=>{g[d.cl]=(g[d.cl]||0)+(d.s||0)});const topCl=Object.entries(g).sort((a,b)=>b[1]-a[1])[0];
  const semCart=rows.filter(d=>!d.cart||norm(d.cart)==='SEM CARTEIRA'), big=[...rows].sort((a,b)=>b.s-a.s)[0];
  const items=[
    `No período ${PERIODO} foram faturados <b>${R(k.F)}</b> e arrecadados <b>${R(k.A)}</b>, ou seja <b>${P(k.p)}</b> de arrecadação${k.A>=k.F?' (inclui pagamento de faturas anteriores ao período)':` e ${R(k.F-k.A)} de saldo no período`}.`,
    `O saldo de conta soma <b>${R(k.S)}</b>, dos quais <b>${R(sum(rows.map(d=>d.sp)))}</b> estão parcelados e <b>${R(sum(rows.map(d=>d.sv)))}</b> vencidos; ${cr.length===1?'a única matrícula CRÍTICA concentra':`<b>${cr.length}</b> matrículas CRÍTICAS concentram`} <b>${P(k.S?sc/k.S:0)}</b> do saldo (${R(sc)}).`,
    zero.length?`<b>${zero.length}</b> matrículas não tiveram nenhuma arrecadação no período, com ${R(sum(zero.map(d=>d.s)))} de saldo de conta.`:`Todas as matrículas do filtro tiveram alguma arrecadação no período.`,
    topCl&&big?`A classificação <b>${esc(topCl[0])}</b> é a de maior saldo (${R(topCl[1])}); o maior devedor individual é ${esc(big.n)} (${big.m}), com ${R(big.s)}.`:'',
    semCart.length?`<b>${semCart.length}</b> matrículas estão sem carteira executiva e somam ${R(sum(semCart.map(d=>d.s)))} de saldo; sem gestor definido, a cobrança dessas contas fica sem responsável.`:''
  ].filter(Boolean);
  ul.innerHTML=items.map(t=>`<li>${t}</li>`).join('');
}
function gaps(){
  const last=MONTHS.length-1, semVenc=DATA.filter(d=>!d.v).length, semCart=DATA.filter(d=>!d.cart||norm(d.cart)==='SEM CARTEIRA').length, nFat=DATA.filter(d=>d.f[last]).length;
  const mes=$('refMes').textContent;
  const li=[];
  if(VAZIO){ li.push(`${MSG_VAZIO} As observações sobre a base aparecem aqui depois da leitura.`); li.push(`"Economia média" = média da coluna QTD ECONOMIA por matrícula.`); $('gaps').innerHTML=`<p><b>Prioridade:</b> usa o % arrecadado (arrecadado ÷ faturado) e o <b>saldo vencido</b> = saldo de conta – saldo parcelado ("Saldo PARC"), porque o parcelamento é cobrança futura. Matrículas que arrecadaram 95% ou mais do faturado nunca ficam acima de MÉDIA. O "saldo em aberto" dos cartões é apenas faturado – arrecadado no período; os dois números não se comparam diretamente.</p><ul>${li.map(x=>`<li>${x}</li>`).join('')}</ul>`; return; }
  if(PARCIAL) li.push(`<b>${mes} está parcial:</b> só ${nFat} de ${DATA.length} matrículas têm faturamento lançado no mês. Por isso o arrecadado do mês pode aparecer maior que o faturado do mês (inclui pagamento de faturas anteriores).`);
  if(semVenc) li.push(`<b>${semVenc} matrículas sem data de vencimento</b> na base (campo vazio).`);
  {const n=DATA.filter(d=>d.aj).length; li.push(n?`<b>${n} matrículas com ajuste manual de prioridade</b>: ${DATA.filter(d=>d.aj).map(d=>`${d.m} → ${d.pr}`).join(', ')}. Na lista de matrículas elas aparecem com a etiqueta "ajuste manual".`:(Object.keys(AJUSTES).length?`Os <b>${Object.keys(AJUSTES).length} ajustes manuais de prioridade</b> do arquivo de ajustes (${Object.keys(AJUSTES).join(', ')}) não existem nesta base; continuam valendo se aparecerem numa planilha carregada.`:`Nenhum <b>ajuste manual de prioridade</b> carregado (arquivo ajustes.xlsx na pasta).`));}
  if(semCart) li.push(`<b>${semCart} de ${DATA.length} matrículas sem carteira executiva</b> (coluna Carteira vazia): sem gestor responsável cadastrado.`);
  li.push(DATA.some(d=>d.svc)?`<b>Saldo vencido:</b> vem da coluna <b>"Saldo vencido"</b> da planilha. <b>Saldo em aberto</b> = parcelado (Saldo PARC) + vencido + <b>a vencer</b> (faturas da aba "Base Fat2" sem pagamento e com vencimento a partir do dia seguinte ao último pagamento registrado, limitadas ao "Saldo total" da aba "Base Saldo").`:`<b>Saldo em aberto e saldo vencido:</b> o "Saldo total" da aba "Base Saldo" foi separado em <b>parcelado</b> (Saldo PARC), <b>a vencer</b> (faturas da aba "Base Fat2" sem pagamento e com vencimento a partir do dia seguinte ao último pagamento registrado) e <b>vencido</b> (faturas com vencimento passado e sem pagamento na aba "Base Arrecadação").`);
  {const dif=DATA.filter(d=>d.st!=null&&d.st-d.s>1).sort((a,b)=>(b.st-b.s)-(a.st-a.s)); if(dif.length) li.push(`<b>Saldo total sem fatura correspondente (fora do saldo em aberto):</b> ${dif.map(d=>`${d.m} – ${esc(d.n)}: ${R(d.st-d.s)}`).join('; ')}. Somam ${R(sum(dif.map(d=>d.st-d.s)))}. Esses valores não aparecem como vencidos nem como faturas a vencer; conferir no sistema (pode ser saldo antigo, pagamento ainda não baixado ou erro na aba "Base Saldo").`);}
  li.push(`<b>Outras colunas ausentes:</b> "QTD faturas" (usado NFC + NFA + PARC), "NOM_BAIRRO" (bairro vem da aba "Base Fat2"), colunas do mês vigente (usado o último mês com dados, ${mes}), "Dia Médio de Pagto" (calculado da aba "Base Arrecadação") e "Status Arrecadação" (no lugar, a coluna STATUS: Pago, Em Dia, Vencida). "Média dias pagto x venc." vem da coluna "MÉDIA DIAS PAGAMENTO".`);
  li.push(`<b>Filtro de mês:</b> muda faturado, arrecadado, % arrecadado, gráficos, médias, status de arrecadação e prioridade (que usa o % arrecadado do período escolhido). Saldo de conta, parcelado, vencido e a vencer são a posição atual da base e não mudam com o mês. Os cards "do mês" mostram o último mês marcado.`);
  li.push(`A arrecadação de cada mês é o valor recebido no mês (colunas "Arrec Ref."), que pode incluir faturas de meses anteriores; por isso o acumulado pode passar de 100% do faturado.`);
  li.push(`A base tem <b>${DATA.length} matrículas</b> (aba "Top GC"). Os meses sem lançamento foram ignorados. "Economia média" = média da coluna QTD ECONOMIA por matrícula.`);
  $('gaps').innerHTML=`<p><b>Prioridade:</b> usa o % arrecadado (arrecadado ÷ faturado, ${PERIODO}) e o <b>saldo vencido</b> = saldo de conta – saldo parcelado ("Saldo PARC"), porque o parcelamento é cobrança futura. Matrículas que arrecadaram 95% ou mais do faturado nunca ficam acima de MÉDIA. O "saldo em aberto" dos cartões é apenas faturado – arrecadado no período; os dois números não se comparam diretamente.</p><ul>${li.map(t=>`<li>${t}</li>`).join('')}</ul>`;
}
const PTC={'Pago':'s-acima','Em Dia':'s-ok','Em dia':'s-ok','Vencida':'s-zero'};
const STATUS={'s-zero':'Sem pagamento no período','s-parou':'Parou de pagar (3+ meses)','s-irreg':'Pagamento irregular','s-parcial':'Pagamento parcial','s-ok':'Em dia','s-acima':'Pagando acima do faturado'};
const LVL={'CRÍTICA':'var(--crit)','ALTA':'var(--alta)','MÉDIA':'var(--media)','BAIXA':'var(--baixa)','REGULAR':'var(--azul-claro)'};
let dRows=[], dSt='', dLvl='', dMode='prio';
const PEND={
  cart:['Sem carteira executiva','Carteira = "Sem Carteira" ou vazia: matrícula sem carteira executiva (gestor responsável).'],
  cort:['Cortada/inativa faturando','Situação da ligação cortada ou inativa, mas com faturamento no mês de referência.'],
  pj:['PJ em categoria residencial','Nome de pessoa jurídica (LTDA, S/A, EIRELI, ME, EPP) cadastrado como RESIDENCIAL (exceto condomínios).']
};
function cad(rows){
  if(VAZIO){$('cad').innerHTML=`<div class="pc cadt"><h3>ATUALIZAÇÃO CADASTRAL</h3><div><span class="big">${VZ}</span> matrículas</div><div><b>${VZ}</b> de saldo de conta</div><div class="crit">${MSG_VAZIO}</div></div>`;return;}
  const tot=rows.filter(d=>d.pend.length);
  const det=Object.keys(PEND).map(k=>[k,rows.filter(d=>d.pend.includes(k)).length]).filter(x=>x[1]);
  $('cad').innerHTML=tot.length?`<div class="pc cadt" data-k="" role="button" tabindex="0" aria-haspopup="dialog" aria-label="Ver as ${tot.length} matrículas com pendência cadastral"><h3>ATUALIZAÇÃO CADASTRAL</h3><div><span class="big">${N(tot.length)}</span> matrículas</div><div><b>${R(sum(tot.map(d=>d.s)))}</b> de saldo de conta</div><div class="crit">${det.map(([k,n])=>`${N(n)} ${k==='pj'?'PJ em categoria residencial':PEND[k][0].toLowerCase()}`).join(' · ')}</div><div class="ver">Ver matrículas ›</div></div>`
    :'<div class="empty">Nenhuma pendência cadastral no filtro.</div>';
}
function abrirCad(k){
  if(VAZIO) return;
  dMode='cad'; dSt=k||''; $('dBusca').value='';
  dRows=filtered().filter(d=>d.pend.length).sort((a,b)=>b.pend.length-a.pend.length||b.s-a.s);
  const dlg=$('dlg'); dlg.style.setProperty('--lvl','var(--laranja)');
  $('dTit').textContent=`Atualização cadastral · ${N(dRows.length)} matrículas`;
  $('dSub').innerHTML=`Matrículas com ao menos uma pendência de cadastro na base`+(fMun.value?` · ${esc(fMun.value)}`:'');
  const all=filtered(), S=sum(dRows.map(d=>d.s)), ST=sum(all.map(d=>d.s));
  const st=[['Matrículas com pendência',`${N(dRows.length)} de ${N(all.length)}`],['Total de pendências',N(sum(dRows.map(d=>d.pend.length)))],
    ['Saldo de conta dessas matrículas',R(S)],['% do saldo total',P(ST?S/ST:0)],
    ['Sem contar sem carteira executiva',N(dRows.filter(d=>d.pend.some(x=>x!=='cart')).length)+' matrículas'],
    ['Com 2 ou mais pendências',N(dRows.filter(d=>d.pend.length>=2).length)+' matrículas'],
    ['Prioridade CRÍTICA com pendência',N(dRows.filter(d=>d.pr==='CRÍTICA').length)+' matrículas'],
    ['Faturado no mês dessas matrículas',R(sum(dRows.map(d=>d.fm)))]];
  $('dStats').innerHTML=st.map(([l,v])=>`<div class="ds"><div class="l">${l}</div><div class="v">${v}</div></div>`).join('');
  const cnt={}; dRows.forEach(d=>d.pend.forEach(x=>cnt[x]=(cnt[x]||0)+1));
  $('dChips').innerHTML=`<button type="button" class="chip${dSt?'':' on'}" data-k="">Todas (${dRows.length})</button>`+
    Object.keys(PEND).filter(x=>cnt[x]).map(x=>`<button type="button" class="chip${dSt===x?' on':''}" data-k="${x}">${PEND[x][0]} (${cnt[x]})</button>`).join('');
  $('dNote').innerHTML='<b>Regras usadas:</b> '+Object.keys(PEND).map(x=>`<b>${PEND[x][0]}</b>: ${PEND[x][1]}`).join(' ')+' As regras só apontam o que está na base; a correção precisa ser confirmada no sistema comercial.';
  dTabela();
  if(!dlg.open){ try{dlg.showModal();}catch(e){dlg.setAttribute('open','');} }
  dlg.scrollTop=0; $('dTabWrap').scrollTop=0;
}
function cadTabela(){
  const q=$('dBusca').value.trim().toLowerCase();
  const rows=dRows.filter(d=>(!dSt||d.pend.includes(dSt))&&(!q||String(d.m).includes(q)||d.n.toLowerCase().includes(q)));
  const el=$('dTab');
  if(!rows.length){el.innerHTML='<tbody><tr><td class="empty">Nenhuma matrícula com esse filtro.</td></tr></tbody>';return;}
  el.innerHTML=`<thead><tr><th>Matrícula</th><th>Cliente</th><th>Pendências</th><th class="n">Qtd</th><th>Situação</th><th>Categoria / Sub</th><th>Classificação</th><th>Curva / Cluster</th><th>Carteira</th><th>Vencimento</th><th>Município</th><th class="n">Saldo de conta</th><th class="n">Faturado no mês</th><th>Prioridade</th></tr></thead><tbody>`+
  rows.map(d=>`<tr><td class="mono">${d.m}</td><td class="name" title="${esc(d.n)}">${esc(d.n)}</td><td>${d.pend.map(x=>`<span class="tag">${PEND[x][0]}</span>`).join('')}</td><td class="n">${d.pend.length}</td>`+
   `<td>${esc(d.sr||d.sit)}</td><td>${esc(d.cat)}${d.sub&&d.sub!==d.cat?' / '+esc(d.sub):''}</td><td>${esc(d.cl)}</td><td>${esc(d.cur)} / ${esc(d.mc)}</td><td>${esc(d.cart||'Sem Carteira')}</td><td>${d.v||'—'}</td><td>${esc(d.c)}</td>`+
   `<td class="n"><b>${R(d.s)}</b></td><td class="n">${R(d.fm)}</td><td>${pillPr(d)}</td></tr>`).join('')+
  `</tbody><tfoot><tr><td colspan="3">Total (${rows.length})</td><td class="n">${N(sum(rows.map(d=>d.pend.length)))}</td><td colspan="7"></td><td class="n">${R(sum(rows.map(d=>d.s)))}</td><td class="n">${R(sum(rows.map(d=>d.fm)))}</td><td></td></tr></tfoot>`;
}
const mesNome=i=>i<0?'—':`${MESES[i]}/${MONTHS[i].slice(2,4)}`;
function abrirPrio(p,cl,mc,ven){
  if(VAZIO) return;
  dMode=(cl!=null||mc!=null||ven)?'cls':'prio'; dLvl=p; dSt=''; $('dBusca').value='';
  dRows=ven?filtered().filter(d=>d.sv>0).sort((a,b)=>b.sv-a.sv):filtered().filter(d=>mc!=null?mcNome(d.mc)===mc:cl!=null?(d.cl||'(sem classificação)')===cl:d.pr===p).sort((a,b)=>b.s-a.s);
  const dlg=$('dlg'); dlg.style.setProperty('--lvl',ven?'#B42318':(cl!=null||mc!=null)?'var(--azul-claro)':LVL[p]);
  $('dTit').textContent=`${ven?'Saldo vencido':mc!=null?'Macro cluster '+mc:cl!=null?'Classificação '+cl:'Prioridade '+p} · ${N(dRows.length)} matrícula${dRows.length===1?'':'s'}`;
  $('dSub').innerHTML=(ven?`Matrículas com saldo vencido, do maior para o menor · Período ${PERIODO}`:mc!=null?`Matrículas do macro cluster ${esc(mc)} · Período ${PERIODO}`:cl!=null?`Matrículas da classificação ${esc(cl)} · Período ${PERIODO}`:`Critério: ${CRIT[p]} · Período ${PERIODO}`)+(fMun.value?` · ${esc(fMun.value)}`:'');
  const F=sum(dRows.map(d=>d.F)),A=sum(dRows.map(d=>d.A)),S=sum(dRows.map(d=>d.s));
  const vds=dRows.filter(d=>d.vd).map(d=>d.vd), mp=dRows.length?sum(dRows.map(d=>d.mp))/dRows.length:0;
  const pagantes=dRows.filter(d=>d.mp>0);
  const dps=dRows.filter(d=>typeof d.dmp==='number'), dvs=dRows.filter(d=>typeof d.dpv==='number');
  const st=[['Faturado',R(F)],['Arrecadado',R(A)],['% arrecadado',P(F?A/F:NaN)],['Saldo de conta',R(S)],
    ['Saldo parcelado',R(sum(dRows.map(d=>d.sp)))],['Saldo vencido (sem parcelamento)',R(sum(dRows.map(d=>d.sv)))],
    ['Dia médio de pagamento',dps.length?'dia '+N1(sum(dps.map(d=>d.dmp))/dps.length):'—'],
    ['Média dias pagto x vencimento',dvs.length?N1(sum(dvs.map(d=>d.dpv))/dvs.length)+' dias':'—']];
  $('dStats').innerHTML=st.map(([l,v])=>`<div class="ds"><div class="l">${l}</div><div class="v">${v}</div></div>`).join('');
  const cnt={}; dRows.forEach(d=>cnt[d.st.k]=(cnt[d.st.k]||0)+1);
  $('dChips').innerHTML=`<button type="button" class="chip on" data-k="">Todos (${dRows.length})</button>`+
    Object.keys(STATUS).filter(k=>cnt[k]).map(k=>`<button type="button" class="chip" data-k="${k}"><span class="sa ${k}"></span>${STATUS[k]} (${cnt[k]})</button>`).join('');
  $('dNote').innerHTML=`<b>Status de arrecadação:</b> Sem pagamento no período (nenhuma arrecadação); Parou de pagar (último pagamento há 3 meses ou mais); Pagamento irregular (&lt; 50% arrecadado); Parcial (50% a 94,9%); Em dia (95% a 101,9%); Acima do faturado (≥ 102%, quitando saldo antigo). `+
    `<b>Barras dos meses:</b> azul = mês com pagamento, salmão = mês faturado sem pagamento. `+
    `<b>Pontualidade:</b> a base não tem "Status Arrecadação"; aparece a coluna STATUS da planilha (Pago, Em Dia = fatura no prazo, Vencida). <b>Dias pagto x venc.:</b> coluna "MÉDIA DIAS PAGAMENTO" (negativo = paga antes do vencimento). <b>Dia médio pagto:</b> média do dia do pagamento na aba "Base Arrecadação" (2026). <b>Saldo de conta</b> = coluna "Saldo total"; <b>saldo vencido</b> = saldo total – Saldo PARC.`;
  dTabela();
  if(!dlg.open){ try{dlg.showModal();}catch(e){dlg.setAttribute('open','');} }
  dlg.scrollTop=0; $('dTabWrap').scrollTop=0;
}
function dTabela(){
  if(dMode==='cad') return cadTabela();
  if(dMode==='meta') return metaTabela();
  const q=$('dBusca').value.trim().toLowerCase();
  const rows=dRows.filter(d=>(!dSt||d.st.k===dSt)&&(!q||String(d.m).includes(q)||d.n.toLowerCase().includes(q)));
  const el=$('dTab');
  if(!rows.length){el.innerHTML='<tbody><tr><td class="empty">Nenhuma matrícula com esse filtro.</td></tr></tbody>';return;}
  el.innerHTML=`<thead><tr><th>Matrícula</th><th>Cliente</th><th>Status de arrecadação</th>${dMode==='cls'?'<th>Prioridade</th>':''}<th>Pontualidade (STATUS)</th><th class="n">Dia médio pagto</th><th class="n">Dias pagto x venc.</th><th>Meses pagantes</th><th>Último pgto</th><th class="n">% Arrec.</th><th class="n">Saldo de conta</th><th class="n">Saldo parcelado</th><th class="n">Saldo vencido</th><th class="n">Faturado</th><th class="n">Arrecadado</th><th class="n">Fat. médio/mês</th><th class="n">Arrec. média/mês pagante</th><th class="n" title="NFC + NFA, sem parcelas futuras">Fat. em aberto</th><th class="n">Dia venc.</th><th>Município</th><th>Classificação</th><th>Carteira</th><th>Ação</th></tr></thead><tbody>`+
  rows.map(d=>`<tr><td class="mono">${d.m}</td><td class="name" title="${esc(d.n)}">${esc(d.n)}</td><td><span class="sa ${d.st.k}">${d.st.t}</span>${d.aj?` <span class="tag aj" title="${esc(d.aj)}">ajuste manual</span>`:''}</td>${dMode==='cls'?`<td>${pillPr(d)}</td>`:''}<td>${d.pt?`<span class="sa ${PTC[d.pt]||''}">${esc(d.pt)}</span>`:'—'}</td><td class="n">${typeof d.dmp==='number'?N1(d.dmp):'—'}</td><td class="n">${typeof d.dpv==='number'?N1(d.dpv):'—'}</td>`+
   `<td><span class="spark" title="${MESES.map((m,i)=>m+': '+(d.a[i]>0?R(d.a[i]):'sem pagamento')).join(' · ')}">${d.a.map((x,i)=>`<i class="${x>0?'p':(d.f[i]?'n':'')}"></i>`).join('')}</span> <span class="mono">${d.mp}/${MONTHS.length}</span></td>`+
   `<td>${mesNome(d.ult)}</td><td class="n ${pctClass(d.pct)}">${P(d.pct)}</td><td class="n"><b>${R(d.s)}</b></td><td class="n">${R(d.sp)}</td><td class="n">${R(d.sv)}</td><td class="n">${R(d.F)}</td><td class="n">${R(d.A)}</td>`+
   `<td class="n">${R(d.fmm)}</td><td class="n">${R(d.amp)}</td><td class="n">${N(d.qv)}</td><td class="n">${d.vd??'—'}</td><td>${esc(d.c)}</td><td>${esc(d.cl)}</td><td>${esc(d.cart||'Sem Carteira')}</td><td>${esc(d.ac||'—')}</td></tr>`).join('')+
  `</tbody><tfoot><tr><td colspan="${dMode==='cls'?9:8}">Total (${rows.length})</td><td class="n">${P(sum(rows.map(d=>d.F))?sum(rows.map(d=>d.A))/sum(rows.map(d=>d.F)):NaN)}</td><td class="n">${R(sum(rows.map(d=>d.s)))}</td><td class="n">${R(sum(rows.map(d=>d.sp)))}</td><td class="n">${R(sum(rows.map(d=>d.sv)))}</td><td class="n">${R(sum(rows.map(d=>d.F)))}</td><td class="n">${R(sum(rows.map(d=>d.A)))}</td><td colspan="2"></td><td class="n">${N(sum(rows.map(d=>d.qv)))}</td><td colspan="5"></td></tr></tfoot>`;
}
$('dClose').addEventListener('click',()=>{const g=$('dlg');g.close?g.close():g.removeAttribute('open');});
$('dlg').addEventListener('click',e=>{if(e.target===e.currentTarget){const r=e.currentTarget.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.currentTarget.close();}});
$('dBusca').addEventListener('input',dTabela);
$('btnMeta').addEventListener('click',definirMeta);
$('btnMetaPub').addEventListener('click',limparMeta);
$('dChips').addEventListener('click',e=>{const b=e.target.closest('.chip');if(!b)return;dSt=b.dataset.k;[...$('dChips').children].forEach(c=>c.classList.toggle('on',c===b));dTabela();});
$('cad').addEventListener('click',e=>{const c=e.target.closest('.pc[data-k]');if(c)abrirCad(c.dataset.k);});
$('cad').addEventListener('keydown',e=>{const c=e.target.closest('.pc[data-k]');if(c&&(e.key==='Enter'||e.key===' ')){e.preventDefault();abrirCad(c.dataset.k);}});
$('kpis').addEventListener('click',e=>{const b=e.target.closest('.dl');if(b){e.stopPropagation();exportPrio(b.dataset.dl,b);return;} if(e.target.closest('[data-open="meta"]'))abrirMeta(); else if(e.target.closest('[data-open="cad"]'))abrirCad(''); else if(e.target.closest('[data-open="ven"]'))abrirPrio(null,null,null,true);});
$('kpis').addEventListener('keydown',e=>{if(e.target.closest('.dl'))return; const k=e.target.closest('[data-open]'); if(k&&(e.key==='Enter'||e.key===' ')){e.preventDefault(); k.dataset.open==='ven'?abrirPrio(null,null,null,true):k.dataset.open==='meta'?abrirMeta():abrirCad('');}});
$('segPareto').addEventListener('click',e=>{const b=e.target.closest('button[data-m]');if(!b)return;PARETO_M=b.dataset.m;[...$('segPareto').children].forEach(x=>x.classList.toggle('on',x===b));charts(filtered());});
const abrirGrupo=k=>CLS_DIM==='mc'?abrirPrio(null,null,k):abrirPrio(null,k);
$('tCls').addEventListener('click',e=>{const r=e.target.closest('tr.rclick');if(r)abrirGrupo(r.dataset.cl);});
$('tCls').addEventListener('keydown',e=>{const r=e.target.closest('tr.rclick');if(r&&(e.key==='Enter'||e.key===' ')){e.preventDefault();abrirGrupo(r.dataset.cl);}});
$('critLeg').addEventListener('click',e=>{const r=e.target.closest('.cm-lin');if(r)abrirPrio(r.dataset.p);});
$('critLeg').addEventListener('keydown',e=>{const r=e.target.closest('.cm-lin');if(r&&(e.key==='Enter'||e.key===' ')){e.preventDefault();abrirPrio(r.dataset.p);}});
$('segTop').addEventListener('click',e=>{const b=e.target.closest('button[data-v]');if(!b)return;TOP_PR=b.dataset.v;[...$('segTop').children].forEach(x=>x.classList.toggle('on',x===b));tabTop(filtered());});
$('segCls').addEventListener('click',e=>{const b=e.target.closest('button[data-v]');if(!b)return;CLS_DIM=b.dataset.v;[...$('segCls').children].forEach(x=>x.classList.toggle('on',x===b));tabCls(filtered());});
['prio','prioTop'].forEach(id=>$(id).addEventListener('click',e=>{const b=e.target.closest('.dl');if(b){e.stopPropagation();exportPrio(b.dataset.dl,b);}},true));
['prio','prioTop'].forEach(id=>$(id).addEventListener('keydown',e=>{if(e.target.closest('.dl'))e.stopPropagation();},true));
['prio','prioTop'].forEach(id=>$(id).addEventListener('click',e=>{const c=e.target.closest('.pc[data-p]');if(c)abrirPrio(c.dataset.p);}));
['prio','prioTop'].forEach(id=>$(id).addEventListener('keydown',e=>{const c=e.target.closest('.pc[data-p]');if(c&&(e.key==='Enter'||e.key===' ')){e.preventDefault();abrirPrio(c.dataset.p);}}));

/* ---------- download Excel por prioridade ---------- */
const ICON_DL='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/></svg>';
let DL=null, toastT=0;
function toast(t){const el=$('toast');el.textContent=t;el.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>el.hidden=true,4000);}
async function iniciarDL(){
  try{DL=window.claude&&window.claude.use?await window.claude.use('downloads'):null;}catch(e){DL=null;}
}
async function salvarArquivo(filename,blob){
  if(DL) return DL.save({filename,data:blob});
  const url=URL.createObjectURL(blob), a=document.createElement('a'); a.href=url; a.download=filename; a.rel='noopener';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),60000);
  return {status:'direto'};
}
function avisoSalvo(r,fname){ if(!r) return; if(r.status==='saved') toast(`Arquivo ${fname} salvo.`); else if(r.status==='direto') toast(`Download de ${fname} iniciado.`); }
const semAcento=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function exportPrio(p,btn){
  if(VAZIO){toast(MSG_VAZIO);return;}
  if(!window.XLSX){toast('O leitor de planilhas não carregou. Recarregue a página.');return;}
  const ven=p==='VENCIDO';
  const rows=ven?filtered().filter(d=>d.sv>0).sort((a,b)=>b.sv-a.sv):filtered().filter(d=>d.pr===p).sort((a,b)=>b.s-a.s);
  if(!rows.length){toast(ven?'Nenhuma matrícula com saldo vencido no filtro atual.':'Nenhuma matrícula nesse nível com o filtro atual.');return;}
  const nm=MONTHS.length, ult=i=>i<0?'':`${MESES[i]}/${MONTHS[i].slice(0,4)}`;
  const cols=[
    ['Matrícula',d=>d.m,null,12],['Cliente',d=>d.n,null,42],['Município',d=>d.c,null,18],['Bairro',d=>d.b||'',null,18],
    ['Classificação',d=>d.cl||'',null,18],['Categoria',d=>d.cat||'',null,14],['Carteira',d=>d.cart||'Sem Carteira',null,18],['Macro cluster',d=>mcNome(d.mc),null,14],['Ação',d=>d.ac||'',null,20],['Situação',d=>d.sr||d.sit||'',null,12],
    ['Prioridade',d=>d.pr,null,11],['Prioridade calculada',d=>d.prCalc||d.pr,null,12],['Ajuste manual',d=>d.aj||'',null,48],['Status de arrecadação',d=>d.st.t,null,26],
    ['% arrecadado',d=>d.F?d.A/d.F:null,'0.0%',12],[`Faturado ${PERIODO}`,d=>d.F,'#,##0.00',16],[`Arrecadado ${PERIODO}`,d=>d.A,'#,##0.00',16],
    ['Saldo (fat - arr)',d=>d.sa,'#,##0.00',15],['Saldo de conta',d=>d.s,'#,##0.00',16],['Saldo parcelado',d=>d.sp,'#,##0.00',16],['Saldo vencido (sem parcelamento)',d=>d.sv,'#,##0.00',16],['Faturas em aberto (NFC+NFA)',d=>d.qv,'0',12],['Qtd faturas (com parcelas)',d=>d.q,'0',12],['NFC',d=>d.nfc??'',null,7],['NFA',d=>d.nfa??'',null,7],['PARC',d=>d.pq??'',null,7],
    ['Fat. médio/mês',d=>d.fmm,'#,##0.00',14],['Arrec. média/mês pagante',d=>d.amp,'#,##0.00',16],
    ['Meses pagantes',d=>d.mp,'0',10],['Último pagamento',d=>ult(d.ult),null,12],['Dia de vencimento',d=>d.vd??'',null,10],['Pontualidade (STATUS)',d=>d.pt||'',null,14],['Dia médio de pagamento',d=>typeof d.dmp==='number'?d.dmp:'',null,12],['Média dias pagto x venc.',d=>typeof d.dpv==='number'?d.dpv:'',null,12],
    ['Faturado do mês',d=>d.fm??0,'#,##0.00',14],['Arrecadado do mês',d=>d.am??0,'#,##0.00',14],
    ...MONTHS.map((k,i)=>[`Fat ${MESES[i]}/${k.slice(2,4)}`,d=>d.f[i]??null,'#,##0.00',12]),
    ...MONTHS.map((k,i)=>[`Arr ${MESES[i]}/${k.slice(2,4)}`,d=>d.a[i]??null,'#,##0.00',12])
  ];
  const aoa=[cols.map(c=>c[0]),...rows.map(d=>cols.map(c=>{const v=c[1](d);return v==null?'':(typeof v==='number'&&c[2]==='#,##0.00'?Math.round(v*100)/100:v);}))];
  const ws=XLSX.utils.aoa_to_sheet(aoa);
  cols.forEach((c,j)=>{if(!c[2])return;for(let i=1;i<=rows.length;i++){const ref=XLSX.utils.encode_cell({r:i,c:j});if(ws[ref]&&typeof ws[ref].v==='number')ws[ref].z=c[2];}});
  ws['!cols']=cols.map(c=>({wch:c[3]})); ws['!autofilter']={ref:XLSX.utils.encode_range({s:{r:0,c:0},e:{r:rows.length,c:cols.length-1}})};
  ws['!freeze']={xSplit:2,ySplit:1};
  const info=[[ven?'Top GC Interior – Matrículas com saldo vencido':'Top GC Interior – Prioridade '+p],[],['Critério',ven?'Saldo vencido maior que zero, do maior para o menor':CRIT[p]],['Ação sugerida',ven?'Ver a coluna Prioridade de cada matrícula':ACAO[p]],['Matrículas',rows.length],
    ['% do total de matrículas',filtered().length?rows.length/filtered().length:0],[ven?'Saldo vencido':'Saldo de conta',sum(rows.map(d=>ven?d.sv:d.s))],
    ['Período (filtro de mês)',PERIODO],['Mês de referência',$('refMes').textContent],['Filtro município',fMun.value||'Todos'],['Filtro classificação',fCls.value||'Todas'],['Filtro matrícula',fMat.value.trim()||'Todas'],
    ['Fonte',`${META.file} · ${META.origem}`],['Gerado em',dtBR(new Date())]];
  const wi=XLSX.utils.aoa_to_sheet(info); if(wi.B6)wi.B6.z='0.0%'; if(wi.B7)wi.B7.z='#,##0.00'; wi['!cols']=[{wch:26},{wch:70}];
  const wb=XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb,ws,'Matrículas'); XLSX.utils.book_append_sheet(wb,wi,'Critério');
  const buf=XLSX.write(wb,{type:'array',bookType:'xlsx'});
  const fname=`TopGC_Interior_${ven?'Saldo_Vencido':'Prioridade_'+semAcento(p)}_${MONTHS[nm-1]||''}${SEL.mun.size===1?'_'+semAcento(fMun.value).replace(/[^A-Za-z0-9]+/g,'_'):SEL.mun.size>1?'_'+SEL.mun.size+'_municipios':''}.xlsx`;
  if(btn)btn.disabled=true;
  salvarArquivo(fname,new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})).then(r=>avisoSalvo(r,fname))
   .catch(e=>{const c=e&&e.code;if(c==='declined')return;if(c==='rate_limited')toast('Já existe um download aguardando confirmação.');else if(c==='too_large')toast('Arquivo grande demais para baixar aqui.');else toast('Não foi possível baixar o arquivo nesta visualização.');})
   .finally(()=>{if(btn)btn.disabled=VAZIO;});
}

/* ---------- Resumo executivo em PDF (1 página A4) ---------- */
const JSPDF={src:'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',integrity:'sha512-qZvrmS2ekKPF2mSznTQsxqPgnpkI4DNTlrdUmTzrDgektczlKNRRhy5X5AAOnx5S09ydFYWWNSfcEqDTTHgtNA=='};
function carregarScript(o){return new Promise((res,rej)=>{if(window.jspdf)return res();const s=document.createElement('script');s.src=o.src;s.integrity=o.integrity;s.crossOrigin='anonymous';s.referrerPolicy='no-referrer';s.onload=()=>res();s.onerror=()=>rej(new Error('Não foi possível carregar o gerador de PDF.'));document.head.appendChild(s);});}
const pdfTxt=s=>String(s??'').replace(/[–—]/g,'-').replace(/≥/g,'>=').replace(/≤/g,'<=').replace(/[▲]/g,'+').replace(/[▼]/g,'-').replace(/−/g,'-').replace(/[^\x00-\xFF…]/g,'');
const hex=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
const miPdf=v=>'R$ '+(v/1e6).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+' Mi';
async function gerarResumoPDF(btn){
  if(VAZIO){toast(MSG_VAZIO);return;}
  btn.disabled=true; toast('Gerando o resumo executivo…');
  try{
    await carregarScript(JSPDF);
    const {jsPDF}=window.jspdf; const doc=new jsPDF({unit:'mm',format:'a4',orientation:'portrait'});
    const C={mar:'#123A7A',az:'#2A60B8',cl:'#4A86D2',tri:'#DCE6EE',pre:'#05050D',mut:'#5b6578',lin:'#d9dee6',soft:'#EEF4F8',lar:'#C2560C',ok:'#1f8a70'};
    const font=(sz,b,c)=>{doc.setFont('helvetica',b?'bold':'normal');doc.setFontSize(sz);doc.setTextColor(...hex(c||C.pre));};
    const T=(s,x,y,o={})=>{font(o.sz||8,o.b,o.c);doc.text(pdfTxt(s),x,y,{align:o.al||'left',charSpace:o.cs||0});return doc.getTextWidth(pdfTxt(s));};
    const fill=c=>doc.setFillColor(...hex(c)), draw=c=>doc.setDrawColor(...hex(c));
    const rows=filtered(), M=10, W=190;
    const F=sum(rows.map(d=>d.F)),A=sum(rows.map(d=>d.A)),S=sum(rows.map(d=>d.s)),SP=sum(rows.map(d=>d.sp)),SV=sum(rows.map(d=>d.sv));
    const fm=sum(rows.map(d=>d.fm)),am=sum(rows.map(d=>d.am)),last=MONTHS.length-1,nFat=rows.filter(d=>d.f[last]).length;
    const mesRef=$('refMes').textContent, mesLbl=mesRef.split('/')[0];
    const upd=(META.modificado||'').split(',')[0];
    /* cabeçalho */
    fill(C.mar); doc.roundedRect(M,M,W,24,2,2,'F');
        const logo=document.querySelector('.logo-box img'); if(logo&&logo.complete&&logo.naturalWidth){try{doc.addImage(logo,'PNG',14,15.6,34,12.1);}catch(e){}}
    draw('#7f9cd0'); doc.setLineWidth(.25); doc.line(52,14,52,30);
    const w1=T('ACOMPANHAMENTO GC',55,20.5,{sz:13,b:1,c:'#ffffff'}); T('|  Interior',55+w1+2,20.5,{sz:13,c:'#c9d6ea'});
    T('INTERIOR · BASE TOP GC · FATURAMENTO, ARRECADAÇÃO E COBRANÇA',55,26,{sz:6.3,c:'#c9d6ea'});
    T('Mês de referência',196,17,{sz:6.3,c:'#c9d6ea',al:'right'}); T(mesRef,196,22.6,{sz:11,b:1,c:'#ffffff',al:'right'});
    T(`Última atualização: ${upd}`,196,27.6,{sz:6.3,c:'#c9d6ea',al:'right'});
    const lst=(s,todos)=>s.size?(s.size>3?`${s.size} selecionados`:[...s].join(', ')):todos;
    T(`Filtros · Mês: ${SEL.mes.size?PERIODO:'Todos'} · Município: ${lst(SEL.mun,'Todos')} · Classificação: ${lst(SEL.cls,'Todas')} · Matrícula: ${lst(SEL.mat,'Todas')} · ${N(rows.length)} matrículas`,M,38.3,{sz:6.6,c:C.mut});
    /* barras */
    let y=41; draw(C.lin); doc.setLineWidth(.2); fill('#ffffff'); doc.rect(M,y,W,32,'FD'); fill(C.mar); doc.rect(M,y,2.6,32,'F');
    const barra=(yy,tit,sub,dir,pct,cor)=>{const tw=T(tit,16,yy,{sz:8.6,b:1,c:C.mar}); T(sub,16+tw+1,yy,{sz:6.4,c:C.mut});
      const pw=T(P(pct),196,yy,{sz:10.5,b:1,c:C.mar,al:'right'}); T(dir,196-pw-1.5,yy,{sz:7,c:C.mut,al:'right'});
      fill(C.tri); doc.rect(16,yy+2,180,3.2,'F'); fill(cor); doc.rect(16,yy+2,180*Math.max(0,Math.min(1,pct)),3.2,'F');};
    const pm=fm?am/fm:0, p=F?A/F:0;
    const mesC=mesRef.charAt(0)+mesRef.slice(1).toLowerCase(), cw2=(180-8)/3;
    [[`FATURADO DO MÊS · ${mesC}`,R(fm),`${nFat}/${rows.length} faturadas`,C.mar],[`ARRECADADO DO MÊS · ${mesC}`,R(am),`${P(pm)} do fat. do mês`,C.cl],['SALDO EM ABERTO · SALDO DE CONTA',R(S),`vencido ${miPdf(SV)}`,C.lar]].forEach(([l,v,nt,cor],k)=>{
      const x=16+k*(cw2+4); fill(cor); doc.roundedRect(x,y+12.6,cw2,11,1.2,1.2,'F');
      T(l,x+3,y+15.8,{sz:5.8,b:1,c:'#dbe6f6'}); T(v,x+3,y+20.6,{sz:10.5,b:1,c:'#ffffff'}); T(nt,x+cw2-3,y+20.6,{sz:6,c:'#eef4fb',al:'right'});});
    barra(y+5.5,'ARREC x FAT. ACUMULADO',`· ${PERIODO}`,`${miPdf(A)} de ${miPdf(F)} ·`,p,C.cl);
    draw(C.tri); doc.line(16,y+25.5,196,y+25.5);
    T(`Matrículas ${N(rows.length)}   ·   ${F>=A?'Saldo fat - arr no período '+R(F-A):'Arrecadado acima do faturado '+R(A-F)}   ·   Saldo parcelado ${miPdf(SP)} · vencido ${miPdf(SV)}   ·   Atualização cadastral ${N(rows.filter(d=>d.pend.length).length)} matrículas`,16,y+29.6,{sz:6.4,c:C.mut});
    /* prioridade */
    y=77; T('PRIORIDADE DE COBRANÇA',M,y,{sz:8.6,b:1,c:C.mar}); draw(C.cl); doc.setLineWidth(.35); doc.line(M,y+1.3,M+W,y+1.3);
    y+=3.5; const cw=(W-6)/3, cores={'CRÍTICA':'#B42318','ALTA':'#E8710A','MÉDIA':'#F2B53A'}, totS=S||1;
    ['CRÍTICA','ALTA','MÉDIA'].forEach((pr,i)=>{const x=M+i*(cw+3), r=rows.filter(d=>d.pr===pr), s=sum(r.map(d=>d.s));
      draw(C.lin); doc.setLineWidth(.2); fill('#ffffff'); doc.rect(x,y,cw,23,'FD'); fill(cores[pr]); doc.rect(x,y,cw,1.3,'F');
      T(pr,x+3,y+5.6,{sz:8,b:1,c:C.mar});
      const nw=T(N(r.length),x+3,y+11,{sz:11,b:1,c:C.mar}); const mw=T(' matrículas',x+3+nw,y+11,{sz:7}); T(`${P(rows.length?r.length/rows.length:0)} do total`,x+3+nw+mw+1.5,y+11,{sz:6.4,b:1,c:C.mut});
      const sw=T(R(s),x+3,y+15.6,{sz:8,b:1}); T(`(${P(s/totS)})`,x+3+sw+1.2,y+15.6,{sz:6.4,c:C.mut});
      T(`parcelado ${R(sum(r.map(d=>d.sp)))} · vencido ${R(sum(r.map(d=>d.sv)))}`,x+3,y+19.2,{sz:5.6,c:C.mut});
      const aw=T('Ação:',x+3,y+22,{sz:5.8,b:1}); T(doc.splitTextToSize(pdfTxt(ACAO[pr]),cw-6-aw)[0],x+3+aw+1,y+22,{sz:5.8});});
    /* gráficos */
    y=107; const gw=(W-4)/2;
    const graf=(x,tit,sub,ch,nota)=>{draw(C.lin); fill('#ffffff'); doc.rect(x,y,gw,72,'FD'); const tw=T(tit,x+3,y+5.2,{sz:8.2,b:1,c:C.mar}); T(sub,x+3+tw+1.5,y+5.2,{sz:5.8,c:C.mut}); draw(C.cl); doc.line(x+3,y+6.6,x+gw-3,y+6.6);
      if(ch){const img=ch.toBase64Image('image/png',1), r=ch.canvas.width/ch.canvas.height; let iw=gw-6, ih=iw/r; const mh=nota?56:61; if(ih>mh){ih=mh;iw=ih*r;} doc.addImage(img,'PNG',x+(gw-iw)/2,y+8,iw,ih);}
      if(nota){font(5.6,0,C.mut); doc.text(doc.splitTextToSize(pdfTxt(nota),gw-6).slice(0,2),x+3,y+67.6);}};
    graf(M,'FATURAMENTO X ARRECADAÇÃO',`${PERIODO} · Delta = diferença vs mês anterior (R$ mi)`,chCol,null);
    graf(M+gw+4,'MACRO CLUSTER',`Pareto 80/20 · ${(document.querySelector('#segPareto .on')||{}).textContent||''}`,chLin,($('paretoNota').innerText||'').replace(' · clique numa barra para ver as matrículas',''));
    /* resumo executivo */
    y=183; const itens=[...document.querySelectorAll('#resumo li')].map(li=>li.innerText); font(6.9,0,'#ffffff');
    const linhas=itens.map(t=>doc.splitTextToSize(pdfTxt(t),W-11)); const hR=9+sum(linhas.map(l=>l.length))*3.15+1;
    fill(C.mar); doc.roundedRect(M,y,W,hR,1.6,1.6,'F'); T('RESUMO EXECUTIVO',M+3,y+5.4,{sz:8.2,b:1,c:'#ffffff'});
    let yy=y+10; linhas.forEach(l=>{fill('#9fc0ec'); doc.circle(M+4,yy-1,.55,'F'); font(6.9,0,'#ffffff'); doc.text(l,M+6.5,yy); yy+=l.length*3.15;});
    /* tabelas top 5 */
    y=y+hR+4.5;
    const cols=[['#',5,'r'],['Matrícula',15],['Cliente',30],['Município',17],['Macro cluster',18],['Faturado',18,'r'],['Arrecadado',18,'r'],['% Arrec.',11,'r'],['Saldo (fat-arr)',17,'r'],['Saldo de conta',18,'r'],['Fat. abertas',9,'r'],['Prioridade',14]];
    const tabela=(tit,lista,cor)=>{T(tit,M,y,{sz:8.2,b:1,c:C.mar}); draw(cor); doc.setLineWidth(.35); doc.line(M,y+1.3,M+W,y+1.3); y+=2.6;
      fill(C.mar); doc.rect(M,y,W,4.6,'F'); let x=M; cols.forEach(([h,w,a])=>{T(h,a?x+w-1:x+1,y+3.2,{sz:5.6,b:1,c:'#ffffff',al:a?'right':'left'}); x+=w;}); y+=4.6;
      if(!lista.length){T('Nenhuma matrícula no filtro atual.',M+2,y+3.6,{sz:6.4,c:C.mut}); y+=5.2; return;}
      lista.forEach((d,i)=>{if(i%2){fill('#f4f6f9'); doc.rect(M,y,W,4.7,'F');}
        const v=[String(i+1),String(d.m),d.n,d.c,mcNome(d.mc),R(d.F),R(d.A),P(d.pct),R(d.sa),R(d.s),N(d.qv),d.pr]; let x=M;
        cols.forEach(([h,w,a],j)=>{font(5.9,j===9,j===11?{'CRÍTICA':'#B42318','REGULAR':C.mar}[d.pr]||C.pre:(j===7?(d.pct<.5?'#B42318':d.pct<.95?C.lar:C.mar):C.pre));
          let s=pdfTxt(v[j]); while(doc.getTextWidth(s)>w-1.6&&s.length>3) s=s.slice(0,-2)+'…'; if(doc.getTextWidth(s)>w-1.6) s=s.slice(0,-1);
          doc.text(s,a?x+w-1:x+1,y+3.3,{align:a?'right':'left'}); x+=w;});
        draw(C.lin); doc.setLineWidth(.1); doc.line(M,y+4.7,M+W,y+4.7); y+=4.7;});
      y+=4.2;};
    const crit=rows.filter(d=>d.pr==='CRÍTICA').sort((a,b)=>b.s-a.s).slice(0,5);
    const reg=rows.filter(d=>d.pr==='REGULAR').sort((a,b)=>b.F-a.F).slice(0,5);
    tabela('TOP 5 CRÍTICAS · por saldo de conta',crit,'#B42318');
    tabela('TOP 5 REGULARES · por faturamento',reg,C.cl);
    T(`Gerado em ${dtBR(new Date())} · Fonte: ${META.file||''} · Período ${PERIODO}`,M,292,{sz:5.4,c:C.mut});
    if(y>288) console.warn('resumo passou da página',y);
    const fname=`TopGC_Interior_Resumo_Executivo_${MONTHS[last]||''}.pdf`;
    avisoSalvo(await salvarArquivo(fname,doc.output('blob')),fname);
  }catch(e){const c=e&&e.code; if(c==='declined'){} else if(c==='rate_limited') toast('Já existe um download aguardando confirmação.'); else toast(e&&e.message&&!c?e.message:'Não foi possível gerar o resumo nesta visualização.');}
  finally{btn.disabled=VAZIO;}
}

$('btnResumo').addEventListener('click',e=>gerarResumoPDF(e.currentTarget));

/* ---------- balão com o motivo da prioridade ---------- */
function motivoPr(d){
  const p=d.pct, s=d.sv||0, q=d.qv||0, pc=P(p), sv=R(s);
  let raw=(p<0.5||s>=1e6)?'CRÍTICA':(p<0.75||s>=3e5)?'ALTA':(p<0.95||s>=1e5)?'MÉDIA':(s>0&&q>1)?'BAIXA':'REGULAR';
  const travou=p>=0.95&&(raw==='CRÍTICA'||raw==='ALTA'); const calc=travou?'MÉDIA':raw;
  const m=[];
  if(raw==='CRÍTICA'){ if(p<0.5) m.push(`% arrecadado de ${pc} (abaixo de 50%)`); if(s>=1e6) m.push(`saldo vencido de ${sv} (≥ R$ 1 mi)`); }
  else if(raw==='ALTA'){ if(p>=0.5&&p<0.75) m.push(`% arrecadado de ${pc} (entre 50% e 74,9%)`); if(s>=3e5) m.push(`saldo vencido de ${sv} (≥ R$ 300 mil)`); }
  else if(raw==='MÉDIA'){ if(p>=0.75&&p<0.95) m.push(`% arrecadado de ${pc} (entre 75% e 94,9%)`); if(s>=1e5) m.push(`saldo vencido de ${sv} (≥ R$ 100 mil)`); }
  else if(raw==='BAIXA'){ m.push(`% arrecadado de ${pc} (≥ 95%)`,`saldo vencido de ${sv} (< R$ 100 mil)`,`${N(q)} faturas em aberto (mais de 1)`); }
  else { m.push(`% arrecadado de ${pc} (≥ 95%)`,`saldo vencido de ${sv} (< R$ 100 mil)`,`${N(q)} fatura${q===1?'':'s'} em aberto (até 1)`); }
  let h=`<b class="tp-h p-${d.pr}">${d.pr}</b><div class="tp-m">${d.m} · ${esc(d.n)}</div><div class="tp-l">Por quê:</div><ul>${m.map(x=>`<li>${x}</li>`).join('')}</ul>`;
  if(travou) h+=`<div class="tp-n">A regra daria <b>${raw}</b>, mas quem arrecadou 95% ou mais fica no máximo em MÉDIA.</div>`;
  if(d.aj) h+=`<div class="tp-n"><b>Ajuste manual:</b> ${esc(AJUSTES[d.m]?.motivo||'')} · pela regra seria <b>${calc}</b>.</div>`;
  return h;
}
const pillPr=d=>`<span class="pill p-${d.pr} tp" tabindex="0" data-m="${d.m}">${d.pr}</span>`;
(function(){
  const tip=document.createElement('div'); tip.id='tipPr'; tip.setAttribute('role','tooltip'); tip.hidden=true; document.body.appendChild(tip);
  const achar=m=>DATA.find(x=>String(x.m)===String(m));
  const mostrar=el=>{const d=achar(el.dataset.m); if(!d) return; tip.innerHTML=motivoPr(d); tip.hidden=false;
    const host=el.closest('dialog')||document.body; if(tip.parentNode!==host) host.appendChild(tip);
    const r=el.getBoundingClientRect(), w=tip.offsetWidth, h=tip.offsetHeight;
    let x=r.left+r.width/2-w/2; x=Math.max(8,Math.min(x,window.innerWidth-w-8));
    let y=r.top-h-10; let emb=false; if(y<8){y=r.bottom+10;emb=true;}
    tip.style.left=x+'px'; tip.style.top=y+'px'; tip.classList.toggle('emb',emb);
    tip.style.setProperty('--ax',(r.left+r.width/2-x)+'px');};
  const esconder=()=>{tip.hidden=true;};
  document.addEventListener('mouseover',e=>{const el=e.target.closest('.pill.tp'); if(el) mostrar(el);});
  document.addEventListener('mouseout',e=>{const el=e.target.closest('.pill.tp'); if(el&&!el.contains(e.relatedTarget)) esconder();});
  document.addEventListener('focusin',e=>{const el=e.target.closest('.pill.tp'); if(el) mostrar(el);});
  document.addEventListener('focusout',e=>{if(e.target.closest('.pill.tp')) esconder();});
  document.addEventListener('click',e=>{const el=e.target.closest('.pill.tp'); if(el){e.stopPropagation(); tip.hidden?mostrar(el):esconder();} else esconder();},true);
  window.addEventListener('scroll',esconder,true);
})();

function render(){
  const rows=filtered(), parts=[];
  const lista=(s,n)=>s.size>3?`${s.size} ${n}`:esc([...s].join(', '));
  if(SEL.mun.size)parts.push('Município: <b>'+lista(SEL.mun,'municípios')+'</b>');
  if(SEL.cls.size)parts.push('Classificação: <b>'+lista(SEL.cls,'classificações')+'</b>');
  if(SEL.mat.size)parts.push('Matrícula: <b>'+lista(SEL.mat,'matrículas')+'</b>');
  if(SEL.mes.size)parts.unshift('Mês: <b>'+esc(PERIODO)+'</b>');
  $('activeFilter').innerHTML=VAZIO?MSG_VAZIO:(parts.length?parts.join(' · '):'Sem filtro: <b>todas as matrículas do Interior</b>')+` · ${rows.length} matrícula(s)`;
  const k=kpis(rows);charts(rows);tabCls(rows);tabTop(rows);prio(rows);cad(rows);legendaCriterios(rows);resumo(rows,k);
}
$('btnReset').addEventListener('click',()=>{const tinhaMes=SEL.mes.size>0;SEL.mes.clear();SEL.mun.clear();SEL.cls.clear();SEL.mat.clear();msFechar();msRefresh();if(tinhaMes&&DS_ATUAL)calcular();else render();});

/* ---------- leitura dos arquivos ---------- */
const ehPlanilha=n=>/\.(xlsx|xls)$/i.test(n)&&!n.startsWith('~$')&&!n.startsWith('.');
const ehAjustes=n=>/ajuste/i.test(n);
const MSG_LAYOUT='Nenhuma planilha tem o layout da aba "Top GC". Colunas obrigatórias: MATRICULA, CIDADE, CLASSIFICAÇÃO, uma coluna de saldo (TOTAL VENCIDO, SALDO VENCIDO ou SALDO TOTAL), FAT. REF.01… e Arrec Ref.01….';
function lerPlanilha(buf){
  if(!window.XLSX) throw new Error('O leitor de planilhas não carregou. Verifique a conexão e recarregue a página.');
  return XLSX.read(new Uint8Array(buf),{type:'array',cellDates:false}); // Uint8Array: aceita também arquivos vindos da página de introdução
}
const matriz=ws=>XLSX.utils.sheet_to_json(ws,{header:1,raw:true,defval:null});
/** Base: primeira aba com o cabeçalho MATRICULA + coluna de saldo; depois complementa com as abas "Base Fat2", "Base Arrecadação" e "Base Saldo" (mesma regra do original). */
function lerBase(wb){
  let lastErr=null;
  for(const name of wb.SheetNames){
    try{const r=C.lerAba(matriz(wb.Sheets[name]),new Date().getFullYear()); if(r){r.sheet=name;
      try{r.abasExtras=C.enriquecer({nomes:wb.SheetNames,matriz:n=>matriz(wb.Sheets[n])},r,Math.floor(Date.now()/864e5)+25569);}catch(e){r.abasExtras=[];}
      return r;}}catch(e){lastErr=e;}
  }
  if(lastErr) throw lastErr;
  return null;
}
function lerArqAjustes(wb){
  for(const name of wb.SheetNames){const r=C.lerAjustes(matriz(wb.Sheets[name])); if(r) return r;}
  throw new Error('não tem uma aba com as colunas Matricula, Prioridade, Motivo e Data.');
}
/**
 * Recebe a lista de arquivos (da pasta ou escolhidos) e monta a base.
 * cands: [{name, path, get:()=>Promise<File>}]
 */
async function carregarArquivos(cands,origem,novoModo){
  const files=[];
  for(const c of cands){try{const f=await c.get();files.push({c,f});}catch(e){}}
  if(!files.length) throw new Error(`Nenhuma planilha (.xlsx ou .xls) encontrada em ${esc(origem.nome)} (incluindo subpastas).`);
  const aj=files.filter(x=>ehAjustes(x.c.name)).sort((a,b)=>b.f.lastModified-a.f.lastModified);
  const base=files.filter(x=>!ehAjustes(x.c.name));
  // base: prioriza nomes com TOP GC/GC/TOP/PRODUÇÃO/INTERIOR/LAGOS e depois o arquivo mais novo
  const score=n=>(/top[_\s-]*gc/i.test(n)?4:0)+(/\bgc\b|gc[_\s-]|top/i.test(n)?2:0)+(/produ|interior|lagos/i.test(n)?1:0);
  base.sort((x,y)=>score(y.c.name)-score(x.c.name)||y.f.lastModified-x.f.lastModified);
  const tentados=[]; let r=null, usado=null;
  for(const x of base.slice(0,25)){
    if(x.f.size>60e6){tentados.push(`${x.c.path}: arquivo acima de 60 MB`);continue;}
    try{ r=lerBase(lerPlanilha(await x.f.arrayBuffer())); if(r){usado=x;break;} tentados.push(`${x.c.path}: nenhuma aba com as colunas MATRICULA e saldo (TOTAL VENCIDO, SALDO VENCIDO ou SALDO TOTAL)`); }
    catch(e){tentados.push(`${x.c.path}: ${e.message}`);}
  }
  if(!r) throw new Error(MSG_LAYOUT+(tentados.length?'<ul>'+tentados.slice(0,5).map(t=>`<li>${esc(t)}</li>`).join('')+'</ul>':''));
  // ajustes manuais (opcional)
  let ajustes={}, ajInfo=null, ajErro=null;
  if(aj.length){
    try{const a=lerArqAjustes(lerPlanilha(await aj[0].f.arrayBuffer())); ajustes=a.ajustes; ajInfo={file:aj[0].c.path,n:a.n,modificado:dtBR(new Date(aj[0].f.lastModified))};}
    catch(e){ajErro=`${aj[0].c.path}: ${e.message}`;}
  }
  const meta={origem:origem.rotulo,pasta:origem.nome,file:usado.c.path,sheet:r.sheet,ultPag:r.ultPag||null,modificado:dtBR(new Date(usado.f.lastModified)),carregado:dtBR(new Date()),
    ajustes:ajInfo,ajErro,faltamOpcionais:r.faltamOpcionais,abasExtras:r.abasExtras||[],ignorados:files.filter(x=>x!==usado&&x!==aj[0]).map(x=>x.c.path)};
  modo=novoModo;
  prep({months:r.months,rows:r.rows,ajustes,meta});
  return r;
}

/* ---------- conexão da pasta ---------- */
// Guarda só a referência da última pasta (sem conteúdo), no IndexedDB deste navegador.
const idb={
  open(){return new Promise((res,rej)=>{const r=indexedDB.open('topgc_interior',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});},
  async get(k){try{const db=await this.open();return await new Promise((res,rej)=>{const q=db.transaction('kv').objectStore('kv').get(k);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});}catch(e){return undefined;}},
  async set(k,v){try{const db=await this.open();await new Promise((res,rej)=>{const t=db.transaction('kv','readwrite');t.objectStore('kv').put(v,k);t.oncomplete=res;t.onerror=()=>rej(t.error);});}catch(e){}},
  async del(k){try{const db=await this.open();await new Promise(res=>{const t=db.transaction('kv','readwrite');t.objectStore('kv').delete(k);t.oncomplete=res;t.onerror=res;});}catch(e){}}
};
let pasta=null, pastaPendente=false, modo=null; // modo: 'pasta' | 'lista'
function msg(t,tipo){const m=$('srcMsg');m.hidden=!t;m.className='msg'+(tipo?' '+tipo:'');m.innerHTML=t||'';}
function busy(b){['btnPasta','btnArquivo','btnRecarregar','btnDesconectar'].forEach(id=>$(id).disabled=b);}
function status(){
  const m=META, el=$('srcStatus'), info=$('srcInfo');
  const conectado=!VAZIO;
  if(modo==='retrato'){
    el.innerHTML=`<span title="Retrato com dados" class="dot ok"></span>Retrato gerado em <b>${esc(m.retrato||m.carregado)}</b> · Última atualização da base: <b>${esc(m.modificado)}</b>`;
    el.title=`${m.file}${m.sheet?' (aba '+m.sheet+')':''}`;
    info.className='msg info'; info.innerHTML=`<b>Base:</b> ${esc(m.file)} · ${N(DATA.length)} matrículas, ${MONTHS.length} meses${m.ajustes?` · <b>Ajustes manuais:</b> ${N(m.ajustes.n)} matrícula(s)`:''}<br><b>Arquivo com dados de clientes:</b> compartilhe só com quem pode ver essas informações. Os números não se atualizam sozinhos; para a versão mais nova, gere um novo arquivo na página de introdução.`; info.hidden=false;
    ['btnPasta','btnRecarregar','btnDesconectar','btnArquivo'].forEach(id=>$(id).hidden=true);
    return;
  }
  if(conectado){
    el.innerHTML=`<span title="Dados carregados" class="dot ok"></span>Última atualização: <b>${esc(m.modificado)}</b>`;
    el.title=`${m.file}${m.sheet?' (aba '+m.sheet+')':''} · carregado em ${m.carregado}`;
    const lin=[`<b>${modo==='pasta'||modo==='input'?'Pasta':'Origem'}:</b> ${esc(m.pasta)} · <b>carregado em</b> ${esc(m.carregado)}`,
      `<b>Base:</b> ${esc(m.file)} (aba "${esc(m.sheet)}"${m.abasExtras&&m.abasExtras.length?' + '+m.abasExtras.map(x=>'"'+esc(x)+'"').join(', '):''}, modificado em ${esc(m.modificado)}) · ${N(DATA.length)} matrículas, ${MONTHS.length} meses`,
      m.ajustes?`<b>Ajustes manuais:</b> ${esc(m.ajustes.file)} · ${N(m.ajustes.n)} matrícula(s)`:m.ajErro?`<b>Ajustes manuais:</b> arquivo com erro, não aplicado (veja o aviso abaixo)`:`<b>Ajustes manuais:</b> nenhum arquivo ajustes.xlsx encontrado`];
    if(m.ignorados&&m.ignorados.length) lin.push(`<b>Outros arquivos (não usados):</b> ${m.ignorados.slice(0,6).map(esc).join(', ')}${m.ignorados.length>6?` e mais ${m.ignorados.length-6}`:''}`);
    info.className='msg info'; info.innerHTML=lin.join('<br>'); info.hidden=false;
  } else if(pasta&&pastaPendente){
    el.innerHTML=`<span class="dot warn"></span>Última pasta: <b>${esc(pasta.name)}</b> · clique em <b>Recarregar</b> para permitir a leitura`; el.title='';
    info.hidden=true;
  } else {
    el.innerHTML=`<span class="dot warn"></span><b>${MSG_VAZIO}</b> Clique em <b>Conectar pasta</b> e escolha a pasta com a planilha Top GC do Interior.`; el.title='Os dados são lidos só neste navegador e não são enviados para nenhum lugar.';
    info.hidden=true;
  }
  const tem=conectado||!!pasta;
  $('btnRecarregar').hidden=!tem; $('btnDesconectar').hidden=!tem;
  $('btnPasta').textContent=tem?'Trocar pasta':'Conectar pasta';
}
function avisos(){
  const m=META, a=[];
  if(m.ajErro) a.push(`<b>Ajustes manuais não aplicados</b> — ${esc(m.ajErro)}`);
  if(m.faltamOpcionais&&m.faltamOpcionais.length) a.push(`Colunas opcionais ausentes (os campos ficam vazios ou zerados): ${m.faltamOpcionais.map(esc).join(', ')}.`);
  if(!m.ajustes&&!m.ajErro) a.push('Nenhum arquivo de ajustes manuais (ajustes.xlsx) na pasta: prioridades só pela regra.');
  msg(a.length?a.join('<br>'):'', a.length?'warn':'');
}
async function lerPasta(){
  busy(true); msg('Lendo a pasta…');
  try{const c=[];for await (const x of walk(pasta)) c.push(x); await carregarArquivos(c,{rotulo:'Pasta '+pasta.name,nome:pasta.name},'pasta'); avisos();}
  catch(e){msg(e.message,'err');}
  finally{busy(false); status();}
}
async function* walk(dir,depth=0,path=''){
  for await (const [name,h] of dir.entries()){
    if(name.startsWith('.'))continue;
    if(h.kind==='directory'){if(depth<6) yield* walk(h,depth+1,path+name+'/');}
    else if(ehPlanilha(name)) yield {name,path:path+name,get:()=>h.getFile()};
  }
}
async function permitir(h){
  if(await h.queryPermission({mode:'read'})==='granted') return true;
  return await h.requestPermission({mode:'read'})==='granted';
}
$('btnPasta').addEventListener('click',async()=>{
  if(!window.showDirectoryPicker){ $('inDir').click(); return; }
  try{
    const h=await window.showDirectoryPicker({id:'topgc_interior',mode:'read'});
    pasta=h; pastaPendente=false; await idb.set('pasta',h); await lerPasta();
  }catch(e){
    if(e.name==='AbortError') return;
    $('inDir').click(); // navegador sem permissão para o seletor: usa o modo alternativo (só leitura)
  }
});
$('btnRecarregar').addEventListener('click',async()=>{
  if(pasta){ try{ if(!await permitir(pasta)){msg('Permissão de leitura negada para a pasta.','err');return;} }catch(e){msg('Não foi possível acessar a pasta. Conecte de novo.','err');return;} pastaPendente=false; return lerPasta(); }
  if(modo==='input') return $('inDir').click();
  if(modo==='lista') return $('inFile').click();
});
$('btnDesconectar').addEventListener('click',async()=>{
  pasta=null; pastaPendente=false; modo=null; await idb.del('pasta');
  SEL.mun.clear(); SEL.cls.clear(); SEL.mat.clear(); msFechar();
  const dlg=$('dlg'); if(dlg.open) dlg.close();
  prep(VAZIO_DS); msg('Pasta desconectada. Nenhum dado ficou guardado neste navegador.');
});
$('inDir').addEventListener('change',async e=>{
  const all=[...e.target.files];
  const fl=all.filter(f=>ehPlanilha(f.name)&&(f.webkitRelativePath||'').split('/').length<=8);
  const raiz=(all[0]?.webkitRelativePath||'').split('/')[0]||'pasta';
  if(!all.length) return;
  pasta=null; pastaPendente=false; await idb.del('pasta');
  busy(true); msg('Lendo a pasta…');
  try{await carregarArquivos(fl.map(f=>({name:f.name,path:f.webkitRelativePath||f.name,get:async()=>f})),{rotulo:'Pasta '+raiz,nome:raiz},'input'); avisos();}
  catch(err){msg(err.message,'err');} finally{busy(false); status(); e.target.value='';}
});
$('btnArquivo').addEventListener('click',()=>$('inFile').click());
$('inFile').addEventListener('change',async e=>{
  const fl=[...e.target.files].filter(f=>ehPlanilha(f.name)); if(!e.target.files.length) return;
  pasta=null; pastaPendente=false; await idb.del('pasta');
  busy(true); msg('Lendo a planilha…');
  try{await carregarArquivos(fl.map(f=>({name:f.name,path:f.name,get:async()=>f})),{rotulo:'Arquivo',nome:fl.length===1?fl[0].name:`${fl.length} arquivos escolhidos`},'lista'); avisos();}
  catch(err){msg(err.message,'err');} finally{busy(false); status(); e.target.value='';}
});

/* ---------- inicialização: abre vazio ---------- */
prep(VAZIO_DS);
iniciarDL();
if(!window.Chart||!window.XLSX) msg('Não foi possível carregar as bibliotecas do painel (gráficos/planilhas). Verifique a conexão com a internet e recarregue a página.','err');
const GERADOR=/[?&]gerador=1(&|$)/.test(location.search);
if(window.DADOS_EMBUTIDOS){ modo='retrato'; prep(window.DADOS_EMBUTIDOS); }
else if(!GERADOR) (async()=>{
  await idb.del('dados_int2'); // limpa a cópia da base salva por versões antigas, se existir
  const h=await idb.get('pasta');
  if(h&&h.queryPermission){
    pasta=h;
    try{
      if(await h.queryPermission({mode:'read'})==='granted') await lerPasta();
      else {pastaPendente=true; status();}
    }catch(e){pasta=null; status();}
  }
})();

/* ---------- retrato: um arquivo .html com o painel e os dados atuais (gerado pela página de introdução) ---------- */
const PREFIXO_RETRATO='TopGC_Interior_Painel';
async function paraDataURL(url){const b=await (await fetch(url)).blob();return await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsDataURL(b);});}
async function gerarRetratoHTML(){
  if(VAZIO||!DS_ATUAL) throw new Error('Nenhum dado carregado para gerar o arquivo.');
  const base=location.href.split('?')[0].replace(/[^/]*$/,'');
  const txt=async f=>{const r=await fetch(base+f,{cache:'no-store'}); if(!r.ok) throw new Error('Não foi possível ler '+f+'.'); return r.text();};
  let html=await txt('index.html');
  const css=await txt('css/style.css'), calc=await txt('js/calculos.js'), app=await txt('js/app.js');
  const logo=await paraDataURL(base+'../img/logo-aguas-do-rio.png'), ico=await paraDataURL(base+'../img/favicon-32.png'), ico2=await paraDataURL(base+'../img/favicon-192.png'), apple=await paraDataURL(base+'../img/apple-touch-icon.png');
  const agora=dtBR(new Date());
  const ds={months:DS_ATUAL.months,rows:DS_ATUAL.rows,ajustes:DS_ATUAL.ajustes||{},meta:{...DS_ATUAL.meta,retrato:agora,metaRec:metaAtual()}};
  const js=s=>s.replace(/<\/script/gi,'<\\/script');
  const troca=(a,b)=>{if(!html.includes(a)) throw new Error('Estrutura da página não reconhecida ('+a.slice(0,30)+').'); html=html.split(a).join(b);};
  troca('<link rel="stylesheet" href="css/style.css">','<style>\n'+css+'\n</style>');
  troca('<script src="js/calculos.js"></script>','<script>window.DADOS_EMBUTIDOS='+JSON.stringify(ds).replace(/</g,'\\u003c')+';</script>\n<script>\n'+js(calc)+'\n</script>');
  troca('<script src="js/app.js"></script>','<script>\n'+js(app)+'\n</script>');
  troca('src="../img/logo-aguas-do-rio.png"','src="'+logo+'"');
  troca('href="../img/favicon-32.png"','href="'+ico+'"'); troca('href="../img/favicon-192.png"','href="'+ico2+'"'); troca('href="../img/apple-touch-icon.png"','href="'+apple+'"');
  html=html.replace(/<a class="voltar"[^>]*>[\s\S]*?<\/a>/,'');
  html=html.replace(/<title>([^<]*)<\/title>/,(m0,x)=>'<title>'+x+' · '+agora.split(',')[0]+'</title>');
  return {html,nome:`${PREFIXO_RETRATO}_${MONTHS[MONTHS.length-1]||''}.html`};
}
