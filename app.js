const $=s=>document.querySelector(s);const STORES=['Lidl','Albert Heijn','Jumbo','Aldi','PLUS'];let token=localStorage.getItem('shoppingListToken')||'';let list=null;let selectedStores=[...STORES];let toastTimer;
function toast(msg){const el=$('#toast');el.textContent=msg;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2600)}
async function api(path,opts={}){if(location.hostname==='appassets.androidplatform.net'){
 if(opts.method&&channel?.readyState==='open'&&!host)return sendEdit(path,opts)
 const res=localApi(path,opts)
 if(opts.method&&host)setTimeout(()=>{if(host)sendState()},20)
 return res
}const headers={'Content-Type':'application/json',...(opts.headers||{})};if(token)headers['X-List-Token']=token;const res=await fetch(path,{...opts,headers});const data=await res.json().catch(()=>({}));if(!res.ok)throw new Error(data.error||'Er ging iets mis');return data}
function showWelcome(){ $('#welcome').classList.remove('hidden');$('#listView').classList.add('hidden') }
function showList(){ $('#welcome').classList.add('hidden');$('#listView').classList.remove('hidden') }
async function load(){try{const d=await api('/api/lists/current');list=d.list;selectedStores=list.supermarkets||[...STORES];$('#listTitle').textContent=list.name;$('#recoveryCode').textContent=token;showList();render();}catch(e){if(!list)showWelcome();if(token)toast('Lijst niet geladen. Code bewaard. Probeer opnieuw.')}}
function render(){if(!list)return;const visible=list.items;$('#itemCount').textContent=visible.length;$('#doneCount').textContent=visible.filter(i=>!!i.checked).length;const ul=$('#items');ul.innerHTML='';if(!visible.length){const li=document.createElement('li');li.className='item';li.style.color='#809087';li.textContent='Je lijst is nog leeg. Voeg hierboven je eerste product toe.';ul.append(li)}visible.forEach(item=>{const li=document.createElement('li');li.className='item'+(item.checked?' checked':'');const cb=document.createElement('input');cb.type='checkbox';cb.checked=!!item.checked;cb.setAttribute('aria-label','Afvinken '+item.name);cb.onchange=async()=>{try{await api('/api/items/'+item.id,{method:'PATCH',body:JSON.stringify({checked:cb.checked})});await load()}catch(e){toast(e.message)}};const name=document.createElement('span');name.className='item-name';name.textContent=item.name;const qty=node('div','','stepper item-stepper');const n=quantity(item.quantity)||1;const minus=node('button','−'),plus=node('button','+'),amount=node('span',String(n));minus.type=plus.type='button';minus.setAttribute('aria-label','Minder '+item.name);plus.setAttribute('aria-label','Meer '+item.name);minus.disabled=n<=1;plus.disabled=n>=999;async function changeQuantity(delta){minus.disabled=plus.disabled=true;try{await api('/api/items/'+item.id,{method:'PATCH',body:JSON.stringify({quantity:String(n+delta)})});await load()}catch(e){toast(e.message);minus.disabled=n<=1;plus.disabled=n>=999}}minus.onclick=()=>changeQuantity(-1);plus.onclick=()=>changeQuantity(1);qty.append(minus,amount,plus);
const del=document.createElement('button');del.className='delete';del.textContent='×';del.setAttribute('aria-label','Verwijder '+item.name);del.onclick=async()=>{try{await api('/api/items/'+item.id,{method:'DELETE'});await load()}catch(e){toast(e.message)}};li.append(cb,name,qty,del);attachTools(li,item);ul.append(li);addComparison(li,item)});renderStores();favoriteBar();totals()}
function renderStores(){const wrap=$('#storeChoices');wrap.innerHTML='';STORES.forEach(store=>{const label=document.createElement('label');label.className='store-choice';const cb=document.createElement('input');cb.type='checkbox';cb.checked=selectedStores.includes(store);cb.onchange=async()=>{selectedStores=cb.checked?[...selectedStores,store]:selectedStores.filter(x=>x!==store);try{const d=await api('/api/lists/current',{method:'PATCH',body:JSON.stringify({supermarkets:selectedStores})});list=d.list;selectedStores=list.supermarkets;render()}catch(e){toast(e.message)}};const span=document.createElement('span');span.textContent=store;label.append(cb,span);wrap.append(label)})}
$('#createList').onclick=async()=>{try{const d=await api('/api/lists',{method:'POST',body:JSON.stringify({name:$('#newListName').value.trim()||'Mijn boodschappenlijst'})});token=d.token;localStorage.setItem('shoppingListToken',token);list=d.list;selectedStores=[...STORES];await load();toast('Je lijst is aangemaakt')}catch(e){toast(e.message)}};
$('#addForm').onsubmit=async e=>{e.preventDefault();const name=$('#productName').value.trim();if(!name)return;try{const chosen=selectedSearch?.offer.title===name?selectedSearch:null;const before=new Set(list.items.map(i=>i.id));const added=await api('/api/items',{method:'POST',body:JSON.stringify({name,scan:scanned?.name===name?scanned:null,quantity:$('#quantity').value.trim()||'1'})});if(chosen){const id=added.id||added.list?.items.find(i=>!before.has(i.id)&&i.name===name)?.id;if(id){const p=prefs();p['search:'+id]=chosen;p[id]=sizeKey(chosen.offer.size);savePref(p)}}selectedSearch=null;searchVersion++;scanned=null;$('#found').replaceChildren();$('#ean').value='';$('#matches').replaceChildren();$('#productName').value='';setAddQuantity(1);await load();$('#productName').focus()}catch(e){toast(e.message)}};
$('#renameBtn').onclick=async()=>{const name=prompt('Nieuwe naam voor je lijst:',list?.name||'Mijn boodschappenlijst');if(name===null)return;try{const d=await api('/api/lists/current',{method:'PATCH',body:JSON.stringify({name})});list=d.list;$('#listTitle').textContent=list.name;toast('Naam aangepast')}catch(e){toast(e.message)}};
$('#clearDone').onclick=async()=>{if(!list||!list.items.some(i=>i.checked))return toast('Er zijn geen afgevinkte producten');if(!confirm('Alle afgevinkte producten verwijderen?'))return;try{for(const i of list.items.filter(i=>i.checked))await api('/api/items/'+i.id,{method:'DELETE'});await load()}catch(e){toast(e.message)}};
$('#copyCode').onclick=async()=>{try{await navigator.clipboard.writeText(token);toast('Herstelcode gekopieerd')}catch(e){prompt('Kopieer deze herstelcode:',token)}};
$('#restoreBtn').onclick=()=>{const value=prompt('Plak de herstelcode van je boodschappenlijst:');if(value&&value.trim()){restore(value.trim())}};
$('#shareBtn').onclick=async()=>{const shareData={title:'Mijn boodschappenlijst',text:'Open mijn boodschappen-app: '+location.origin,url:location.href};try{if(navigator.share)await navigator.share(shareData);else{await navigator.clipboard.writeText(location.href);toast('Link gekopieerd')}}catch(e){if(e.name!=='AbortError')toast('Delen is niet gelukt')}};
if(location.hostname!=='appassets.androidplatform.net'&&'serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));

async function restore(code){if(peer)leave();if(location.hostname==='appassets.androidplatform.net'){if(!localStorage.getItem('bk:'+code))return toast('Geen lijst op dit toestel');token=code;localStorage.setItem('shoppingListToken',code);return load()}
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
const key=i=>prefs()['search:'+i.id]?.group||i.name.trim().toLowerCase()
const cache=new Map(),pending=new Set()
function parsePrice(text){
 const m=text.trim().match(/^€\s*(\d{1,5})[,.](\d{2})(?!\d)/)
 return m?Number(m[1])*100+Number(m[2]):0
}
function ranked(rows,shops){
 return rows.filter(r=>shops.includes(r.shop)&&r.cents>0).sort((a,b)=>(a.cost??a.cents)-(b.cost??b.cents)||a.shop.localeCompare(b.shop))
}
function basket(lines,store){
 let count=0,total=0,left=0,groups=new Map()
 for(const {item,offers} of lines){
  const best=offers.find(o=>!store||o.shop===store),q=quantity(item.quantity)
  if(!best||!q)continue
  const cost=best.cost??best.cents*q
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
 const rec=cache.get(key(item))||JSON.parse(localStorage.getItem('today:'+key(item))||'null')
 return rec?.date===day()?rec:null
}
function choices(i){const rows=(resultFor(i)?.rows||[]).filter(o=>selectedStores.includes(o.shop));const chosen=prefs()['search:'+i.id]?.offer;const wanted=prefs()[i.id];const sizes=[...new Set(rows.map(o=>sizeKey(o.size)).filter(Boolean))];const size=wanted||(sizes.length===1?sizes[0]:'');if(!size)return [];return ranked(rows.filter(o=>sizeKey(o.size)===size&&(!chosen||(o.shop===chosen.shop&&o.title===chosen.title))).map(o=>({...o,cost:quote(o,quantity(i.quantity))})).filter(o=>o.cost!==null),selectedStores)}
function totals(){
 const lines=list.items.map(item=>({item,offers:choices(item)}))
 const bill=$('#bill'),shops=$('#shops'),mix=basket(lines)
 const complete=selectedStores.map(s=>basket(lines,s)).sort((a,b)=>b.count-a.count||a.total-b.total)
 const missing=lines.length-mix.count
 const known=lines.map(({item,offers})=>({q:quantity(item.quantity),o:offers[0]})).filter(({q,o})=>q&&o&&Number.isFinite(o.original)&&o.original>0&&o.original*q>=o.cost);
 const saved=known.reduce((sum,{q,o})=>sum+o.original*q-o.cost,0);
 $('#stickyTotalLabel').textContent=missing&&mix.count?'Subtotaal te betalen':'Totaal te betalen';
 $('#stickyPay').textContent=lines.length?(mix.count?money(mix.total):'—'):money(0);
 $('#stickySaving').textContent=known.length?money(saved):lines.length?'—':money(0);
 $('#stickyNormal').textContent=missing?missing+' zonder berekende prijs':known.length===lines.length&&lines.length?'Normaal '+money(mix.total+saved):'';
 $('#stickyCoverage').textContent=lines.length?known.length+' van '+lines.length+' met bekende normale prijs':'Geen producten';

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
  const sameSize=lines.every(l=>{const a=l.offers[0],b=l.offers.find(x=>x.shop===one.store);return a===b||sizeKey(a.size)&&sizeKey(a.size)===sizeKey(b.size)})
  shops.append(node('strong',sameSize?'Verschil met '+one.store+' bij spreiden: '+money(one.total-mix.total):'De inhoud verschilt. Controleer de verpakkingen.'))
 }else shops.append(node('small','Geen volledige winkelprijs beschikbaar.'))
 $('#all').disabled=!lines.length||busy
 $('#all').textContent=busy?'Prijzen ophalen…':'Vergelijk hele lijst'
}
let busy=false
async function getPrice(product){
 if(pending.has(product))return
 pending.add(product)
 const slug=directory.get(product)||product.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
 const url='https://boodschappenvergelijk.nl/vergelijk/'+slug+'/'
 const rec={date:day(),rows:[],url}
 try{
  const response=await fetch('/api/prices?q='+encodeURIComponent(slug),{cache:'no-store'})
  if(!response.ok)throw Error()
  const html=location.hostname==='appassets.androidplatform.net'?await response.text():(await response.json()).html
  const doc=new DOMParser().parseFromString(html,'text/html')
  const date=doc.body.textContent.match(/Prijzen van\s+(\d{1,2})\s+(\w+)\s+(\d{4})/i)
  const months='januari februari maart april mei juni juli augustus september oktober november december'.split(' ')
  if(!date||[date[3],String(months.indexOf(date[2].toLowerCase())+1).padStart(2,'0'),date[1].padStart(2,'0')].join('-')!==rec.date)throw Error()
  for(const row of doc.querySelectorAll('tr')){
   const [info,price]=row.querySelectorAll('td')
   if(!price)continue
   const shop=STORES.find(s=>info.textContent.trim().toLowerCase().startsWith(s.toLowerCase()))
   const a=info.querySelector('a'),title=a?.textContent.trim()
   const size=a?.nextElementSibling?.textContent.trim()||''
   const cents=parsePrice(price.textContent)
   const unit=price.textContent.match(/€\s*\d+[,.]\d{2}\s*per\s+[\w.]+/i)?.[0]||''
   const amounts=price.textContent.match(/€\s*\d+[,.]\d{2}/g)||[]
   const original=amounts.length===3&&unit?parsePrice(amounts[1]):0
   if(shop&&title&&cents)rec.rows.push({shop,title,size,cents,unit,original,link:a.getAttribute('href'),deal:dealLabel(info,price)})
  }
 }catch{rec.error=true}
 finally{pending.delete(product);cache.set(product,rec);try{if(!rec.error)localStorage.setItem('today:'+product,JSON.stringify(rec));else localStorage.removeItem('today:'+product)}catch{}render()}
}
function addComparison(li,item){
 const pane=node('div','','compare'),rec=resultFor(item),offers=choices(item),q=quantity(item.quantity)
 li.append(pane)
 sizeControl(pane,item,rec)
 const chosen=prefs()['search:'+item.id];if(chosen?.offer){const reset=node('button','Vergelijk ook andere merken en winkels','quiet');reset.type='button';reset.onclick=()=>{const p=prefs();p['search:'+item.id]={group:chosen.group};savePref(p);render()};pane.append(reset)}
 if(item.scan)pane.append(node('small','De prijzen zijn alternatieven op naam. Controleer merk en inhoud.'))
 function card(o,first){
  const c=node('article','',first?'best':'')
  c.append(node('b',o.shop+' · '+money(o.cents)),node('span',o.title+' · '+o.size),node('small',o.unit))
  if(o.deal&&o.cost!=null){
   c.classList.add('offer');c.replaceChildren(node('b',o.shop+' · '+o.deal),node('span',o.title+' · '+o.size),node('div','Normaal '+money(o.original)+' per verpakking'),node('strong',q+' verpakkingen · '+money(o.cost)))
  }else if(first)c.append(node('strong',q+' × '+money(o.cents)+' = '+money(o.cost)))
  productImage(o,c)
  return c
 }
 if(offers.length){
  pane.append(card(offers[0],true))
  if(offers.length>1){
   const details=node('details');details.append(node('summary','Alternatieven ('+(offers.length-1)+')'))
   offers.slice(1).forEach(o=>details.append(card(o,false)));pane.append(details)
  }
 }else if(rec)pane.append(node('div',rec.error?'Geen betrouwbare prijs van vandaag':rec.rows.some(o=>selectedStores.includes(o.shop))?'Kies een vergelijkbare inhoud of controleer actievoorwaarden.':'Geen prijs bij gekozen winkels'))
 const specials=ranked(rec?.rows.filter(o=>o.deal&&quote(o,q)===null&&(!prefs()[item.id]||sizeKey(o.size)===prefs()[item.id]))||[],selectedStores)
 for(const o of specials){
  const deal=card(o,false);deal.classList.add('offer')
  deal.prepend(node('strong','ACTIE · '+o.deal));deal.append(node('small','Voorwaarden controleren · buiten totaal'));pane.append(deal)
 }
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
 cache.clear();for(const product of items)localStorage.removeItem('today:'+product);render()
 try{for(const product of items)await getPrice(product)}
 finally{busy=false;render()}
}
let currentDay=day()
setInterval(()=>{if(day()!==currentDay){currentDay=day();cache.clear();if(list)render()}},30000)
$('#importList').onclick=async()=>{
 if(android&&$('#pasteList').value.trim().startsWith('{'))return importCopy($('#pasteList').value.trim())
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
 if(path==='/api/items')data.items.push({...body,id:id(),checked:!!body.checked});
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
 $('#shareBtn').onclick=async()=>{
 const text=list?.items.map(i=>(i.checked?'✓ ':'')+i.quantity+' × '+i.name).join('\n')
 if(!text)return toast('Je lijst is nog leeg')
 try{await navigator.clipboard.writeText(text);toast('Lijst gekopieerd om te delen')}catch{prompt('Kopieer je boodschappenlijst',text)}
 };
}

function sizeKey(text){
 const m=text.toLowerCase().trim().match(/^(?:per\s+)?(\d+(?:[,.]\d+)?)\s*(kg|kilo|gram|g|gr|ml|cl|liter|l|stuks?|st)$/)
 if(!m)return ''
 const u=m[2],n=Number(m[1].replace(',','.'))
 if(!n)return ''
 const mass=['kg','kilo','gram','g','gr'].includes(u)
 const scale=['kg','kilo','liter','l'].includes(u)?1000:u==='cl'?10:1
 return Number((n*scale).toFixed(4))+(mass?' g':u.startsWith('st')?' st':' ml')
}
function validCode(code){
 if(!/^(?:\d{8}|\d{12,14})$/.test(code))return false
 return [...code].reverse().reduce((s,c,i)=>s+Number(c)*(i%2?3:1),0)%10===0
}
function dealLabel(info,price){
 const prefix=info.textContent.split(info.querySelector('a')?.textContent||'@')[0].replace(/^(?:Lidl|Albert Heijn|Aldi|PLUS|Jumbo)/i,'').replace(/Goedkoopst/ig,'').trim()
 if(/gratis|korting|actie|bonus|voordeel|voor\s*€|%|\d\s*\+|2e|tweede/i.test(prefix))return prefix.slice(0,75)
 if(price.querySelector('s,del')||(price.textContent.match(/€/g)||[]).length>2)return 'Controleer actievoorwaarden'
 return ''
}
function prefs(){return JSON.parse(localStorage.getItem('prefs:'+token)||'{}')}
function savePref(p){localStorage.setItem('prefs:'+token,JSON.stringify(p))}
function favoriteBar(){
 const bar=$('#quick');bar.replaceChildren()
 for(const name of prefs().favorites||[]){
  const b=node('button','★ '+name,'chip')
  b.onclick=()=>{$('#productName').value=name;$('#productName').focus()}
  bar.append(b)
 }
}
function attachTools(li,item){
 const p=prefs(),f=p.favorites||[],saved=f.includes(item.name)
 const star=node('button',saved?'★':'☆','star')
 star.setAttribute('aria-label',saved?'Favoriet verwijderen':'Favoriet bewaren')
 star.onclick=()=>{const p=prefs(),f=p.favorites||[];p.favorites=saved?f.filter(x=>x!==item.name):[...f,item.name];savePref(p);render()}
 li.insertBefore(star,li.querySelector('.delete'))
 if(item.scan){
  const detail=node('div','','scanitem')
  displayScan(detail,item.scan);li.append(detail)
 }
}
function sizeControl(pane,item,rec){
 const rows=rec?.rows.filter(r=>selectedStores.includes(r.shop))||[]
 const sizes=[...new Set(rows.map(o=>sizeKey(o.size)).filter(Boolean))]
 const want=prefs()[item.id]
 if(!sizes.length&&!want){if(rows.length)pane.append(node('small','Geen verifieerbare verpakkingsinhoud; buiten totaal.'));return}
 const select=node('select')
 select.setAttribute('aria-label','Inhoud voor '+item.name)
 select.add(new Option(sizes.length===1?'Automatisch · '+sizes[0]:'Kies vergelijkbare inhoud',''))
 if(want&&!sizes.includes(want))sizes.push(want)
 for(const s of sizes)select.add(new Option('Alleen '+s,s))
 select.value=want||''
 select.onchange=()=>{const p=prefs();p[item.id]=select.value;savePref(p);render()}
 pane.append(select)
}
function displayScan(container,product){
 container.replaceChildren()
 if(/^https:\/\/images\.openfoodfacts\.org\/images\/products\/[a-zA-Z0-9._/-]+$/.test(product.image||'')){
  const img=node('img');img.alt=product.name;img.src=product.image;img.onerror=()=>img.remove();container.append(img)
 }
 const t=node('div');t.append(node('b',product.name),node('small',[product.brand,product.size,product.code].filter(Boolean).join(' · ')))
 const source=node('a','Open Food Facts · CC BY-SA');source.href='https://world.openfoodfacts.org/product/'+product.code;source.target='_blank';source.rel='noreferrer';t.append(source);container.append(t)
}
let scanned=null
async function findCode(){
 const code=$('#ean').value.trim(),box=$('#found')
 scanned=null;box.textContent='Product ophalen…'
 if(!validCode(code)){box.textContent='Controleer het nummer onder de barcode.';return}
 try{
  const res=await fetch('/api/barcode?code='+code)
  if(!res.ok)throw Error()
  const data=await res.json(),o=data.product
  if($('#ean').value.trim()!==code)return
  const name=o?.product_name_nl||o?.product_name
  if(!name||!data.status)throw Error()
  scanned={name:name.slice(0,160),brand:o.brands,size:o.quantity,code,image:o.image_front_small_url}
  displayScan(box,scanned);$('#productName').value=scanned.name
  document.querySelector('[data-view=list]').click();$('#productName').blur()
 }catch{box.textContent='Geen product gevonden. Vul de naam zelf in.'}
}
$('#lookup').onclick=findCode
$('#ean').oninput=()=>{scanned=null;$('#found').replaceChildren()}
$('#photo').onchange=async e=>{
 const file=e.target.files[0];if(!file)return
 const box=$('#found')
 try{
  const bitmap=await createImageBitmap(file)
  let code=''
  try{const hits=await new BarcodeDetector({formats:['ean_13','ean_8','upc_a']}).detect(bitmap);code=hits.find(x=>validCode(x.rawValue))?.rawValue}catch{}
  if(!code&&window.ZXing){
   const canvas=node('canvas'),scale=Math.min(1,1800/Math.max(bitmap.width,bitmap.height))
   canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale)
   canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height)
   const source=new ZXing.HTMLCanvasElementLuminanceSource(canvas)
   const bin=new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(source))
   code=new ZXing.MultiFormatReader().decode(bin).getText()
  }
  bitmap.close()
  if(!code||!validCode(code))throw Error()
  $('#ean').value=code;await findCode()
 }catch{box.textContent='Niet leesbaar op dit toestel. Typ het nummer onder de barcode.'}
 finally{e.target.value=''}
}
if(!('BarcodeDetector' in window)&&!window.ZXing)$('#photoLabel').hidden=true
const catalog='Aardappelen|Appels|Appelsap|Avocado|Bananen|Bloem|Bloemkool|Broccoli|Bruine bonen|Boter|Chocolade|Cola|Courgette|Couscous|Eieren|Filet americain|Garnalen|Gehakt|Griekse yoghurt|Halfvolle melk|Ham|Havermout|Hüttenkäse|Jonge kaas|Kaas|Kipdijfilet|Kipfilet|Knoflook|Koffiebonen|Komkommer|Kristalsuiker|Magere kwark|Magere melk|Mayonaise|Mozzarella|Olijfolie|Paprika|Pasta|Pesto|Pindakaas|Rijst|Roomboter|Rundergehakt|Sinaasappels|Sla|Spaghetti|Spinazie|Thee|Tomaten|Tonijn|Uien|Volkorenbrood|Volkoren pasta|Volle melk|Wasmiddel|Water|Wraps|Yoghurt|Zalm|Houdbare melk|Houdbare halfvolle melk|Houdbare volle melk|Lactosevrije melk|Karnemelk|Chocolademelk|Havermelk|Sojamelk|Amandeldrink|Rijstdrink|Slagroom|Kookroom|Crème fraîche|Zure room|Vanillevla|Chocoladevla|Skyr|Volle yoghurt|Magere yoghurt|Volle kwark|Roomkaas|Feta|Belegen kaas|Oude kaas|Geitenkaas|Smeerkaas|Plantaardige margarine|Halvarine|Witbrood|Bruinbrood|Meergranenbrood|Bolletjes|Krentenbollen|Beschuit|Crackers|Rijstwafels|Croissants|Pitabrood|Naanbrood|Muesli|Cruesli|Cornflakes|Ontbijtkoek|Jam|Hagelslag|Chocoladepasta|Honing|Stroop|Peren|Druiven|Aardbeien|Blauwe bessen|Frambozen|Mandarijnen|Citroenen|Limoenen|Mango|Ananas|Kiwi|Watermeloen|Perziken|Nectarines|Pruimen|Wortelen|Winterpeen|Prei|Champignons|Aubergine|Sperziebonen|Snijbonen|Doperwten|Spruitjes|Boerenkool|Andijvie|Witlof|Rode kool|Witte kool|Spitskool|Rode bieten|Zoete aardappelen|Radijs|Selderij|Mais|Cherrytomaten|IJsbergsla|Rucola|Gemengde sla|Verse kruiden|Peterselie|Basilicum|Gember|Rode uien|Bosui|Kipdrumsticks|Kipgehakt|Kippenpoten|Varkenshaas|Speklappen|Saucijzen|Hamburgers|Biefstuk|Riblappen|Shoarma|Kalkoenfilet|Salami|Boterhamworst|Kipfilet vleeswaren|Gerookte zalm|Kabeljauw|Vissticks|Makreel|Haring|Tofu|Tempeh|Vegetarische burgers|Vegetarisch gehakt|Falafel|Linzen|Kikkererwten|Kidneybonen|Witte bonen|Zwarte bonen|Tomatenpuree|Tomatenblokjes|Passata|Pastasaus|Soep|Bouillon|Kokosmelk|Basmati rijst|Zilvervliesrijst|Pandanrijst|Risottorijst|Penne|Macaroni|Fusilli|Lasagne|Noedels|Mihoen|Bulgur|Quinoa|Pizzabodem|Diepvriespizza|Diepvriesfriet|Aardappelkroketten|Ovenfriet|Frikandellen|Kroketten|Bitterballen|Kipnuggets|Diepvriesgroenten|Diepvriesspinazie|Diepvriesfruit|Roomijs|Waterijs|Pannenkoeken|Gyoza|Zonnebloemolie|Frituurolie|Azijn|Balsamico|Mosterd|Ketchup|Curry|Ketjap|Sojasaus|Sambal|Chilisaus|Knoflooksaus|Satésaus|Zout|Peper|Paprikapoeder|Kaneel|Kerrie|Vanillesuiker|Bakpoeder|Zelfrijzend bakmeel|Poedersuiker|Noten|Cashewnoten|Amandelen|Walnoten|Pistachenoten|Rozijnen|Dadels|Chips|Popcorn|Zoute sticks|Koekjes|Stroopwafels|Speculaas|Biscuit|Drop|Winegums|Snoep|Chocoladerepen|Koffiepads|Koffiecups|Filterkoffie|Oploskoffie|Groene thee|Kruidenthee|Sinaasappelsap|Multivruchtensap|Frisdrank|Cola zero|Sinas|IJsthee|Limonade|Bruiswater|Mineraalwater|Sportdrank|Toiletpapier|Keukenpapier|Zakdoekjes|Vaatwastabletten|Afwasmiddel|Allesreiniger|Glasreiniger|Toiletreiniger|Wc-blok|Waspoeder|Vloeibaar wasmiddel|Wascapsules|Wasverzachter|Vuilniszakken|Aluminiumfolie|Bakpapier|Vershoudfolie|Boterhamzakjes|Sponsjes|Handzeep|Douchegel|Shampoo|Conditioner|Tandpasta|Tandenborstel|Deodorant|Scheerschuim|Maandverband|Tampons|Luiers|Babydoekjes|Babyvoeding|Kattenvoer|Kattenbrokjes|Kattenbakvulling|Hondenvoer|Hondenbrokken|Hondensnacks'.split('|')
let searchVersion=0,searchTimer,selectedSearch=null;
function searchOffers(group,host,version){
 const rec=resultFor({name:group});host.replaceChildren();
 if(!rec||rec.error){host.append(node('small',rec?.error?'Geen betrouwbare prijs van vandaag':'Prijzen ophalen…'));return}
 const rows=rec.rows.filter(o=>selectedStores.includes(o.shop)).sort((a,b)=>a.cents-b.cents);
 if(!rows.length){host.append(node('small','Geen prijzen bij gekozen winkels'));return}
 for(const o of rows){
  const button=node('button','','search-offer');button.type='button';
  button.append(node('strong',o.title),node('span',o.shop+' · '+o.size+' · '+money(o.cents)),node('small',[o.unit,o.deal].filter(Boolean).join(' · ')));
  if(o.deal)button.classList.add('search-deal');
  button.onclick=()=>{if(version!==searchVersion)return;selectedSearch={group,offer:o};$('#productName').value=o.title;$('#productName').blur();$('#matches').replaceChildren(node('small','Gekozen: '+o.shop+' · '+money(o.cents)+' · '+o.size));};
  host.append(button)
 }
}
$('#productName').oninput=e=>{
 const q=e.target.value.trim().toLowerCase(),bar=$('#matches'),version=++searchVersion;
 selectedSearch=null;clearTimeout(searchTimer);bar.replaceChildren();
 if(!q||!list)return;
 const names=[...new Set([...(prefs().favorites||[]),...list.items.map(i=>i.name),...catalog])];
 const groups=names.filter(n=>q.split(/\s+/).every(word=>n.toLowerCase().includes(word))).sort((a,b)=>a.length-b.length).slice(0,12);
 if(!groups.length)groups.push(e.target.value.trim());
 const panes=[];
 for(const n of groups){
  const d=node('details','','search-group'),summary=node('summary',n),host=node('div','','search-results');
  d.append(summary,host);bar.append(d);
  const load=async()=>{if(version!==searchVersion||!d.open)return;const group=n.toLowerCase();searchOffers(group,host,version);if(!resultFor({name:group})||resultFor({name:group}).error){await getPrice(group);if(version===searchVersion)searchOffers(group,host,version)}};
  d.ontoggle=()=>{if(d.open)load()};
  panes.push(d)
 }
 searchTimer=setTimeout(()=>{if(version===searchVersion&&panes[0])panes[0].open=true},400);
}

if(location.hostname!=='appassets.androidplatform.net')$('#scanner').hidden=true;
function quote(o,q){
 if(!q)return null
 if(!o.deal)return o.cents*q
 const m=o.deal.trim().match(/^(\d+)\s*\+\s*(\d+)\s*gratis[.!]?$/i)
 if(!m||!o.original||!Number(m[1])||!Number(m[2]))return null
 const group=+m[1]+Number(m[2])
 if(Math.abs(o.cents*group-o.original*m[1])>group/2)return null
 return (Math.floor(q/group)*Number(m[1])+q%group)*o.original
}
const android=location.hostname==='appassets.androidplatform.net'
const directory=new Map()
function loadCatalog(rows){
 for(const [name,slug] of rows){
  if(typeof name==='string'&&/^[a-z0-9-]{2,100}$/.test(slug))directory.set(name.toLowerCase(),slug)
 }
 catalog.splice(0,catalog.length,...new Set([...catalog,...rows.map(row=>row[0])]))
 $('#catalogStatus').textContent=directory.size+' productgroepen van Boodschappenvergelijk'
}
async function refreshCatalog(){
 const status=$('#catalogStatus')
 try{
  status.textContent='Productgroepen laden…'
  const response=await fetch('/api/catalog')
  if(!response.ok)throw Error()
  const doc=new DOMParser().parseFromString(await response.text(),'text/html'),rows=[]
  for(const a of doc.querySelectorAll('li a[href]')){
   const hit=a.getAttribute('href').match(/^(?:https:\/\/boodschappenvergelijk\.nl)?\/vergelijk\/([a-z0-9-]+)\/?$/)
   if(hit&&a.textContent.trim())rows.push([a.textContent.trim(),hit[1]])
  }
  if(rows.length<50)throw Error()
  loadCatalog(rows);localStorage.setItem('directory4',JSON.stringify({date:day(),rows}))
 }catch{status.textContent=directory.size?'Opgeslagen productgroepen · prijzen apart ophalen':'Basissuggesties · catalogus niet bereikbaar'}
}
if(android){
 const saved=JSON.parse(localStorage.getItem('directory4')||'null')
 if(saved)loadCatalog(saved.rows)
 if(saved?.date!==day())refreshCatalog()
}
let cameraStream,launch=0
function stopCamera(){
 launch++;cameraStream?.getTracks().forEach(t=>t.stop());cameraStream=null
 $('#lens').srcObject=null;$('#lens').hidden=true;$('#live').textContent='Camera starten'
}
$('#live').onclick=async()=>{
 if(cameraStream)return stopCamera()
 const v=$('#lens'),id=++launch
 try{
  const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false})
  if(id!==launch){stream.getTracks().forEach(t=>t.stop());return}
  cameraStream=stream;v.srcObject=stream;v.hidden=false;await v.play()
  $('#live').textContent='Camera stoppen'
  const canvas=document.createElement('canvas'),reader=new ZXing.MultiFormatReader()
  function tick(){
   if(id!==launch)return
   try{
    canvas.width=Math.min(1100,v.videoWidth);canvas.height=Math.round(canvas.width*v.videoHeight/v.videoWidth)
    canvas.getContext('2d').drawImage(v,0,0,canvas.width,canvas.height)
    const code=reader.decode(new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(new ZXing.HTMLCanvasElementLuminanceSource(canvas)))).getText()
    if(validCode(code)){stopCamera();$('#ean').value=code;findCode();return}
   }catch{}
   setTimeout(tick,320)
  }
  tick()
 }catch{stopCamera();toast('Camera niet beschikbaar. Kies een foto of typ de code.')}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopCamera()})
$('#scanner').ontoggle=()=>{if(!$('#scanner').open)stopCamera()}
const imageCache=new Map()
function productImage(o,card){
 if(!android||!o.link)return
 const b=node('button','Bekijk productfoto','quiet')
 b.onclick=async()=>{
  b.disabled=true;b.textContent='Foto ophalen…'
  try{
   if(!imageCache.has(o.link)){
    const r=await fetch('/api/picture?url='+encodeURIComponent(o.link))
    if(!r.ok)throw Error()
    const blob=await r.blob()
    if(!blob.type.startsWith('image/')||blob.size>2500000)throw Error()
    imageCache.set(o.link,URL.createObjectURL(blob))
   }
   const img=node('img');img.className='pack';img.alt=o.title;img.src=imageCache.get(o.link)
   img.onerror=()=>img.replaceWith(node('small','Geen productfoto beschikbaar'))
   b.replaceWith(img)
  }catch{b.textContent='Geen productfoto beschikbaar'}
 }
 card.append(b)
}
function exportData(){
 return {name:list.name,items:list.items.map(({name,quantity,checked,id})=>({name,quantity,checked:!!checked,id})),supermarkets:selectedStores}
}
function safeList(data){
 if(!Array.isArray(data?.items)||data.items.length>500||!Array.isArray(data.supermarkets))throw Error()
 const ids=new Set()
 const items=data.items.map(i=>{
  if(!/^[a-f0-9]{32}$/.test(i.id)||ids.has(i.id)||typeof i.name!=='string'||!i.name.trim()||i.name.length>180||!quantity(i.quantity))throw Error()
  ids.add(i.id);return {id:i.id,name:i.name,quantity:String(i.quantity),checked:!!i.checked}
 })
 return {items,name:String(data.name||'Samen').slice(0,100),supermarkets:STORES.filter(s=>data.supermarkets.includes(s))}
}
$('#backup').onclick=async()=>{
 const text=JSON.stringify({v:4,list:exportData(),favorites:prefs().favorites||[],sizes:list.items.map(i=>prefs()[i.id]||'')})
 $('#pasteList').value=text
 try{await navigator.clipboard.writeText(text);toast('Kopie op klembord. Bewaar deze privé.')}catch{toast('Selecteer en kopieer de tekst hieronder.')}
}
async function importCopy(text){
 try{
  const data=JSON.parse(text),incoming=safeList(data.list)
  if(data.v!==4||!Array.isArray(data.favorites)||!Array.isArray(data.sizes))throw Error()
  const newList=localApi('/api/lists',{method:'POST',body:JSON.stringify({name:incoming.name})})
  const p={favorites:data.favorites.filter(x=>typeof x==='string').slice(0,500)}
  incoming.items.forEach((i,n)=>{if(typeof data.sizes[n]==='string')p[i.id]=data.sizes[n]})
  localStorage.setItem('bk:'+newList.token,JSON.stringify(incoming))
  localStorage.setItem('prefs:'+newList.token,JSON.stringify(p))
  $('#pasteList').value='';await restore(newList.token);toast('Kopie als aparte lijst geopend')
 }catch{toast('Ongeldige kopie. Je lijst is behouden.')}
}

let peer,channel,host=false,waiting=new Map()
const syncMsg=message=>$('#syncStatus').textContent=message
function leave(){
 if(channel){channel.onclose=null;channel.close()}
 if(peer)peer.close()
 peer=channel=null
 for(const x of waiting.values())x.reject(Error('Verbinding verbroken'))
 waiting.clear();$('#signal').value='';syncMsg('Niet verbonden')
}
function sendEdit(path,opts){
 return new Promise((resolve,reject)=>{
  const id=crypto.randomUUID()
  waiting.set(id,{resolve,reject})
  setTimeout(()=>{if(waiting.delete(id))reject(Error('Geen bevestiging ontvangen'))},9000)
  channel.send(JSON.stringify({id,path,method:opts.method,body:JSON.parse(opts.body||'{}')}))
 })
}
function sendState(reply){
 if(channel?.readyState==='open'&&host)channel.send(JSON.stringify({reply,data:exportData()}))
}
function bindChannel(c){
 channel=c
 let guestKey
 c.onopen=()=>{
  syncMsg(host?'Verbonden · je deelt deze lijst':'Verbonden · gedeelde kopie')
  $('#signal').value=''
  if(host)sendState()
 }
 c.onclose=()=>{if(channel===c)leave()}
 c.onmessage=async e=>{
  try{
   if(typeof e.data!=='string'||e.data.length>240000)throw Error()
   const msg=JSON.parse(e.data)
   if(!host){
    const data=safeList(msg.data)
    if(!guestKey){
     guestKey=localApi('/api/lists',{method:'POST',body:'{}'}).token
     token=guestKey;localStorage.setItem('shoppingListToken',token)
    }
    localStorage.setItem('bk:'+guestKey,JSON.stringify(data))
    await load()
    if(waiting.has(msg.reply)){waiting.get(msg.reply).resolve({list:data});waiting.delete(msg.reply)}
    return
   }
   const {path,method,body,id}=msg
   const clean={}
   if(path==='/api/items'&&method==='POST'){
    if(typeof body.name!=='string'||!body.name.trim()||body.name.length>180||!quantity(body.quantity))throw Error()
    clean.name=body.name;clean.quantity=String(body.quantity);clean.checked=!!body.checked
   }else if(/^\/api\/items\/[0-9a-f]{32}$/.test(path)&&['DELETE','PATCH'].includes(method)){
    if(typeof body.checked==='boolean')clean.checked=body.checked
    if(quantity(body.quantity))clean.quantity=String(body.quantity)
   }else if(path==='/api/lists/current'&&method==='PATCH'){
    if(typeof body.name==='string')clean.name=body.name.slice(0,100)
    if(Array.isArray(body.supermarkets))clean.supermarkets=STORES.filter(s=>body.supermarkets.includes(s))
   }else throw Error()
   localApi(path,{method,body:JSON.stringify(clean)})
   await load();sendState(id)
  }catch{leave();syncMsg('Verbinding gestopt. Controleer de lijst.')}
 }
}
async function signal(mode){
 try{
  const area=$('#signal')
  const description=mode==='offer'?null:JSON.parse(area.value.trim())
  if(mode==='finish'){
   if(!host||description.type!=='answer')throw Error()
   await peer.setRemoteDescription(description);syncMsg('Verbinding maken…');return
  }
  leave();host=mode==='offer'
  peer=new RTCPeerConnection({iceServers:[]})
  if(host)bindChannel(peer.createDataChannel('lijst'))
  else{
   if(description.type!=='offer')throw Error()
   peer.ondatachannel=e=>bindChannel(e.channel)
   await peer.setRemoteDescription(description)
  }
  await peer.setLocalDescription(host?await peer.createOffer():await peer.createAnswer())
  if(peer.iceGatheringState!=='complete')await new Promise(r=>{peer.onicegatheringstatechange=()=>{if(peer.iceGatheringState==='complete')r()};setTimeout(r,4500)})
  area.value=JSON.stringify(peer.localDescription)
  syncMsg(host?'Stuur de uitnodiging privé en plak hier het antwoord.':'Stuur het antwoord privé terug.')
 }catch{syncMsg('Controleer de verbindingscode en probeer opnieuw.')}
}
for(const mode of ['offer','answer','finish'])$('#'+mode).onclick=()=>signal(mode)
$('#disconnect').onclick=leave
$('#copySignal').onclick=async()=>{try{await navigator.clipboard.writeText($('#signal').value);toast('Code gekopieerd')}catch{$('#signal').select()}}
$('#sync').hidden=!android||!window.RTCPeerConnection
$('#backup').hidden=!android

function setAddQuantity(n){n=Math.min(999,Math.max(1,n));$('#quantity').value=String(n);$('#quantityDisplay').textContent=String(n);$('#addMinus').disabled=n===1;$('#addPlus').disabled=n===999}
$('#addMinus').onclick=()=>{document.activeElement?.blur();setAddQuantity((quantity($('#quantity').value)||1)-1)};
$('#addPlus').onclick=()=>{document.activeElement?.blur();setAddQuantity((quantity($('#quantity').value)||1)+1)};
setAddQuantity(1);
for(const button of document.querySelectorAll('#bottomNav button'))button.onclick=()=>{
 if(button.dataset.view!=='scanner')stopCamera();
 document.activeElement?.blur();
 for(const panel of document.querySelectorAll('.view-panel'))panel.hidden=panel.id!=='view-'+button.dataset.view;
 for(const other of document.querySelectorAll('#bottomNav button')){if(other===button)other.setAttribute('aria-current','page');else other.removeAttribute('aria-current')}
 window.scrollTo(0,0);
};
$('#copyPlain').onclick=async()=>{const text=list?.items.map(i=>i.quantity+' × '+i.name).join('\n');if(!text)return toast('Je lijst is nog leeg');try{await navigator.clipboard.writeText(text);toast('Lijst gekopieerd. Plak deze in een bericht.')}catch{ $('#pasteList').value=text;$('#pasteList').select();toast('Kopieer de geselecteerde tekst.')}};
const folderSites=[['Lidl','https://www.lidl.nl/'],['Albert Heijn','https://www.ah.nl/bonus'],['Jumbo','https://www.jumbo.com/'],['Aldi','https://www.aldi.nl/'],['PLUS','https://www.plus.nl/']];
for(const [name,url] of folderSites){const a=node('a',name+' · Bekijk aanbiedingen en folders');a.href=url;a.rel='noopener noreferrer';$('#folderLinks').append(a)}
if(!android)document.querySelector('[data-view=scanner]').hidden=true;
if(token)load();else showWelcome();