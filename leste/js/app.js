{
const MESES=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
const MESES_L=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const META_PUB={ref:new Date().toISOString().slice(0,7),saldo:'—',arquivo:'—'};
const ACOES=[{k:'Cobrança direta',sev:4},{k:'Análise interna',sev:3},{k:'Oportunidade de incremento',sev:2},{k:'Monitoramento',sev:1},{k:'Adimplente',sev:0}];
const NOME_AC={'acionamento cliente':'Cobrança direta','acionamento interno':'Análise interna','verificar pagamento':'Oportunidade de incremento','inadimplencia':'Oportunidade de incremento','radar':'Monitoramento','sem ação':'Adimplente','sem acao':'Adimplente'};
const norm=x=>String(x||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ');
const NOME_N=Object.fromEntries([...Object.entries(NOME_AC),...ACOES.map(a=>[a.k,a.k])].map(([k,v])=>[norm(k),v]));
/* ação pelo status de arrecadação, usada quando a coluna Ação vem vazia, com erro ou com um texto que o painel não conhece */
const acStatus=st=>{const x=norm(st);if(x.startsWith('sem pag'))return'Oportunidade de incremento';if(x.includes('critico')||x.includes('>30'))return'Cobrança direta';if(x.includes('moderado'))return'Análise interna';if(x.includes('leve'))return'Monitoramento';if(x.includes('em dia')||x.includes('antecip'))return'Adimplente';return null};
let AC_DERIV=0;
const nomeAc=(a,st)=>{const k=NOME_N[norm(a)];if(k)return k;const d=acStatus(st);if(d){AC_DERIV++;return d}return String(a||'').trim()||'Adimplente'};
const SEV=Object.fromEntries(ACOES.map(a=>[a.k,a.sev]));
const COR={4:'#B42318',3:'#E8710A',2:'#F2B53A',1:'#4A86D2',0:'#123A7A'};
const CRIT={'Cobrança direta':'Paga em média mais de 30 dias após o vencimento. Contato direto com o cliente para cobrar, negociar ou parcelar.',
 'Análise interna':'Paga em média de 16 a 30 dias após o vencimento. Conferir internamente fatura, cadastro, vencimento ou baixa do pagamento antes de cobrar.',
 'Oportunidade de incremento':'Nenhum pagamento no histórico do ano: possível receita a recuperar. Investigar o motivo (processo judicial, matrícula inativa ou cortada, pagamento por outra matrícula) antes de cobrar.',
 'Monitoramento':'Paga em média de 1 a 15 dias após o vencimento. Só acompanhar; se o atraso aumentar, passa para Análise interna.',
 'Adimplente':'Em dia ou pagando antes do vencimento. Nenhuma ação.'};
const STS=['Pendente','Acionado','Em negociação','Regularizado','Sem retorno'];
const STCOR={'Pendente':'#C2560C','Acionado':'#2A60B8','Em negociação':'#7a4cc2','Regularizado':'#1f8a70','Sem retorno':'#B42318'};
let RESP_ORD=[];
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const brl=v=>'R$ '+(v||0).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const brk=v=>{const a=Math.abs(v||0);return a>=1e6?'R$ '+(v/1e6).toLocaleString('pt-BR',{maximumFractionDigits:2})+' mi':a>=1e3?'R$ '+(v/1e3).toLocaleString('pt-BR',{maximumFractionDigits:1})+' mil':brl(v)};
const pct=v=>isFinite(v)?(v*100).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%':'—';
const dbr=s=>s?s.slice(8,10)+'/'+s.slice(5,7)+'/'+s.slice(0,4):'—';
const sev=r=>SEV[r.ac]??0;
const toast=t=>{const e=$('toast');e.textContent=t;e.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>e.hidden=true,3200)};

let PUB=[],ROWS=[],META={...META_PUB},LOCAL=false,RETRATO=null;
let ACION={},LSKEY='acionGC10k';            // matrícula -> {st,obs,by,at,h:[]}
let db=null,user=null,uid=null,canWrite=true,downloads=null,dbOk=false;
let names={};
const F={mc:'',resp:'',ac:'',st:'',q:''};
let vFila=20,mMat='s',sortK='ay',mSel=-1;
const nMes=()=>ROWS[0]?ROWS[0].f.length:11;
const mIx=()=>mSel>=0?mSel:nMes()-1;
const fM=r=>r.f[mIx()]||0, aM=r=>r.a[mIx()]||0;
const somaA=x=>x.reduce((p,v)=>p+(v||0),0);
const fP=r=>mSel>=0?fM(r):somaA(r.f), aP=r=>mSel>=0?aM(r):somaA(r.a);
const perLbl=()=>{const y=META.ref.slice(0,4);return mSel>=0?MESES_L[mSel]+'/'+y:'acumulado '+y+' (jan–'+MESES[nMes()-1].toLowerCase()+')'};
/* saldo vencido estimado = saldo de conta − saldo parcelado − fatura com vencimento futuro (a base não traz o vencido pronto) */
const HOJE=(()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)})();
const VD_REAL=()=>ROWS.some(r=>r.vd!=null);
const svLbl=()=>VD_REAL()?'Saldo vencido':'Saldo vencido (estimado)';
const sv=r=>{if(r.vd!=null)return r.vd;const rest=Math.max(0,(r.s||0)-(r.sp||0));const av=(r.pv&&r.pv>HOJE)||r.spv==='Faturada - a vencer'?Math.min(rest,r.f[r.f.length-1]||0):0;return Math.max(0,rest-av)};

/* ---------- acionamento: estado ---------- */
const stOf=r=>{const x=ACION[r.m];if(x&&x.st)return x.st;return sev(r)>=2?'Pendente':''};
function lsGet(){try{return JSON.parse(localStorage.getItem(LSKEY)||'{}')}catch(e){return{}}}
function lsHas(){try{return localStorage.getItem(LSKEY)!=null}catch(e){return false}}
function lsSet(){try{localStorage.setItem(LSKEY,JSON.stringify(ACION))}catch(e){}if(!RETRATO){setAcionAt(Date.now());agendarJSON()}}

/* ---------- filtros ---------- */
function filtered(){const q=F.q.trim().toLowerCase();return ROWS.filter(r=>(!F.mc||r.mc===F.mc)&&(!F.resp||r.resp===F.resp)&&(!F.ac||r.ac===F.ac)&&(!F.st||(F.st==='—'?!stOf(r):stOf(r)===F.st))&&(!q||String(r.m).includes(q)||r.n.toLowerCase().includes(q)))}
function fillSel(id,vals,lbl){const s=$(id),cur=s.value;s.innerHTML='<option value="">'+lbl+'</option>'+vals.map(v=>'<option>'+esc(v)+'</option>').join('');s.value=vals.includes(cur)?cur:''}
function buildFilters(){
  const uniq=k=>[...new Set(ROWS.map(r=>r[k]))];
  fillSel('fMc',uniq('mc').sort(),'Todos');
  fillSel('fResp',uniq('resp').sort((a,b)=>(RESP_ORD.indexOf(a)+99*(RESP_ORD.indexOf(a)<0))-(RESP_ORD.indexOf(b)+99*(RESP_ORD.indexOf(b)<0))),'Todos');
  {const n=nMes(),y=META.ref.slice(0,4);if(mSel>=n)mSel=-1;$('fMes').innerHTML=`<option value="-1">Ano ${y} (jan–${MESES[n-1].toLowerCase()})</option>`+MESES_L.slice(0,n).map((m,i)=>`<option value="${i}">${m}/${y}</option>`).join('');$('fMes').value=String(mSel)}
}

/* ---------- render ---------- */
function render(){const L=filtered();renderKpis(L);renderResps(L);renderProj(L);renderCharts(L);renderFila(L);renderCons()}
const sum=(L,f)=>L.reduce((s,r)=>s+(f(r)||0),0);

/* meta recuperável do mês: saldo vencido das matrículas em Cobrança direta e Análise interna
   (vencido atual + o que já arrecadaram no mês, para a meta não encolher quando pagam) */
const AC_META=['Cobrança direta','Análise interna'];
/* na meta: Cobrança direta e Análise interna da base, inclusive quem quitou o vencido e passou para Monitoramento (r.reb) */
const naMeta=r=>AC_META.includes(r.ac)||!!r.reb;
const ultPag=()=>{let m='';ROWS.forEach(r=>{if(r.pg&&r.pg>m)m=r.pg});return m};
/* acionadas que pagaram no mês e saíram da Cobrança direta/Análise interna: o valor pago entra no recuperado, sem mudar a meta */
/* meta FIXA do mês: a matrícula que fica em Cobrança direta ou Análise interna entra na meta do mês com o valor que
   tinha ao entrar (saldo vencido + arrecadado no mês até ali) e fica até o fim do mês, mesmo que pague ou mude de ação.
   Quem entra depois (base mais nova) é somado. Registro: MREG[mês][matrícula]={mv,d}. */
let MREG={},MREG_OK=!window.claude;const MREG_KEY='gc10k_meta_reg';
try{MREG=JSON.parse(localStorage.getItem(MREG_KEY)||'{}')||{}}catch(e){MREG={}}
const avig=r=>r.a[r.a.length-1]||0;
function mregJuntar(src){let mud=0;for(const [mes,it] of Object.entries(src||{})){if(!it||typeof it!=='object')continue;const d=MREG[mes]||(MREG[mes]={});
  for(const [m,x] of Object.entries(it)){if(!x||typeof x.mv!=='number')continue;const o=d[m];const ganha=!o||(!!x.fx!==!!o.fx?!!x.fx:(x.d||'')<(o.d||''));if(ganha&&(!o||o.mv!==x.mv||!!o.fx!==!!x.fx)){d[m]={mv:x.mv,d:x.d||'',...(x.fx?{fx:1}:{})};mud++}}}
  return mud}
function mregGravar(mes){try{localStorage.setItem(MREG_KEY,JSON.stringify(MREG))}catch(e){}
  if(db&&mes)db.collection('meta').doc(mes).set({mes,itens:MREG[mes]}).catch(()=>{});
  if(typeof agendarJSON==='function'&&typeof RETRATO!=='undefined'&&!RETRATO)agendarJSON()}
function mregAtualizar(){
  if(!ROWS.length||!MREG_OK||(typeof RETRATO!=='undefined'&&RETRATO))return;
  const mes=META.ref,it=MREG[mes]||(MREG[mes]={}),hoje=ultPag()||new Date().toISOString().slice(0,10);let novo=0;
  ROWS.forEach(r=>{if(naMeta(r)&&!it[r.m]){it[r.m]={mv:Math.round((sv(r)+avig(r))*100)/100,d:hoje};novo++}});
  Object.keys(MREG).filter(k=>k<mes).sort().slice(0,-2).forEach(k=>delete MREG[k]);
  if(novo)mregGravar(mes);
}
/* meta do mês fixada por decisão (valor total, sem filtro de responsável/cluster) */
const META_TOTAL_FIXA={'2026-12':1815299.62};
const mregDe=r=>{const it=MREG[META.ref];return it&&it[r.m]};
const vigente=()=>mIx()===nMes()-1;
const inMeta=r=>vigente()&&MREG[META.ref]&&Object.keys(MREG[META.ref]).length?!!mregDe(r):naMeta(r);
const metaExtra=L=>L.filter(r=>!inMeta(r)&&aM(r)>0.01&&ACION[r.m]&&ACION[r.m].da);
function metaCalc(L){
  mregAtualizar();
  const R=L.filter(inMeta);if(!R.length)return null;
  const fixa=vigente()&&!!MREG[META.ref]&&R.some(mregDe);
  const X=metaExtra(L),recX=sum(X,aM);
  const semFiltro=L.length===ROWS.length,mt=vigente()&&semFiltro?META_TOTAL_FIXA[META.ref]:0;
  const rec=sum(R,aM)+recX,meta=mt||(fixa?sum(R,r=>(mregDe(r)||{}).mv||0):sum(R,r=>sv(r)+aM(r))),p=meta?rec/meta:0,falta=Math.max(0,meta-rec),pagos=R.filter(r=>aM(r)>0).length;
  const sairam=R.filter(r=>!AC_META.includes(r.ac)).length;
  const up=ultPag(),vi=mIx(),y=META.ref.slice(2,4);
  const ate=mSel<0&&up&&up.slice(0,7)===META.ref?'até '+up.slice(8,10)+'/'+up.slice(5,7):'';
  return {R,fixa,X,recX,mt,rec,meta,p,falta,pagos,sairam,up,vi,y,ate};
}
function metaRec(L){
  const c=metaCalc(L);if(!c)return '';
  const {R,fixa,X,recX,mt,rec,meta,p,falta,pagos,sairam,vi,y,ate}=c;
  return `<div class="mr" role="button" tabindex="0" id="metaRec" title="Clique para ver as ${R.length} matrículas">
   <div class="mr-h"><div class="mr-l">Meta recuperável no mês x recuperado ${ate} <small>· ${MESES[vi]}/${y}</small></div><div class="mr-v">${brk(rec)} de ${brk(meta)} <b>${pct(p)}</b></div></div>
   <div class="mr-t"><i style="width:${Math.min(100,p*100).toFixed(1)}%"></i></div>
   <div class="mr-n">${mt?'<b>meta fixada em '+brk(mt)+'</b> · ':''}${R.length} matrículas ${fixa||mt?'na meta fixa do mês (entraram em Cobrança direta ou Análise interna)':'em Cobrança direta e Análise interna'}${sairam?` (${sairam} já ${sairam===1?'saiu':'saíram'} da cobrança)`:''} · ${pagos} já pagaram no mês${X.length?` · inclui <b>${brk(recX)}</b> de ${X.length} acionadas que pagaram e saíram da cobrança`:''} · <b>falta ${brk(falta)}</b></div></div>`;
}
function renderKpis(L){
  const mi=mIx();
  const fm=sum(L,fM),am=sum(L,aM);
  const fy=sum(L,fP),ay=sum(L,aP);
  const acc=L.filter(r=>sev(r)>=2),ven=L.filter(r=>r.spv==='Vencida em aberto');
  const feitos=acc.filter(r=>['Acionado','Em negociação','Regularizado'].includes(stOf(r))).length;
  const p=fy?ay/fy:0;
  $('kpis').innerHTML=`<div class="kb-head"><div class="kb-l">Arrecadação x Faturamento <small>· ${perLbl()} · ${L.length} matrículas no filtro</small></div><div class="kb-v">${brk(ay)} de ${brk(fy)} <b>${pct(p)}</b></div></div>
  <div class="kb-acc"><i style="width:${Math.min(100,p*100).toFixed(1)}%"></i><em>${pct(p)}</em></div>
  ${metaRec(L)}
  <div class="kb-cards">
   <button type="button" class="kb-card c1" data-card="fat"><div class="lbl">Faturado em ${MESES_L[mi]}</div><div class="val">${brk(fm)}</div><div class="note">${MESES[mi]}/${META.ref.slice(0,4)}</div><div class="go">Ver matrículas ›</div></button>
   <button type="button" class="kb-card c2" data-card="arr"><div class="lbl">Arrecadado em ${MESES_L[mi]}</div><div class="val">${brk(am)}</div><div class="note">${MESES[mi]}/${META.ref.slice(0,4)} · Diferença: <b>${brk(fm-am)}</b></div><div class="go">Ver matrículas ›</div></button>
   <button type="button" class="kb-card c3" data-card="sal"><div class="lbl">Saldo de conta</div><div class="val">${brk(sum(L,r=>r.s))}</div><div class="note">${sum(L,r=>r.q).toLocaleString('pt-BR')} faturas em aberto · saldo de ${esc(META.saldo)}</div><div class="go">Ver matrículas ›</div></button>
   <button type="button" class="kb-card c4" data-card="ven"><div class="lbl">Vencidas em aberto</div><div class="val">${brk(sum(ven,VD_REAL()?sv:r=>r.s))}</div><div class="note">${ven.length} matrículas${VD_REAL()?' · saldo vencido':' · saldo de conta'}</div><div class="go">Ver matrículas ›</div></button>
  </div>`;
}

/* ---------- apresentação (PowerPoint) no modelo "Intensificação acionamento Top GC" ----------
   Gera 1 slide 16:9 com os números do filtro atual: barras de arrecadação e meta, 4 cards, funil dos acionamentos,
   quadro por responsável, retorno, previsões não cumpridas, resumo executivo e próximo passo. Notas com os valores exatos. */
const PPTX_SRC='https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js';
const PPTX_SRI='sha384-Cck14aA9cifjYolcnjebXRfWGkz5ltHMBiG4px/j8GS+xQcb7OhNQWZYyWjQ+UwQ';
let pptxLib=null;
function pptxCarregar(){
  if(window.PptxGenJS)return Promise.resolve(window.PptxGenJS);
  if(pptxLib)return pptxLib;
  pptxLib=new Promise((ok,err)=>{const s=document.createElement('script');s.src=PPTX_SRC;s.integrity=PPTX_SRI;s.crossOrigin='anonymous';
    s.onload=()=>window.PptxGenJS?ok(window.PptxGenJS):err(new Error('biblioteca não carregou'));s.onerror=()=>{pptxLib=null;err(new Error('sem acesso à biblioteca de PowerPoint'))};document.head.appendChild(s)});
  return pptxLib;
}
async function salvarArquivo(fn,u8,tipo){
  if(window.claude){
    if(typeof downloads!=='undefined'&&!downloads)downloads=await window.claude.use('downloads').catch(()=>null);
    if(typeof downloads!=='undefined'&&downloads){try{await downloads.save({filename:fn,data:u8});toast('Arquivo salvo: '+fn)}catch(e){if(e&&e.code!=='declined')toast('Não foi possível baixar ('+(e.code||'erro')+').')}return}
  }
  const u=URL.createObjectURL(new Blob([u8],{type:tipo})),a=document.createElement('a');a.href=u;a.download=fn;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);toast('Arquivo baixado: '+fn);
}
/* números do slide (separado do desenho para poder conferir) */
function apresDados(L){
  const vi=mIx(),y=META.ref.slice(0,4),mes=MESES[vi]+'/'+y.slice(2),vig=vi===nMes()-1;
  const up=ultPag(),ddmm=d=>d?d.slice(8,10)+'/'+d.slice(5,7):'';
  const fy=sum(L,fP),ay=sum(L,aP),fm=sum(L,fM),am=sum(L,aM),proj=sum(L,m3);
  const ven=L.filter(r=>r.spv==='Vencida em aberto');
  const mc=metaCalc(L);
  const S=consSets(L),byM=S.byM,all=S.all;
  const rowOf=x=>byM[x.m];
  const pagou=all.filter(x=>aM(rowOf(x))>0.01);
  const depois=pagou.filter(x=>rowOf(x).pg&&x.da&&rowOf(x).pg>=x.da);
  const hojeISO=(typeof hoje==='function'?hoje():new Date().toISOString().slice(0,10));
  const prevs=all.filter(x=>x.prev&&x.prev<hojeISO).map(x=>{const r=rowOf(x),paga=!!(r.pg&&r.pg>=x.prev)||(aM(r)>0.01&&r.pg>=x.prev);return {x,r,paga}});
  const naoPagas=prevs.filter(p=>!p.paga);
  /* grupos por quem acompanha: tratativa do Executivo GC fica no próprio grupo */
  const G={};all.forEach(x=>{const r=rowOf(x),k=x.canal==='Tratativa'||x.qm==='Executivo GC'?'Executivo GC':r.resp;(G[k]??=[]).push(x)});
  const limpa=s=>String(s||'').replace(/^\d+\.\s*/,'');
  const resp=Object.entries(G).map(([k,X])=>{
    const R=X.map(rowOf),cm={};R.forEach(r=>{const c=limpa(r.mc);cm[c]=(cm[c]||0)+1});
    const mcs=Object.keys(cm).sort((a,b)=>cm[b]-cm[a]).slice(0,1).join(' · ');
    const ob={};X.forEach(x=>{const t=String(x.obs||x.canal||'').replace(/\s+/g,' ').replace(/^(Previsão|Contato|Acordo|Visita|Corte|Outro):\s*/i,'').trim();if(t){const c=t.length>70?t.slice(0,68).replace(/\s\S*$/,'')+'…':t;ob[c]=(ob[c]||0)+1}});
    const obs=k==='Executivo GC'?'Contato do executivo e previsão de pagamento':(Object.keys(ob).sort((a,b)=>ob[b]-ob[a])[0]||'—');
    const ds=X.map(x=>x.da).filter(Boolean).sort(),per=ds.length?(ddmm(ds[0])===ddmm(ds[ds.length-1])?ddmm(ds[0]):ddmm(ds[0])+' a '+ddmm(ds[ds.length-1])):'';
    const reg=X.filter(x=>x.st==='Regularizado').length,com=X.filter(x=>x.ret).length,pg=X.filter(x=>aM(rowOf(x))>0.01),dep=pg.filter(x=>rowOf(x).pg&&x.da&&rowOf(x).pg>=x.da);
    const sem=X.length-com,pago=sum(pg.map(rowOf),aM),depV=sum(dep.map(rowOf),aM);
    const partes=[];if(reg)partes.push(reg+' regularizado'+(reg>1?'s':''));else if(pg.length)partes.push(pg.length+' paga'+(pg.length>1?'s':''));
    if(dep.length)partes.push(dep.length+' após acionar ('+brk(depV)+')');
    if(com-reg>0&&!dep.length&&!reg)partes.push((com)+' com retorno');
    if(sem)partes.push(sem+' sem retorno');
    const cor=sem===0?'2E7D4F':pg.length||com?'6D4BB8':'B42318';
    return {k,mcs,n:X.length,obs:obs+(per&&!/\(\d{2}\/\d{2}/.test(obs)?' ('+per+')':''),ret:partes.join('; ')||'—',cor,pago,sem,semSaldo:sum(X.filter(x=>!x.ret).map(rowOf),sv)};
  }).sort((a,b)=>b.n-a.n||b.pago-a.pago);
  const semRet=resp.filter(g=>g.sem>0).sort((a,b)=>b.sem-a.sem);
  const top=resp.slice().sort((a,b)=>b.pago-a.pago)[0];
  const pctRet=all.length?S.com.length/all.length:0;
  return {vi,y,mes,vig,up,ddmm,fy,ay,fm,am,proj,ven,venV:sum(ven,VD_REAL()?sv:r=>r.s),saldo:sum(L,r=>r.s),faturas:sum(L,r=>r.q),mc,S,all,pagou,pagoV:sum(pagou.map(rowOf),aM),depoisV:sum(depois.map(rowOf),aM),
    prevs,naoPagas,naoPagasV:sum(naoPagas.map(p=>p.r),sv),resp,semRet,top,pctRet,L};
}
async function gerarApresentacao(){
  const L=filtered();if(!L.length){toast('Nenhuma matrícula no filtro.');return}
  const btn=$('btnPpt');if(btn){btn.disabled=true;btn.textContent='Gerando…'}
  try{
    const P=await pptxCarregar(),d=apresDados(L),pres=new P();
    pres.layout='LAYOUT_WIDE';pres.author='Águas do Rio · Comercial';pres.title='Intensificação acionamento Top GC';
    const s=pres.addSlide();s.background={color:'FFFFFF'};
    const F='Calibri',AZ='163A70',TX='1F2937',CI='6B7280',VD='2E7D4F',E=v=>v/914400;
    const T=(t,x,y,w,h,o={})=>s.addText(t,{x:E(x),y:E(y),w:E(w),h:E(h),fontFace:F,fontSize:9,color:TX,margin:0,valign:'top',...o});
    const B=(x,y,w,h,fill,o={})=>s.addShape(pres.shapes.ROUNDED_RECTANGLE,{x:E(x),y:E(y),w:E(w),h:E(h),fill:{color:fill},line:{color:fill,width:0},rectRadius:0.06,...o});
    const sub=L.length===ROWS.length?'':' · filtro aplicado';
    const posicao=String(META.saldo||'').replace(/^arquivo de /,'');
    const nAc=d.all.length,rec=d.mc?d.mc.rec:0;
    /* título */
    T('Intensificação acionamento Top GC',411480,256032,8229600,438912,{fontSize:26,bold:true,color:AZ});
    T(`GC 10K · Superintendência Leste · ${L.length} matrículas · posição de ${posicao}${sub}`,411480,676656,8686800,256032,{fontSize:12,color:CI});
    T([{text:nAc+' acionamentos',options:{fontSize:22,bold:true,color:AZ,breakLine:true}},{text:brk(rec)+' recuperados em '+d.mes,options:{fontSize:10.5,bold:true,color:VD}}],8595360,256032,3182112,685800,{align:'right'});
    /* barras */
    const barra=(x,fill,tit,val,p,cor,nota)=>{B(x,1051560,5628132,777240,fill);
      T(tit,x+182880,1124712,2976372,237744,{fontSize:9.5,bold:true,color:AZ});
      T([{text:val+'  ',options:{fontSize:9.5,color:CI}},{text:pct(p),options:{fontSize:14,bold:true,color:AZ}}],x+2701872,1106424,2743200,274320,{align:'right'});
      B(x+182880,1417320,5262372,118872,'D5DEEB',{rectRadius:0.05});
      if(p>0)B(x+182880,1417320,Math.max(60000,5262372*Math.min(1,p)),118872,cor,{rectRadius:0.05});
      T(nota,x+182880,1591056,5262372,182880,{fontSize:9,color:CI})};
    const pAc=d.fy?d.ay/d.fy:0;
    barra(411480,'F1F4F9','ARRECADADO x FATURADO ACUMULADO',brk(d.ay)+' de '+brk(d.fy),pAc,'4A86D0',`${MESES[0]}/${d.y.slice(2)} a ${MESES[nMes()-1]}/${d.y.slice(2)} · ${L.length} matrículas`);
    if(d.mc){const m=d.mc;const nota=[{text:`${m.R.length} na meta · ${m.pagos} pagaram`+(m.X.length?' · inclui ':''),options:{color:CI}}];
      if(m.X.length){nota.push({text:brk(m.recX),options:{bold:true,color:'C2570C'}});nota.push({text:` de ${m.X.length} acionadas fora da cobrança`,options:{color:CI}})}
      nota.push({text:' · ',options:{color:CI}});nota.push({text:'falta '+brk(m.falta),options:{bold:true,color:'C2570C'}});
      barra(6149340,'E8F6F3','META RECUPERÁVEL x RECUPERADO'+(m.ate?' '+m.ate.toUpperCase():''),brk(m.rec)+' de '+brk(m.meta),m.p,'1A9E8F',nota)}
    /* cards */
    const card=(i,cor,tit,val,nota)=>{const x=411480+i*2868930;B(x,1938528,2759202,749808,cor);
      T(tit,x+164592,2011680,2430018,182880,{fontSize:9,bold:true,color:'FFFFFF'});T(val,x+164592,2203704,2430018,256032,{fontSize:19,bold:true,color:'FFFFFF'});T(nota,x+164592,2487168,2430018,182880,{fontSize:9,color:'FFFFFF'})};
    const parc=d.vig?' (PARCIAL)':'';
    card(0,AZ,'FATURADO · '+d.mes.toUpperCase()+parc,brk(d.fm),d.vig&&d.up?'até '+d.ddmm(d.up):d.mes);
    card(1,'4A86D0','ARRECADADO · '+d.mes.toUpperCase()+parc,brk(d.am),d.proj?pct(d.am/d.proj)+' da projeção do mês ('+brk(d.proj)+')':d.mes);
    card(2,'C2570C','SALDO DE CONTA',brk(d.saldo),d.faturas.toLocaleString('pt-BR')+' faturas em aberto');
    card(3,'B42318','VENCIDAS EM ABERTO',brk(d.venV),d.ven.length+' matrículas · saldo vencido');
    /* funil */
    T('Acionamentos e retorno',411480,2798064,4572000,256032,{fontSize:14,bold:true,color:AZ});
    const fun=[[nAc,'acionadas',d.S.all.filter(x=>x.canal==='Tratativa').length?d.S.all.filter(x=>x.canal==='Tratativa').length+' do Executivo GC':d.S.sem.length+' aguardando retorno','E6EEF9','4A86D0'],
      [d.S.com.length,'com retorno',Math.round(d.pctRet*100)+'% · pagamento ou resposta','EAF4EE',VD],
      [d.pagou.length,'pagaram em '+d.mes,brk(d.pagoV)+' pagos no mês','EAF4EE',VD],
      [d.naoPagas.length,'previsões não pagas',brk(d.naoPagasV)+' em atraso','EFEAF8','6D4BB8']];
    fun.forEach(([n,l,nota,fill,cor],i)=>{const x=411480+i*1840230;B(x,3072384,1565910,658368,fill);
      T(String(n),x+109728,3118104,502920,365760,{fontSize:24,bold:true,color:cor});T(l,x+603504,3127248,907542,347472,{fontSize:10.5,bold:true,color:TX,valign:'middle'});
      T(nota,x+109728,3502152,1401318,201168,{fontSize:9,color:CI});if(i<3)T('›',x+1602486,3209544,201168,365760,{fontSize:15,color:'9AA5B5',align:'center'})});
    /* quadro por responsável */
    const H=['Responsável','Acion.','O que foi feito','Retorno','Pago '+d.mes].map((t,i)=>({text:t,options:{bold:true,color:'FFFFFF',fill:{color:AZ},align:i===1?'center':i===4?'right':'left'}}));
    const linhas=d.resp.slice(0,7).map((g,i)=>{const f={fill:{color:i%2?'F1F4F9':'FFFFFF'}};return [
      {text:[{text:g.k,options:{bold:true,breakLine:true}},{text:g.mcs,options:{color:CI}}],options:f},
      {text:String(g.n),options:{...f,align:'center',bold:true}},
      {text:g.obs,options:f},
      {text:g.ret,options:{...f,bold:true,color:g.cor}},
      {text:g.pago?brk(g.pago):'–',options:{...f,align:'right',bold:true,color:g.pago?VD:CI}}]});
    s.addTable([H,...linhas],{x:E(411480),y:E(3840480),w:E(7086600),colW:[1.25,0.55,2.55,2.6,0.8].map(v=>v*E(7086600)/7.75),fontFace:F,fontSize:8,color:TX,margin:[2,4,2,4],valign:'middle',border:{type:'none'},rowH:0.27,autoPage:false});
    /* próximo passo */
    const prox=d.semRet.length?'e-mail aos responsáveis sem retorno — '+d.semRet.slice(0,3).map(g=>`${g.k} (${g.sem} matrícula${g.sem>1?'s':''}${g.semSaldo>0.01?' · '+brk(g.semSaldo):''})`).join(' e '):'todas as acionadas já têm retorno; seguir com as pendentes de acionamento';
    B(411480,6144768,7086600,292608,'FBEDE4',{line:{color:'F0CDB6',width:0.75}});
    T([{text:'Próximo passo: ',options:{bold:true,color:'C2570C'}},{text:prox,options:{color:TX}}],576072,6144768,6812280,292608,{fontSize:10,valign:'middle'});
    /* retorno */
    B(7680960,2798064,4096512,2157984,'EAF4EE',{line:{color:'BFDCCB',width:0.75}});
    T('RETORNO DOS ACIONAMENTOS',7863840,2880360,3730752,201168,{fontSize:9.5,bold:true,color:VD});
    T([{text:brk(rec)+'  ',options:{fontSize:22,bold:true,color:VD}},{text:'recuperados em '+d.mes,options:{fontSize:12,color:TX}}],7863840,3090672,3730752,384048);
    T(`${d.pagou.length} acionadas pagaram no mês; ${brk(d.depoisV)} entraram depois do acionamento.`,7863840,3493008,3730752,457200,{fontSize:10});
    const pv=d.prevs.slice().sort((a,b)=>a.paga-b.paga||sv(b.r)-sv(a.r)).slice(0,3);
    const pvT=[{text:pv.length?'Previsões não cumpridas:':'Sem previsões de pagamento vencidas.',options:{bold:true,breakLine:true}}];
    pv.forEach(p=>{const v=sv(p.r)||p.r.s;pvT.push({text:`${p.r.n.slice(0,30).replace(/\s+\S*$/,'')}${v>0.01?' · '+brk(v):''} · ${p.paga?'pago em '+d.ddmm(p.r.pg):d.ddmm(p.x.prev)+', não pago'}`,options:{bullet:true,color:p.paga?VD:TX,breakLine:true}})});
    T(pvT,7863840,3986784,3776472,914400,{fontSize:9.5});
    /* resumo executivo */
    B(7680960,5074920,4096512,1344168,'F1F4F9');
    T('Resumo executivo',7863840,5138928,3730752,219456,{fontSize:12,bold:true,color:AZ});
    const res=[`${nAc} acionadas; ${d.S.com.length} já com retorno (${pct(d.pctRet)}).`];
    if(d.top&&d.top.pago)res.push(`${d.top.k}: ${d.top.n} acionadas, ${brk(d.top.pago)} pagos.`);
    if(d.mc)res.push(`Meta recuperável em ${pct(d.mc.p)}: ${d.mc.falta>0.01?'faltam '+brk(d.mc.falta):'meta atingida'}.`);
    res.push(d.semRet.length?'E-mail aos responsáveis que não deram retorno.':'Seguir com as matrículas pendentes de acionamento.');
    T(res.map((t,i)=>({text:t,options:{bullet:true,breakLine:i<res.length-1}})),7863840,5394960,3803904,987552,{fontSize:10});
    /* rodapé */
    T(`Fonte: painel GC10K Leste (posição de ${posicao}${d.up?', pagamentos até '+d.ddmm(d.up):''}) · base ${META.arquivo||''}`,411480,6528816,8595360,201168,{fontSize:8,color:CI});
    T('Águas do Rio · Comercial',9052560,6528816,2724912,201168,{fontSize:8,color:CI,align:'right'});
    /* notas */
    const m=d.mc;
    s.addNotes([`Posição de ${posicao}${d.up?' (pagamentos até '+d.ddmm(d.up)+')':''}, ${L.length} matrículas${sub}.`,
      `Arrecadado x faturado acumulado: ${brl(d.ay)} de ${brl(d.fy)} (${pct(pAc)}).`,
      m?`Meta recuperável: ${brl(m.meta)}${m.mt?' (meta fixada)':''}; recuperado ${brl(m.rec)} (${pct(m.p)}), sendo ${brl(m.rec-m.recX)} das ${m.R.length} matrículas da meta e ${brl(m.recX)} de ${m.X.length} acionadas fora da cobrança; falta ${brl(m.falta)}.`:'',
      `${d.mes}: faturado ${brl(d.fm)}, arrecadado ${brl(d.am)}${d.proj?', projeção (média 3 meses) '+brl(d.proj):''}.`,
      `Acionadas ${nAc}; com retorno ${d.S.com.length}; pagaram no mês ${d.pagou.length} (${brl(d.pagoV)}); depois do acionamento ${brl(d.depoisV)}.`,
      'Por responsável: '+d.resp.map(g=>`${g.k} ${g.n} acion., ${brl(g.pago)}`).join('; ')+'.',
      d.naoPagas.length?'Previsões não pagas: '+d.naoPagas.map(p=>`${p.r.n} (${p.r.m}) ${brl(sv(p.r))}, previsão ${d.ddmm(p.x.prev)}`).join('; ')+'.':'',
      d.semRet.length?'Sem retorno: '+d.semRet.map(g=>`${g.k} ${g.sem}`).join('; ')+'.':''].filter(Boolean).join('\n'));
    const out=await pres.write({outputType:'uint8array'});
    const hojeBR=new Date().toLocaleDateString('pt-BR').slice(0,5).replace('/','-');
    await salvarArquivo(`Intensificacao_Acionamento_Top_GC_Leste_${hojeBR}.pptx`,out,'application/vnd.openxmlformats-officedocument.presentationml.presentation');
  }catch(e){toast('Não consegui gerar a apresentação: '+(e.message||e))}
  finally{if(btn){btn.disabled=false;btn.textContent='Apresentação (PowerPoint)'}}
}

$('btnPpt').onclick=gerarApresentacao;

const SEL={};
const selOf=k=>SEL[k]??=new Set(ACOES.filter(a=>a.sev>=2).map(a=>a.k));
const FEITO=['Acionado','Em negociação','Regularizado'];
const pendOK=r=>!FEITO.includes((ACION[r.m]||{}).st);
const selRows=k=>filtered().filter(r=>r.resp===k&&selOf(k).has(r.ac)&&pendOK(r));
const nSel=g=>g.rows.filter(r=>selOf(g.k).has(r.ac)&&pendOK(r)).length;
/* sem saldo vencido não há cobrança direta: passa para Monitoramento */
/* quem não tem responsável na planilha (Massivo, Social, sem macro cluster) fica com a Camila */
const RESP_PADRAO='Camila';
function ajusta(rows){rows.forEach(r=>{if(r.ac==='Cobrança direta'&&sv(r)<=0.01){r.ac='Monitoramento';r.reb=true}if(r.resp==='Sem responsável'&&RESP_PADRAO){r.resp=RESP_PADRAO;r.respPad=true}})}
function groups(L){
  const g={};L.forEach(r=>{(g[r.resp]??=[]).push(r)});
  return Object.keys(g).sort((a,b)=>{const ia=RESP_ORD.indexOf(a),ib=RESP_ORD.indexOf(b);return (ia<0?99:ia)-(ib<0?99:ib)}).map(k=>({k,rows:g[k]}));
}
function renderResps(L){
  const G=groups(L);
  $('resps').innerHTML=G.length?G.map(g=>{
    const cmc={};g.rows.forEach(r=>cmc[r.mc]=(cmc[r.mc]||0)+1);const mcs=Object.keys(cmc).sort((x,y)=>cmc[y]-cmc[x]||x.localeCompare(y)).map(m=>m.replace(/^\d+\.\s*/,'')).join(' · ');
    const acc=g.rows.filter(r=>sev(r)>=2);
    const cnt={};acc.forEach(r=>{const s=stOf(r);cnt[s]=(cnt[s]||0)+1});
    const lines=ACOES.filter(a=>a.sev>=1).map(a=>{const R=g.rows.filter(r=>r.ac===a.k);if(!R.length)return'';
      return `<div class="rc-row"><input type="checkbox" class="rc-ck" data-resp="${esc(g.k)}" data-ac="${esc(a.k)}" ${selOf(g.k).has(a.k)?'checked':''} aria-label="Incluir ${esc(a.k)} na mensagem e no Excel" title="Incluir na mensagem e no Excel"><button class="rc-l" type="button" data-resp="${esc(g.k)}" data-ac="${esc(a.k)}" aria-label="${esc(a.k)}: ${esc(CRIT[a.k]||'')} Clique para ver as matrículas."><i style="background:${COR[a.sev]}"></i><span>${esc(a.k)}</span><b>${R.length}</b><small>${brk(sum(R,r=>r.s))}</small></button></div>`}).join('');
    const trk=acc.length?STS.map(s=>cnt[s]?`<span style="width:${cnt[s]/acc.length*100}%;background:${STCOR[s]}" title="${s}: ${cnt[s]}"></span>`:'').join(''):'';
    return `<div class="rc"><div class="rc-h"><b>${esc(mcs)}</b><small>${esc(g.k)} · ${g.rows.length} matr.</small></div><div class="rc-b">
      ${lines||'<div class="empty" style="padding:6px">Nada a acionar neste filtro</div>'}
      <div class="rc-p"><div>A acionar: <b style="color:var(--preto)">${acc.length}</b> · saldo ${brk(sum(acc,r=>r.s))}</div>
      <div class="rc-pj" title="Projeção do mês = média arrecadada nos 3 meses anteriores">Média 3 meses (${projMs().map(i=>MESES[i].toLowerCase()).join('–')}) = projeção ${MESES[mIx()].toLowerCase()}: <b>${brk(sum(g.rows,m3))}</b> · já entrou ${brk(sum(g.rows,aM))} <span>(${pct(sum(g.rows,m3)?sum(g.rows,aM)/sum(g.rows,m3):0)})</span></div>
      ${acc.length?`<div class="trk">${trk}</div><div>${STS.filter(s=>cnt[s]).map(s=>`<button type="button" class="stb ac s-${s.split(' ')[0]}" data-sresp="${esc(g.k)}" data-st="${s}" title="Ver as matrículas ${s.toLowerCase()}">${s} ${cnt[s]}</button>`).join(' ')}</div>`:''}</div>
      <div class="rc-a"><button class="btn sm or" type="button" data-msg="${esc(g.k)}" title="Só as matrículas pendentes das ações marcadas">Mensagem (${nSel(g)})</button><button class="btn sm ghost" type="button" data-xls="${esc(g.k)}" title="Só as matrículas pendentes das ações marcadas">Excel (${nSel(g)})</button><span class="rc-n">${nSel(g)?'só pendentes':'nada pendente'}</span></div>
    </div></div>`}).join(''):'<div class="empty">Nenhuma matrícula no filtro.</div>';
}

let chCol=null,chMat=null;
const mi1=v=>(v>=0?'+':'−')+Math.abs(v/1e6).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const brs=v=>{const a=Math.abs(v||0);return a>=1e6?(v/1e6).toLocaleString('pt-BR',{maximumFractionDigits:1})+' mi':a>=1e3?Math.round(v/1e3).toLocaleString('pt-BR')+' mil':Math.round(v).toLocaleString('pt-BR')};
/* linhas Δ acima das colunas */
const deltaPlug={id:'delta',afterDraw(c){const d=c.data.datasets;if(!d[0])return;const x=c.scales.x,g=c.ctx,top=c.chartArea.top;
  g.save();g.font='700 11px "IBM Plex Sans",sans-serif';g.textAlign='center';g.textBaseline='middle';
  [[0,'Δ Fat →',top-30],[1,'Δ Arr →',top-13]].forEach(([k,lab,y])=>{
    g.textAlign='right';g.fillStyle=k?'#4A86D2':'#123A7A';g.fillText(lab,x.left-4,y);g.textAlign='center';
    d[k].data.forEach((v,i)=>{const px=x.getPixelForValue(i);if(!i){g.fillStyle='#8a93a3';g.fillText('–',px,y);return}
      const df=v-d[k].data[i-1];g.fillStyle=df>=0?'#1f8a70':'#B42318';g.fillText(mi1(df),px,y)})});
  g.restore()}};
/* rótulos de valor no Pareto */
const paretoPlug={id:'plab',afterDatasetsDraw(c){const g=c.ctx;g.save();g.textAlign='center';
  const b=c.getDatasetMeta(1),l=c.getDatasetMeta(0);
  b.data.forEach((el,i)=>{const v=c.data.datasets[1].data[i];g.font='700 10.5px "IBM Plex Sans",sans-serif';g.fillStyle='#123A7A';g.fillText(mMat==='n'?String(v):brs(v),el.x,el.y-5)});
  l.data.forEach((el,i)=>{const v=c.data.datasets[0].data[i];g.font='700 10.5px "IBM Plex Sans",sans-serif';g.fillStyle='#C2560C';g.fillText(v.toLocaleString('pt-BR',{maximumFractionDigits:1})+'%',el.x,el.y-9)});
  g.restore()}};
function renderCharts(L){
  if(!window.Chart)return;
  const n=ROWS[0]?ROWS[0].f.length:11,lab=MESES.slice(0,n);
  const fa=lab.map((_,i)=>sum(L,r=>r.f[i])),ar=lab.map((_,i)=>sum(L,r=>r.a[i]));
  const tk={callback:v=>'R$ '+(v/1e6).toLocaleString('pt-BR',{maximumFractionDigits:1})+' mi'};
  if(chCol)chCol.destroy();
  chCol=new Chart($('cCol'),{type:'bar',data:{labels:lab,datasets:[{label:'Faturado',data:fa,backgroundColor:'#123A7A',borderRadius:2,categoryPercentage:.7,barPercentage:.9},{label:'Arrecadado',data:ar,backgroundColor:'#4A86D2',borderRadius:2,categoryPercentage:.7,barPercentage:.9}]},
    plugins:[deltaPlug],options:{maintainAspectRatio:false,layout:{padding:{top:40}},plugins:{legend:{display:false},tooltip:{callbacks:{label:c=>c.dataset.label+': '+brl(c.raw),afterBody:it=>{const i=it[0].dataIndex;return fa[i]?'Arrecadado / faturado: '+pct(ar[i]/fa[i]):''}}}},
    scales:{x:{grid:{display:false}},y:{beginAtZero:true,ticks:tk}}}});
  const mf=fa.reduce((a,b)=>a+b,0)/n,ma=ar.reduce((a,b)=>a+b,0)/n,y=META.ref.slice(0,4);
  $('lblCol').textContent=`Mensal jan–${MESES[n-1].toLowerCase()}/${y} · Δ = diferença vs mês anterior (R$ mi)`;
  $('colNota').innerHTML=`Média mensal jan–${MESES[n-1].toLowerCase()}/${y}: <b>Faturado ${brl(mf)}</b> · <b>Arrecadado ${brl(ma)}</b> · arrecadação média de <b>${pct(mf?ma/mf:0)}</b> do faturado (${n} meses)`;
  /* Pareto por macro cluster */
  const val=r=>mMat==='n'?1:mMat==='sv'?sv(r):r.s;
  const agg={};L.forEach(r=>{agg[r.mc]=(agg[r.mc]||0)+val(r)});
  const ks=Object.keys(agg).filter(k=>agg[k]>0).sort((a,b)=>agg[b]-agg[a]);
  const vs=ks.map(k=>agg[k]),tot=vs.reduce((a,b)=>a+b,0);
  let ac=0;const cum=vs.map(v=>(ac+=v,tot?ac/tot*100:0));
  const nDark=Math.max(1,cum.findIndex(c=>c>=80)+1);
  const nome={s:'Saldo de conta',sv:'Saldo vencido',n:'Matrículas'}[mMat];
  if(chMat)chMat.destroy();
  chMat=new Chart($('cMat'),{data:{labels:ks,datasets:[
    {type:'line',label:'% acumulado',data:cum,yAxisID:'y1',borderColor:'#E8710A',backgroundColor:'#E8710A',pointRadius:4,borderWidth:2,order:0},
    {type:'bar',label:nome,data:vs,yAxisID:'y',backgroundColor:ks.map((_,i)=>i<nDark?'#123A7A':'#A9C4E8'),borderRadius:2,order:1}]},
    plugins:[paretoPlug],options:{maintainAspectRatio:false,layout:{padding:{top:14}},
    plugins:{legend:{position:'top',labels:{boxWidth:28,boxHeight:12}},tooltip:{callbacks:{label:c=>c.datasetIndex===0?'% acumulado: '+c.raw.toLocaleString('pt-BR',{maximumFractionDigits:1})+'%':nome+': '+(mMat==='n'?c.raw+' matrículas':brl(c.raw))}}},
    scales:{x:{grid:{display:false},ticks:{autoSkip:false,maxRotation:0,font:{size:11},callback:function(v){const s=this.getLabelForValue(v).replace(/^\d+\.\s*/,'');return s.length>14?s.slice(0,13)+'…':s}}},
      y:{beginAtZero:true,grace:'8%',ticks:mMat==='n'?{precision:0}:tk},y1:{position:'right',min:0,max:100,grid:{display:false},ticks:{callback:v=>v+'%'}}},
    onClick:(e,el)=>{const p=el.find(x=>x.datasetIndex===1)||el[0];if(!p)return;F.mc=ks[p.index];syncF();vFila=0;setSeg('segFila','v','0');render();$('tFila').scrollIntoView({behavior:'smooth',block:'start'})}}});
  const pd=cum[nDark-1]||0;
  $('paretoNota').innerHTML=ks.length?`<b>${nDark} de ${ks.length}</b> macro clusters (${pct(nDark/ks.length)}) concentram <b>${pct(pd/100)}</b> ${mMat==='n'?'das matrículas':mMat==='sv'?'do saldo vencido':'do saldo de conta'} · barras escuras = grupo que chega a 80% · clique numa barra para ver as matrículas${mMat==='sv'?(VD_REAL()?' · saldo vencido da aba Saldo_Vencido':' · saldo vencido estimado = saldo de conta menos parcelamento e fatura ainda a vencer'):''}`:'Sem valores neste filtro.';
}

const ytd=x=>x.reduce((p,v)=>p+(v||0),0);
function filaRows(L){
  const so={ay:(a,b)=>aP(b)-aP(a),fy:(a,b)=>fP(b)-fP(a),pc:(a,b)=>(aP(b)/(fP(b)||1))-(aP(a)/(fP(a)||1)),am:(a,b)=>aM(b)-aM(a),s:(a,b)=>b.s-a.s};
  const R=L.filter(r=>aP(r)>0||fP(r)>0).sort(so.ay);
  const top=vFila?R.slice(0,vFila):R;
  return sortK==='ay'?top:top.slice().sort(so[sortK]||so.ay);
}
function renderFila(L){
  const all=L.filter(r=>aP(r)>0||fP(r)>0),R=filaRows(L);
  const ta=sum(all,r=>aP(r)),ra=sum(R,r=>aP(r)),rf=sum(R,r=>fP(r));
  const n=L[0]?L[0].f.length:11,y=META.ref.slice(0,4);
  $('lblFila').textContent=`${vFila?'Top '+Math.min(vFila,all.length)+' de '+all.length:all.length+' matrículas'} · ${pct(ta?ra/ta:0)} da arrecadação · ${perLbl()}`;
  const th=(k,t,c='')=>`<th class="${c}" ${k?`data-sort="${k}" style="cursor:pointer"`:''}>${t}${sortK===k?' ▾':''}</th>`;
  if(!R.length){$('tFila').innerHTML='<tbody><tr><td class="empty">Nenhuma matrícula neste filtro.</td></tr></tbody>';return}
  const mx=Math.max(...R.map(r=>aP(r)),1);
  $('tFila').innerHTML=`<thead><tr><th class="n">#</th>${th('','Matrícula')}${th('','Cliente')}${th('','Macro cluster')}${th('','Responsável')}${th('','Ação')}${th('fy','Faturado '+(mSel>=0?MESES[mSel].toLowerCase():y),'n')}${th('ay','Arrecadado '+(mSel>=0?MESES[mSel].toLowerCase():y),'n')}${th('pc','% arrec.','n')}${mSel>=0?'':th('am','Arrec. '+MESES[n-1].toLowerCase(),'n')}${th('s','Saldo','n')}${th('','Acionamento')}</tr></thead><tbody>`+
  R.map((r,i)=>{const fy=fP(r),ay=aP(r),p=fy?ay/fy:0,st=stOf(r),s=sev(r);
    return `<tr class="rk" tabindex="0" data-m="${r.m}"><td class="n" style="color:var(--muted)">${i+1}</td><td>${r.m}</td><td class="name" title="${esc(r.n)}">${esc(r.n)}</td><td>${esc(r.mc)}</td><td>${esc(r.resp)}</td><td><span class="pill p${s}">${esc(r.ac)}</span></td>
    <td class="n">${brl(fy)}</td><td class="n"><div class="ab"><i style="width:${ay/mx*100}%"></i><span>${brl(ay)}</span></div></td><td class="n ${p<.7?'pl':p<.95?'pm':'pk'}">${pct(p)}</td>${mSel>=0?'':`<td class="n">${brl(aM(r))}</td>`}<td class="n">${brl(r.s)}</td>
    <td>${st?`<span class="ac s-${st.split(' ')[0]}">${st}</span>`:'<span class="ac s-na">—</span>'}</td></tr>`}).join('')+
  `</tbody><tfoot><tr class="tfoot"><td colspan="6">Total (${R.length})</td><td class="n">${brl(rf)}</td><td class="n">${brl(ra)}</td><td class="n">${pct(rf?ra/rf:0)}</td>${mSel>=0?'':`<td class="n">${brl(sum(R,r=>aM(r)))}</td>`}<td class="n">${brl(sum(R,r=>r.s))}</td><td></td></tr></tfoot>`;
}
function respTab(){const g={};ROWS.forEach(r=>{if(r.resp==='Sem responsável')return;(g[r.resp]??={})[r.mc]=((g[r.resp]||{})[r.mc]||0)+1});return Object.keys(g).sort((a,b)=>RESP_ORD.indexOf(a)-RESP_ORD.indexOf(b)).map(k=>'<tr><td>'+esc(Object.keys(g[k]).sort((x,y)=>g[k][y]-g[k][x]).join(' · '))+'</td><td><b>'+esc(k)+'</b></td></tr>').join('')}
function renderCrit(){
  const sem=ROWS.filter(r=>r.resp==='Sem responsável');
  const semMc=[...new Set(sem.map(r=>r.mc))].join(', ');
  $('crit').innerHTML=`<div><h3>Ação pelo perfil de pagamento</h3><table><tbody>
   <tr><td>Antecipado (pagou antes do vencimento)</td><td><span class="pill p0">Adimplente</span></td></tr>
   <tr><td>Em dia (0 dia)</td><td><span class="pill p0">Adimplente</span></td></tr>
   <tr><td>Atraso leve (1 a 15 dias)</td><td><span class="pill p1">Monitoramento</span></td></tr>
   <tr><td>Atraso moderado (16 a 30 dias)</td><td><span class="pill p3">Análise interna</span></td></tr>
   <tr><td>Atraso crítico (mais de 30 dias)</td><td><span class="pill p4">Cobrança direta</span></td></tr>
   <tr><td>Sem pagamento no histórico</td><td><span class="pill p2">Oportunidade de incremento</span></td></tr></tbody></table>
   <p style="margin:6px 0 0">Atraso = média de dias entre pagamento e vencimento. <b>A acionar</b> = cobrança direta, análise interna e inadimplência; <b>Monitoramento</b> só acompanha. Na planilha os nomes originais continuam (Acionamento cliente, Acionamento interno, Verificar pagamento, Radar, Sem Ação); o painel converte na leitura.</p></div>
  <div><h3>Responsável pelo macro cluster</h3><table><tbody>${respTab()}</tbody></table><p style="margin:6px 0 0">Conforme a coluna Responsavel da planilha${RESP_PADRAO?'; quem vem sem responsável fica com '+esc(RESP_PADRAO)+' (definido no painel)':''}.</p></div>
  <div><h3>Leia antes de acionar</h3><ul>
   ${sem.length?`<li><b>${sem.length} matrículas sem responsável</b> (${esc(semMc)}): a regra da planilha não cobre esses macro clusters. Defina quem aciona.</li>`:''}
   ${ROWS.some(r=>r.respPad)?`<li><b>${ROWS.filter(r=>r.respPad).length} matrículas sem responsável na planilha</b> (${esc([...new Set(ROWS.filter(r=>r.respPad).map(r=>r.mc))].join(', '))}) foram atribuídas à <b>Camila</b> no painel.</li>`:''}
   <li>O <b>status do acionamento</b> é registrado aqui no painel ${dbOk?'e fica <b>compartilhado</b> com quem abre o painel':'<b>só neste navegador</b> (armazenamento compartilhado indisponível agora)'}; ele não volta para a planilha.</li>
   <li>Mês ${esc(META.ref.slice(5,7))}/${esc(META.ref.slice(0,4))} ainda em aberto: faturamento e arrecadação do mês são parciais. Saldo de conta de ${esc(META.saldo)}.</li>
   ${ROWS.some(r=>r.reb)?`<li><b>${ROWS.filter(r=>r.reb).length} matrículas saíram de Cobrança direta para Monitoramento</b> por não terem saldo vencido. Sem valor vencido, não há o que cobrar agora; elas seguem acompanhadas.</li>`:''}
   ${AC_DERIV?`<li><b>${AC_DERIV} matrículas vieram com a coluna Ação vazia, com erro ou com um nome diferente</b>; o painel definiu a ação pelo Status Arrecadação. Vale conferir a fórmula da coluna Ação na planilha.</li>`:''}
   <li>Base: <b>${esc(META.arquivo)}</b> (${ROWS.length} matrículas).</li></ul></div>`;
}

/* ---------- detalhe e registro ---------- */
let cur=null;
function openDet(m){
  const r=ROWS.find(x=>x.m==m);if(!r)return;cur=r;const s=sev(r),x=ACION[r.m]||{};
  const dlg=$('dlg');dlg.style.setProperty('--lvl',COR[s]);
  $('dTit').textContent=r.m+' · '+r.n;
  $('dSub').textContent=`${r.mc} · ${r.resp} · ${r.cl} · ${r.sub} · ${r.b}, ${r.c} · ${r.sit}`;
  const mx=Math.max(1,...r.f,...r.a);
  const hist=(x.h||[]).slice().reverse();
  $('dBody').innerHTML=`<div class="dstats">
   <div class="ds"><div class="l">Ação</div><div class="v"><span class="pill p${s}">${esc(r.ac)}</span></div></div>
   <div class="ds"><div class="l">Saldo de conta</div><div class="v">${brl(r.s)}</div></div>
   <div class="ds"><div class="l">Faturas em aberto</div><div class="v">${r.q} <small style="font-weight:500;color:var(--muted)">NFC ${r.nfc} · NFA ${r.nfa} · Parc ${r.pq}</small></div></div>
   <div class="ds"><div class="l">Saldo parcelado</div><div class="v">${brl(r.sp)}</div></div>
   <div class="ds"><div class="l">Status arrecadação</div><div class="v" style="font-size:14px">${esc(r.st)}</div></div>
   <div class="ds"><div class="l">Pagto x vencimento</div><div class="v">${r.dpv==null?'—':r.dpv.toLocaleString('pt-BR')+' dias'} <small style="font-weight:500;color:var(--muted)">dia médio ${r.dmp??'—'}</small></div></div>
   <div class="ds"><div class="l">Próx. vencimento</div><div class="v" style="font-size:14px">${dbr(r.pv)} · ${esc(r.spv)}</div></div>
   <div class="ds"><div class="l">Último pagto no mês</div><div class="v" style="font-size:14px">${r.pg?dbr(r.pg)+' · '+esc(r.tp):'—'}</div></div></div>
  <div class="panel"><div class="ph"><h2 style="font-size:14px">Mês a mês</h2><span><i style="display:inline-block;width:10px;height:6px;background:var(--marinho)"></i> faturado &nbsp; <i style="display:inline-block;width:10px;height:6px;background:var(--azul-claro)"></i> arrecadado</span></div><div class="mm">
   ${r.f.map((f,i)=>`<div class="mm-r"><b>${MESES[i]}</b><div class="mm-b"><i class="f" style="width:${Math.max(0,f)/mx*100}%"></i><i class="a" style="width:${Math.max(0,r.a[i])/mx*100}%"></i></div><span>${brl(f)}</span><span style="color:var(--azul)">${brl(r.a[i])}</span></div>`).join('')}</div></div>
  ${r.reb?`<div class="ds" style="border-left:4px solid var(--a1)"><div class="l">Ação ajustada</div><div>Na planilha está como <b>Cobrança direta</b> (paga em média mais de 30 dias após o vencimento), mas não há saldo vencido. O painel deixa em <b>Monitoramento</b>.</div></div>`:''}
  ${r.obs?`<div class="ds"><div class="l">Observação na planilha</div><div>${esc(r.obs)}</div></div>`:''}
  <div class="panel form"><div class="ph"><h2 style="font-size:14px">Registrar acionamento</h2><span>${dbOk?'Compartilhado com a equipe':'Salvo só neste navegador'}</span></div>
   <div class="fg">
    <label>Status<select id="aSt">${['',...STS].map(o=>`<option value="${o}" ${o===(x.st||'')?'selected':''}>${o||'— (sem registro)'}</option>`).join('')}</select></label>
    <label>Data do acionamento<input type="date" id="aDa" value="${esc(x.da||'')}"></label>
    <label>Canal<select id="aCa">${['','E-mail','Teams','Telefone','WhatsApp','Visita','Reunião'].map(o=>`<option ${o===(x.canal||'')?'selected':''} value="${o}">${o||'—'}</option>`).join('')}</select></label>
    <label>Acionado (quem recebeu)<input id="aQm" value="${esc(x.qm||'')}" placeholder="Ex.: síndico, gestor do contrato, responsável do macro cluster"></label>
   </div>
   <label class="fl">O que foi feito<textarea id="aObs" placeholder="Ex.: enviada a fila por e-mail, cobrado o pagamento da fatura de novembro">${esc(x.obs||'')}</textarea></label>
   <div class="fg">
    <label>Data do retorno<input type="date" id="aDr" value="${esc(x.dr||'')}"></label>
    <label>Data de previsão de pagamento<input type="date" id="aPv" value="${esc(x.prev||'')}"></label>
    <label>Previsão de pagamento (detalhe)<input id="aPo" value="${esc(x.prevObs||'')}" placeholder="Ex.: Ref. 10 paga no dia 11/12"></label>
   </div>
   <label class="fl">Retorno do acionamento<textarea id="aRet" placeholder="O que responderam: promessa de pagamento, contestação, pedido de parcelamento…">${esc(x.ret||'')}</textarea></label>
   <div class="row"><button class="btn" id="aSave" type="button" ${canWrite?'':'disabled'}>Salvar registro</button>${ACION[r.m]&&canWrite?'<button class="btn ghost bdes" id="aDes" type="button">Desfazer acionamento</button>':''}<span id="aMsg" style="font-size:12.5px;color:var(--muted)">${canWrite?'':'Você só tem acesso de leitura.'}</span></div>
   ${hist.length?`<div class="l" style="font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)">Histórico</div><ol class="hist" reversed>${hist.map(h=>`<li><b>${esc(h.st||'—')}</b> · ${new Date(h.at).toLocaleString('pt-BR')} · ${esc(names[h.by]||'')}${h.da?' · acionado '+dbr(h.da):''}${h.obs?' — '+esc(h.obs):''}${h.ret?' · <b>Retorno'+(h.dr?' '+dbr(h.dr):'')+':</b> '+esc(h.ret):''}</li>`).join('')}</ol>`:''}</div>`;
  if(!dlg.open)dlg.showModal();
  $('aSave').onclick=save;
  if($('aDes'))$('aDes').onclick=e=>duploClique(e.currentTarget,'Confirmar: apagar o registro?',async()=>{await desfazer([r.m]);openDet(r.m)});
  $('aSt').onchange=e=>{if(['Acionado','Em negociação'].includes(e.target.value)&&!$('aDa').value)$('aDa').value=hoje()};
  $('aRet').oninput=()=>{if($('aRet').value.trim()&&!$('aDr').value)$('aDr').value=hoje()};
  resolveNames(hist.map(h=>h.by));
}
const hoje=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
async function resolveNames(ids){
  ids=[...new Set(ids.filter(i=>i&&!(i in names)))];if(!ids.length||!user)return;
  try{const ps=await user.profiles(ids);ids.forEach(i=>names[i]=(ps[i]&&ps[i].name)||'');renderCons();if(cur&&$('dlg').open&&$('dBody').querySelector('.form')&&!document.activeElement?.closest?.('.form'))openDet(cur.m)}catch(e){}
}
const FLD=['st','da','canal','qm','obs','dr','prev','prevObs','ret'];
async function save(){
  const r=cur;if(!r)return;
  const v={st:$('aSt').value,da:$('aDa').value,canal:$('aCa').value,qm:$('aQm').value.trim(),obs:$('aObs').value.trim(),dr:$('aDr').value,prev:$('aPv').value,prevObs:$('aPo').value.trim(),ret:$('aRet').value.trim()};
  const old=ACION[r.m]||{};if(FLD.every(k=>(old[k]||'')===v[k])){toast('Nada mudou.');return}
  if(v.st&&v.st!=='Pendente'&&!v.da)v.da=hoje();
  const at=Date.now(),h=[...(old.h||[]),{...v,by:uid||'',at}].slice(-15);
  const doc={m:r.m,...v,by:uid||'',at,h};
  $('aSave').disabled=true;$('aMsg').textContent='Salvando…';
  try{
    if(dbOk)await db.collection('acion').doc(String(r.m)).set(doc);
    ACION[r.m]=doc;if(!dbOk)lsSet();
    toast('Acionamento registrado: '+(v.st||'sem status'));render();openDet(r.m);
  }catch(e){
    $('aSave').disabled=false;
    if(e&&e.code==='invalid_argument'){canWrite=false;$('aMsg').textContent='Você só tem acesso de leitura neste painel.'}
    else $('aMsg').textContent='Não foi possível salvar agora ('+(e&&e.code||'erro')+'). Tente de novo.';
  }
}

/* ---------- lista dos cartões ---------- */
const CARDS={
  fat:{get t(){return 'Faturado em '+MESES_L[mIx()]},sub:'Matrículas com faturamento no mês, do maior para o menor',f:r=>fM(r)>0,o:(a,b)=>fM(b)-fM(a),lvl:'#123A7A'},
  arr:{get t(){return 'Arrecadado em '+MESES_L[mIx()]},sub:'Diferença = faturado − arrecadado no mês · maiores diferenças primeiro',f:r=>fM(r)>0||aM(r)>0,o:(a,b)=>(fM(b)-aM(b))-(fM(a)-aM(a)),lvl:'#4A86D2'},
  sal:{t:'Saldo de conta',sub:'Matrículas com saldo em aberto, do maior para o menor',f:r=>r.s>0,o:(a,b)=>b.s-a.s,lvl:'#C2560C'},
  ven:{t:'Vencidas em aberto',sub:'Situação do próximo vencimento = vencida em aberto',f:r=>r.spv==='Vencida em aberto',o:(a,b)=>b.s-a.s,lvl:'#B42318'},
  aci:{t:'Acionamento',sub:'Matrículas a acionar (cobrança direta, análise interna e inadimplência)',f:r=>sev(r)>=2,o:(a,b)=>sev(b)-sev(a)||b.s-a.s,lvl:'#2A60B8'}};
let LST=null;
function openList(k){
  const c=typeof k==='object'?k:CARDS[k];if(!c)return;const base=filtered().filter(c.f).sort(c.o);LST={k,base,q:'',st:''};
  cur=null;const dlg=$('dlg');dlg.style.setProperty('--lvl',c.lvl);
  $('dTit').textContent=c.t;$('dSub').textContent=c.sub+(F.mc||F.resp||F.ac||F.st||F.q?' · respeitando os filtros do painel':'');
  const chips=(k==='aci'||c.chips)?['',...STS]:[];
  $('dBody').innerHTML=`<div class="dstats" id="lStats"></div>
   <div class="row" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><input id="lQ" placeholder="Buscar matrícula ou cliente nesta lista" autocomplete="off" style="flex:1 1 240px">
   ${chips.length?`<div class="seg" id="lSeg">${chips.map(s=>`<button type="button" data-s="${s}" class="${s?'':'on'}">${s||'Todos'}</button>`).join('')}</div>`:''}
   <button class="btn sm ghost" id="lXls" type="button">Baixar em Excel</button>${c.desf&&canWrite?'<button class="btn sm ghost bdes" id="lDes" type="button">Desfazer acionamento destas</button>':''}</div>
   <div class="panel" style="padding:0"><div class="tw" style="max-height:56vh;overflow:auto"><table id="lTab"></table></div></div>`;
  $('lQ').oninput=e=>{LST.q=e.target.value.toLowerCase();drawList()};
  if($('lSeg'))$('lSeg').onclick=e=>{const b=e.target.closest('button');if(!b)return;LST.st=b.dataset.s;setSeg('lSeg','s',LST.st);drawList()};
  $('lXls').onclick=()=>xls(listRows(),c.t);
  if($('lDes'))$('lDes').onclick=e=>{const R=listRows().filter(r=>ACION[r.m]);if(!R.length){toast('Nenhum registro para desfazer nesta lista.');return}duploClique(e.currentTarget,`Confirmar: apagar ${R.length} registros?`,async()=>{await desfazer(R.map(r=>r.m));openList(c)})};
  $('lTab').onclick=e=>{const tr=e.target.closest('tr.rk');if(tr){LST.back=true;openDet(tr.dataset.m)}};
  $('lTab').onkeydown=e=>{const tr=e.target.closest('tr.rk');if(tr&&(e.key==='Enter'||e.key===' ')){e.preventDefault();LST.back=true;openDet(tr.dataset.m)}};
  drawList();if(!dlg.open)dlg.showModal();
}
function listRows(){const{base,q,st}=LST;return base.filter(r=>(!q||String(r.m).includes(q)||r.n.toLowerCase().includes(q))&&(!st||stOf(r)===st))}
const projMs=()=>{const vi=mIx();return [vi-3,vi-2,vi-1].filter(i=>i>=0)};
const m3=r=>{const ms=projMs();return ms.length?ms.reduce((p,i)=>p+(r.a[i]||0),0)/ms.length:0};
const pag3=r=>projMs().filter(i=>(r.a[i]||0)>0).length;
function drawProjList(R){
  const ms=projMs(),vi=mIx(),pj=sum(R,m3),ja=sum(R,aM),falta=sum(R,r=>Math.max(0,m3(r)-aM(r)));
  $('lStats').innerHTML=`<div class="ds"><div class="l">Matrículas</div><div class="v">${R.length}</div></div><div class="ds"><div class="l">Projeção ${MESES[vi].toLowerCase()}</div><div class="v">${brl(pj)}</div></div><div class="ds"><div class="l">Já arrecadado</div><div class="v">${brl(ja)} <small style="font-weight:500;color:var(--muted)">${pct(pj?ja/pj:0)}</small></div></div><div class="ds"><div class="l">Falta</div><div class="v" style="color:var(--laranja-texto)">${brl(falta)}</div></div>`;
  if(!R.length){$('lTab').innerHTML='<tbody><tr><td class="empty">Nenhuma matrícula.</td></tr></tbody>';return}
  $('lTab').innerHTML=`<thead><tr><th>Matrícula</th><th>Cliente</th><th>Responsável</th><th>Ação</th><th class="n">Pagou em ${ms.map(i=>MESES[i].toLowerCase()).join('/')}</th>${ms.map(i=>`<th class="n">Arr. ${MESES[i].toLowerCase()}</th>`).join('')}<th class="n">Média 3 meses</th><th class="n">Arrecadado ${MESES[vi].toLowerCase()}</th><th class="n">Falta</th><th class="n">Saldo</th><th>Acionamento</th></tr></thead><tbody>`+
   R.map(r=>{const st=stOf(r),f=Math.max(0,m3(r)-aM(r)),p=pag3(r);return `<tr class="rk" tabindex="0" data-m="${r.m}"><td>${r.m}</td><td class="name" title="${esc(r.n)}">${esc(r.n)}</td><td>${esc(r.resp)}</td><td><span class="pill p${sev(r)}">${esc(r.ac)}</span></td><td class="n" style="${p===0?'color:var(--a4);font-weight:600':''}">${p} de ${ms.length}</td>${ms.map(i=>`<td class="n" style="color:var(--muted)">${brl(r.a[i]||0)}</td>`).join('')}<td class="n" style="color:var(--marinho);font-weight:600">${brl(m3(r))}</td><td class="n">${brl(aM(r))}</td><td class="n" style="${f>0?'color:var(--laranja-texto);font-weight:600':''}">${brl(f)}</td><td class="n">${brl(r.s)}</td><td>${st?`<span class="ac s-${st.split(' ')[0]}">${st}</span>`:'<span class="ac s-na">—</span>'}</td></tr>`}).join('')+
   `</tbody><tfoot><tr class="tfoot"><td colspan="5">Total (${R.length})</td>${ms.map(i=>`<td class="n">${brl(sum(R,r=>r.a[i]||0))}</td>`).join('')}<td class="n">${brl(pj)}</td><td class="n">${brl(ja)}</td><td class="n">${brl(falta)}</td><td class="n">${brl(sum(R,r=>r.s))}</td><td></td></tr></tfoot>`;
}
function abrirCs(k){
  const L=filtered();
  if(k==='pend'){const P=pendentes(L);if(!P.length){toast('Nenhuma matrícula pendente.');return}
    openList({t:'Pendentes',sub:'Matrículas a acionar (Cobrança direta, Análise interna e Oportunidade de incremento) ainda sem acionamento · da ação mais grave para a mais leve',f:r=>P.includes(r),o:(a,b)=>P.indexOf(a)-P.indexOf(b),lvl:'#c2410c',chips:true});return}
  const S=consSets(L),X=S[k];if(!X||!X.length){toast('Nenhuma matrícula nesta caixa.');return}
  const ms=new Set(X.map(x=>x.m));
  openList({t:CS_DEF[k].t,sub:CS_DEF[k].sub+' · acionadas há mais tempo primeiro',f:r=>ms.has(r.m),o:(a,b)=>(ACION[a.m].da||'').localeCompare(ACION[b.m].da||'')||b.s-a.s,lvl:k==='com'||k==='auto'?'#1f8a70':'#B42318',semPag:true});
}
function drawSemPag(R){
  $('lStats').innerHTML=`<div class="ds"><div class="l">Matrículas</div><div class="v">${R.length}</div></div><div class="ds"><div class="l">Saldo de conta</div><div class="v">${brl(sum(R,r=>r.s))}</div></div><div class="ds"><div class="l">Saldo vencido</div><div class="v">${brl(sum(R,sv))}</div></div><div class="ds"><div class="l">Acionadas há mais de 5 dias</div><div class="v" style="color:var(--a4)">${R.filter(r=>diasDe(ACION[r.m].da)>5).length}</div></div>`;
  if(!R.length){$('lTab').innerHTML='<tbody><tr><td class="empty">Nenhuma matrícula.</td></tr></tbody>';return}
  $('lTab').innerHTML=`<thead><tr><th>Data acion.</th><th class="n">Dias</th><th>Matrícula</th><th>Cliente</th><th>Responsável</th><th>Ação</th><th>Canal · acionado</th><th>O que foi feito</th><th>Status</th><th>Retorno</th><th>Último pagto na base</th><th class="n">Saldo vencido</th><th class="n">Saldo</th></tr></thead><tbody>`+
   R.map(r=>{const x=ACION[r.m],dd=diasDe(x.da);return `<tr class="rk" tabindex="0" data-m="${r.m}"><td>${dbr(x.da)}</td><td class="n" style="${dd>5?'color:var(--a4);font-weight:700':''}">${dd}</td><td>${r.m}</td><td class="name" title="${esc(r.n)}">${esc(r.n)}</td><td>${esc(r.resp)}</td><td><span class="pill p${sev(r)}">${esc(r.ac)}</span></td><td>${esc([x.canal,x.qm].filter(Boolean).join(' · ')||'—')}</td><td class="ob" title="${esc(x.obs)}">${esc(x.obs||'—')}</td><td>${x.st?`<span class="ac s-${x.st.split(' ')[0]}">${esc(x.st)}</span>`:'—'}</td>${(()=>{const e=efet(r,x);return `<td class="ob" title="${esc(e.ret||'')}" style="${e.auto?'color:#1f8a70;font-weight:600':''}">${e.ret?esc(e.ret):'<span style="color:var(--laranja-texto);font-weight:600">Aguardando</span>'}</td>`})()}<td>${r.pg?dbr(r.pg)+(r.pgv?' · '+brl(r.pgv):''):'—'}</td><td class="n">${brl(sv(r))}</td><td class="n">${brl(r.s)}</td></tr>`}).join('')+
   `</tbody><tfoot><tr class="tfoot"><td colspan="11">Total (${R.length})</td><td class="n">${brl(sum(R,sv))}</td><td class="n">${brl(sum(R,r=>r.s))}</td></tr></tfoot>`;
}
function drawList(){
  if(LST&&LST.k&&LST.k.proj){drawProjList(listRows());return}
  if(LST&&LST.k&&LST.k.semPag){drawSemPag(listRows());return}
  const R=listRows(),fm=sum(R,r=>fM(r)),am=sum(R,r=>aM(r));
  $('lStats').innerHTML=`<div class="ds"><div class="l">Matrículas</div><div class="v">${R.length}</div></div><div class="ds"><div class="l">Faturado no mês</div><div class="v">${brl(fm)}</div></div><div class="ds"><div class="l">Arrecadado no mês</div><div class="v">${brl(am)}</div></div><div class="ds"><div class="l">Média 3 meses <small style="text-transform:none;letter-spacing:0">(${projMs().map(i=>MESES[i].toLowerCase()).join('–')}) = projeção ${MESES[mIx()].toLowerCase()}</small></div><div class="v">${brl(sum(R,m3))} <small style="font-weight:500;color:var(--muted)">${pct(sum(R,m3)?am/sum(R,m3):0)} atingido</small></div></div><div class="ds"><div class="l">Saldo de conta</div><div class="v">${brl(sum(R,r=>r.s))}</div></div>`;
  if(!R.length){$('lTab').innerHTML='<tbody><tr><td class="empty">Nenhuma matrícula.</td></tr></tbody>';return}
  $('lTab').innerHTML=`<thead><tr><th>Matrícula</th><th>Cliente</th><th>Macro cluster</th><th>Responsável</th><th>Ação</th><th>Próx. venc.</th><th class="n">Fat. mês</th><th class="n">Arr. mês</th><th class="n">Diferença</th>${projMs().map(i=>`<th class="n">Arr. ${MESES[i].toLowerCase()}</th>`).join('')}<th class="n" title="Média arrecadada nos 3 meses anteriores = projeção do mês">Média 3 meses<br><small style="font-weight:400;text-transform:none">projeção ${MESES[mIx()].toLowerCase()}</small></th><th class="n">Falta</th><th class="n">Saldo</th><th>Acionamento</th></tr></thead><tbody>`+
   R.map(r=>{const st=stOf(r),d=fM(r)-aM(r),pj=m3(r),fl=Math.max(0,pj-aM(r));return `<tr class="rk" tabindex="0" data-m="${r.m}"><td>${r.m}</td><td class="name" title="${esc(r.n)}">${esc(r.n)}</td><td>${esc(r.mc)}</td><td>${esc(r.resp)}</td><td><span class="pill p${sev(r)}">${esc(r.ac)}</span></td><td>${dbr(r.pv)} <small style="color:var(--muted)">${esc(r.spv)}</small></td><td class="n">${brl(fM(r))}</td><td class="n">${brl(aM(r))}</td><td class="n" style="color:${d>0?'var(--a4)':'#1f8a70'}">${brl(d)}</td>${projMs().map(i=>`<td class="n" style="color:var(--muted)">${brl(r.a[i]||0)}</td>`).join('')}<td class="n" style="color:var(--marinho);font-weight:600">${brl(pj)}</td><td class="n" style="${fl>0?'color:var(--laranja-texto)':''}">${brl(fl)}</td><td class="n">${brl(r.s)}</td><td>${st?`<span class="ac s-${st.split(' ')[0]}">${st}</span>`:'<span class="ac s-na">—</span>'}</td></tr>`}).join('')+
   `</tbody><tfoot><tr class="tfoot"><td colspan="6">Total (${R.length})</td><td class="n">${brl(fm)}</td><td class="n">${brl(am)}</td><td class="n">${brl(fm-am)}</td>${projMs().map(i=>`<td class="n">${brl(sum(R,r=>r.a[i]||0))}</td>`).join('')}<td class="n">${brl(sum(R,m3))}</td><td class="n">${brl(sum(R,r=>Math.max(0,m3(r)-aM(r))))}</td><td class="n">${brl(sum(R,r=>r.s))}</td><td></td></tr></tfoot>`;
}

/* ---------- desfazer acionamento: apaga o registro, a matrícula volta a Pendente ---------- */
function duploClique(b,txt,fn){if(b.dataset.arm){fn();return}b.dataset.arm='1';const o=b.textContent;b.textContent=txt;b.classList.add('arm');setTimeout(()=>{if(b.isConnected){delete b.dataset.arm;b.textContent=o;b.classList.remove('arm')}},4000)}
async function desfazer(ms){
  let ok=0,fail=0;
  for(const m of ms){try{if(dbOk)await db.collection('acion').doc(String(m)).delete();delete ACION[m];ok++}catch(e){fail++;if(e&&e.code==='invalid_argument'){canWrite=false;break}}}
  if(!dbOk)lsSet();render();toast(fail?`${ok} desfeitos, ${fail} não foram apagados.`:`${ok} ${ok===1?'acionamento desfeito':'acionamentos desfeitos'}: ${ok===1?'a matrícula voltou':'as matrículas voltaram'} para Pendente.`);
}
/* ---------- projeção do mês vigente: média dos 3 meses anteriores ---------- */
function renderProj(L){
  const vi=mIx(),y=META.ref.slice(0,4);
  const ms=[vi-3,vi-2,vi-1].filter(i=>i>=0);
  if(!ms.length||!L.length){$('tProj').innerHTML='<tbody><tr><td class="empty">Sem meses anteriores suficientes para a média.</td></tr></tbody>';$('lblProj').textContent='';$('projNota').textContent='';return}
  const nomeM=i=>MESES[i].toLowerCase();
  $('lblProj').textContent=`Média de ${ms.map(nomeM).join(', ')} · projeção para ${MESES_L[vi]}/${y}`;
  const g={};L.forEach(r=>{(g[r.mc]??=[]).push(r)});
  const calc=R=>{
    const arr=ms.map(i=>sum(R,r=>r.a[i])),fat=ms.map(i=>sum(R,r=>r.f[i])),pag=ms.map(i=>R.filter(r=>(r.a[i]||0)>0).length),fatN=ms.map(i=>R.filter(r=>(r.f[i]||0)>0).length);
    const k=ms.length,mA=arr.reduce((a,b)=>a+b,0)/k,mF=fat.reduce((a,b)=>a+b,0)/k,mP=pag.reduce((a,b)=>a+b,0)/k,mFn=fatN.reduce((a,b)=>a+b,0)/k;
    const jaA=sum(R,r=>r.a[vi]),jaP=R.filter(r=>(r.a[vi]||0)>0).length;
    return {n:R.length,mA,mF,mP,mFn,jaA,jaP,falta:sum(R,r=>Math.max(0,ms.reduce((p,i)=>p+(r.a[i]||0),0)/k-(r.a[vi]||0))),pc:mA?jaA/mA:0,tx:mF?mA/mF:0}};
  const linhas=Object.keys(g).map(k=>({k,...calc(g[k])})).filter(x=>x.mA>0||x.jaA>0).sort((a,b)=>b.mA-a.mA);
  const T=calc(L);
  const cel=x=>`<td class="n">${x.n}</td><td class="n">${Math.round(x.mP).toLocaleString('pt-BR')} <small style="color:var(--muted)">de ${Math.round(x.mFn).toLocaleString('pt-BR')}</small></td><td class="n">${brl(x.mF)}</td><td class="n">${pct(x.tx)}</td>
    <td class="n"><b style="color:var(--marinho)">${brl(x.mA)}</b></td><td class="n">${brl(x.jaA)} <small style="color:var(--muted)">${x.jaP} pag.</small></td>
    <td><div class="pj"><i style="width:${Math.min(100,x.pc*100).toFixed(1)}%"></i><span>${pct(x.pc)}</span></div></td><td class="n" style="${x.falta>0?'color:var(--laranja-texto);font-weight:600':''}">${brl(x.falta)}</td>`;
  $('tProj').innerHTML=`<thead><tr><th>Macro cluster</th><th class="n">Matrículas</th><th class="n">Pagantes/mês (média)</th><th class="n">Faturado médio</th><th class="n">% arrecadado</th><th class="n">Projeção ${nomeM(vi)}<br><small style="font-weight:400;text-transform:none">arrecadação média</small></th><th class="n">Já arrecadado</th><th>Atingido</th><th class="n">Falta</th></tr></thead><tbody>`+
    linhas.map(x=>`<tr class="rk" tabindex="0" data-mc="${esc(x.k)}"><td>${esc(x.k)}</td>${cel(x)}</tr>`).join('')+
    `</tbody><tfoot><tr class="tfoot" style="cursor:pointer" tabindex="0"><td>Total</td>${cel(T)}</tr></tfoot>`;
  $('projNota').innerHTML=`Projeção de ${MESES_L[vi]} = média da arrecadação de ${ms.map(nomeM).join(', ')}. <b>Pagantes</b> = matrículas com algum valor arrecadado no mês (de quantas foram faturadas). Total projetado: <b>${brl(T.mA)}</b> com cerca de <b>${Math.round(T.mP)} pagantes</b>; até agora entraram <b>${brl(T.jaA)}</b> (${pct(T.pc)}) de ${T.jaP} pagantes. Clique num macro cluster (ou no total) para ver as matrículas.`;
}

/* ---------- consolidado de acionamentos ---------- */
let vCons='atual',fCons='';
const diasDe=d=>d?Math.max(0,Math.floor((Date.parse(hoje())-Date.parse(d))/864e5)):null;
/* pagamento identificado na base depois da data do acionamento: vira retorno automático */
function efet(r,g){
  /* pagamento depois do acionamento, ou no mesmo mês do acionamento, conta como retorno */
  if(!r||!g||g.ret||!g.da||!r.pg||r.pg<g.da.slice(0,7)+'-01')return g;
  return {...g,ret:`Pagamento identificado na base em ${dbr(r.pg)}${r.pgv?' ('+brl(r.pgv)+')':''}${r.pg<g.da?' · antes do acionamento, no mesmo mês':''}`,dr:r.pg,auto:true};
}
async function regAuto(){
  const L=filtered(),byM=Object.fromEntries(L.map(r=>[r.m,r]));
  const alvo=Object.values(ACION).map(x=>[byM[x.m],x]).filter(([r,x])=>r&&efet(r,x).auto);
  if(!alvo.length)return;const b=$('btnAuto');b.disabled=true;let ok=0;const at=Date.now();
  for(const [r,x] of alvo){const e=efet(r,x);
    const v={st:'Regularizado',da:x.da||'',canal:x.canal||'',qm:x.qm||'',obs:x.obs||'',dr:e.dr,prev:x.prev||'',prevObs:x.prevObs||'',ret:e.ret};
    const doc={m:r.m,...v,by:uid||'',at,h:[...(x.h||[]),{...v,by:uid||'',at}].slice(-15)};
    b.textContent=`Registrando ${ok+1} de ${alvo.length}…`;
    try{if(dbOk)await db.collection('acion').doc(String(r.m)).set(doc);ACION[r.m]=doc;ok++}catch(err){if(err&&err.code==='invalid_argument'){canWrite=false;break}}}
  if(!dbOk)lsSet();b.disabled=false;toast(`${ok} matrículas registradas como Regularizado`);render();
}
/* acionadas (Acionado ou Em negociação, com data) sem retorno, sem pagamento depois do acionamento e sem arrecadação no mês vigente */
const semNada=L=>L.filter(r=>{const x=ACION[r.m];if(!x||!x.da||!['Acionado','Em negociação'].includes(x.st))return false;return !efet(r,x).ret&&!((r.a[nMes()-1]||0)>0.01)}).sort((a,b)=>(ACION[a.m].da||'').localeCompare(ACION[b.m].da||'')||b.s-a.s);
const pendentes=L=>L.filter(r=>sev(r)>=2&&stOf(r)==='Pendente'&&!(ACION[r.m]&&ACION[r.m].da)).sort((a,b)=>sev(b)-sev(a)||sv(b)-sv(a)||b.s-a.s);
function consItems(L){
  if(fCons==='pend')return pendentes(L).map(r=>({r,g:{st:'Pendente',pend:true}}));
  const byM=Object.fromEntries(L.map(r=>[r.m,r]));const out=[];
  Object.values(ACION).forEach(x=>{const r=byM[x.m];if(!r)return;
    const regs=vCons==='atual'?[x]:(x.h&&x.h.length?x.h:[x]);
    regs.forEach(g=>{if(!(g.da||g.obs||g.ret||(g.st&&g.st!=='Pendente')))return;out.push({r,g:vCons==='atual'?efet(r,g):g})})});
  return out.filter(({g})=>!fCons||(fCons==='sem'?!g.ret:!!g.ret)).sort((a,b)=>(b.g.da||'').localeCompare(a.g.da||'')||(b.g.at||0)-(a.g.at||0));
}
function consSets(L){
  const byM=Object.fromEntries(L.map(r=>[r.m,r]));
  const all=Object.values(ACION).filter(x=>byM[x.m]&&(x.da||x.obs||x.ret||(x.st&&x.st!=='Pendente'))).map(x=>efet(byM[x.m],x));
  const sem=all.filter(x=>!x.ret);
  return {byM,all,auto:all.filter(x=>x.auto),com:all.filter(x=>x.ret),sem,velho:sem.filter(x=>diasDe(x.da)>5)};
}
const CS_DEF={
  all:{t:'Acionadas',sub:'Todas as matrículas com acionamento registrado'},
  com:{t:'Com retorno',sub:'Acionadas que já têm retorno registrado (ou pagamento identificado na base)'},
  auto:{t:'Pagamento identificado',sub:'Acionadas com pagamento na base depois da data do acionamento'},
  sem:{t:'Aguardando retorno',sub:'Acionadas ainda sem retorno registrado'},
  velho:{t:'Sem retorno +5 dias',sub:'Acionadas há mais de 5 dias e ainda sem retorno'}
};
function renderCons(){
  if(!$('tCons'))return;
  const L=filtered(),all=Object.values(ACION).filter(x=>L.some(r=>r.m==x.m)&&(x.da||x.obs||x.ret||(x.st&&x.st!=='Pendente')));
  const byM=Object.fromEntries(L.map(r=>[r.m,r]));all.forEach((x,i)=>all[i]=efet(byM[x.m],x));
  const auto=all.filter(x=>x.auto);
  const com=all.filter(x=>x.ret),sem=all.filter(x=>!x.ret),velho=sem.filter(x=>diasDe(x.da)>5),prev=all.filter(x=>x.prev&&x.st!=='Regularizado');
  const sal=xs=>sum(xs.map(x=>L.find(r=>r.m==x.m)).filter(Boolean),r=>r.s);
  const pend=pendentes(L);
  const B=(k,lbl,v,cor,extra='')=>`<button type="button" class="cs csb" data-cs="${k}" title="Clique para ver as matrículas"><span>${lbl}</span><b${cor?` style="color:${cor}"`:''}>${v}</b>${extra}</button>`;
  $('consStats').innerHTML=B('all','Acionadas',all.length,'')+B('pend','Pendentes',pend.length,'var(--laranja-texto)')+B('com','Com retorno',com.length,'#1f8a70')
   +B('auto','Pagamento identificado',auto.length,'#1f8a70',`<small>${brk(sum(auto,x=>byM[x.m].pgv))}</small>`)+B('sem','Aguardando retorno',sem.length,'var(--laranja-texto)')
   +`<button type="button" class="cs csb" id="csSemPag" title="Acionadas sem retorno, sem pagamento depois do acionamento e sem arrecadação no mês vigente. Clique para ver as matrículas"><span>Acionadas sem retorno e sem pagamento</span><b style="color:var(--a4)">${semNada(L).length}</b><small>${brk(sum(semNada(L),r=>r.s))}</small></button>`
   +B('velho','Sem retorno +5 dias',velho.length,'var(--a4)');
  $('btnAuto').hidden=!auto.length||!canWrite;$('btnAuto').textContent=`✓ Registrar pagamentos identificados (${auto.length})`;
  const I=consItems(L);
  $('lblCons').textContent=fCons==='pend'?`${I.length} matrículas a acionar ainda sem acionamento · da ação mais grave para a mais leve`:`${I.length} ${vCons==='atual'?'matrículas':'registros'} · ordenado pela data do acionamento`;
  if(!I.length){$('tCons').innerHTML=`<tbody><tr><td class="empty">${fCons==='pend'?'Nenhuma matrícula pendente: todas as matrículas a acionar já foram acionadas.':all.length?'Nenhum registro nesta visão.':'Nenhum acionamento registrado ainda. Use Mensagem → Confirmar acionamento numa caixa de Quem acionar, ou clique numa matrícula e registre o acionamento.'}</td></tr></tbody>`;return}
  $('tCons').innerHTML=`<thead><tr><th>Data acion.</th><th>Matrícula</th><th>Cliente</th><th>Macro cluster</th><th>Responsável</th><th>Canal · acionado</th><th>O que foi feito</th><th>Status</th><th>Data retorno</th><th>Retorno do acionamento</th><th>Prev. pagto</th><th class="n">Dias s/ retorno</th>${projMs().map(i=>`<th class="n">Arr. ${MESES[i].toLowerCase()}</th>`).join('')}<th class="n" title="Média arrecadada nos 3 meses anteriores = projeção do mês">Média 3 meses<br><small style="font-weight:400;text-transform:none">projeção ${MESES[mIx()].toLowerCase()}</small></th><th class="n">Arr. ${MESES[mIx()].toLowerCase()}</th><th class="n">Falta</th><th class="n">Saldo</th><th>Registrado por</th></tr></thead><tbody>`+
   I.map(({r,g})=>{const st=g.st||'',dd=!g.ret&&g.da?diasDe(g.da):null;
    return `<tr class="rk" tabindex="0" data-m="${r.m}"><td>${dbr(g.da)}</td><td>${r.m}</td><td class="name" title="${esc(r.n)}">${esc(r.n)}</td><td>${esc(r.mc)}</td><td>${esc(r.resp)}</td><td>${esc([g.canal,g.qm].filter(Boolean).join(' · ')||'—')}</td><td class="ob" title="${esc(g.obs)}">${g.pend?`<span class="pill p${sev(r)}">${esc(r.ac)}</span>`:esc(g.obs||'—')}</td>
    <td>${st?`<span class="ac s-${st.split(' ')[0]}">${esc(st)}</span>`:'—'}</td><td>${dbr(g.dr)}</td><td class="ob" title="${esc(g.ret)}" style="${g.auto?'color:#1f8a70;font-weight:600':g.ret?'color:var(--preto)':''}">${g.ret?esc(g.ret)+(g.auto?' <span class="tagb">base</span>':''):g.pend?'<span style="color:var(--a4);font-weight:600">Não acionado</span>':'<span style="color:var(--laranja-texto);font-weight:600">Aguardando</span>'}</td><td title="${esc(g.prevObs||'')}">${dbr(g.prev)}${g.prevObs?` <small style="color:var(--muted)">${esc(g.prevObs.length>40?g.prevObs.slice(0,39)+'…':g.prevObs)}</small>`:''}</td>
    <td class="n" style="${dd>5?'color:var(--a4);font-weight:700':''}">${dd==null?'—':dd}</td>${projMs().map(i=>`<td class="n" style="color:var(--muted)">${brl(r.a[i]||0)}</td>`).join('')}<td class="n" style="color:var(--marinho);font-weight:600">${brl(m3(r))}</td><td class="n">${brl(aM(r))}</td><td class="n" style="${m3(r)-aM(r)>0?'color:var(--laranja-texto);font-weight:600':''}">${brl(Math.max(0,m3(r)-aM(r)))}</td><td class="n">${brl(r.s)}</td><td>${esc(names[g.by]||'—')}${g.at?` <small style="color:var(--muted)">${new Date(g.at).toLocaleDateString('pt-BR')}</small>`:''}</td></tr>`}).join('')+'</tbody>';
  resolveNames(I.map(i=>i.g.by));
}
async function xlsCons(){
  if(!window.XLSX){toast('Biblioteca do Excel não carregou.');return}
  const I=consItems(filtered());if(!I.length){toast('Nada para exportar.');return}
  const out=I.map(({r,g})=>({'Data do acionamento':dbr(g.da),'Matrícula':r.m,'Cliente':r.n,'Macro cluster':r.mc,'Responsável':r.resp,'Ação':r.ac,'Canal':g.canal||'','Acionado (quem recebeu)':g.qm||'','O que foi feito':g.obs||'','Status':g.st||'','Data do retorno':dbr(g.dr),'Retorno do acionamento':g.ret||'','Data de previsão de pagamento':dbr(g.prev),'Previsão de pagamento (detalhe)':g.prevObs||'','Dias sem retorno':!g.ret&&g.da?diasDe(g.da):'',...Object.fromEntries(projMs().map(i=>['Arrecadado '+MESES[i].toLowerCase(),r.a[i]||0])),'Média 3 meses (projeção do mês)':Math.round(m3(r)*100)/100,'Arrecadado no mês':aM(r),'Falta':Math.round(Math.max(0,m3(r)-aM(r))*100)/100,'Saldo de conta':r.s,'Registrado por':names[g.by]||'','Registrado em':g.at?new Date(g.at).toLocaleString('pt-BR'):''}));
  const ws=XLSX.utils.json_to_sheet(out);ws['!cols']=Object.keys(out[0]).map(k=>({wch:/Cliente|feito|Retorno do/.test(k)?40:15}));
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Acionamentos');
  const fn='Consolidado de acionamentos GC 10K.xlsx';
  baixarArq(fn,new Uint8Array(XLSX.write(wb,{bookType:'xlsx',type:'array'})));
}

/* ---------- importar retorno: o mesmo Excel baixado no painel, preenchido pelo responsável ---------- */
let IMP=null;
const nh=x=>String(x??'').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\s+/g,' ');
function dataISO(v){
  if(v==null||v==='')return '';
  if(typeof v==='number'&&isFinite(v)&&v>20000&&v<80000){const d=new Date(Date.UTC(1899,11,30)+Math.round(v)*864e5);return d.toISOString().slice(0,10)}
  if(v&&typeof v.getTime==='function'&&!isNaN(v.getTime())){const d=new Date(v.getTime()+12*36e5);return d.toISOString().slice(0,10)}
  const t=String(v).trim();let m=t.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/);
  if(m){let y=+m[3];if(y<100)y+=2000;const dd=String(+m[1]).padStart(2,'0'),mm=String(+m[2]).padStart(2,'0');if(+mm>=1&&+mm<=12&&+dd>=1&&+dd<=31)return `${y}-${mm}-${dd}`}
  m=t.match(/^(\d{4})-(\d{2})-(\d{2})/);if(m)return `${m[1]}-${m[2]}-${m[3]}`;
  return null;
}
const COLS_IMP={m:['matricula','num_ligacao'],da:['data do acionamento','data acionamento'],obs:['o que foi feito'],dr:['data do retorno','data retorno'],ret:['retorno do acionamento','retorno'],prev:['data de previsao de pagamento','data da previsao de pagamento','data previsao de pagamento','data de previsao'],prevObs:['previsao de pagamento','prev. pagto','previsao pagamento','previsao de pagamento (detalhe)'],st:['status acionamento','status'],canal:['canal'],qm:['acionado (quem recebeu)','quem recebeu']};
function lerRetorno(wb){
  const out=[],avisos=[];let achou=false;
  for(const nome of wb.SheetNames){
    const A=XLSX.utils.sheet_to_json(wb.Sheets[nome],{header:1,raw:true,defval:null});
    const hi=A.findIndex(r=>r&&r.some(c=>COLS_IMP.m.includes(nh(c))));if(hi<0)continue;achou=true;
    const H=A[hi].map(nh),ix={};for(const [k,ns] of Object.entries(COLS_IMP)){const i=H.findIndex(h=>ns.includes(h));if(i>=0)ix[k]=i}
    if(ix.m==null)continue;
    A.slice(hi+1).forEach((r,j)=>{if(!r)return;const m=+String(r[ix.m]??'').replace(/\D/g,'');if(!m)return;
      const v={};for(const k of ['obs','ret','canal','qm']){if(ix[k]!=null){const x=String(r[ix[k]]??'').trim();if(x&&x!=='—')v[k]=x}}
      for(const k of ['da','dr','prev']){if(ix[k]!=null){const x=dataISO(r[ix[k]]);if(x===null)avisos.push(`Linha ${hi+j+2}: data "${r[ix[k]]}" não reconhecida (${k==='da'?'acionamento':k==='dr'?'retorno':'previsão'}).`);else if(x)v[k]=x}}
      if(ix.prevObs!=null){const raw=r[ix.prevObs],x=String(raw??'').trim();if(x&&x!=='—'){const d=dataISO(raw);if(d&&!v.prev)v.prev=d;else if(!d)v.prevObs=x}}
      if(ix.st!=null){const x=STS.find(s=>nh(s)===nh(r[ix.st]));if(x)v.st=x}
      out.push({m,v,linha:hi+j+2})});
  }
  if(!achou)throw new Error('Não encontrei a coluna "Matrícula" no arquivo.');
  return {linhas:out,avisos};
}
function planoRetorno(lin){
  const byM=Object.fromEntries(ROWS.map(r=>[r.m,r]));const plano=[],fora=[],igual=[];
  for(const {m,v} of lin){const r=byM[m];if(!r){fora.push(m);continue}
    const old=ACION[m]||{},novo={st:old.st||'',da:old.da||'',canal:old.canal||'',qm:old.qm||'',obs:old.obs||'',dr:old.dr||'',prev:old.prev||'',prevObs:old.prevObs||'',ret:old.ret||''};
    const mud=[];for(const k of ['da','obs','dr','ret','prev','prevObs','canal','qm','st']){if(v[k]!=null&&v[k]!==novo[k]){novo[k]=v[k];mud.push(k)}}
    if(v.ret&&!v.dr&&!novo.dr){novo.dr=hoje();mud.push('dr')}
    if(!novo.ret&&(v.dr||v.prev||v.prevObs)){novo.ret=novo.prev?'Previsão de pagamento para '+dbr(novo.prev)+(novo.prevObs?' ('+novo.prevObs+')':''):novo.prevObs?'Previsão: '+novo.prevObs:'Retorno recebido';mud.push('ret');if(!novo.dr){novo.dr=hoje();mud.push('dr')}}
    if(!v.st&&novo.da&&(!novo.st||novo.st==='Pendente')){novo.st='Acionado';if(!mud.includes('st'))mud.push('st')}
    if(!mud.length){igual.push(m);continue}
    plano.push({r,old,novo,mud});
  }
  return {plano,fora,igual};
}
const ROT={da:'Data acion.',obs:'O que foi feito',dr:'Data retorno',ret:'Retorno',prev:'Prev. pagto',prevObs:'Previsão (detalhe)',canal:'Canal',qm:'Acionado',st:'Status'};
function abrirImport(arqNome,lidos){
  const {plano,fora,igual}=planoRetorno(lidos.linhas);IMP={plano,arqNome};
  cur=null;const dlg=$('dlg');dlg.style.setProperty('--lvl','#1f8a70');
  $('dTit').textContent='Importar retorno · '+arqNome;
  $('dSub').textContent=`${plano.length} matrículas com informação nova · ${igual.length} sem mudança${fora.length?' · '+fora.length+' não estão na base do painel':''}`;
  const val=(k,x)=>['da','dr','prev'].includes(k)?dbr(x):esc(x||'—');
  $('dBody').innerHTML=`<div class="mconf"><div><b>Confira antes de gravar</b><span>Só os campos preenchidos no arquivo entram; campo vazio no arquivo não apaga o que já está no painel. Quem tem data de acionamento passa para <b>Acionado</b>.</span></div>
   <div class="row" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn" id="iConf" type="button" style="background:#1f8a70;border-color:#1f8a70" ${plano.length&&canWrite?'':'disabled'}>✓ Gravar ${plano.length} retornos</button><span id="iMsg" style="font-size:12.5px;color:var(--muted)">${canWrite?'':'Você só tem acesso de leitura.'}</span></div></div>
   ${lidos.avisos.length?`<div class="cl-obs" style="display:block"><b>Atenção:</b> ${lidos.avisos.slice(0,8).map(esc).join(' · ')}</div>`:''}
   ${fora.length?`<div class="cl-obs" style="display:block">Não encontradas na base do painel: ${fora.slice(0,20).join(', ')}${fora.length>20?'…':''}</div>`:''}
   <div class="panel" style="padding:0"><div class="tw" style="max-height:52vh;overflow:auto"><table><thead><tr><th>Matrícula</th><th>Cliente</th><th>Responsável</th><th>Status</th><th>Data acion.</th><th>O que foi feito</th><th>Data retorno</th><th>Retorno</th><th>Data prev. pagto</th><th>Previsão (detalhe)</th></tr></thead><tbody>
   ${plano.map(p=>{const c=k=>`<td class="${k==='obs'||k==='ret'||k==='prevObs'?'ob':''}" title="${esc(p.novo[k])}" style="${p.mud.includes(k)?'background:#e7f6ef;font-weight:600':''}">${val(k,p.novo[k])}</td>`;
     return `<tr><td>${p.r.m}</td><td class="name" title="${esc(p.r.n)}">${esc(p.r.n)}</td><td>${esc(p.r.resp)}</td>${c('st')}${c('da')}${c('obs')}${c('dr')}${c('ret')}${c('prev')}${c('prevObs')}</tr>`}).join('')||'<tr><td class="empty" colspan="10">Nada novo para gravar.</td></tr>'}
   </tbody></table></div></div><p class="dnote" style="margin:0">Em verde, o que muda. Depois de gravar, os registros aparecem no Consolidado de acionamentos e no histórico de cada matrícula.</p>`;
  $('iConf').onclick=gravarRetorno;
  if(!dlg.open)dlg.showModal();
}
async function gravarRetorno(){
  if(!IMP)return;const b=$('iConf'),msg=$('iMsg');b.disabled=true;let ok=0,fail=0;const at=Date.now();
  for(const p of IMP.plano){
    const v={...p.novo};const doc={m:p.r.m,...v,by:uid||'',at,h:[...(p.old.h||[]),{...v,by:uid||'',at,imp:IMP.arqNome}].slice(-15)};
    msg.textContent=`Gravando ${ok+fail+1} de ${IMP.plano.length}…`;
    try{if(dbOk)await db.collection('acion').doc(String(p.r.m)).set(doc);ACION[p.r.m]=doc;ok++}
    catch(e){fail++;if(e&&e.code==='invalid_argument'){canWrite=false;break}}
  }
  if(!dbOk)lsSet();
  msg.textContent=fail?`${ok} gravados, ${fail} não salvaram.`:`${ok} retornos gravados.`;b.textContent='✓ Retornos gravados';
  toast(`${ok} retornos importados de ${IMP.arqNome}`);render();
}

/* ---------- mensagem e Excel ---------- */
/* macro clusters tratados em ação de campo com a fiscalização */
const MC_CAMPO=/massivo|social|sem macro/i;
const ehCampo=rs=>rs.length>0&&rs.every(r=>MC_CAMPO.test(r.mc));
/* Projuris: clientes em processo judicial */
const ehJud=rs=>rs.length>0&&rs.every(r=>/projuris/i.test(r.mc));
/* órgãos públicos: a maior parte da caixa é do macro cluster Público ou de categoria pública */
const ehPubR=r=>/p[uú]blic/i.test(r.mc)||/^pub/i.test(r.sub||'')||/^publica$/i.test(r.cat||'');
const ehPub=rs=>rs.length>0&&rs.filter(ehPubR).length>=rs.length*.7;
function msgFor(rs,titulo){
  const acc=rs.slice().sort((a,b)=>sev(b)-sev(a)||b.s-a.s);
  const mi=+META.ref.slice(5,7)-1,ref=`${MESES_L[mi]}/${META.ref.slice(0,4)}`,campo=ehCampo(acc),jud=!campo&&ehJud(acc),pub=!campo&&!jud&&ehPub(acc);
  const mcs=[...new Set(acc.map(r=>r.mc))];
  let t=`Olá${titulo?', '+titulo:''}!\n\n`;
  if(campo){
    t+=`Segue a relação de matrículas da base GC 10K – Garantia de Receita (Superintendência Leste), referência ${ref}, para a ação de campo com a fiscalização.\n`;
    t+=`São ligações com possíveis oportunidades de incremento de receita e possíveis irregularidades, que precisam de verificação no local.\n`;
  }else if(jud){
    t+=`Segue a relação de matrículas da base GC 10K – Garantia de Receita (Superintendência Leste), referência ${ref}, saldo de ${META.saldo}, de clientes que constam em processo judicial (Projuris).\n`;
    t+=`Preciso da atualização da situação de cada processo e da confirmação de onde já é possível seguir com a cobrança dos valores vencidos.\n`;
  }else if(pub){
    t+=`Segue a relação de matrículas de órgãos públicos da base GC 10K – Garantia de Receita (Superintendência Leste), referência ${ref}, com posição de saldo em ${META.saldo}.\n`;
    t+=`O objetivo é entender em que etapa está o processo de pagamento de cada órgão e qual a previsão de quitação dos valores em aberto.\n`;
  }else t+=`Segue a fila de acionamento da base GC 10K – Garantia de Receita (Superintendência Leste), referência ${ref}, saldo de ${META.saldo}.\n`;
  if(mcs.length)t+=`Macro cluster: ${mcs.join(', ')}.\n`;
  t+=`\n${acc.length} matrículas · saldo de conta ${brl(sum(acc,r=>r.s))} · saldo vencido ${brl(sum(acc,sv))}\n`;
  ACOES.forEach(a=>{const R=acc.filter(r=>r.ac===a.k);if(!R.length)return;
    t+=`\n▸ ${a.k.toUpperCase()} (${R.length})\n`;
    R.forEach((r,i)=>{
      if(pub)t+=`${i+1}) ${r.m} – ${r.n} – saldo ${brl(r.s)} (vencido ${brl(sv(r))})${r.pv?' – próx. venc. '+dbr(r.pv):''}${r.spv==='Vencida em aberto'?' – VENCIDA EM ABERTO':''} – ${r.st}${stOf(r)&&stOf(r)!=='Pendente'?' – já '+stOf(r).toLowerCase():''}\n`;
      else if(jud)t+=`${i+1}) ${r.m} – ${r.n} – saldo ${brl(r.s)} (vencido ${brl(sv(r))}) – ligação ${String(r.sit||'').replace(/^[A-Z]-/,'').toLowerCase()||'—'} – ${r.st}${r.spv==='Vencida em aberto'?' – VENCIDA EM ABERTO':''}${stOf(r)&&stOf(r)!=='Pendente'?' – já '+stOf(r).toLowerCase():''}\n`;
      else if(campo)t+=`${i+1}) ${r.m} – ${r.n} – ${[r.b,r.c].filter(Boolean).join(', ')} – ligação ${String(r.sit||'').replace(/^[A-Z]-/,'').toLowerCase()||'—'} – ${r.sub||r.cat} – saldo ${brl(r.s)} (vencido ${brl(sv(r))}) – ${r.st}${stOf(r)&&stOf(r)!=='Pendente'?' – já '+stOf(r).toLowerCase():''}\n`;
      else t+=`${i+1}) ${r.m} – ${r.n} – saldo ${brl(r.s)} (vencido ${brl(sv(r))}) – ${r.st}${r.pv?' – próx. venc. '+dbr(r.pv):''}${r.spv==='Vencida em aberto'?' – VENCIDA EM ABERTO':''}${stOf(r)&&stOf(r)!=='Pendente'?' – já '+stOf(r).toLowerCase():''}\n`})});
  if(!acc.length)t+='\nNenhuma matrícula a acionar neste recorte.\n';
  if(!VD_REAL())t+=`\n(Saldo vencido estimado: saldo de conta menos parcelamento e fatura ainda a vencer.)\n`;
  if(campo){
    t+=`\nNa vistoria, peço verificar em cada endereço:\n`;
    t+=`• se o imóvel está ocupado e se o uso real confere com a categoria cadastrada;\n`;
    t+=`• o hidrômetro: se existe, se está funcionando e se a leitura confere;\n`;
    t+=`• sinais de ligação irregular, by-pass ou religação sem autorização (principalmente nas ligações cortadas ou inativas);\n`;
    t+=`• os dados do responsável pelo imóvel, para atualização cadastral.\n`;
    t+=`\nPor favor, me retorne com o resultado de cada matrícula: o que foi constatado, fotos quando houver e a providência sugerida (cobrança, regularização, notificação ou atualização de cadastro).\n\nObrigado!`;
  }else if(pub){
    t+=`\nPara cada órgão, peço, por favor, o retorno com:\n`;
    t+=`• a etapa do processo de pagamento (empenho, liquidação ou ordem bancária já emitida);\n`;
    t+=`• a previsão de pagamento das faturas em aberto;\n`;
    t+=`• se há alguma pendência que esteja travando o pagamento (fatura ou segunda via não recebida, atesto do fiscal do contrato, certidão, divergência de valor ou de cadastro);\n`;
    t+=`• o contato do setor financeiro ou do gestor do contrato responsável, para acompanharmos diretamente.\n`;
    t+=`\nSe algum órgão precisar de segunda via, relação de débitos ou proposta de parcelamento, me avise que providenciamos.\n\nObrigado!`;
  }else if(jud){
    t+=`\nPara cada matrícula, peço, por favor, retorno com:\n`;
    t+=`• número e fase atual do processo;\n`;
    t+=`• se há decisão (liminar, suspensão, acordo homologado ou depósito judicial) que impeça a cobrança ou o corte;\n`;
    t+=`• se a dívida discutida no processo inclui as faturas vencidas listadas ou só um período anterior;\n`;
    t+=`• para os clientes sem impedimento e com valor vencido: a liberação para a ação de cobrança (contato, notificação, negativação ou corte, conforme o caso).\n`;
    t+=`\nAssim conseguimos separar o que está garantido no processo do que pode ser cobrado agora.\n\nObrigado!`;
  }else t+=`\nPeço, por favor, retorno com a situação de cada matrícula (contato feito, previsão de pagamento ou pendência).\n\nObrigado!`;
  return t;
}
function openMsg(rs,titulo){
  cur=null;const t=msgFor(rs,titulo);const dlg=$('dlg');dlg.style.setProperty('--lvl','#E8710A');
  const jaFeito=r=>['Acionado','Em negociação','Regularizado'].includes((ACION[r.m]||{}).st);
  const novos=rs.filter(r=>!jaFeito(r));
  $('dTit').textContent='Mensagem de acionamento'+(titulo?' · '+titulo:'');$('dSub').textContent='Texto pronto para colar no e-mail ou no Teams';
  $('dBody').innerHTML=`<div class="row" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn or" id="mCopy" type="button">Copiar texto</button><span id="mMsg" style="font-size:12.5px;color:var(--muted)"></span></div>
   <div class="mconf"><div><b>Depois de enviar, confirme o acionamento</b><span>Marca as ${novos.length} matrículas desta mensagem como <b>Acionado</b> com a data de hoje${rs.length>novos.length?` (${rs.length-novos.length} já estavam acionadas e ficam como estão)`:''}. Elas passam a contar no Consolidado de acionamentos.</span></div>
   <div class="row" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><select id="mCanal" style="width:auto">${['E-mail','Teams','WhatsApp','Telefone','Reunião'].map(o=>`<option>${o}</option>`).join('')}</select>
   <button class="btn" id="mConf" type="button" ${novos.length&&canWrite?'':'disabled'}>✓ Confirmar acionamento (${novos.length})</button><span id="mConfMsg" style="font-size:12.5px;color:var(--muted)">${canWrite?'':'Você só tem acesso de leitura.'}</span></div></div>
   <pre class="msg" id="mTxt"></pre>`;
  $('mTxt').textContent=t;
  $('mCopy').onclick=async()=>{try{await navigator.clipboard.writeText(t);$('mMsg').textContent='Copiado.'}catch(e){const s=getSelection(),rg=document.createRange();rg.selectNodeContents($('mTxt'));s.removeAllRanges();s.addRange(rg);$('mMsg').textContent='Texto selecionado: use Ctrl+C.'}};
  $('mConf').onclick=()=>confirmar(novos,titulo,$('mCanal').value);
  if(!dlg.open)dlg.showModal();
}
async function confirmar(rs,titulo,canal){
  const b=$('mConf'),msg=$('mConfMsg');b.disabled=true;const da=hoje(),at=Date.now();let ok=0,fail=0;
  const obs=ehCampo(rs)?`Enviada para ação de campo com a fiscalização (${rs.length} matrículas)`:ehJud(rs)?`Enviada consulta da situação judicial e liberação de cobrança (${rs.length} matrículas)`:ehPub(rs)?`Enviada consulta do processo de pagamento dos órgãos públicos (${rs.length} matrículas)`:`Enviada mensagem de acionamento (${rs.length} matrículas)`;
  for(const r of rs){
    const old=ACION[r.m]||{};
    const v={st:'Acionado',da,canal,qm:titulo||r.resp,obs,dr:old.dr||'',prev:old.prev||'',prevObs:old.prevObs||'',ret:old.ret||''};
    const doc={m:r.m,...v,by:uid||'',at,h:[...(old.h||[]),{...v,by:uid||'',at}].slice(-15)};
    msg.textContent=`Registrando ${ok+fail+1} de ${rs.length}…`;
    try{if(dbOk)await db.collection('acion').doc(String(r.m)).set(doc);ACION[r.m]=doc;ok++}
    catch(e){fail++;if(e&&e.code==='invalid_argument'){canWrite=false;break}}
  }
  if(!dbOk)lsSet();
  msg.textContent=fail?`${ok} confirmadas, ${fail} não salvaram${canWrite?'. Tente de novo.':' (acesso só de leitura).'}`:`${ok} matrículas marcadas como Acionado em ${dbr(da)}.`;
  b.textContent='✓ Acionamento confirmado';
  toast(`${ok} matrículas acionadas`);render();
}
async function xls(rs,nome){
  if(!window.XLSX){toast('Biblioteca do Excel não carregou.');return}
  const R=rs.slice().sort((a,b)=>sev(b)-sev(a)||b.s-a.s);
  /* layout fixo do Excel da fila: 12 colunas da matrícula + 5 do acionamento */
  const dt=v=>v?(Date.UTC(+v.slice(0,4),+v.slice(5,7)-1,+v.slice(8,10))-Date.UTC(1899,11,30))/864e5:'';
  const COLS=[['Matrícula',11],['Cliente',42],['Macro cluster',15],['Responsável',14],['Ação',17],['Status arrecadação',26],['Próx. vencimento',14,'d'],['Situação próx. venc.',28],['Faturado mês',14,'n'],['Arrecadado mês',14,'n'],['Saldo de conta',15,'n'],[svLbl(),15,'n'],
    ['Data do acionamento',14,'d'],['O que foi feito',40],['Data do retorno',14,'d'],['Retorno do acionamento',40],['Previsão de pagamento',30],['Data de Previsão de pagamento',14,'d']];
  const aoa=[COLS.map(c=>c[0])].concat(R.map(r=>{const x=ACION[r.m]||{};
    return [r.m,r.n,r.mc,r.resp,r.ac,r.st,dt(r.pv),r.spv,fM(r),aM(r),r.s,Math.round(sv(r)*100)/100,dt(x.da),x.obs||'',dt(x.dr),x.ret||'',x.prevObs||'',dt(x.prev)]}));
  const ws=XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols']=COLS.map(c=>({wch:c[1]}));
  for(let i=1;i<aoa.length;i++)COLS.forEach((c,j)=>{const cell=ws[XLSX.utils.encode_cell({r:i,c:j})];if(!cell)return;if(c[2]==='n')cell.z='#,##0.00';if(c[2]==='d'&&cell.t==='n')cell.z='dd/mm/yyyy'});
  ws['!autofilter']={ref:XLSX.utils.encode_range({s:{r:0,c:0},e:{r:Math.max(aoa.length-1,1),c:COLS.length-1}})};
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Fila');
  const buf=XLSX.write(wb,{bookType:'xlsx',type:'array'});
  const fn=`Acionamento GC 10K - ${nome}.xlsx`;
  baixarArq(fn,new Uint8Array(buf));
}

function baixarArq(fn,data){const u=URL.createObjectURL(new Blob([data],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})),a=document.createElement('a');a.href=u;a.download=fn;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);toast('Arquivo baixado: '+fn)}
/* ---------- planilha nova ---------- */
const isD=v=>!!v&&typeof v.getTime==='function'&&!isNaN(v.getTime());
function parseWb(wb){
  const ws=wb.Sheets['base_GC_10k'];if(!ws)throw new Error('A planilha não tem a aba base_GC_10k.');
  const A=XLSX.utils.sheet_to_json(ws,{header:1,raw:true,defval:null});
  const H=A[1]||[];if(String(H[0]).trim()!=='NUM_LIGACAO')throw new Error('Cabeçalho da base_GC_10k diferente do esperado (NUM_LIGACAO na célula A2).');
  let last=29;while(last>18&&!A.slice(2).some(r=>r&&+r[last]))last--;
  const nm=last-17;const d=v=>isD(v)?v.toISOString().slice(0,10):null;const num=v=>isFinite(+v)&&v!==null&&v!==''?Math.round(+v*100)/100:0;
  const t=v=>v==null?'':String(v).trim().replace(/^'/,'');
  const vdm={};const vs=wb.Sheets['Saldo_Vencido'];if(vs)XLSX.utils.sheet_to_json(vs,{header:1,raw:true}).slice(1).forEach(r=>{if(r&&r[0])vdm[+r[0]]=Math.round((+r[1]||0)*100)/100});
  const pg={};const av=wb.Sheets['Arr_Vigente'];
  if(av)XLSX.utils.sheet_to_json(av,{header:1,raw:true}).slice(1).forEach(r=>{if(!r||!r[0]||!(isD(r[4])))return;const k=+r[0],v=+r[2]||0;if(!pg[k]||r[4]>pg[k][0])pg[k]=[r[4],t(r[7]),v];else if(+r[4]===+pg[k][0])pg[k][2]+=v});
  const hdr=H[18+nm-1];const ref=isD(hdr)?new Date(hdr.getTime()+12*36e5).toISOString().slice(0,7):META_PUB.ref;
  const rows=A.slice(2).filter(r=>r&&r[0]).map(r=>{const m=+r[0];const mc=t(r[13]);const o={m,n:t(r[11]),sit:t(r[2]),cat:t(r[7]),sub:t(r[8]).replace(', ','. '),cl:t(r[9]),cur:t(r[12])||'-',mc:(!mc||mc==='-')?'Sem macro cluster':mc.replace(', ','. '),b:t(r[15]),c:t(r[16]),
    f:Array.from({length:nm},(_,i)=>num(r[18+i])),a:Array.from({length:nm},(_,i)=>num(r[31+i])),nfc:num(r[44]),nfa:num(r[45]),pq:num(r[46]),sp:num(r[47]),q:num(r[48]),s:num(r[49]),
    dmp:typeof r[52]==='number'?r[52]:null,dpv:typeof r[53]==='number'?Math.round(r[53]*10)/10:null,st:t(r[54])||'Sem pagamento',pv:d(r[55]),spv:t(r[56]),ac:nomeAc(t(r[57]),t(r[54])||'Sem pagamento'),resp:t(r[58])||'Sem responsável',obs:t(r[59])};
    if(pg[m]){o.pg=d(pg[m][0]);o.tp=pg[m][1];o.pgv=Math.round(pg[m][2]*100)/100}if(vs)o.vd=vdm[m]||0;return o});
  if(!rows.length)throw new Error('Nenhuma matrícula encontrada na base_GC_10k.');
  return{rows,ref};
}
/* ---------- pasta base com arquivos brutos (Arrecadação, Faturamento, Saldo de contas, tratativas) ----------
   A base GC 10k (planilha) define as matrículas, o responsável, o macro cluster e a ação.
   Quando a pasta tem os arquivos brutos, eles substituem, para essas matrículas:
   - faturamento do ano (Fatura de ciclo: CSV ou ZIP, coluna Valor Parcela, mês pela Referência de Leitura)
   - arrecadação do ano (Acomp. de Arrecadação R1/R4: CSV ou ZIP; R4-1 = janeiro … sem número = mês vigente)
   - último pagamento do mês vigente (data e valor)
   - saldo vencido (Saldo de contas - Vencido: coluna de saldo)
   Tratativas (JSON tratativas_clientes): quem tem tratativa, está na base, pagou no mês vigente e ainda não tem
   acionamento é registrado como acionado (canal Tratativa), para o pagamento contar na meta. */
const BRUTO=(()=>{
  const MNOME={janeiro:1,fevereiro:2,marco:3,abril:4,maio:5,junho:6,julho:7,agosto:8,setembro:9,outubro:10,novembro:11,dezembro:12};
  const sa=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const norm=s=>sa(s).toLowerCase().replace(/\s+/g,' ').trim();
  const numBRs=s=>{s=String(s??'').trim().replace(/^"|"$/g,'');if(!s)return 0;if(/^-?\d+(\.\d+)?(e-?\d+)?$/i.test(s))return +s;const neg=s.startsWith('-');s=s.replace(/[^\d,]/g,'').replace(',','.');const v=parseFloat(s)||0;return neg?-v:v;};
  const ym=(y,m)=>`${y}-${String(m).padStart(2,'0')}`;
  const serial=v=>{v=String(v??'').trim();if(/^\d{5}(\.\d+)?$/.test(v)){const d=new Date(Date.UTC(1899,11,30)+(+v)*864e5);return `${String(d.getUTCDate()).padStart(2,'0')}/${String(d.getUTCMonth()+1).padStart(2,'0')}/${d.getUTCFullYear()}`;}if(/^\d{4}-\d{2}-\d{2}/.test(v)){const [y,m,dd]=v.slice(0,10).split('-');return `${dd}/${m}/${y}`;}return v;};
  const deU=s=>s.replace(/#U([0-9a-f]{4})/gi,(_,h)=>String.fromCharCode(parseInt(h,16)));
  const base=n=>deU(String(n).split(/[\\/]/).pop());
  async function zipEntries(file){
    const tail=Math.min(file.size,66000), tb=new DataView(await file.slice(file.size-tail).arrayBuffer());
    let e=-1; for(let i=tail-22;i>=0;i--){if(tb.getUint32(i,true)===0x06054b50){e=i;break;}}
    if(e<0)throw new Error('ZIP inválido ou corrompido');
    let n=tb.getUint16(e+10,true), cdSize=tb.getUint32(e+12,true), cdOff=tb.getUint32(e+16,true);
    if(cdOff===0xFFFFFFFF||n===0xFFFF){const loc=e-20; if(loc>=0&&tb.getUint32(loc,true)===0x07064b50){const z64=Number(tb.getBigUint64(loc+8,true));const zb=new DataView(await file.slice(z64,z64+56).arrayBuffer());n=Number(zb.getBigUint64(32,true));cdSize=Number(zb.getBigUint64(40,true));cdOff=Number(zb.getBigUint64(48,true));}}
    const cd=new DataView(await file.slice(cdOff,cdOff+cdSize).arrayBuffer()), u8=new Uint8Array(cd.buffer), out=[]; let p=0;
    for(let k=0;k<n&&p+46<=cd.byteLength;k++){
      if(cd.getUint32(p,true)!==0x02014b50)break;
      const flag=cd.getUint16(p+8,true),method=cd.getUint16(p+10,true),tm=cd.getUint16(p+12,true),dt=cd.getUint16(p+14,true);
      let csz=cd.getUint32(p+20,true),usz=cd.getUint32(p+24,true);const nl=cd.getUint16(p+28,true),xl=cd.getUint16(p+30,true),cl=cd.getUint16(p+32,true);let off=cd.getUint32(p+42,true);
      const nb=u8.subarray(p+46,p+46+nl), name=deU(new TextDecoder(flag&0x800?'utf-8':'windows-1252').decode(nb));
      let q=p+46+nl; const xe=q+xl; while(q+4<=xe){const id=cd.getUint16(q,true),sz=cd.getUint16(q+2,true);if(id===1){let r=q+4;if(usz===0xFFFFFFFF){usz=Number(cd.getBigUint64(r,true));r+=8;}if(csz===0xFFFFFFFF){csz=Number(cd.getBigUint64(r,true));r+=8;}if(off===0xFFFFFFFF){off=Number(cd.getBigUint64(r,true));}}q+=4+sz;}
      const date=new Date(1980+(dt>>9),((dt>>5)&15)-1,dt&31,tm>>11,(tm>>5)&63,(tm&31)*2);
      if(!name.endsWith('/'))out.push({name,method,csz,usz,off,date:+date});
      p+=46+nl+xl+cl;
    }
    return out;
  }
  async function zipStream(file,en){
    const lh=new DataView(await file.slice(en.off,en.off+30).arrayBuffer());
    if(lh.getUint32(0,true)!==0x04034b50)throw new Error('ZIP com entrada inválida: '+en.name);
    const start=en.off+30+lh.getUint16(26,true)+lh.getUint16(28,true), raw=file.slice(start,start+en.csz).stream();
    if(en.method===0)return raw; if(en.method===9)throw new Error('ZIP com compressão Deflate64: recompacte com 7-Zip/WinRAR no formato ZIP normal ou extraia o arquivo na pasta'); if(en.method!==8)throw new Error('compressão do ZIP não suportada (método '+en.method+')');
    if(typeof DecompressionStream==='undefined')throw new Error('Este navegador não abre ZIP. Use Chrome ou Edge atualizados.');
    return raw.pipeThrough(new DecompressionStream('deflate-raw'));
  }
  async function zipText(file,en){const r=(await zipStream(file,en)).getReader(),parts=[];let n=0;for(;;){const {done,value}=await r.read();if(done)break;parts.push(value);n+=value.length;}const u=new Uint8Array(n);let o=0;for(const p of parts){u.set(p,o);o+=p.length;}return new TextDecoder('utf-8').decode(u);}
  /* grupo do arquivo: R1/R4 na arrecadação; pasta + grupo/ciclo no faturamento (grupos diferentes do mesmo mês são somados) */
  const tagDe=(tipo,path)=>{const parts=path.split(/ \/ |\//);
    if(tipo==='arr'){for(const t of parts.slice().reverse()){const m=norm(t).match(/(?:^|[^a-z0-9])r ?(\d{1,2})(?![0-9])/);if(m)return 'R'+m[1];}return '';}
    if(tipo==='fat'){let g='';for(const t of parts.slice().reverse()){const x=norm(t),m=x.match(/grupo ?(\d+)/)||x.match(/ciclo ?\(([^)]*)\)/)||x.match(/\(ciclo ?(\d+)\)/);if(m){g=m[1];break;}}const pasta=parts.length>1?parts.slice(0,-1).filter(p=>!/\.zip$/i.test(p)).join('/'):'';return (pasta+'|'+g).replace(/^\|/,'');}
    return '';};
  function classificar(h){
    const H=h.map(norm), has=re=>H.findIndex(x=>re.test(x));
    const iK=has(/^(num_ligacao|n\.? ?da ligacao|n[ºo°]? ?ligacao|n\. ligacao|matricula|ligacao)$/);
    if(iK<0)return null;
    if(has(/^valor parcela$/)>=0)return {tipo:'fat',iK,iV:has(/^valor parcela$/),iRef:has(/^referencia de leitura$/)};
    if(has(/^valor pago$/)>=0)return {tipo:'arr',iK,iV:has(/^valor pago$/),iDp:has(/^data pagto\.?$/)};
    if(has(/saldo/)>=0&&has(/^cidade$/)<0)return {tipo:'sal',iK,iS:has(/saldo/)};
    return null;
  }
  const splitCSV=(t,sep)=>{const o=[];let cur='',q=false;for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){cur+='"';i++;}else q=false;}else cur+=c;}else if(c==='"')q=true;else if(c===sep){o.push(cur);cur='';}else cur+=c;}o.push(cur.replace(/\r$/,''));return o;};
  async function lerCSV(stream,S,onRow){
    const r=stream.getReader(); let rest=null, hdr=null, cls=null, dec=null, sep=';', n=0, fast=false;
    const keyAt=(b,s,e)=>{let i=s; if(b[i]===0xEF&&b[i+1]===0xBB&&b[i+2]===0xBF)i+=3; if(b[i]===34)i++; let v=0,d=0; while(i<e){const c=b[i]; if(c<48||c>57)break; v=v*10+(c-48); i++; d++;} return d?v:-1;};
    const linha=(b,s,e)=>{
      if(e>s&&b[e-1]===13)e--; if(e<=s)return;
      if(!hdr){
        let t; try{t=new TextDecoder('utf-8',{fatal:true}).decode(b.subarray(s,e));dec=new TextDecoder('utf-8');}catch(_){t=new TextDecoder('windows-1252').decode(b.subarray(s,e));dec=new TextDecoder('windows-1252');}
        t=t.replace(/^\uFEFF/,''); if(/^sep=/i.test(t)){sep=t.slice(4,5)||';';return;}
        if(!t.includes(';')&&!t.includes(','))return; if(!t.includes(';'))sep=',';
        const h=splitCSV(t,sep).map(x=>x.trim()), c=classificar(h); if(!c)return;
        hdr=h; cls=c; fast=c.iK===0; onRow(null,cls); return;
      }
      if(fast){const k=keyAt(b,s,e); if(k<0||!S.has(k))return;}
      const f=splitCSV(dec.decode(b.subarray(s,e)),sep); const k=+String(f[cls.iK]).replace(/\D/g,''); if(!S.has(k))return;
      n++; onRow(f,cls,k);
    };
    for(;;){
      const {done,value}=await r.read(); if(done)break;
      let b=value, p=0;
      if(rest){const nl=b.indexOf(10); if(nl<0){const t=new Uint8Array(rest.length+b.length);t.set(rest);t.set(b,rest.length);rest=t;continue;} const t=new Uint8Array(rest.length+nl);t.set(rest);t.set(b.subarray(0,nl),rest.length);linha(t,0,t.length);rest=null;p=nl+1;}
      for(;;){const nl=b.indexOf(10,p); if(nl<0)break; linha(b,p,nl); p=nl+1; if(!hdr&&p>2e6)break;}
      if(!hdr&&p>2e6){r.cancel();return {cls:null,n:0};}
      if(p<b.length)rest=b.slice(p);
    }
    if(rest)linha(rest,0,rest.length);
    return {cls,n};
  }
  async function lerXLSXstream(file,S,onRow){
    const ens=await zipEntries(file), sh=ens.filter(e=>/^xl\/worksheets\/sheet\d+\.xml$/i.test(e.name)).sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}))[0];
    if(!sh)throw new Error('planilha sem abas');
    let sst=[]; const se=ens.find(e=>/^xl\/sharedStrings\.xml$/i.test(e.name));
    if(se){const t=await zipText(file,se);sst=[...t.matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m=>[...m[1].matchAll(/<t[^>]*>([^<]*)<\/t>/g)].map(x=>x[1]).join(''));}
    const ent=s=>s.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&');
    const col=s=>{let n=0;for(const c of s)n=n*26+c.charCodeAt(0)-64;return n-1;};
    const cells=row=>{const o=[];for(const m of row.matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){const a=m[2]||'',x=m[3]||'';let v='';if(/t="s"/.test(a)){const mm=x.match(/<v>([^<]*)<\/v>/);v=mm?sst[+mm[1]]??'':'';}else if(/t="inlineStr"/.test(a)){v=[...x.matchAll(/<t[^>]*>([^<]*)<\/t>/g)].map(y=>y[1]).join('');}else{const mm=x.match(/<v>([^<]*)<\/v>/);v=mm?mm[1]:'';}o[col(m[1])]=ent(v);}for(let i=0;i<o.length;i++)if(o[i]===undefined)o[i]='';return o;};
    const r=(await zipStream(file,sh)).getReader(), td=new TextDecoder('utf-8'); let buf='', hdr=null, cls=null, n=0, linhas=0;
    for(;;){
      const {done,value}=await r.read(); if(done)break; buf+=td.decode(value,{stream:true});
      let p=0;
      for(;;){const e=buf.indexOf('</row>',p); if(e<0)break; const s=buf.lastIndexOf('<row',e); const row=buf.slice(s,e); p=e+6; linhas++;
        if(!hdr){const h=cells(row).map(x=>String(x).trim()); const c=classificar(h); if(c){hdr=h;cls=c;onRow(null,cls);} else if(linhas>40){r.cancel();return {cls:null,n:0};} continue;}
        const x=cells(row); const k=+String(x[cls.iK]??'').replace(/\D/g,''); if(!S.has(k))continue; n++; onRow(x,cls,k);
      }
      buf=buf.slice(p);
    }
    return {cls,n};
  }
  /* lê a pasta; cands = [{name,path,get}] (path relativo, com as subpastas) */
  async function ler(cands,S,ano,baseNome,onProg){
    const log=[], fila=[];
    const ok=c=>!/^~\$|^\./.test(c.name);
    for(const c of cands.filter(ok)){
      const nm=c.name;
      if(baseNome&&c.path===baseNome)continue;
      if(/\.json$/i.test(nm))continue;
      if(/\.(xlsx|xlsm)$/i.test(nm)){if(!/saldo/i.test(nm))continue;}
      else if(!/\.(csv|txt|zip)$/i.test(nm))continue;
      const yy=[...(c.path.match(/20\d{2}/g)||[])];
      if(/\.zip$/i.test(nm)&&yy.length&&!yy.includes(String(ano))){log.push({arq:c.path,st:'ignorado',obs:'ano '+yy[yy.length-1]});continue;}
      let f;try{f=await c.get()}catch(e){log.push({arq:c.path,st:'erro',obs:'não abriu'});continue}
      if(/\.zip$/i.test(nm)){
        let ens;try{ens=await zipEntries(f)}catch(e){log.push({arq:c.path,st:'erro',obs:e.message});continue}
        ens.filter(e=>/\.(csv|txt|xlsx|xlsm)$/i.test(e.name)&&!/^__MACOSX\//.test(e.name)).forEach(e=>fila.push({f,en:e,nome:base(e.name),path:c.path+' / '+base(e.name),data:e.date}));
      }else fila.push({f,nome:nm,path:c.path,data:f.lastModified});
    }
    const lidos=[];let i=0;
    for(const it of fila){
      i++;onProg&&onProg(i,fila.length,it.nome);
      const ag={fat:new Map(),arr:new Map(),dp:new Map(),ult:new Map(),sal:new Map()};let cls=null,n=0;
      const onRow=(f,c,k)=>{if(!f){cls=c;return}
        if(c.tipo==='fat'){let mk=null;const rf=c.iRef>=0?serial(f[c.iRef]).match(/(\d{1,2})\/(\d{4})/):null;if(rf)mk=ym(rf[2],+rf[1]);else{const fm=it.nome.match(/(\d{1,2})[-_.](\d{4})/);if(fm)mk=ym(fm[2],+fm[1]);}if(!mk)return;
          const mm=ag.fat.get(mk)||new Map();ag.fat.set(mk,mm);mm.set(k,(mm.get(k)||0)+numBRs(f[c.iV]));}
        else if(c.tipo==='arr'){const vp=numBRs(f[c.iV]);ag.arr.set(k,(ag.arr.get(k)||0)+vp);const d=c.iDp>=0?serial(f[c.iDp]).match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/):null;
          if(d){const key=ym(d[3],+d[2]);ag.dp.set(key,(ag.dp.get(key)||0)+1);const iso=`${d[3]}-${d[2].padStart(2,'0')}-${d[1].padStart(2,'0')}`;const o=ag.ult.get(k);if(!o||iso>o[0])ag.ult.set(k,[iso,vp]);else if(iso===o[0])o[1]+=vp;if(!ag.maxd||iso>ag.maxd)ag.maxd=iso;}}
        else if(c.tipo==='sal'){ag.sal.set(k,(ag.sal.get(k)||0)+numBRs(f[c.iS]));}
      };
      try{
        if(/\.(xlsx|xlsm)$/i.test(it.nome)){const src=it.en?await new Response(await zipStream(it.f,it.en)).blob():it.f;n=(await lerXLSXstream(src,S,onRow)).n}
        else{const st=it.en?await zipStream(it.f,it.en):it.f.stream();n=(await lerCSV(st,S,onRow)).n}
      }catch(err){log.push({arq:it.path,st:'erro',obs:err.message||String(err)});continue}
      if(!cls){log.push({arq:it.path,st:'ignorado',obs:'tipo de arquivo não reconhecido pelo cabeçalho'});continue}
      let mes=null;
      if(cls.tipo==='arr'){const nm=norm(it.nome);const mn=Object.keys(MNOME).find(x=>nm.includes(x));const dp=[...ag.dp.entries()].sort((a,b)=>b[1]-a[1]);const yy=it.path.match(/20\d{2}/g);
        const rn=nm.replace(/\.(csv|txt|xlsx|xlsm)$/,'').match(/(?:^|[^a-z0-9])r ?\d{1,2} ?- ?(\d{1,2})(?![0-9])/);
        const num=rn&&+rn[1]>=1&&+rn[1]<=12?+rn[1]:(mn?MNOME[mn]:null);
        if(num){const a=yy?yy[yy.length-1]:(dp.find(([k])=>+k.slice(5)===num)?.[0].slice(0,4)||dp[0]?.[0].slice(0,4)||String(ano));mes=ym(a,num);}
        else if(dp[0])mes=dp[0][0];
        if(!mes){log.push({arq:it.path,st:'ignorado',obs:'não consegui saber o mês da arrecadação'});continue}}
      lidos.push({it,cls,ag,n,mes});
    }
    /* mesmo tipo + mês + grupo: vale o arquivo mais recente */
    const pick=new Map();
    for(const L of lidos){const ms=L.cls.tipo==='fat'?[...L.ag.fat.keys()]:L.cls.tipo==='arr'?[L.mes]:['saldo'];
      for(const m of ms){const k=L.cls.tipo+'|'+m+'|'+tagDe(L.cls.tipo,L.it.path),o=pick.get(k);if(!o||L.it.data>o.it.data)pick.set(k,L)}}
    const FAT=new Map(),ARR=new Map();let SAL=null,mVig='',ULT=new Map(),ate='';const usados=new Set();
    const soma=(dst,m,src)=>{const d=dst.get(m)||new Map();dst.set(m,d);for(const [k,v] of src)d.set(k,(d.get(k)||0)+v)};
    /* faturamento: cada matrícula pertence a um ciclo; se aparecer em mais de um arquivo do mesmo mês, vale o arquivo mais recente (evita contar a mesma fatura duas vezes) */
    const porMes=new Map(),dupF=new Map();
    for(const [k,L] of pick){const [t,m]=k.split('|');usados.add(L);
      if(t==='fat'){const a=porMes.get(m)||[];a.push(L);porMes.set(m,a)}else if(t==='arr')soma(ARR,m,L.ag.arr);else{SAL=SAL||new Map();for(const [x,v] of L.ag.sal)SAL.set(x,v)}}
    for(const [m,Ls] of porMes){Ls.sort((a,b)=>b.it.data-a.it.data);const d=new Map();FAT.set(m,d);let dup=0,dupV=0;
      for(const L of Ls)for(const [x,v] of L.ag.fat.get(m)){if(d.has(x)){dup++;dupV+=v;(L.dupDe=L.dupDe||{})[m]=(L.dupDe[m]||0)+v;continue}d.set(x,v)}
      if(dup)dupF.set(m,{n:dup,v:dupV})}
    mVig=[...ARR.keys()].filter(m=>m.startsWith(ano+'-')).sort().pop()||'';
    for(const [k,L] of pick){const [t,m]=k.split('|');if(t!=='arr'||m!==mVig)continue;if(L.ag.maxd&&L.ag.maxd>ate)ate=L.ag.maxd;
      for(const [x,[d,v]] of L.ag.ult){const o=ULT.get(x);if(!o||d>o[0])ULT.set(x,[d,v]);else if(d===o[0])o[1]+=v}}
    const TIPO={fat:'Faturamento',arr:'Arrecadação',sal:'Saldo vencido'};
    const brs=v=>'R$ '+(Math.round(v*100)/100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
    for(const L of lidos){const tg=tagDe(L.cls.tipo,L.it.path);let tot=0;
      if(L.cls.tipo==='fat')for(const mm of L.ag.fat.values())for(const v of mm.values())tot+=v;else if(L.cls.tipo==='arr')for(const v of L.ag.arr.values())tot+=v;
      const dd=L.dupDe?Object.values(L.dupDe).reduce((a,b)=>a+b,0):0;
      log.push({arq:L.it.path,st:usados.has(L)?'ok':'ignorado',tipo:TIPO[L.cls.tipo]+(L.cls.tipo==='arr'&&tg?' '+tg:''),mes:L.cls.tipo==='arr'?L.mes:L.cls.tipo==='fat'?[...L.ag.fat.keys()].sort().join(', '):'',tot,
        obs:usados.has(L)?L.n+' linhas das matrículas da base'+(L.cls.tipo!=='sal'?' · '+brs(tot):'')+(dd?' · '+brs(dd)+' descartados (matrículas já lidas em arquivo mais recente do mesmo mês)':''):'mesmo mês já lido em arquivo mais recente'})}
    return {FAT,ARR,SAL,ULT,mVig,ate,log,dupF};
  }
  /* aplica nas linhas da base (antes da classificação final) */
  function aplicar(rows,res,ano){
    const meses=Array.from({length:12},(_,i)=>ym(ano,i+1));
    const temF=meses.map(m=>res.FAT.has(m)),temA=meses.map(m=>res.ARR.has(m));
    let nm=rows[0]?rows[0].f.length:0;const ult=Math.max(nm,...meses.map((m,i)=>temF[i]||temA[i]?i+1:0));
    const tot={fp:0,fa:0,ap:0,aa:0};
    rows.forEach(r=>{while(r.f.length<ult)r.f.push(0);while(r.a.length<ult)r.a.push(0);
      for(let i=0;i<ult;i++){
        if(temF[i]){tot.fp+=r.f[i];r.f[i]=Math.round((res.FAT.get(meses[i]).get(r.m)||0)*100)/100;tot.fa+=r.f[i]}
        if(temA[i]){tot.ap+=r.a[i];r.a[i]=Math.round((res.ARR.get(meses[i]).get(r.m)||0)*100)/100;tot.aa+=r.a[i]}}
      if(res.mVig){const u=res.ULT.get(r.m);if(u){r.pg=u[0];r.pgv=Math.round(u[1]*100)/100}else{delete r.pg;delete r.pgv}}
      if(res.SAL)r.vd=Math.round((res.SAL.get(r.m)||0)*100)/100;
    });
    return {mesesF:meses.filter((m,i)=>temF[i]),mesesA:meses.filter((m,i)=>temA[i]),ult,tot};
  }
  /* tratativas: registra como acionadas as matrículas da base que pagaram no mês vigente e ainda não têm acionamento */
  function tratativas(T,rows,acion,nomeArq){
    const by=new Map(rows.map(r=>[String(r.m),r]));let novos=0,soma=0;const out={...acion};
    for(const [m,t] of Object.entries(T||{})){const r=by.get(String(m));if(!r||!t||!Array.isArray(t.hist)||!t.hist.length)continue;
      const x=out[m];if(x&&(x.da||x.ret||(x.st&&x.st!=='Pendente')))continue;
      const am=r.a[r.a.length-1]||0;if(am<=0.01)continue;
      const H=t.hist.filter(h=>h&&h.em).slice().sort((a,b)=>String(a.em).localeCompare(String(b.em)));if(!H.length)continue;
      const ent=h=>({st:'Acionado',da:String(H[0].em).slice(0,10),canal:'Tratativa',qm:'Executivo GC',obs:((h.plano?h.plano+': ':'')+String(h.txt||'').replace(/\s+/g,' ')).slice(0,400),dr:'',prev:'',prevObs:'',ret:'',by:'',at:Date.parse(h.em)||Date.now(),imp:nomeArq});
      const hist=H.map(ent),last=hist[hist.length-1];
      out[m]={m:+m,st:last.st,da:last.da,canal:last.canal,qm:last.qm,obs:last.obs,dr:'',prev:'',prevObs:'',ret:'',by:'',at:last.at,h:hist.slice(-15)};
      novos++;soma+=am;
    }
    return {acion:out,novos,soma};
  }
  return {ler,aplicar,tratativas};
})();

/* ---------- leitura da planilha: pasta conectada ou arquivo escolhido ---------- */
const scoreNome=n=>(/10\s*k/i.test(n)?8:0)+(/garantia/i.test(n)?4:0)+(/\bgc\b|gc[_\s.-]/i.test(n)?2:0)+(/les?te?/i.test(n)?1:0);
async function carregarArquivos(cands,origem,modo){
  const fs=[];for(const c of cands){if(!/\.(xlsx|xlsm|xls)$/i.test(c.name)||c.name.startsWith('~$'))continue;try{fs.push({c,f:await c.get()})}catch(e){}}
  if(!fs.length)throw new Error('Nenhuma planilha (.xlsx) encontrada em '+origem.nome+'.');
  fs.sort((x,y)=>scoreNome(y.c.name)-scoreNome(x.c.name)||y.f.lastModified-x.f.lastModified);
  const erros=[];
  for(const x of fs.slice(0,15)){
    try{const wb=XLSX.read(new Uint8Array(await x.f.arrayBuffer()),{type:'array',cellDates:true});if(!wb.Sheets['base_GC_10k']){erros.push(x.c.name+': sem a aba base_GC_10k');continue}
      AC_DERIV=0;const p=parseWb(wb);
      const fontes=await lerBrutos(cands,p,x.c.path);
      ajusta(p.rows);
      ROWS=p.rows;PUB=p.rows;LOCAL=true;META={ref:p.ref,saldo:'arquivo de '+new Date(x.f.lastModified).toLocaleDateString('pt-BR'),arquivo:x.c.path||x.c.name,origem:origem.rotulo,...(fontes?{fontes:fontes.txt,fontesLog:fontes.log}:{})};
      await lerTratativas(cands);
      $('sheet').classList.remove('vazio');afterLoad();return {arquivo:x.c.name,linhas:ROWS.length,fontes}}
    catch(e){erros.push(x.c.name+': '+(e.message||'não foi possível ler'))}
  }
  throw new Error('Nenhuma planilha com a aba base_GC_10k no formato esperado. '+erros.slice(0,3).join(' · '));
}
window.carregarArquivos=carregarArquivos;
/* arquivos brutos da pasta (Arrecadação, Faturamento, Saldo de contas) por cima da planilha */
const MES3=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const faixa=ms=>!ms.length?'':ms.length===1?MES3[+ms[0].slice(5)-1]:MES3[+ms[0].slice(5)-1]+'–'+MES3[+ms[ms.length-1].slice(5)-1];
async function lerBrutos(cands,p,basePath){
  const tem=cands.some(c=>/\.(csv|txt|zip)$/i.test(c.name)||(/saldo/i.test(c.name)&&/\.(xlsx|xlsm)$/i.test(c.name)&&c.path!==basePath));
  if(!tem)return null;
  const ano=+p.ref.slice(0,4),S=new Set(p.rows.map(r=>r.m));
  const res=await BRUTO.ler(cands,S,ano,basePath,(i,n,nome)=>{$('srcStatus').innerHTML='<span class="dot"></span>Lendo os arquivos da pasta… '+i+' de '+n+' · '+esc(nome)});
  if(!res.FAT.size&&!res.ARR.size&&!res.SAL)return {txt:'arquivos da pasta não reconhecidos (valem os números da planilha)',log:res.log};
  const ap=BRUTO.aplicar(p.rows,res,ano);
  if(ap.ult)p.ref=ano+'-'+String(ap.ult).padStart(2,'0');
  const dbr=d=>d?d.slice(8,10)+'/'+d.slice(5,7):'';
  const partes=[];
  if(ap.mesesA.length)partes.push('arrecadação dos arquivos ('+faixa(ap.mesesA)+(res.ate?', até '+dbr(res.ate):'')+')');
  if(ap.mesesF.length)partes.push('faturamento dos arquivos ('+faixa(ap.mesesF)+')');
  if(res.SAL)partes.push('saldo vencido do arquivo de saldo de contas');
  const brs=v=>'R$ '+(Math.round(v*100)/100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
  const grp=new Map();res.log.filter(x=>x.st==='ok').forEach(x=>{const k=x.arq.split(' / ')[0];const o=grp.get(k)||{n:0,t:x.tipo,tot:0,ms:new Set()};o.n++;o.tot+=x.tot||0;String(x.mes||'').split(', ').filter(Boolean).forEach(m=>o.ms.add(m));grp.set(k,o)});
  const log=[...grp].map(([k,o])=>({arq:k,st:'ok',tipo:o.t,mes:(o.n>1?o.n+' arquivos · ':'')+faixa([...o.ms].sort())+(o.tot?' · '+brs(o.tot):'')})).concat(res.log.filter(x=>x.st!=='ok').map(x=>({...x,mes:x.obs})));
  if(res.dupF&&res.dupF.size){const t=[...res.dupF].map(([m,o])=>MES3[+m.slice(5)-1]+': '+o.n+' matrículas ('+brs(o.v)+')').join(', ');partes.push('faturamento repetido descartado em '+t)}
  return {txt:partes.join(' · '),log,ate:res.ate};
}
/* tratativas (JSON tratativas_clientes) da pasta */
async function lerTratativas(cands){
  const js=[];for(const c of cands){if(!/\.json$/i.test(c.name)||!/tratativ/i.test(c.name))continue;try{const f=await c.get();js.push({c,f})}catch(e){}}
  if(!js.length)return;
  js.sort((a,b)=>b.f.lastModified-a.f.lastModified);
  let T;try{T=JSON.parse(await js[0].f.text())}catch(e){toast('Não consegui ler '+js[0].c.name);return}
  const r=BRUTO.tratativas(T,ROWS,ACION,js[0].c.name);
  if(r.novos){ACION=r.acion;lsSet();toast(r.novos+' matrícula(s) com tratativa e pagamento no mês registradas como acionadas ('+brl(r.soma)+').')}
}
const deArquivos=(list,rot)=>[...list].map(f=>({name:f.name,path:f.webkitRelativePath||f.name,get:async()=>f}));
async function abrir(cands,origem){try{if(!window.XLSX)throw new Error('A biblioteca do Excel não carregou. Verifique a internet.');$('srcStatus').textContent='Lendo a planilha…';const r=await carregarArquivos(cands,origem);toast(r.linhas+' matrículas carregadas de '+r.arquivo)}catch(err){status();toast(err.message||'Não consegui ler a planilha.')}}
async function* walk(dir,depth,path){for await(const [name,h] of dir.entries()){if(name.startsWith('.'))continue;if(h.kind==='directory'){if(depth<6)yield* walk(h,depth+1,path+name+'/')}else if(/\.(xlsx|xlsm|xls|csv|txt|zip|json)$/i.test(name)&&!name.startsWith('~$'))yield {name,path:path+name,get:()=>h.getFile()}}}
/* ---------- pasta lembrada: abre sozinho com a última leitura e grava tudo (navegador + JSON na pasta) ---------- */
const ARQ_JSON='painel_leste_gc10k_dados.json';
const idb={
  open(){return new Promise((res,rej)=>{const r=indexedDB.open('gc10k_leste',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})},
  async get(k){try{const d=await this.open();return await new Promise((res,rej)=>{const q=d.transaction('kv').objectStore('kv').get(k);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})}catch(e){return undefined}},
  async set(k,v){try{const d=await this.open();await new Promise((res,rej)=>{const t=d.transaction('kv','readwrite');t.objectStore('kv').put(v,k);t.oncomplete=res;t.onerror=()=>rej(t.error)})}catch(e){}},
  async del(k){try{const d=await this.open();await new Promise(res=>{const t=d.transaction('kv','readwrite');t.objectStore('kv').delete(k);t.oncomplete=res;t.onerror=res})}catch(e){}}
};
let PASTA=null,PASTA_RW=false,SIG='';
const acionAt=()=>{try{return +localStorage.getItem('acionGC10k_at')||0}catch(e){return 0}};
const setAcionAt=v=>{try{localStorage.setItem('acionGC10k_at',String(v))}catch(e){}};
const dtHora=iso=>{const d=new Date(iso);return d.toLocaleDateString('pt-BR')+' '+d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})};
function botoesPasta(pendente){$('btnReabrir').hidden=!pendente;if(pendente&&PASTA)$('btnReabrir').textContent='🔄 Atualizar da pasta "'+PASTA.name+'"';$('btnPasta').textContent=PASTA?'Trocar pasta':'Conectar pasta';$('btnEsquecer').hidden=!PASTA}
async function permissao(h,pedir){
  for(const mode of ['readwrite','read']){try{if(await h.queryPermission({mode})==='granted'){PASTA_RW=mode==='readwrite';return true}if(pedir&&await h.requestPermission({mode})==='granted'){PASTA_RW=mode==='readwrite';return true}}catch(e){}}
  return false;
}
function mostrarReg(reg,origem){
  ROWS=reg.rows;PUB=reg.rows;META={...reg.meta,origem:'Pasta '+reg.pasta+' · '+origem+' em '+dtHora(reg.salvoEm)};
  $('sheet').classList.remove('vazio');afterLoad();
}
async function lerJSON(h){try{const fh=await h.getFileHandle(ARQ_JSON);return JSON.parse(await (await fh.getFile()).text())}catch(e){return null}}
let tGrava=null;
function agendarJSON(){clearTimeout(tGrava);tGrava=setTimeout(gravarJSON,1200)}
async function gravarJSON(){
  if(!PASTA||!PASTA_RW||!ROWS.length)return false;
  const ult=await idb.get('ultimo');
  const reg={v:1,app:'leste-gc10k',sig:(ult&&ult.sig)||SIG,salvoEm:(ult&&ult.salvoEm)||new Date().toISOString(),pasta:PASTA.name,rows:ROWS,meta:(ult&&ult.meta)||META,acion:ACION,acionAt:acionAt(),metaReg:MREG};
  try{const fh=await PASTA.getFileHandle(ARQ_JSON,{create:true});const w=await fh.createWritable();await w.write(JSON.stringify(reg));await w.close();return true}catch(e){return false}
}
/* acionamentos: junta navegador + arquivo da pasta, matrícula por matrícula; vale o registro mais recente (campo at) */
function sincAcion(fileReg){
  const F=(fileReg&&fileReg.acion)||{},L=ACION||{};
  const M={...L};let doArq=0,doLocal=0;
  for(const [m,d] of Object.entries(F)){const l=L[m];if(!l||(d.at||0)>(l.at||0)){M[m]=d;doArq++}}
  for(const [m,l] of Object.entries(L)){const d=F[m];if(!d||(l.at||0)>(d.at||0))doLocal++}
  if(doArq){ACION=M;try{localStorage.setItem(LSKEY,JSON.stringify(ACION))}catch(e){}setAcionAt(Math.max(acionAt(),fileReg.acionAt||0));if(ROWS.length)render();toast(doArq+' acionamento(s) trazido(s) do arquivo '+ARQ_JSON+'.')}
  let doMeta=0;if(fileReg&&fileReg.metaReg){const antes=JSON.stringify(MREG);doMeta=mregJuntar(fileReg.metaReg);if(doMeta){try{localStorage.setItem(MREG_KEY,JSON.stringify(MREG))}catch(e){}if(ROWS.length)render();toast('Meta fixa do mês trazida do arquivo '+ARQ_JSON+'.')}if(JSON.stringify(fileReg.metaReg)!==JSON.stringify(MREG))doLocal++}else if(fileReg&&Object.keys(MREG).length)doLocal++;
  if(doLocal||!fileReg)agendarJSON();
  return doArq||doMeta?'arquivo':'local';
}
async function lerPastaH(h,pedir,forcar){
  if(!(await permissao(h,pedir))){botoesPasta(true);return false}
  botoesPasta(false);$('srcStatus').innerHTML='<span class="dot"></span>Conferindo a pasta <b>'+esc(h.name)+'</b>…';
  const c=[];try{for await(const x of walk(h,0,''))c.push(x)}catch(e){toast('Não consegui abrir a pasta gravada. Use Trocar pasta.');status();return false}
  const fl=[];for(const x of c){try{const f=await x.get();fl.push(f.name+'|'+f.size+'|'+f.lastModified)}catch(e){}}
  SIG=fl.filter(n=>!n.startsWith(ARQ_JSON)&&!/^painel_.*_dados\.json\|/i.test(n)).sort().join('\n');
  const ult=await idb.get('ultimo'),arq=await lerJSON(h);
  if(!forcar&&ult&&ult.sig===SIG&&ult.rows){mostrarReg(ult,'nada mudou desde a leitura');sincAcion(arq);return true}
  if(!forcar&&arq&&arq.v===1&&arq.sig===SIG&&arq.rows){await idb.set('ultimo',{...arq,acion:undefined});mostrarReg(arq,'leitura gravada na pasta');sincAcion(arq);return true}
  await abrir(c,{rotulo:'Pasta '+h.name,nome:h.name});
  if(!ROWS.length)return false;
  const reg={v:1,sig:SIG,salvoEm:new Date().toISOString(),pasta:h.name,rows:ROWS,meta:META};
  await idb.set('ultimo',reg);sincAcion(arq);
  const ok=await gravarJSON();
  META.origem='Pasta '+h.name+' · lida agora';status();
  toast('Leitura gravada neste navegador'+(ok?' e na pasta ('+ARQ_JSON+')':'')+'. Na próxima vez o painel abre sozinho.');
  return true;
}
$('btnPasta').onclick=async()=>{
  if(!window.showDirectoryPicker){$('inDir').click();return}
  let dir;try{dir=await window.showDirectoryPicker({id:'gc10k_leste',mode:'readwrite'})}catch(e){if(e.name!=='AbortError')$('inDir').click();return}
  PASTA=dir;await idb.set('pasta',dir);lerPastaH(dir,true,true);
};
$('btnReabrir').onclick=()=>{if(PASTA)lerPastaH(PASTA,true,false)};
$('btnEsquecer').onclick=e=>duploClique(e.currentTarget,'Confirmar: esquecer a pasta?',async()=>{await idb.del('pasta');await idb.del('ultimo');PASTA=null;location.reload()});
async function autoPasta(){
  if(/[?&]gerador=1(&|$)/.test(location.search))return;
  const ult=await idb.get('ultimo');
  if(ult&&ult.rows)mostrarReg(ult,'última leitura gravada');
  const h=await idb.get('pasta');if(!h||!h.queryPermission){return}
  PASTA=h;botoesPasta(false);
  if(await permissao(h,false)){await lerPastaH(h,false,false);return}
  botoesPasta(true);
  if(!ult)$('srcStatus').innerHTML='<span class="dot warn"></span>Última pasta: <b>'+esc(h.name)+'</b> · clique em <b>Atualizar da pasta</b> para o navegador liberar a leitura.';
  else toast('Mostrando a última leitura gravada. Para conferir arquivos novos, clique em Atualizar da pasta.');
}
async function jsonDeArquivo(f){try{const reg=JSON.parse(await f.text());return reg&&reg.acion&&typeof reg.acion==='object'?reg:null}catch(e){return null}}
$('inDir').onchange=async e=>{const fl=[...e.target.files];if(!fl.length)return;const raiz=(fl[0].webkitRelativePath||'').split('/')[0]||'pasta';
  const jf=fl.find(f=>f.name===ARQ_JSON);await abrir(deArquivos(e.target.files),{rotulo:'Pasta '+raiz,nome:raiz});e.target.value='';
  if(jf){const reg=await jsonDeArquivo(jf);if(reg&&sincAcion(reg)==='local')toast('Acionamentos do arquivo '+ARQ_JSON+' já estavam no painel.')}};
$('btnImpJson').onclick=()=>$('inJson').click();
$('inJson').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
  const reg=await jsonDeArquivo(f);if(!reg){toast('Esse arquivo não tem acionamentos do painel Leste.');return}
  if(!ROWS.length&&reg.rows&&reg.rows.length){ROWS=reg.rows;PUB=reg.rows;META={...reg.meta,origem:'Arquivo '+f.name};$('sheet').classList.remove('vazio');afterLoad()}
  if(sincAcion(reg)==='local')toast('Os '+Object.keys(reg.acion).length+' acionamentos do arquivo já estavam no painel.');
  status()};
$('btnArquivo').onclick=()=>$('inFile').click();
$('inFile').onchange=e=>{const fl=e.target.files;if(!fl.length)return;abrir(deArquivos(fl),{rotulo:'Arquivo',nome:fl[0].name});e.target.value=''};

/* ---------- retrato: um arquivo .html com o painel e os dados (gerado pela página de introdução) ---------- */
async function paraDataURL(url){const b=await (await fetch(url)).blob();return await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsDataURL(b)})}
async function gerarRetratoHTML(){
  if(!ROWS.length)throw new Error('Nenhum dado carregado para gerar o arquivo.');
  const base=location.href.split('?')[0].replace(/[^/]*$/,'');
  const txt=async f=>{const r=await fetch(base+f,{cache:'no-store'});if(!r.ok)throw new Error('Não foi possível ler '+f+'.');return r.text()};
  let html=await txt('index.html');const css=await txt('css/style.css'),app=await txt('js/app.js');
  const img=async f=>paraDataURL(base+'../img/'+f);
  const agora=new Date().toLocaleString('pt-BR');
  const dados={rows:ROWS,meta:{...META,retrato:agora},acion:ACION,metaReg:MREG};
  const js=x=>x.replace(/<\/script/gi,'<\\/script');
  const troca=(a,b)=>{if(!html.includes(a))throw new Error('Estrutura da página não reconhecida.');html=html.split(a).join(b)};
  troca('<link rel="stylesheet" href="css/style.css">','<style>\n'+css+'\n</style>');
  troca('<script src="js/app.js"></script>','<script>window.DADOS_EMBUTIDOS='+JSON.stringify(dados).replace(/</g,'\\u003c')+';</script>\n<script>\n'+js(app)+'\n</script>');
  troca('src="../img/logo-aguas-do-rio.png"','src="'+await img('logo-aguas-do-rio.png')+'"');
  troca('href="../img/favicon-32.png"','href="'+await img('favicon-32.png')+'"');troca('href="../img/favicon-192.png"','href="'+await img('favicon-192.png')+'"');troca('href="../img/apple-touch-icon.png"','href="'+await img('apple-touch-icon.png')+'"');
  html=html.replace(/<a class="voltar"[^>]*>[\s\S]*?<\/a>/,'');
  return {html,nome:'GC10K_Leste_Painel_'+META.ref+'.html'};
}
window.gerarRetratoHTML=gerarRetratoHTML;

function status(){
  if(!ROWS.length){$('srcStatus').innerHTML='<span class="dot warn"></span><b>Nenhuma base carregada.</b> Conecte a pasta ou abra a planilha.';return}
  $('srcStatus').innerHTML=RETRATO?`<span class="dot ok"></span><b>Retrato de ${esc(RETRATO)}</b> · ${esc(META.arquivo)} · ${ROWS.length} matrículas · ${Object.keys(ACION).length} acionamentos registrados · os números não se atualizam · <b>contém dados de clientes</b>`
   :`<span class="dot ok"></span><b>${esc(META.origem||'Planilha')}</b> · ${esc(META.arquivo)} · ${ROWS.length} matrículas · saldo do ${esc(META.saldo)}${META.fontes?` · <span title="${esc((META.fontesLog||[]).filter(x=>x.st==='ok').map(x=>x.arq+(x.tipo?' · '+x.tipo:'')+(x.mes?' · '+x.mes:'')).join('\n'))}">${esc(META.fontes)}</span>`:''} · acionamentos salvos neste navegador`;
}
function afterLoad(){
  {const c={};ROWS.forEach(r=>c[r.resp]=(c[r.resp]||0)+1);RESP_ORD=Object.keys(c).filter(k=>k!=='Sem responsável'&&k!==RESP_PADRAO).sort((a,b)=>c[b]-c[a]).concat(RESP_PADRAO?[RESP_PADRAO]:[],'Sem responsável')}
  const mi=+META.ref.slice(5,7)-1;$('refMes').textContent=MESES_L[mi]+'/'+META.ref.slice(0,4);$('refNote').textContent='Saldo de '+META.saldo;
  buildFilters();syncF();status();renderCrit();render();
}

/* ---------- eventos ---------- */
function syncF(){$('fMc').value=F.mc;$('fResp').value=F.resp;$('fMes').value=String(mSel);$('fQ').value=F.q}
function setSeg(id,attr,v){document.querySelectorAll('#'+id+' button').forEach(b=>b.classList.toggle('on',b.dataset[attr]===v))}
[['fMc','mc'],['fResp','resp']].forEach(([id,k])=>$(id).onchange=e=>{F[k]=e.target.value;render()});
$('fMes').onchange=e=>{mSel=+e.target.value;render()};
let qT;$('fQ').oninput=e=>{clearTimeout(qT);qT=setTimeout(()=>{F.q=e.target.value;render()},200)};
$('btnReset').onclick=()=>{Object.keys(F).forEach(k=>F[k]='');mSel=-1;vFila=20;sortK='ay';setSeg('segFila','v','20');syncF();render()};
$('segFila').onclick=e=>{const b=e.target.closest('button');if(!b)return;vFila=+b.dataset.v;setSeg('segFila','v',b.dataset.v);renderFila(filtered())};
document.querySelectorAll('#segMat button').forEach(b=>b.addEventListener('click',()=>{mMat=b.dataset.m;setSeg('segMat','m',mMat);try{renderCharts(filtered())}catch(err){console.error(err);toast('Não consegui redesenhar o gráfico.')}}));
$('tFila').onclick=e=>{const h=e.target.closest('th[data-sort]');if(h){sortK=h.dataset.sort;renderFila(filtered());return}const tr=e.target.closest('tr.rk');if(tr){if(LST)LST.back=false;openDet(tr.dataset.m)}};
$('tFila').onkeydown=e=>{const tr=e.target.closest('tr.rk');if(tr&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openDet(tr.dataset.m)}};
$('resps').onclick=e=>{const sb=e.target.closest('.stb');if(sb){const rp=sb.dataset.sresp,st=sb.dataset.st,ttl=sb.closest('.rc').querySelector('.rc-h b').textContent;openList({t:st+' · '+ttl,sub:rp+' · matrículas a acionar com status '+st.toLowerCase(),f:r=>r.resp===rp&&sev(r)>=2&&stOf(r)===st,o:(a,b)=>sev(b)-sev(a)||sv(b)-sv(a)||b.s-a.s,lvl:STCOR[st]||'#2A60B8',chips:true,desf:st!=='Pendente'});return}
  const l=e.target.closest('.rc-l');if(l){hideTip();const rp=l.dataset.resp,ak=l.dataset.ac,a=ACOES.find(x=>x.k===ak);const ttl=l.closest('.rc').querySelector('.rc-h b').textContent;openList({t:ak+' · '+ttl,sub:rp+' · '+CRIT[ak],f:r=>r.resp===rp&&r.ac===ak,o:(x,y)=>y.s-x.s,lvl:COR[a?a.sev:0],chips:a&&a.sev>=2});return}
  const m=e.target.closest('[data-msg]');if(m){const k=m.dataset.msg,R=selRows(k);if(!R.length){toast('Nenhuma matrícula pendente nas ações marcadas: todas já foram acionadas.');return}openMsg(R,k==='Sem responsável'?'':k);return}
  const x=e.target.closest('[data-xls]');if(x){const k=x.dataset.xls,R=selRows(k);if(!R.length){toast('Nenhuma matrícula pendente nas ações marcadas: todas já foram acionadas.');return}xls(R,k+' - pendentes - '+[...selOf(k)].filter(a=>R.some(r=>r.ac===a)).join(', '))}};
$('resps').addEventListener('change',e=>{const c=e.target.closest('.rc-ck');if(!c)return;const S=selOf(c.dataset.resp);c.checked?S.add(c.dataset.ac):S.delete(c.dataset.ac);renderResps(filtered())});
$('kpis').addEventListener('keydown',e=>{if(e.target.id==='metaRec'&&(e.key==='Enter'||e.key===' ')){e.preventDefault();e.target.click()}});
$('kpis').onclick=e=>{if(e.target.closest('#metaRec')){const vi=mIx();const XS=new Set(metaExtra(filtered()).map(r=>r.m));openList({t:'Meta recuperável · '+MESES_L[vi],sub:(vigente()&&MREG[META.ref]?'Meta fixa do mês: matrículas que entraram em Cobrança direta ou Análise interna · meta de cada uma = saldo vencido + arrecadado no mês quando entrou':'Cobrança direta e Análise interna · meta = saldo vencido + arrecadado no mês')+(XS.size?' · mais '+XS.size+' acionadas que pagaram no mês e saíram da cobrança (só o valor pago)':''),f:r=>inMeta(r)||XS.has(r.m),o:(a,b)=>((mregDe(b)||{}).mv??(sv(b)+aM(b)))-((mregDe(a)||{}).mv??(sv(a)+aM(a))),lvl:'#1aa89a',chips:true});return}
  const b=e.target.closest('[data-card]');if(b)openList(b.dataset.card)};
$('segCons').onclick=e=>{const b=e.target.closest('button');if(!b)return;fCons=b.dataset.v;setSeg('segCons','v',fCons);renderCons()};
$('segConsV').onclick=e=>{const b=e.target.closest('button');if(!b)return;vCons=b.dataset.v;setSeg('segConsV','v',vCons);renderCons()};
$('btnConsXls').onclick=xlsCons;
$('consStats').onclick=e=>{const cb=e.target.closest('[data-cs]');if(cb){abrirCs(cb.dataset.cs);return}if(!e.target.closest('#csSemPag'))return;const R=semNada(filtered());if(!R.length){toast('Nenhuma acionada sem retorno e sem pagamento.');return}
  openList({t:'Acionadas sem retorno e sem pagamento',sub:'Acionamento registrado, nenhum retorno e nenhum pagamento na base depois da data do acionamento · acionadas há mais tempo primeiro',f:r=>R.includes(r),o:(a,b)=>(ACION[a.m].da||'').localeCompare(ACION[b.m].da||'')||b.s-a.s,lvl:'#B42318',semPag:true})};
function abrirProj(mc){const vi=mIx();openList({t:'Projeção de '+MESES_L[vi]+' · '+(mc||'todos os macro clusters'),sub:'Média arrecadada nos 3 meses anteriores x arrecadado no mês · maior projeção primeiro',f:r=>!mc||r.mc===mc,o:(a,b)=>m3(b)-m3(a),lvl:'#123A7A',proj:true})}
$('tProj').onclick=e=>{const tr=e.target.closest('tr[data-mc],tfoot tr');if(!tr)return;abrirProj(tr.dataset.mc||'')};
$('tProj').onkeydown=e=>{const tr=e.target.closest('tr[data-mc]');if(tr&&(e.key==='Enter'||e.key===' ')){e.preventDefault();abrirProj(tr.dataset.mc)}};
$('btnImp').onclick=()=>$('inImp').click();
$('inImp').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
  try{if(!window.XLSX)throw new Error('A biblioteca do Excel não carregou.');if(!ROWS.length)throw new Error('Carregue a base antes de importar o retorno.');
    const wb=XLSX.read(new Uint8Array(await f.arrayBuffer()),{type:'array',cellDates:true});abrirImport(f.name,lerRetorno(wb))}
  catch(err){toast(err.message||'Não consegui ler o arquivo.')}};
$('btnAuto').onclick=regAuto;
$('tCons').onclick=e=>{const tr=e.target.closest('tr.rk');if(tr){if(LST)LST.back=false;openDet(tr.dataset.m)}};
$('tCons').onkeydown=e=>{const tr=e.target.closest('tr.rk');if(tr&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openDet(tr.dataset.m)}};
const tip=$('tipAc');
function hideTip(){tip.hidden=true}
function showTip(el){const ak=el.dataset.ac;if(!CRIT[ak])return;const a=ACOES.find(x=>x.k===ak);
  tip.style.setProperty('--c',COR[a?a.sev:0]);tip.innerHTML='<b>'+esc(ak)+'</b>'+esc(CRIT[ak])+'<small>Clique para ver as matrículas</small>';tip.hidden=false;
  const r=el.getBoundingClientRect(),tw=tip.offsetWidth,th=tip.offsetHeight;
  let x=Math.min(Math.max(8,r.left),innerWidth-tw-8),y=r.top-th-8;if(y<8)y=r.bottom+8;tip.style.left=x+'px';tip.style.top=y+'px'}
$('resps').addEventListener('mouseover',e=>{const l=e.target.closest('.rc-l');if(l)showTip(l)});
$('resps').addEventListener('mouseout',e=>{const l=e.target.closest('.rc-l');if(l&&!l.contains(e.relatedTarget))hideTip()});
$('resps').addEventListener('focusin',e=>{const l=e.target.closest('.rc-l');if(l)showTip(l)});
$('resps').addEventListener('focusout',hideTip);
addEventListener('scroll',hideTip,{passive:true});
$('btnXls').onclick=()=>xls(filaRows(filtered()),'Top arrecadação'+(F.resp||F.mc?' - '+(F.resp||F.mc):''));
$('dClose').onclick=()=>{if(cur&&LST&&$('dBody').querySelector('.form')&&LST.back){LST.back=false;openList(LST.k)}else $('dlg').close()};
$('dlg').onclick=e=>{if(e.target===$('dlg'))$('dlg').close()};

/* ---------- carga ---------- */
/* retrato: os acionamentos vêm embutidos no arquivo; o que for registrado depois fica só neste navegador, separado do painel online */
if(window.DADOS_EMBUTIDOS&&window.DADOS_EMBUTIDOS.rows){const D=window.DADOS_EMBUTIDOS;LSKEY='acionGC10k_retrato_'+(D.meta.retrato||'');ACION=lsHas()?lsGet():(D.acion||{});MREG=D.metaReg||{};ROWS=D.rows;PUB=D.rows;META=D.meta;RETRATO=D.meta.retrato||'';document.body.classList.add('retrato');$('sheet').classList.remove('vazio');afterLoad()}else{ACION=lsGet();status();autoPasta()}
(async()=>{
  if(!window.claude||!window.claude.use)return;
  try{downloads=await claude.use('downloads')}catch(e){}
  try{user=await claude.use('user');if(user){uid=await user.id();const c=await user.can('data.write');if(c===false)canWrite=false}}catch(e){}
  try{db=await claude.use('db')}catch(e){db=null}
  if(!db){MREG_OK=true;if(ROWS.length){status();renderCrit();render()}return}
  const tm=setTimeout(()=>toast('Os registros de acionamento ainda não carregaram; podem estar desatualizados.'),10000);
  const tmM=setTimeout(()=>{if(!MREG_OK){MREG_OK=true;if(ROWS.length)render()}},8000);
  try{db.collection('meta').onSnapshot(snap=>{const src={};snap.docs.forEach(d=>{const v=d.data();if(v&&v.mes&&v.itens)src[v.mes]=v.itens});
    if(!snap.metadata.fromCache||Object.keys(src).length){clearTimeout(tmM);
      /* o compartilhado vale: começa dele e junta o que só existe aqui */
      const loc=MREG;MREG={};mregJuntar(src);const antes=JSON.stringify(MREG);mregJuntar(loc);MREG_OK=true;
      if(JSON.stringify(MREG)!==antes)for(const mes of Object.keys(MREG))mregGravar(mes);else{try{localStorage.setItem(MREG_KEY,JSON.stringify(MREG))}catch(e){}}
      if(ROWS.length)render()}},()=>{clearTimeout(tmM);MREG_OK=true;if(ROWS.length)render()})}catch(e){MREG_OK=true}
  db.collection('acion').onSnapshot(snap=>{
    if(!snap.metadata.fromCache)clearTimeout(tm);
    const A={};snap.docs.forEach(d=>{const v=d.data();if(v)A[d.id]=v});
    ACION=A;dbOk=true;if(ROWS.length){status();renderCrit();render();if(cur&&$('dlg').open&&!document.activeElement?.closest?.('.form'))openDet(cur.m)}
  },err=>{clearTimeout(tm);dbOk=false;if(ROWS.length){status();renderCrit()}});
})();
}
