const $=s=>document.querySelector(s);const STORES=['Lidl','Albert Heijn','Jumbo','Aldi','PLUS'];let token=localStorage.getItem('shoppingListToken')||'';let list=null;let selectedStores=[...STORES];let toastTimer;
function toast(msg){const el=$('#toast');el.textContent=msg;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2600)}
async function api(path,opts={}){if(location.hostname==='appassets.androidplatform.net')return localApi(path,opts);const headers={'Content-Type':'application/json',...(opts.headers||{})};if(token)headers['X-List-Token']=token;const res=await fetch(path,{...opts,headers});const data=await res.json().catch(()=>({}));if(!res.ok)throw new Error(data.error||'Er ging iets mis');return data}
function showWelcome(){ $('#welcome').classList.remove('hidden');$('#listView').classList.add('hidden') }
function showList(){ $('#welcome').classList.add('hidden');$('#listView').classList.remove('hidden') }
async function load(){try{const d=await api('/api/lists/current');list=d.list;selectedStores=list.supermarkets||[...STORES];$('#listTitle').textContent=list.name;$('#recoveryCode').textContent=token;showList();render();}catch(e){if(!list)showWelcome();if(token)toast('Lijst niet geladen. Code bewaard. Probeer opnieuw.')}}
function render(){if(!list)return;const visible=list.items;$('#itemCount').textContent=visible.length;$('#doneCount').textContent=visible.filter(i=>!!i.checked).length;const ul=$('#items');ul.innerHTML='';if(!visible.length){const li=document.createElement('li');li.className='item';li.style.color='#809087';li.textContent='Je lijst is nog leeg. Voeg hierboven je eerste product toe.';ul.append(li)}visible.forEach(item=>{const li=document.createElement('li');li.className='item'+(item.checked?' checked':'');const cb=document.createElement('input');cb.type='checkbox';cb.checked=!!item.checked;cb.setAttribute('aria-label','Afvinken '+item.name);cb.onchange=async()=>{try{await api('/api/items/'+item.id,{method:'PATCH',body:JSON.stringify({checked:cb.checked})});await load()}catch(e){toast(e.message)}};const name=document.createElement('span');name.className='item-name';name.textContent=item.name;const qty=document.createElement('span');qty.className='item-qty';qty.textContent='× '+item.quantity;qty.setAttribute('role','button');qty.tabIndex=0;
qty.onclick=async()=>{const n=prompt('Aantal verpakkingen',item.quantity);if(!n)return;if(!quantity(n))return toast('Kies 1 tot 999 verpakkingen');try{await api('/api/items/'+item.id,{method:'PATCH',body:JSON.stringify({quantity:n.trim()})});await load()}catch(e){toast(e.message)}};
const del=document.createElement('button');del.className='delete';del.textContent='×';del.setAttribute('aria-label','Verwijder '+item.name);del.onclick=async()=>{try{await api('/api/items/'+item.id,{method:'DELETE'});await load()}catch(e){toast(e.message)}};li.append(cb,name,qty,del);ul.append(li);addComparison(li,item)});renderStores();totals()}
function renderStores(){const wrap=$('#storeChoices');wrap.innerHTML='';STORES.forEach(store=>{const label=document.createElement('label');label.className='store-choice';const cb=document.createElement('input');cb.type='checkbox';cb.checked=selectedStores.includes(store);cb.onchange=async()=>{selectedStores=cb.checked?[...selectedStores,store]:selectedStores.filter(x=>x!==store);try{const d=await api('/api/lists/current',{method:'PATCH',body:JSON.stringify({supermarkets:selectedStores})});list=d.list;selectedStores=list.supermarkets;render()}catch(e){toast(e.message)}};const span=document.createElement('span');span.textContent=store;label.append(cb,span);wrap.append(label)})}
$('#createList').onclick=async()=>{try{const d=await api('/api/lists',{method:'POST',body:JSON.stringify({name:$('#newListName').value.trim()||'Mijn boodschappenlijst'})});token=d.token;localStorage.setItem('shoppingListToken',token);list=d.list;selectedStores=[...STORES];await load();toast('Je lijst is aangemaakt')}catch(e){toast(e.message)}};
$('#addForm').onsubmit=async e=>{e.preventDefault();const name=$('#productName').value.trim();if(!name)return;try{await api('/api/items',{method:'POST',body:JSON.stringify({name,quantity:$('#quantity').value.trim()||'1'})});$('#productName').value='';$('#quantity').value='1';await load();$('#productName').focus()}catch(e){toast(e.message)}};
$('#renameBtn').onclick=async()=>{const name=prompt('Nieuwe naam voor je lijst:',list?.name||'Mijn boodschappenlijst');if(name===null)return;try{const d=await api('/api/lists/current',{method:'PATCH',body:JSON.stringify({name})});list=d.list;$('#listTitle').textContent=list.name;toast('Naam aangepast')}catch(e){toast(e.message)}};
$('#clearDone').onclick=async()=>{if(!list||!list.items.some(i=>i.checked))return toast('Er zijn geen afgevinkte producten');if(!confirm('Alle afgevinkte producten verwijderen?'))return;try{for(const i of list.items.filter(i=>i.checked))await api('/api/items/'+i.id,{method:'DELETE'});await load()}catch(e){toast(e.message)}};
$('#copyCode').onclick=async()=>{try{await navigator.clipboard.writeText(token);toast('Herstelcode gekopieerd')}catch(e){prompt('Kopieer deze herstelcode:',token)}};
$('#restoreBtn').onclick=()=>{const value=prompt('Plak de herstelcode van je boodschappenlijst:');if(value&&value.trim()){restore(value.trim())}};
$('#shareBtn').onclick=async()=>{const shareData={title:'Mijn boodschappenlijst',text:'Open mijn boodschappen-app: '+location.origin,url:location.href};try{if(navigator.share)await navigator.share(shareData);else{await navigator.clipboard.writeText(location.href);toast('Link gekopieerd')}}catch(e){if(e.name!=='AbortError')toast('Delen is niet gelukt')}};
if(location.hostname!=='appassets.androidplatform.net'&&'serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));

async function restore(code){if(location.hostname==='appassets.androidplatform.net'){if(!localStorage.getItem('bk:'+code))return toast('Geen lijst op dit toestel');token=code;localStorage.setItem('shoppingListToken',code);return load()}
 try{
   const r=await fetch('/api/lists/current',{headers:{'X-List-Token':code},cache:'no-store'});
   if(!r.ok||!(await r.json()).list)throw Error();
   localStorage.setItem('shoppingListToken',code);
   token=code;await load()
 }catch{toast('Herstellen mislukt. Vorige code bewaard.')}
}
const day=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Amsterdam'}).format(new Date())
const money=c=>new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR'}).format(c/100)
const quantity=q=>/^[1-9]\d{0,2}$/.test(String(q).trim())?Number(q):0
const key=i=>i.name.trim().toLowerCase()
const cache=new Map(),pending=new Set()
function parsePrice(text){
 const m=text.trim().match(/^€\s*(\d{1,5})[,.](\d{2})(?!\d)/)
 return m?Number(m[1])*100+Number(m[2]):0
}
function ranked(rows,shops){
 return rows.filter(r=>shops.includes(r.shop)&&r.cents>0).sort((a,b)=>a.cents-b.cents||a.shop.localeCompare(b.shop))
}
function basket(lines,store){
 let count=0,total=0,left=0,groups=new Map()
 for(const {item,offers} of lines){
  const best=offers.find(o=>!store||o.shop===store),q=quantity(item.quantity)
  if(!best||!q)continue
  const cost=best.cents*q
  count++;total+=cost;if(!item.checked)left+=cost
  if(!groups.has(best.shop))groups.set(best.shop,{sum:0,names:[]})
  const g=groups.get(best.shop);g.sum+=cost;g.names.push(q+' × '+item.name)
 }
 return {store,count,total,left,groups,full:count===lines.length&&count>0}
}
function node(tag,text,cls){
 const el=document.createElement(tag);el.textContent=text||'';if(cls)el.className=cls;return el
}
function resultFor(item){
 const rec=cache.get(key(item))
 return rec?.date===day()?rec:null
}
function choices(i){return ranked(resultFor(i)?.rows||[],selectedStores)}
function totals(){
 const lines=list.items.map(item=>({item,offers:choices(item)}))
 const bill=$('#bill'),shops=$('#shops'),mix=basket(lines)
 const complete=selectedStores.map(s=>basket(lines,s)).sort((a,b)=>b.count-a.count||a.total-b.total)
 const missing=lines.length-mix.count
 bill.replaceChildren(node('b',mix.count?money(mix.total):'—'))
 bill.append(!lines.length?'Voeg je eerste product toe':!mix.count?'Nog geen dagprijzen':(mix.full?'Totaal':'Subtotaal')+' · '+mix.count+' van '+lines.length+' regels')
 if(missing)bill.append(node('div',missing+' niet meegerekend'))
 if(mix.count)bill.append(node('div','Nog te halen · '+money(mix.left)))
 shops.replaceChildren(node('h3','Verdeeld over winkels'))
 for(const [name,g] of mix.groups)shops.append(node('p',name+' · '+money(g.sum)+'\n'+g.names.join(', ')))
 shops.append(node('h3','Alles bij één winkel'))
 for(const b of complete)shops.append(node('p',b.store+' · '+(b.count?money(b.total):'—')+(b.full?'':' ('+b.count+'/'+lines.length+' · onvolledig)')))
 const one=complete[0]
 if(one?.full){
  const sameSize=lines.every(l=>{const a=l.offers[0],b=l.offers.find(x=>x.shop===one.store);return a===b||a.size&&a.size===b.size})
  shops.append(node('strong',sameSize?'Verschil met '+one.store+' bij spreiden: '+money(one.total-mix.total):'De inhoud verschilt. Controleer de verpakkingen.'))
 }else shops.append(node('small','Geen volledige winkelprijs beschikbaar.'))
 $('#all').disabled=!lines.length||busy
 $('#all').textContent=busy?'Prijzen ophalen…':'Vergelijk hele lijst'
}
let busy=false
async function getPrice(product){
 if(pending.has(product))return
 pending.add(product)
 const url='https://boodschappenvergelijk.nl/vergelijk/'+product.replace(/[^a-z0-9]+/g,'-')+'/'
 const rec={date:day(),rows:[],url}
 try{
  const response=await fetch('/api/prices?q='+encodeURIComponent(product),{cache:'no-store'})
  if(!response.ok)throw Error()
  const html=location.hostname==='appassets.androidplatform.net'?await response.text():(await response.json()).html
  const doc=new DOMParser().parseFromString(html,'text/html')
  const date=doc.body.textContent.match(/Prijzen van\s+(\d{1,2})\s+(\w+)\s+(\d{4})/i)
  const months='januari februari maart april mei juni juli augustus september oktober november december'.split(' ')
  if(!date||[date[3],String(months.indexOf(date[2].toLowerCase())+1).padStart(2,'0'),date[1].padStart(2,'0')].join('-')!==rec.date)throw Error()
  for(const row of doc.querySelectorAll('tr')){
   const [info,price]=row.querySelectorAll('td')
   if(!price||price.querySelector('del,s'))continue
   const shop=STORES.find(s=>info.textContent.trim().toLowerCase().startsWith(s.toLowerCase()))
   const a=info.querySelector('a'),title=a?.textContent.trim()
   const size=a?.nextElementSibling?.textContent.trim()||''
   const cents=parsePrice(price.textContent)
   const unit=price.textContent.match(/€\s*\d+[,.]\d{2}\s*per\s+[\w.]+/i)?.[0]||''
   if(shop&&title&&cents)rec.rows.push({shop,title,size,cents,unit})
  }
 }catch{rec.error=true}
 finally{pending.delete(product);cache.set(product,rec);render()}
}
function addComparison(li,item){
 const pane=node('div','','compare'),rec=resultFor(item),offers=choices(item),q=quantity(item.quantity)
 li.append(pane)
 function card(o,first){
  const c=node('article','',first?'best':'')
  c.append(node('b',o.shop+' · '+money(o.cents)),node('span',o.title+' · '+o.size),node('small',o.unit))
  if(first)c.append(node('strong',q?q+' × '+money(o.cents)+' = '+money(q*o.cents):'Tik op het aantal om het aan te passen'))
  return c
 }
 if(offers.length){
  pane.append(card(offers[0],true))
  if(offers.length>1){
   const details=node('details');details.append(node('summary','Andere prijzen ('+(offers.length-1)+')'))
   offers.slice(1).forEach(o=>details.append(card(o,false)));pane.append(details)
  }
 }else if(rec)pane.append(node('div',rec.error?'Geen betrouwbare prijs van vandaag':'Geen prijs bij gekozen winkels'))
 const button=node('button',pending.has(key(item))?'Even geduld…':rec?'Vernieuw':'Vergelijk prijzen','quiet')
 button.disabled=pending.has(key(item))||busy
 button.onclick=()=>{button.disabled=true;button.textContent='Even geduld…';getPrice(key(item))}
 pane.append(button)
 if(rec){const link=node('a',rec.error?'Bron':'Bron · '+rec.date);link.href=rec.url;link.target='_blank';link.rel='noopener noreferrer';pane.append(link)}
}
$('#all').onclick=async()=>{
 if(busy)return
 busy=true
 const items=[...new Set(list.items.map(key))]
 cache.clear();render()
 try{for(const product of items)await getPrice(product)}
 finally{busy=false;render()}
}
let currentDay=day()
setInterval(()=>{if(day()!==currentDay){currentDay=day();cache.clear();if(list)render()}},30000)
$('#importList').onclick=async()=>{
 const rows=$('#pasteList').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)
 if(!rows.length||rows.length>100)return toast('Plak 1 tot 100 regels')
 const parsed=rows.map(row=>row.match(/^(✓\s*)?(?:(\d+)\s*[×x]\s*)?(.+)$/))
 if(parsed.some(m=>!m||!quantity(m[2]||1)||m[3].length>180))return toast('Controleer de regels en aantallen')
 $('#importList').disabled=true
 try{
  for(const [,done,n,name] of parsed){
   await api('/api/items',{method:'POST',body:JSON.stringify({name,quantity:n||'1',checked:!!done})})
   rows.shift();$('#pasteList').value=rows.join('\n')
  }
 }catch{toast('Import onderbroken. Resterende regels staan klaar.')}
 finally{$('#importList').disabled=false;await load()}
}
for(const name of ['Halfvolle melk','Eieren','Roomboter','Kipfilet','Jonge kaas','Koffiebonen','Volkorenbrood','Bananen','Havermout','Magere kwark'])$('#suggestions').append(node('option',name))

function localApi(path,opts){
 const body=JSON.parse(opts.body||'{}');
 const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
 const key=path==='/api/lists'?id():token;
 let data=path==='/api/lists'?{name:body.name,supermarkets:[...STORES],items:[]}:JSON.parse(localStorage.getItem('bk:'+key));
 if(!data)throw Error('Lijst ontbreekt');
 if(path==='/api/lists/current'&&opts.method==='PATCH')Object.assign(data,body);
 if(path==='/api/items')data.items.push({...body,id:id(),checked:false});
 if(path.startsWith('/api/items/')){
   const itemId=path.split('/').pop();
   if(opts.method==='DELETE')data.items=data.items.filter(i=>i.id!==itemId);
   else Object.assign(data.items.find(i=>i.id===itemId),body);
 }
 if(opts.method)localStorage.setItem('bk:'+key,JSON.stringify(data));
 return {token:key,list:data}
}
const recovery=document.querySelector('.recovery');
const extra=$('#restoreBtn').cloneNode(true);extra.id='openSaved';extra.onclick=$('#restoreBtn').onclick;$('#welcome').append(extra);
if(location.hostname==='appassets.androidplatform.net'){
 recovery.querySelector('h2').textContent='Lijst op dit toestel';
 recovery.querySelector('p').textContent='Met deze code open je deze lijst opnieuw op dit toestel. Verwijderen van de app wist de lijsten.';
 $('#welcome p').textContent='Maak een privélijst op dit toestel of open een eerder opgeslagen lijst.';
 $('footer').textContent='Lokale opslag · Internet nodig voor prijsvergelijking';
 $('#shareBtn').onclick=()=>prompt('Kopieer je boodschappenlijst',list?.items.map(i=>(i.checked?'✓ ':'')+i.quantity+' × '+i.name).join('\n')||'');
}

if(token)load();else showWelcome();