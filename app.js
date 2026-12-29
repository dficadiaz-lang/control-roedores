{
const $=s=>document.querySelector(s),esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const W=1709,H=1035,DIA=864e5,rid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const ls={get(k,d){try{return JSON.parse(localStorage.getItem('roe.'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('roe.'+k,JSON.stringify(v))}catch{}}};
const ESTADOS=['Operativa','Dañada','Desaparecida','Sin acceso'],SIGNOS=['Fecas','Roeduras','Madriguera','Roedor vivo','Roedor muerto','Otra especie afectada'];
const NIV=[['Sin consumo','--n0'],['Bajo','--n1'],['Medio','--n2'],['Alto (zona roja)','--n3'],['Sin datos','--nx']];
const VISTAS={seguimiento:'Seguimiento',terreno:'Registrar',historial:'Historial',configurar:'Configurar',usuarios:'Usuarios',cuenta:'Cuenta'};
const nuevo=()=>({est:null,consumo:null,estado:'Operativa',signos:[],repuesto:false,obs:'',cuando:''});
let S={vista:'seguimiento',dias:30,zona:null,zoom:0,tz:'',form:nuevo(),abierto:false,fz:'',edit:null};
const ROLES={admin:'Administrador',tecnico:'Técnico',cliente:'Cliente, solo ver'};
const sb=supabase.createClient(CONFIG.url,CONFIG.clave);
let D={zonas:[],ests:[],regs:new Map(),cfg:{medio:25,alto:50}},listo=false,error='',demo=null,db=null,perfil=null,perfiles=[],plano='',ultimo='',sinRed=false,ocupado=false,puedeEscribir=false,puedeEditar=false,nu={email:'',nombre:'',rol:'tecnico',clave:''};
let cola=ls.get('cola',[]),subiendo=false,sucio=false,conf=null,tt;
const dia=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const f=t=>new Date(t).toLocaleString('es-CL',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
const fc=s=>s.slice(8)+'/'+s.slice(5,7);
const orden=(a,b)=>String(a.nombre??a.num).localeCompare(String(b.nombre??b.num),'es',{numeric:true});
const aviso=m=>{$('#toast').textContent=m;clearTimeout(tt);tt=setTimeout(()=>$('#toast').textContent='',4500)};

/* datos */
const zonas=()=>[...D.zonas].sort(orden),ests=()=>[...(demo?demo.ests:D.ests)].sort(orden);
function regs(){if(demo)return demo.regs;const m=new Map(D.regs);for(const q of cola)if(q.uid===perfil?.id)m.set(q.id,{...m.get(q.id),...q.e,id:q.id,pend:true,...(q.anular?{anulado:true}:{creado_por:q.uid})});return[...m.values()].sort((a,b)=>b.t-a.t)}
const vale=r=>!r.anulado&&typeof r.consumo==='number';
const nivel=p=>p==null?4:p<=0?0:p<D.cfg.medio?1:p<D.cfg.alto?2:3;
const col=n=>`var(${NIV[n][1]})`,prom=a=>a.length?a.reduce((s,r)=>s+r.consumo,0)/a.length:null,pc=p=>p==null?'–':Math.round(p)+' %';
const dentro=(x,y,p)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)c=!c}return c};
const zonaDe=e=>D.zonas.find(z=>dentro(e.x,e.y,z.pts))?.id??null;
const nz=id=>D.zonas.find(z=>z.id===id)?.nombre;
const centro=p=>{let a=0,x=0,y=0;p.forEach((q,i)=>{const r=p[(i+1)%p.length],k=q.x*r.y-r.x*q.y;a+=k;x+=(q.x+r.x)*k;y+=(q.y+r.y)*k});return a?{x:x/(3*a),y:y/(3*a)}:p[0]};
function resumen(){const R=regs().filter(vale),now=Date.now(),lim=S.dias?now-S.dias*DIA:0,ant=S.dias?now-2*S.dias*DIA:0;
 return{R:R.filter(r=>r.t>=lim),z:zonas().map(z=>{const a=R.filter(r=>r.zona===z.id&&r.t>=lim),b=S.dias?R.filter(r=>r.zona===z.id&&r.t>=ant&&r.t<lim):[];return{...z,n:a.length,p:prom(a),b:prom(b),u:a[0]?.t}}).sort((a,b)=>(b.p??-1)-(a.p??-1)||orden(a,b))}}

/* mapa */
function mapa(res,edit){const px=Object.fromEntries((res||[]).map(z=>[z.id,z])),ul={};for(const r of regs())if(vale(r)&&r.est&&!(r.est in ul))ul[r.est]=r.consumo;
 const e=S.edit;
 return`<div class="map" id="map"><svg viewBox="0 0 ${W} ${H}" id="svg" aria-label="Plano del parque">${plano?`<image href="${plano}" width="${W}" height="${H}"/>`:''}`+
 zonas().map(z=>{const n=edit?4:nivel(px[z.id]?.p??null);return`<polygon class="zone ${S.zona===z.id&&!edit?'sel':''}" ${edit?'':`data-a="zona" data-v="${esc(z.id)}" tabindex="0" role="button"`} aria-label="${esc(z.nombre)}: ${esc(NIV[n][0])}" points="${z.pts.map(p=>+p.x+','+ +p.y).join(' ')}" style="fill:${col(n)};fill-opacity:${n==4?.16:n==3?.62:.45};stroke:${col(n)}"/>`}).join('')+
 ests().map(s=>`<circle cx="${+s.x}" cy="${+s.y}" class="pt" style="fill:${col(nivel(ul[s.id]??null))};stroke:#14282b"><title>Estación ${esc(s.num)}</title></circle>`+(edit?`<text class="lab se" x="${+s.x}" y="${+s.y}" dy="-.7em">${esc(s.num)}</text>`:'')).join('')+
 zonas().map(z=>{const c=centro(z.pts),p=px[z.id]?.p;return`<text class="lab" x="${c.x}" y="${c.y}">${esc(z.nombre)}${edit||p==null?'':`<tspan x="${c.x}" dy="1.1em">${pc(p)}</tspan>`}</text>`}).join('')+
 (e?.pts?.length?`<polyline points="${e.pts.map(p=>p.x+','+p.y).join(' ')}" style="fill:#1b7fd133;stroke:#1b7fd1;stroke-width:5"/>`+e.pts.map(p=>`<circle cx="${p.x}" cy="${p.y}" class="pt" style="fill:#1b7fd1"/>`).join(''):'')+
 `</svg></div><div class="bar" style="margin:8px 0 0"><button data-a="zoom" data-v="-1" aria-label="Alejar">−</button><button data-a="zoom" data-v="1" aria-label="Acercar">+</button>${edit?'':`<div class="key">${NIV.map((n,i)=>`<span><i style="background:var(${n[1]})"></i>${n[0]}${i==1?` &lt; ${D.cfg.medio} %`:i==2?` &lt; ${D.cfg.alto} %`:i==3?` ≥ ${D.cfg.alto} %`:''}</span>`).join('')}</div>`}</div>`}
function escala(){const m=$('#map'),s=$('#svg');if(!s)return;const c=m.clientWidth,k=(c<600?2.3:1)*1.4**S.zoom,w=Math.max(c,c*k);s.style.width=w+'px';const u=W/w;
 s.querySelectorAll('.lab').forEach(t=>{t.style.fontSize=(t.classList.contains('se')?12:14)*u+'px';t.style.strokeWidth=4*u+'px'});s.querySelectorAll('.pt').forEach(t=>{t.setAttribute('r',6*u);t.style.strokeWidth=1.5*u+'px'})}

/* vistas */
function vSeg(){const{R,z}=resumen(),rojas=z.filter(x=>nivel(x.p)===3),con=z.filter(x=>x.p!=null),sel=z.find(x=>x.id===S.zona);
 const nom=rojas.map(x=>x.nombre),t=!con.length?'Aún no hay registros en este período':!rojas.length?'Sin zonas rojas en este período':(rojas.length===1?'1 zona roja: ':rojas.length+' zonas rojas: ')+(nom.length>3?nom.slice(0,3).join(', ')+' y '+(nom.length-3)+' más':nom.length>1?nom.slice(0,-1).join(', ')+' y '+nom.at(-1):nom[0]);
 const foco=sel?R.filter(r=>r.zona===sel.id):R,by={};foco.forEach(r=>(by[dia(r.t)]??=[]).push(r));const ds=Object.keys(by).sort().slice(-10);
 const lim=S.dias?Date.now()-S.dias*DIA:0,al=[],todos=regs().filter(r=>!r.anulado&&(!sel||r.zona===sel.id));
 for(const s of ests()){const u=todos.filter(r=>r.est===s.id&&vale(r)).slice(0,2);if(u.length===2&&u[0].t>=lim&&u.every(r=>nivel(r.consumo)===3))al.push([u[0].t,`Estación ${s.num}: consumo alto en las dos últimas revisiones`,u[0]])}
 for(const r of todos)if(r.t>=lim){const q=[...(r.signos||[]).filter(x=>/muerto|vivo|Otra/.test(x)),...(/Dañada|Desap/.test(r.estado)?['Estación '+r.estado.toLowerCase()]:[])];if(q.length)al.push([r.t,q.join(', '),r])}
 al.sort((a,b)=>b[0]-a[0]);
 const evo=`<h2>Evolución por visita: ${esc(sel?sel.nombre:'todo el parque')}</h2>${sel?'<p><button data-a="zona" data-v="">Ver todo el parque</button></p>':''}${ds.length?`<div class="cols">${ds.map(d=>{const p=prom(by[d]);return`<div>${Math.round(p)}<b style="height:${p*.82}%;background:${col(nivel(p))}"></b></div>`}).join('')}</div><div class="dates">${ds.map(d=>`<span>${fc(d)}</span>`).join('')}</div><p class="mut" style="margin-top:8px">Consumo promedio (%) de cada día con visita, hasta las últimas 10.</p>`:'<p class="mut">Se dibuja con la primera visita registrada.</p>'}`;
 return`<h1>${esc(t)}</h1><p class="mut">Promedio de consumo de cebo por zona. ${R.length} ${R.length===1?'medición':'mediciones'} en el período.</p>
 <div class="ch">${[[30,'30 días'],[90,'90 días'],[365,'12 meses'],[0,'Todo']].map(([v,l])=>`<button data-a="dias" data-v="${v}" aria-pressed="${S.dias===v}">${l}</button>`).join('')}${!regs().length&&!demo?'<button data-a="demo">Ver con datos de ejemplo</button>':''}</div>
 <div class="g m"><section>${mapa(z)}<div style="margin-top:30px">${evo}</div></section><section><h2>Zonas, de mayor a menor actividad</h2><ul class="zl">${z.map(x=>{const dif=x.p!=null&&x.b!=null?Math.round(x.p)-Math.round(x.b):null;return`<li><button data-a="zona" data-v="${esc(x.id)}" aria-pressed="${S.zona===x.id}"><span>${esc(x.nombre)}</span><span>${pc(x.p)}</span><span class="tr"><b style="width:${x.p??0}%;background:${col(nivel(x.p))}"></b></span><small>${x.n?`${x.n} ${x.n===1?'medición':'mediciones'}, última ${fc(dia(x.u))}`:'Sin mediciones'}</small><small>${dif==null?'':dif>0?`sube ${dif} pts`:dif<0?`baja ${-dif} pts`:'sin cambio'}</small></button></li>`}).join('')||'<li>No hay zonas definidas.</li>'}</ul></section></div>
 <div style="margin-top:32px"><section><h2>Alertas del período${al.length?` (${al.length})`:''}</h2><ul class="al">${al.slice(0,8).map(([t,m,r])=>`<li><b>${esc(m)}</b><br><span class="mut">${esc(nz(r.zona)||r.zn)} · ${r.en?'Estación '+esc(r.en):'zona en general'} · ${f(t)}</span></li>`).join('')||'<li class="mut">Sin alertas.</li>'}</ul></section></div>`}

function vTer(){const F=S.form,z=S.tz,es=ests().filter(e=>zonaDe(e)===z),hoy=dia(Date.now()),h=new Set(regs().filter(r=>!r.anulado&&dia(r.t)===hoy&&r.zona===z).map(r=>r.est||'gen'));
 return`<h1>Registrar en terreno</h1><p class="mut">Elige la zona, toca la estación y marca el consumo. Sin señal, el registro queda en este equipo y se sube después.</p>
 <div class="g h"><section><div class="bar"><label style="flex:1 1 180px">Técnico<input id="tec" type="text" autocomplete="name" value="${esc(ls.get('tec','')||perfil?.nombre)}"></label><label style="flex:1 1 180px">Zona<select id="tz"><option value="">Elegir zona</option>${zonas().map(x=>`<option value="${esc(x.id)}" ${x.id===z?'selected':''}>${esc(x.nombre)}</option>`).join('')}</select></label></div>
 ${z?`<h2>${es.length?`Estaciones: ${es.filter(e=>h.has(e.id)).length} de ${es.length} revisadas hoy`:'Esta zona no tiene estaciones'}</h2><div class="st">${es.map(e=>`<button data-a="est" data-v="${esc(e.id)}" class="${h.has(e.id)?'ok':''}" aria-pressed="${S.abierto&&F.est===e.id}">${esc(e.num)}${h.has(e.id)?' ✓':''}</button>`).join('')}<button class="gen ${h.has('gen')?'ok':''}" data-a="est" data-v="" aria-pressed="${S.abierto&&!F.est}">Zona en general${h.has('gen')?' ✓':''}</button></div>`:''}</section>
 <section>${S.abierto&&z?`<h2>${F.est?'Estación '+esc(ests().find(e=>e.id===F.est)?.num):'Zona en general'} · ${esc(nz(z))}</h2>
 <fieldset><legend>Estado</legend><div class="ch">${ESTADOS.map(x=>`<button data-a="estado" data-v="${x}" aria-pressed="${F.estado===x}">${x}</button>`).join('')}</div></fieldset>
 ${/Desap|Sin/.test(F.estado)?'':`<fieldset><legend>Consumo de cebo</legend><div class="con">${[0,25,50,75,100].map(c=>{const k=col(nivel(c)),o=F.consumo===c;return`<button data-a="consumo" data-v="${c}" aria-pressed="${o}" style="border-color:${k};${o?`background:${k};color:${nivel(c)===3?'#fff':'#14282b'}`:''}">${c}%</button>`}).join('')}</div></fieldset>`}
 <fieldset><legend>Signos observados</legend><div class="ch">${SIGNOS.map(x=>`<button data-a="signo" data-v="${x}" aria-pressed="${F.signos.includes(x)}">${x}</button>`).join('')}</div></fieldset>
 <div class="ch"><button data-a="rep" aria-pressed="${F.repuesto}">Cebo repuesto</button></div>
 <label>Observación<textarea id="obs" maxlength="600">${esc(F.obs)}</textarea></label><br><label>Fecha y hora, solo si no es ahora<input id="cuando" type="datetime-local" value="${esc(F.cuando)}"></label><br>
 <button class="p" style="width:100%;min-height:54px" data-a="guardar">Guardar registro</button>`:'<p class="mut">El formulario aparece al tocar una estación o «Zona en general».</p>'}</section></div>`}

function filtrados(){return regs().filter(r=>!S.fz||r.zona===S.fz)}
function vHis(){const r=filtrados();return`<h1>Historial de registros</h1><div class="bar"><label>Zona<select id="fz"><option value="">Todas</option>${zonas().map(x=>`<option value="${esc(x.id)}" ${x.id===S.fz?'selected':''}>${esc(x.nombre)}</option>`).join('')}</select></label>${r.length?'<button data-a="csv">Descargar para Excel</button>':''}</div>
 <p class="mut">${r.length} registros${r.length>200?', se muestran los 200 más recientes':''}. Los anulados no cuentan en el mapa.</p>
 ${r.length?`<table class="stack"><thead><tr><th>Fecha<th>Zona<th>Estación<th>Consumo<th>Detalle<th>Técnico<th></tr></thead><tbody>${r.slice(0,200).map(x=>`<tr class="${x.anulado?'an':''}"><td data-l="Fecha">${f(x.t)}</td><td data-l="Zona">${esc(nz(x.zona)||x.zn)}</td><td data-l="Estación">${esc(x.en||'General')}</td><td data-l="Consumo">${vale(x)||x.consumo!=null?`<i class="dot" style="background:${col(nivel(x.consumo))}"></i>${pc(x.consumo)}`:'–'}</td><td data-l="Detalle">${esc([x.estado,...(x.signos||[]),x.repuesto?'Cebo repuesto':'',x.obs,x.pend?'Por subir':''].filter(Boolean).join(' · '))}</td><td data-l="Técnico">${esc(x.tec)}</td><td>${!x.anulado&&(demo||puedeEditar||(puedeEscribir&&x.creado_por===perfil?.id))?`<button data-a="anular" data-v="${esc(x.id)}">${conf==='anular'+x.id?'Confirmar':'Anular'}</button>`:''}</td></tr>`).join('')}</tbody></table>`:'<p>Todavía no hay registros.</p>'}`}

function vCon(){const e=S.edit,b=(a,v,id,t)=>`<button class="d" data-a="${a}" data-v="${esc(id)}">${conf===a+id?'Confirmar':t}</button>`;
 return`<h1>Zonas y estaciones</h1>${demo?'<p>Sal de los datos de ejemplo para editar.</p>':`<div class="bar">${e?`<p style="margin:0;flex:1 1 260px"><b>${e.modo==='zona'?`Toca el plano para marcar las esquinas (${e.pts.length}).`:e.modo==='mover'?'Toca la nueva ubicación de la estación.':`Toca el plano donde está la estación ${sig()}.`}</b></p>${e.modo==='zona'?`<button data-a="deshacer" ${e.pts.length?'':'disabled'}>Deshacer punto</button><button class="p" data-a="cerrar" ${e.pts.length>2?'':'disabled'}>Guardar zona</button>`:''}<button data-a="fin">${e.modo==='est'?'Terminar':'Cancelar'}</button>`:'<button class="p" data-a="nest">Ubicar estaciones</button><button data-a="nzona">Dibujar zona nueva</button>'}</div>`}
 ${mapa(null,true)}${demo?'':`<div class="g h" style="margin-top:28px"><section><h2>Zonas (${D.zonas.length})</h2>${zonas().map(z=>`<div class="row"><input type="text" id="zn-${esc(z.id)}" data-zn="${esc(z.id)}" aria-label="Nombre de la zona" value="${esc(z.nombre)}" maxlength="40"><button data-a="redib" data-v="${esc(z.id)}">Redibujar</button>${b('bzona','',z.id,'Eliminar')}</div>`).join('')}</section>
 <section><h2>Estaciones (${D.ests.length})</h2>${ests().map(s=>`<div class="row"><input type="text" id="en-${esc(s.id)}" data-en="${esc(s.id)}" aria-label="Número de estación" value="${esc(s.num)}" maxlength="12" style="flex:0 1 90px"><span style="flex:1">${esc(nz(zonaDe(s))||'Fuera de zona')}</span><button data-a="mover" data-v="${esc(s.id)}">Mover</button>${b('best','',s.id,'Eliminar')}</div>`).join('')||'<p class="mut">Aún no hay estaciones ubicadas. También se puede registrar solo por zona.</p>'}
 <h2 style="margin-top:28px">Umbrales de actividad</h2><div class="bar"><label>Medio desde (%)<input type="number" id="u-medio" min="1" max="99" value="${+D.cfg.medio}"></label><label>Alto, zona roja, desde (%)<input type="number" id="u-alto" min="2" max="100" value="${+D.cfg.alto}"></label><button data-a="umbral">Guardar</button></div><h2 style="margin-top:28px">Plano</h2><label>${D.cfg.plano?'Reemplazar por otra versión del mismo recorte':'Subir la imagen del plano'}<input id="fplano" type="file" accept="image/png,image/jpeg"></label></section></div>`}`}

function vUsu(){return`<h1>Usuarios</h1><div class="g h"><section><h2>Cuentas (${perfiles.length})</h2>${perfiles.map(p=>`<div class="row"><span style="flex:1 1 180px"><b>${esc(p.nombre||'Sin nombre')}</b><br><span class="mut">${esc(p.email)}</span></span>${p.id===perfil.id?'<span>Tu cuenta</span>':`<select data-rol="${p.id}" aria-label="Rol de ${esc(p.email)}"><option value="">Sin acceso</option>${Object.entries(ROLES).map(([k,v])=>`<option value="${k}" ${p.rol===k?'selected':''}>${v}</option>`).join('')}</select><button data-a="activo" data-v="${p.id}">${p.activo?'Desactivar':'Activar'}</button><button data-a="reclave" data-v="${p.id}">${conf==='reclave'+p.id?'Confirmar':'Nueva contraseña'}</button>`}</div>`).join('')}</section>
 <section><h2>Crear cuenta</h2><div class="nu"><label>Nombre<input id="nu-nombre" type="text" value="${esc(nu.nombre)}"></label><label>Correo<input id="nu-email" type="email" autocomplete="off" value="${esc(nu.email)}"></label><label>Rol<select id="nu-rol">${Object.entries(ROLES).map(([k,v])=>`<option value="${k}" ${nu.rol===k?'selected':''}>${v}</option>`).join('')}</select></label><label>Contraseña inicial (10 caracteres o más)<input id="nu-clave" type="text" autocomplete="off" value="${esc(nu.clave)}"></label><button data-a="genera">Generar contraseña</button><button class="p" data-a="crear" ${ocupado?'disabled':''}>Crear cuenta</button><p class="mut">Copia la contraseña y entrégasela a la persona. Después de crear la cuenta no se vuelve a mostrar.</p></div></section></div>`}
function vCue(){return`<h1>Tu cuenta</h1><p>${esc(perfil.nombre||perfil.email)} · ${ROLES[perfil.rol]}</p><div class="nu"><label>Nueva contraseña (10 caracteres o más)<input id="c-clave" type="password" autocomplete="new-password"></label><button data-a="cambiaclave">Cambiar contraseña</button><button data-a="salir">Cerrar sesión</button></div>`}
function vLogin(m=''){$('#nav').innerHTML='';$('#notes').innerHTML='';$('#main').innerHTML=`<form class="caja" id="login"><h1>Iniciar sesión</h1><label>Correo<input id="l-email" type="email" autocomplete="username" required></label><label>Contraseña<input id="l-clave" type="password" autocomplete="current-password" required></label><p role="alert" style="color:#a31612">${esc(m)}</p><button class="p">Entrar</button><p class="mut" style="margin-top:14px">Si olvidaste tu contraseña, pide una nueva al administrador.</p></form>`}

/* dibujo */
const vistas=()=>Object.keys(VISTAS).filter(v=>v==='terreno'?puedeEscribir:/configurar|usuarios/.test(v)?puedeEditar&&!sinRed:v==='cuenta'?!sinRed:v==='terreno'||!sinRed);
function notas(){const q=cola.filter(x=>x.uid===perfil?.id).length;$('#sitio').textContent=D.cfg.sitio||'Control de roedores';$('#notes').innerHTML=(sinRed?'<div class="note pe"><div class="w"><b>Sin conexión. Puedes registrar: se subirá cuando vuelva la señal.</b></div></div>':'')+(demo?'<div class="note ex"><div class="w"><b>Datos de ejemplo. No son mediciones reales y no se guardan.</b><button data-a="nodemo">Salir del ejemplo</button></div></div>':'')+(q?`<div class="note pe"><div class="w"><b>${q} ${q===1?'registro por subir':'registros por subir'}</b><button data-a="subir">Subir ahora</button></div></div>`:'')+(error?`<div class="note er"><div class="w">${esc(error)}</div></div>`:'')}
function render(fuerza){if(!perfil?.rol)return;notas();if(!vistas().includes(S.vista))S.vista=vistas()[0];$('#nav').innerHTML=vistas().map(v=>`<a href="#${v}" ${v===S.vista?'aria-current="page"':''}>${VISTAS[v]}</a>`).join('');
 if(!listo)return;const a=document.activeElement;if(!fuerza&&a&&$('#main').contains(a)&&a.matches('input,textarea,select')){sucio=true;return}sucio=false;
 const m=$('#map'),sc=m&&[m.scrollLeft,m.scrollTop];$('#main').innerHTML={seguimiento:vSeg,terreno:vTer,historial:vHis,configurar:vCon,usuarios:vUsu,cuenta:vCue}[S.vista]();escala();if(sc&&$('#map'))[$('#map').scrollLeft,$('#map').scrollTop]=sc}
document.addEventListener('focusout',()=>setTimeout(()=>sucio&&render(),500));
addEventListener('resize',escala);
const ir=()=>{const h=location.hash.slice(1);if(VISTAS[h]&&h!==S.vista){S.vista=h;S.edit=null;conf=null;render(true);scrollTo(0,0)}};addEventListener('hashchange',ir);

/* escritura */
const plazo=p=>Promise.race([p,new Promise((_,r)=>setTimeout(()=>r({code:'plazo'}),15000))]);
const guardaCola=()=>ls.set('cola',cola);
const ok=({data,error})=>{if(error)throw error;return data};
const cambio=d=>{if(!d?.length)throw{code:'42501'}};
async function subir(){if(subiendo||!perfil?.id)return;subiendo=true;let n=0;
 try{let q;while(q=cola.find(x=>x.uid===perfil.id)){
  if(q.anular)cambio(ok(await plazo(sb.from('registros').update({anulado:true}).eq('id',q.id).select('id'))));
  else ok(await plazo(sb.from('registros').upsert({...q.e,t:new Date(q.e.t).toISOString(),id:q.id},{onConflict:'id',ignoreDuplicates:true})));
  D.regs.set(q.id,{...D.regs.get(q.id),...q.e,id:q.id,creado_por:D.regs.get(q.id)?.creado_por||q.uid,...(q.anular?{anulado:true}:{})});cola=cola.filter(x=>x!==q);guardaCola();n++}error=''}
 catch(x){error=x?.code==='42501'?'Tu cuenta no tiene permiso para guardar este registro. Avisa al administrador.':'No se pudo subir. Los registros siguen en este equipo y se reintentará.'}
 subiendo=false;if(n||error)render()}
setInterval(()=>{if(cola.length)subir()},30000);
async function escribe(fn){try{await plazo(fn());return true}catch(x){aviso(x?.code==='42501'?'Tu cuenta no puede cambiar esto.':x?.code==='23505'?'Ese número de estación ya existe.':'No se pudo guardar. Revisa la conexión e intenta de nuevo.');return false}}
const sig=()=>Math.max(0,...D.ests.map(e=>parseInt(e.num)||0))+1;
function guardar(){const F=S.form,tec=$('#tec').value.trim(),sin=/Desap|Sin/.test(F.estado);if(!tec){aviso('Falta el nombre del técnico.');$('#tec').focus();return}if(!sin&&F.consumo==null){aviso('Falta marcar el consumo.');return}
 const t=F.cuando?new Date(F.cuando).getTime():Date.now();if(!(t<=Date.now()+6e4)){aviso('La fecha no puede ser futura.');return}
 const id=rid(),e={t,zona:S.tz,zn:nz(S.tz)||'',est:F.est||null,en:ests().find(x=>x.id===F.est)?.num??null,consumo:sin?null:F.consumo,estado:F.estado,signos:F.signos,repuesto:F.repuesto,obs:F.obs.trim(),tec};
 if(demo)demo.regs=[{...e,id},...demo.regs].sort((a,b)=>b.t-a.t);else{cola.push({id,uid:perfil.id,e});guardaCola()}
 const hoy=new Set(regs().filter(r=>!r.anulado&&dia(r.t)===dia(Date.now())).map(r=>r.est)),p=ests().find(x=>zonaDe(x)===S.tz&&!hoy.has(x.id));
 S.form=nuevo();S.form.est=F.est&&p?p.id:null;S.abierto=!!(F.est&&p);aviso(S.abierto?`Guardado. Sigue la estación ${p.num}.`:'Registro guardado.');render(true);subir()}
async function csv(){const c=v=>{v=String(v??'');if(/^[=+\-@\t]/.test(v))v="'"+v;return'"'+v.replace(/"/g,'""')+'"'};
 const l=[['Fecha','Zona','Estación','Consumo %','Estado','Signos','Cebo repuesto','Observación','Técnico','Anulado'],...filtrados().map(r=>[f(r.t),nz(r.zona)||r.zn,r.en||'General',r.consumo,r.estado,(r.signos||[]).join(', '),r.repuesto?'Sí':'No',r.obs,r.tec,r.anulado?'Sí':'No'])];
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+l.map(x=>x.map(c).join(';')).join('\r\n')],{type:'text/csv'}));a.download=(demo?'EJEMPLO-':'')+'roedores-'+dia(Date.now())+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5e3)}
function ejemplo(){let s=7;const r=()=>(s=s*16807%2147483647)/2147483647,es=[],rg=[];let n=1;
 zonas().forEach((z,i)=>{const xs=z.pts.map(p=>p.x),ys=z.pts.map(p=>p.y),base=[8,62,20,5,34,12,70,40,10,28,4,55,15][i%13];for(let k=0,g=0;k<4&&g<300;g++){const x=Math.min(...xs)+r()*(Math.max(...xs)-Math.min(...xs)),y=Math.min(...ys)+r()*(Math.max(...ys)-Math.min(...ys));if(!dentro(x,y,z.pts)||zonaDe({x,y})!==z.id)continue;k++;
  const e={id:'ej'+n,num:String(n++),x,y};es.push(e);for(let w=0;w<9;w++){const v=base+(r()-.5)*50+(i%3-1)*w*2,c=Math.max(0,Math.min(100,Math.round(v/25)*25));rg.push({id:e.id+'-'+w,t:Date.now()-w*7*DIA-r()*2e7-36e5,zona:z.id,zn:z.nombre,est:e.id,en:e.num,consumo:c,estado:r()>.98?'Dañada':'Operativa',signos:c>50&&r()>.6?['Fecas']:r()>.99?['Roedor muerto']:[],repuesto:c>0,obs:'',tec:'Técnico de ejemplo'})}}});
 rg.sort((a,b)=>b.t-a.t);demo={ests:es,regs:rg}}

/* acciones */
const A={zona(v){S.zona=v&&S.zona!==v?v:null},dias(v){S.dias=+v},zoom(v){S.zoom=Math.max(0,Math.min(5,S.zoom+ +v))},demo:ejemplo,nodemo(){demo=null;S.form=nuevo();S.abierto=false},subir,
 est(v){if(!S.abierto||S.form.est!==(v||null)){S.form=nuevo();S.form.est=v||null}S.abierto=true;setTimeout(()=>innerWidth<900&&$('[data-a=estado]')?.closest('section').scrollIntoView({block:'start'}))},
 estado(v){S.form.estado=v},consumo(v){S.form.consumo=+v},signo(v){const s=S.form.signos;S.form.signos=s.includes(v)?s.filter(x=>x!==v):[...s,v]},rep(){S.form.repuesto=!S.form.repuesto},
 nest(){S.edit={modo:'est'}},nzona(){S.edit={modo:'zona',pts:[]}},redib(v){S.edit={modo:'zona',pts:[],id:v};scrollTo(0,0)},mover(v){S.edit={modo:'mover',id:v};scrollTo(0,0)},fin(){S.edit=null},deshacer(){S.edit.pts.pop()},
 async cerrar(){const e=S.edit;if(await escribe(()=>e.id?db.doc('zonas/'+e.id).update({pts:e.pts}):db.doc('zonas/'+rid()).set({nombre:'Zona nueva '+(D.zonas.length+1),pts:e.pts}))){S.edit=null;aviso('Zona guardada. Puedes cambiarle el nombre en la lista.')}},
 async umbral(){const m=+$('#u-medio').value,a=+$('#u-alto').value;if(!(m>0&&a>m&&a<=100)){aviso('El umbral alto debe ser mayor que el medio.');return}if(await escribe(()=>db.doc('config/umbrales').set({medio:m,alto:a}))){D.cfg={medio:m,alto:a};aviso('Umbrales guardados.')}},
 genera(){nu.clave=azar()},
 async crear(){if(!/.+@.+/.test(nu.email)||nu.clave.length<10){aviso('Falta un correo válido o una contraseña de 10 caracteres.');return}ocupado=true;render(true);const hecho=await fn({accion:'crear',...nu,email:nu.email.trim()});ocupado=false;if(hecho){aviso('Cuenta creada. Entrega la contraseña antes de salir de esta página.');nu={...nu,email:'',nombre:''};await usuarios()}},
 async activo(v){const p=perfiles.find(x=>x.id===v);if(await escribe(async()=>cambio(ok(await sb.from('perfiles').update({activo:!p.activo}).eq('id',v).select('id')))))await usuarios()},
 async cambiaclave(){const c=$('#c-clave').value;if(c.length<10){aviso('Usa al menos 10 caracteres.');return}const{error:e}=await sb.auth.updateUser({password:c});aviso(e?'No se pudo cambiar. Cierra sesión, vuelve a entrar e intenta de nuevo.':'Contraseña cambiada.')},
 async salir(){if(cola.some(x=>x.uid===perfil.id)){aviso('Hay registros por subir. Súbelos antes de cerrar sesión.');return}ls.set('cache',null);try{await caches.delete('plano')}catch{}await sb.auth.signOut();location.hash='';location.reload()}};
const azar=()=>[...crypto.getRandomValues(new Uint8Array(14))].map(x=>'abcdefghjkmnpqrstuvwxyzACDEFGHJKLMNPQRTUVWXY34679'[x%49]).join('');
async function fn(body){const{data,error:e}=await sb.functions.invoke('usuarios',{body});if(!e)return data;let m='No se pudo completar.';try{m=(await e.context.json()).error||m}catch{}aviso(m);return null}
async function usuarios(){perfiles=ok(await sb.from('perfiles').select('*').order('email'));render()}
const C={bzona:v=>escribe(()=>db.doc('zonas/'+v).delete()),best:v=>escribe(()=>db.doc('estaciones/'+v).delete()),
 anular(v){const r=regs().find(x=>x.id===v);if(!r)return;if(demo){r.anulado=true;return}const q=cola.find(x=>x.id===v);if(q&&!subiendo)cola=cola.filter(x=>x!==q);else cola.push({id:v,uid:perfil.id,anular:true});guardaCola();subir()},
 async reclave(v){nu.clave=azar();if(await fn({accion:'clave',id:v,clave:nu.clave}))aviso('Contraseña cambiada. Cópiala desde el formulario de la derecha.')}};
document.addEventListener('click',async ev=>{const b=ev.target.closest('[data-a]');if(b){const{a,v}=b.dataset;if(a==='guardar')return guardar();if(a==='csv')return csv();
  if(C[a]){if(conf!==a+v)conf=a+v;else{conf=null;await C[a](v)}}else{conf=null;await A[a](v)}render(true);return}
 const e=S.edit,s=ev.target.closest('#svg');if(!e||!s||S.vista!=='configurar')return;const p=new DOMPoint(ev.clientX,ev.clientY).matrixTransform(s.getScreenCTM().inverse()),q={x:Math.round(p.x),y:Math.round(p.y)};
 if(e.modo==='zona')e.pts.push(q);else if(e.busy)return;else{e.busy=true;if(e.modo==='mover'){if(await escribe(()=>db.doc('estaciones/'+e.id).update(q)))S.edit=null}else{const id=rid(),num=String(sig());await escribe(()=>db.doc('estaciones/'+id).set({num,...q}))}e.busy=false}render(true)});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('.zone')){e.preventDefault();A.zona(e.target.dataset.v);render(true)}});
document.addEventListener('input',e=>{const t=e.target;if(t.id==='obs')S.form.obs=t.value;if(t.id==='cuando')S.form.cuando=t.value;if(t.id==='tec')ls.set('tec',t.value);if(t.id.startsWith('nu-'))nu[t.id.slice(3)]=t.value});
document.addEventListener('submit',async e=>{e.preventDefault();if(e.target.id!=='login')return;const b=e.target.querySelector('button');b.disabled=true;const{error:x}=await sb.auth.signInWithPassword({email:$('#l-email').value.trim(),password:$('#l-clave').value});if(x)vLogin(x.status===400?'Correo o contraseña incorrectos.':'No se pudo entrar. Revisa la conexión.');else inicia()});
document.addEventListener('change',async e=>{const t=e.target;
 if(t.id==='fplano'&&t.files[0]){const a=t.files[0],n='plano-'+rid()+(a.type==='image/png'?'.png':'.jpg');if(await escribe(async()=>{ok(await sb.storage.from('plano').upload(n,a,{contentType:a.type}));cambio(ok(await sb.from('config').update({plano:n}).eq('id',1).select('id')))})){aviso('Plano guardado.');await cargar(true)}return}
 if(t.dataset.rol){if(await escribe(async()=>cambio(ok(await sb.from('perfiles').update({rol:t.value||null}).eq('id',t.dataset.rol).select('id')))))aviso('Rol guardado.');usuarios();return}if(t.id==='tz'){S.tz=t.value;S.form=nuevo();S.abierto=false;render(true)}if(t.id==='fz'){S.fz=t.value;render(true)}
 const v=t.value.trim();if(t.dataset.zn&&v)escribe(()=>db.doc('zonas/'+t.dataset.zn).update({nombre:v}));if(t.dataset.en&&v){if(D.ests.some(x=>x.id!==t.dataset.en&&x.num===v)){aviso('Ya existe la estación '+v+'.');t.value=D.ests.find(x=>x.id===t.dataset.en).num;return}escribe(()=>db.doc('estaciones/'+t.dataset.en).update({num:v}))}});

/* inicio */
db={doc(p){const[c,id]=p.split('/'),T=sb.from(c==='config'?'config':c),fin=async q=>{cambio(ok(await q.select('id')));await cargar(true)};
 return{set:d=>fin(c==='config'?T.update(d).eq('id',1):T.insert({id,...d})),update:d=>fin(T.update(d).eq('id',id)),delete:()=>fin(T.delete().eq('id',id))}}};
const guardaCache=()=>ls.set('cache',{perfil,zonas:D.zonas,ests:D.ests,cfg:D.cfg});
async function verPlano(){const n=D.cfg.plano;if(!n||plano&&verPlano.n===n)return;let c=null,b=null;try{c=await caches.open('plano');b=await(await c.match('/'+n))?.blob()}catch{}
 if(!b){const{data}=await sb.storage.from('plano').download(n);b=data;if(b&&c)try{for(const k of await c.keys())await c.delete(k);await c.put('/'+n,new Response(b))}catch{}}
 if(b){if(plano)URL.revokeObjectURL(plano);plano=URL.createObjectURL(b);verPlano.n=n;render()}}
async function cargar(soloBase){const[z,e,c]=await plazo(Promise.all([sb.from('zonas').select('*'),sb.from('estaciones').select('*'),sb.from('config').select('*').eq('id',1).single()]));
 D.zonas=ok(z).filter(x=>x.pts?.length>2);D.ests=ok(e);D.cfg=ok(c);
 if(!soloBase){const desde=ultimo;let de=0,f;do{let q=sb.from('registros').select('*').order('cambiado').order('id').range(de,de+999);if(desde)q=q.gte('cambiado',desde);f=ok(await plazo(q));for(const r of f){D.regs.set(r.id,{...r,t:Date.parse(r.t)});if(r.cambiado>ultimo)ultimo=r.cambiado}de+=1000}while(f.length===1000)}
 guardaCache();verPlano()}
async function refresca(){if(!perfil?.rol||document.hidden)return;try{await cargar();const vuelve=sinRed;sinRed=false;if(/actualizar/.test(error))error='';if(vuelve&&puedeEditar)usuarios();render()}catch{if(!sinRed&&!error){error='No se pudo actualizar. Puede haber cambios que no ves.';render()}}subir()}
setInterval(refresca,60000);addEventListener('online',()=>perfil?.rol?refresca():inicia());document.addEventListener('visibilitychange',()=>!document.hidden&&refresca());
const permisos=()=>{puedeEscribir=/admin|tecnico/.test(perfil.rol);puedeEditar=perfil.rol==='admin'};
async function inicia(){const h=location.hash.slice(1);if(VISTAS[h])S.vista=h;const cache=ls.get('cache',null);
 const desconectado=()=>{if(cache?.perfil?.rol==='cliente'){$('#main').innerHTML='<h1>Sin conexión</h1><p>El mapa se mostrará cuando vuelva la señal.</p>';return}if(!cache?.perfil?.rol)return vLogin('Sin conexión. Necesitas señal para entrar la primera vez.');perfil=cache.perfil;D.zonas=cache.zonas;D.ests=cache.ests;D.cfg=cache.cfg;sinRed=listo=true;permisos();render();verPlano()};
 if(!navigator.onLine)return desconectado();
 try{const{data:{session},error:e}=await plazo(sb.auth.getSession());if(!session)return e&&e.name==='AuthRetryableFetchError'?desconectado():vLogin();
  perfil=ok(await plazo(sb.from('perfiles').select('*').eq('id',session.user.id).maybeSingle()));
  if(!perfil?.rol||!perfil.activo){ls.set('cache',null);perfil=null;$('#main').innerHTML='<div class="caja"><h1>Tu cuenta aún no tiene acceso</h1><p>Pide al administrador que te asigne un rol.</p><button id="fuera">Cerrar sesión</button></div>';$('#fuera').onclick=async()=>{await sb.auth.signOut();vLogin()};return}
  permisos();await cargar();sinRed=false;listo=true;render(true);if(puedeEditar)usuarios();subir()}
 catch(x){desconectado()}}
inicia();if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js');
}
