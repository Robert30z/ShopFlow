// La licencia del mecanico sale en la orden y en el recibo, y no se inventa si no la hay.
const {chromium}=require('playwright');const URL=process.env.SHOPFLOW_URL||'http://localhost:8931/index.html';let p=0,f=0;
const L=(n,o,x)=>{o?p++:f++;console.log((o?'[PASS] ':'[FAIL] ')+n+(x!==undefined&&!o?' '+JSON.stringify(x):''));};
(async()=>{const b=await chromium.launch(),g=await(await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'})).newPage();const errs=[];g.on('pageerror',e=>errs.push(e.message));g.on('dialog',d=>d.accept(d.defaultValue()));
await g.goto(URL);await g.waitForFunction(()=>typeof exportPDF==='function'&&window.jspdf);
const T=await g.evaluate(()=>{
 const txt=[];const P=window.jspdf.jsPDF;const real=nuevoPDF;nuevoPDF=function(){const d=real();const t=d.text.bind(d);d.text=function(s){txt.push(Array.isArray(s)?s.join(' '):String(s));return t.apply(null,arguments);};d.save=function(){return d;};d.output=function(){return new Blob(['x']);};return d;};
 const corre=fn=>{txt.length=0;try{fn();}catch(e){txt.push('ERR '+e.message);}return txt.join(' | ');};
 DB.settings.shopName='Taller X';DB.tecnicos=[];document.getElementById('tec-n').value='Ana Mecanica';document.getElementById('tec-lic').value=' 12345 ';addTecnico();
 document.getElementById('tec-n').value='Luis <b>Sin</b>';addTecnico();
 const mk=(id,t)=>({id,fecha:new Date().toISOString(),cliente:'EJEMPLO',tel:'',vehiculo:{year:'2015',make:'Toyota',model:'Yaris'},queja:'ruido',servicios:[{n:'Frenos',ep:100,qty:1,parts:[]}],estado:'abierta',total:100,tecnico:t,sigData:{},sigTimes:{}});
 DB.ordenes=[mk('RO-1','TEC-1'),mk('RO-2','TEC-2'),mk('RO-3','')];
 const R={lic:DB.tecnicos[0].lic,lista:document.getElementById('tec-list').innerHTML};
 R.wo1=corre(()=>printWorkOrder('RO-1'));R.wo2=corre(()=>printWorkOrder('RO-2'));R.wo3=corre(()=>printWorkOrder('RO-3'));
 RO=DB.ordenes[0];R.rec1=corre(()=>exportPDF());RO=DB.ordenes[2];R.rec3=corre(()=>exportPDF());
 asignarTec('RO-1','TEC-1');DB.tecnicos=DB.tecnicos.filter(t=>t.id!=='TEC-1');R.borrado=corre(()=>printWorkOrder('RO-1'));
 asignarTec('RO-1','TEC-2');R.cambio=corre(()=>printWorkOrder('RO-1'));
 // Codex: la licencia que llega DESPUES no puede salir en un papel viejo
 DB.tecnicos=[{id:'TEC-9',nombre:'Pepe',lic:'',com:0,activo:true}];const v=mk('RO-9','TEC-9');v.estado='pagada';v._cerrada={fp:'x'};DB.ordenes.push(v);DB.tecnicos[0].lic='777';
 R.viejo=corre(()=>printWorkOrder('RO-9'));RO=v;R.viejoRec=corre(()=>exportPDF());R.sinTocar=!v.tecDoc;
 RO=mk('RO-10','TEC-9');upsertRO();R.sellada=(DB.ordenes.find(o=>o.tecDoc&&o.tecDoc.id==='TEC-9')||{}).tecDoc;
 DB.tecnicos.push({id:'TEC-8',nombre:'Rosa',lic:'888',com:0,activo:true});
 const ab=mk('RO-20','TEC-9');ab.estado='pendiente';ab.pagos=[{id:'p',monto:5,ts:'x'}];DB.ordenes.push(ab);RO=JSON.parse(JSON.stringify(ab));upsertRO();R.abono=DB.ordenes.find(o=>o.id==='RO-20').tecDoc;
 const re=mk('RO-21','TEC-9');re._versiones=[{ts:'x'}];re.tecDoc={id:'TEC-9',nombre:'Pepe',lic:'1'};DB.ordenes.push(re);RO=JSON.parse(JSON.stringify(re));RO.tecnico='TEC-8';delete RO.tecDoc;upsertRO();R.reab=DB.ordenes.find(o=>o.id==='RO-21').tecDoc;
 const vu=mk('RO-22','TEC-9');vu.estado='pendiente';vu.tecDoc={id:'TEC-9',nombre:'Pepe',lic:'123'};DB.ordenes.push(vu);RO=JSON.parse(JSON.stringify(vu));delete RO.tecDoc;upsertRO();R.volvio=DB.ordenes.find(o=>o.id==='RO-22').tecDoc;
 const s1=mk('RO-23','TEC-8'),s2=mk('RO-23','TEC-9');s1._cerrada=s2._cerrada={fp:'x'};s1.tecDoc=s2.tecDoc={id:'TEC-9',nombre:'Pepe',lic:'1'};R.viejoCambia=unirAppendOnly(s1,s2).tecnico;
 const sf=mk('RO-24','TEC-9');sf.estado='pagado';DB.ordenes.push(sf);sellarFactura(sf);R.sf=sf.tecDoc;
 const a=mk('RO-1','TEC-9'),b2=mk('RO-1','TEC-9');b2.tecDoc={id:'TEC-9',nombre:'Pepe',lic:'777'};R.merge=unirAppendOnly(a,b2).tecDoc;
 const cf=window.confirm;window.confirm=()=>false;asignarTec('RO-9','');R.cerradaIgual=v.tecnico==='TEC-9';window.confirm=cf;return R;});
L('licencia nueva NO sale en orden vieja cerrada',T.viejo.includes('Pepe')&&!T.viejo.includes('777'),T.viejo.slice(0,300));L('ni en su recibo',T.viejoRec.includes('Pepe')&&!T.viejoRec.includes('777'));L('imprimir no modifica la orden',T.sinTocar);
L('al guardar se sella',T.sellada&&T.sellada.lic==='777',T.sellada);L('cerrada con abono: no gana licencia despues',T.abono&&T.abono.lic==='',T.abono);L('reabierta y cambiada: lleva la del mecanico nuevo',T.reab&&T.reab.lic==='888',T.reab);
L('ir a otro y volver no borra el sello',T.volvio&&T.volvio.lic==='123',T.volvio);L('equipo viejo no cambia el mecanico de una sellada',T.viejoCambia==='TEC-9',T.viejoCambia);L('sellar siempre guarda el nombre',T.sf&&T.sf.nombre==='Pepe'&&T.sf.lic==='',T.sf);
L('sincronizar no pierde el sello',T.merge&&T.merge.lic==='777');L('cerrada no cambia sin reabrir',T.cerradaIgual);
L('guarda la licencia sin espacios',T.lic==='12345',T.lic);L('sale en la lista',T.lista.includes('Lic. 12345'));L('el nombre va escapado',!T.lista.includes('<b>Sin</b>'));
L('orden: nombre y licencia',T.wo1.includes('Mecánico: Ana Mecanica · Licencia 12345'),T.wo1.slice(0,400));L('sin licencia: solo el nombre',T.wo2.includes('Mecánico: Luis')&&!/licencia/i.test(T.wo2));
L('sin tecnico: no sale la linea',!T.wo3.includes('Mecánico:')&&!T.wo3.includes('ERR'));L('recibo: nombre y licencia',T.rec1.includes('Trabajo hecho por: Ana Mecanica · Licencia 12345'),T.rec1.slice(0,400));L('recibo sin tecnico igual que antes',!T.rec3.includes('Trabajo hecho por'));
L('borrar al tecnico no borra quien fue',T.borrado.includes('Ana Mecanica · Licencia 12345'));L('cambiar de tecnico cambia el papel',T.cambio.includes('Luis')&&!T.cambio.includes('Ana'));L('sin errores',!errs.length,errs);
await b.close();console.log((f?'ROJO':'TODO VERDE')+' — '+p+' pass / '+f+' fail');process.exit(f?1:0);})().catch(e=>{console.log(e.message);process.exit(2)});
