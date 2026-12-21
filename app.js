const $=s=>document.querySelector(s);const STORES=['Lidl','Albert Heijn','Jumbo','Aldi','PLUS'];let token=localStorage.getItem('shoppingListToken')||'';let list=null;let selectedStores=[...STORES];let toastTimer;
function toast(msg){const el=$('#toast');el.textContent=msg;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2600)}
async function api(path,opts={}){if(location.hostname==='appassets.androidplatform.net')return localApi(path,opts);const headers={'Content-Type':'application/json',...(opts.headers||{})};if(token)headers['X-List-Token']=token;const res=await fetch(path,{...opts,headers});const data=await res.json().catch(()=>({}));if(!res.ok)throw new Error(data.error||'Er ging iets mis');return data}
function showWelcome(){ $('#welcome').classList.remove('hidden');$('#listView').classList.add('hidden') }
function showList(){ $('#welcome').classList.add('hidden');$('#listView').classList.remove('hidden') }
async function load(){try{const d=await api('/api/lists/current');list=d.list;selectedStores=list.supermarkets||[...STORES];$('#listTitle').textContent=list.name;$('#recoveryCode').textContent=token;showList();render();}catch(e){if(!list)showWelcome();if(token)toast('Lijst niet geladen. Code bewaard. Probeer opnieuw.')}}
function render(){if(!list)return;const visible=list.items;$('#itemCount').textContent=visible.length;$('#doneCount').textContent=visible.filter(i=>!!i.checked).length;const ul=$('#items');ul.innerHTML='';if(!visible.length){const li=document.createElement('li');li.className='item';li.style.color='#809087';li.textContent='Je lijst is nog leeg. Voeg hierboven je eerste product toe.';ul.append(li)}visible.forEach(item=>{const li=document.createElement('li');li.className='item'+(item.checked?' checked':'');const cb=document.createElement('input');cb.type='checkbox';cb.checked=!!item.checked;cb.setAttribute('aria-label','Afvinken '+item.name);cb.onchange=async()=>{try{await api('/api/items/'+item.id,{method:'PATCH',body:JSON.stringify({checked:cb.checked})});await load()}catch(e){toast(e.message)}};const name=document.createElement('span');name.className='item-name';name.textContent=item.name;const qty=document.createElement('span');qty.className='item-qty';qty.textContent='× '+item.quantity;const del=document.createElement('button');del.className='delete';del.textContent='×';del.setAttribute('aria-label','Verwijder '+item.name);del.onclick=async()=>{try{await api('/api/items/'+item.id,{method:'DELETE'});await load()}catch(e){toast(e.message)}};addComparison(name,item.name);li.append(cb,name,qty,del);ul.append(li)});renderStores()}
function renderStores(){const wrap=$('#storeChoices');wrap.innerHTML='';STORES.forEach(store=>{const label=document.createElement('label');label.className='store-choice';const cb=document.createElement('input');cb.type='checkbox';cb.checked=selectedStores.includes(store);cb.onchange=async()=>{selectedStores=cb.checked?[...selectedStores,store]:selectedStores.filter(x=>x!==store);try{const d=await api('/api/lists/current',{method:'PATCH',body:JSON.stringify({supermarkets:selectedStores})});list=d.list;selectedStores=list.supermarkets;render()}catch(e){toast(e.message)}};const span=document.createElement('span');span.textContent=store;label.append(cb,span);wrap.append(label)})}
$('#createList').onclick=async()=>{try{const d=await api('/api/lists',{method:'POST',body:JSON.stringify({name:$('#newListName').value.trim()||'Mijn boodschappenlijst'})});token=d.token;localStorage.setItem('shoppingListToken',token);list=d.list;selectedStores=[...STORES];await load();toast('Je lijst is aangemaakt')}catch(e){toast(e.message)}};
$('#addForm').onsubmit=async e=>{e.preventDefault();const name=$('#productName').value.trim();if(!name)return;try{await api('/api/items',{method:'POST',body:JSON.stringify({name,quantity:$('#quantity').value.trim()||'1'})});$('#productName').value='';$('#quantity').value='1';await load();$('#productName').focus()}catch(e){toast(e.message)}};
$('#renameBtn').onclick=async()=>{const name=prompt('Nieuwe naam voor je lijst:',list?.name||'Mijn boodschappenlijst');if(name===null)return;try{const d=await api('/api/lists/current',{method:'PATCH',body:JSON.stringify({name})});list=d.list;$('#listTitle').textContent=list.name;toast('Naam aangepast')}catch(e){toast(e.message)}};
$('#clearDone').onclick=async()=>{if(!list||!list.items.some(i=>i.checked))return toast('Er zijn geen afgevinkte producten');if(!confirm('Alle afgevinkte producten verwijderen?'))return;try{for(const i of list.items.filter(i=>i.checked))await api('/api/items/'+i.id,{method:'DELETE'});await load()}catch(e){toast(e.message)}};
$('#copyCode').onclick=async()=>{try{await navigator.clipboard.writeText(token);toast('Herstelcode gekopieerd')}catch(e){prompt('Kopieer deze herstelcode:',token)}};
$('#restoreBtn').onclick=()=>{const value=prompt('Plak de herstelcode van je boodschappenlijst:');if(value&&value.trim()){restore(value.trim())}};
$('#shareBtn').onclick=async()=>{const shareData={title:'Mijn boodschappenlijst',text:'Open mijn boodschappen-app: '+location.origin,url:location.href};try{if(navigator.share)await navigator.share(shareData);else{await navigator.clipboard.writeText(location.href);toast('Link gekopieerd')}}catch(e){if(e.name!=='AbortError')toast('Delen is niet gelukt')}};
if(location.hostname!=='appassets.androidplatform.net'&&'serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));if(token)load();else showWelcome();

async function restore(code){if(location.hostname==='appassets.androidplatform.net'){if(!localStorage.getItem('bk:'+code))return toast('Geen lijst op dit toestel');token=code;localStorage.setItem('shoppingListToken',code);return load()}
 try{
   const r=await fetch('/api/lists/current',{headers:{'X-List-Token':code},cache:'no-store'});
   if(!r.ok||!(await r.json()).list)throw Error();
   localStorage.setItem('shoppingListToken',code);
   token=code;await load()
 }catch{toast('Herstellen mislukt. Vorige code bewaard.')}
}
function addComparison(parent,product){
 const button=document.createElement('button'), result=document.createElement('div');
 button.type='button';button.className='quiet';button.textContent='Vergelijk prijzen';
 result.setAttribute('role','status');
 parent.append(document.createElement('br'),button,result);
 button.onclick=async()=>{
   button.disabled=true;result.textContent='Prijzen ophalen…';
   try{
     const response=await fetch('/api/prices?q='+encodeURIComponent(product),{cache:'no-store'});
     if(!response.ok)throw Error();
     const {html,url}=location.hostname==='appassets.androidplatform.net'?{html:await response.text(),url:'https://boodschappenvergelijk.nl/vergelijk/'+encodeURIComponent(product.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-'))+'/'}:await response.json();
     const doc=new DOMParser().parseFromString(html,'text/html');
     const date=doc.body.textContent.match(/Prijzen van (\d{1,2}) (\w+) (\d{4})/i);
     const months='januari februari maart april mei juni juli augustus september oktober november december'.split(' ');
     const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Amsterdam'}).format(new Date());
     result.replaceChildren();
     const link=document.createElement('a');link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Boodschappenvergelijk';
     result.append(link);
     if(!date||[date[3],String(months.indexOf(date[2].toLowerCase())+1).padStart(2,'0'),date[1].padStart(2,'0')].join('-')!==today){
       result.append(' · Geen prijs van vandaag');return
     }
     let count=0;
     for(const row of doc.querySelectorAll('tr')){
       const [info,price]=row.querySelectorAll('td');
       if(!price)continue;
       const shop=selectedStores.find(s=>info.textContent.trim().toLowerCase().startsWith(s.toLowerCase()));
       const title=info.querySelector('a')?.textContent.trim();
       const amount=price.textContent.trim().match(/^€\s*\d+[,.]\d{2}(?!\d)/);
       if(!shop||!title||!amount||price.querySelector('del,s'))continue;
       const line=document.createElement('p');
       line.textContent=shop+' · '+title+' / '+(info.querySelector('a').nextElementSibling?.textContent.trim()||'')+' · '+amount[0]+' ('+today+')';
       result.append(line);count++;
     }
     if(!count)result.append(' · Geen passende dagprijs');
   }catch{result.textContent='Geen controleerbare prijs beschikbaar.'}
   finally{button.disabled=false}
 }
}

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
 $('#welcome p').textContent='Maak een privÃ©lijst op dit toestel of open een eerder opgeslagen lijst.';
 $('footer').textContent='Lokale opslag Â· Internet nodig voor prijsvergelijking';
 $('#shareBtn').onclick=()=>prompt('Kopieer je boodschappenlijst',list?.items.map(i=>(i.checked?'âœ“ ':'')+i.quantity+' Ã— '+i.name).join('\n')||'');
}
