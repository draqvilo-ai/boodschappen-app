const {chromium}=require('playwright-core')
const fs=require('node:fs'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true})
 try{
 const errors=[]
 async function setup(){
  const page=await browser.newPage({viewport:{width:375,height:812}})
  page.setDefaultTimeout(5000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',async r=>{
   const path=new URL(r.request().url()).pathname
   if(path.startsWith('/api/'))return r.fulfill({status:404,body:''})
   const file=path==='/'?'index.html':path.slice(1)
   if(!['index.html','scanner.js','styles.css','app.js','manifest.json'].includes(file))return r.abort()
   return r.fulfill({path:'assets/'+file})
  })
  await page.goto('https://appassets.androidplatform.net/')
  await page.click('#createList')
  await page.waitForSelector('#productName')
  return page
 }
 const a=await setup()
 await a.fill('#productName','Halfvolle melk');await a.fill('#quantity','2');await a.click('.add-btn')
 await a.click('.star')
 await a.evaluate(()=>{cache.set('halfvolle melk',{date:day(),rows:[{shop:'PLUS',cents:159,size:'Per 2000 ml'},{shop:'Jumbo',cents:145,size:'2 L'},{shop:'Albert Heijn',cents:279,size:'2,4 l'}]});render()})
 assert.match(await a.innerText('#bill'),/2,90/)
 await a.selectOption('.compare select','2400 ml')
 assert.match(await a.innerText('#bill'),/5,58/)
 assert.equal(await a.locator('#quick button').count(),1)
 assert.equal(await a.evaluate(()=>typeof ZXing.MultiFormatReader),'function')
 assert(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await a.reload();await a.waitForSelector('.item-name')
 assert.equal(await a.innerText('.item-name'),'Halfvolle melk')
 console.log('Mobile UI and persistence passed')
 const b=await setup()
 for(const p of [a,b])await p.click('#sync summary')
 await a.click('#offer')
 await a.waitForFunction(()=>document.querySelector('#signal').value.includes('offer'))
 await b.fill('#signal',await a.inputValue('#signal'));await b.click('#answer')
 await b.waitForFunction(()=>document.querySelector('#signal').value.includes('answer'))
 await a.fill('#signal',await b.inputValue('#signal'));await a.click('#finish')
 await b.waitForSelector('.item-name',{timeout:15000})
 await b.click('.item input[type=checkbox]')
 await a.waitForSelector('.checked')
 assert.deepEqual(errors,[])
 console.log('Live two-way sync passed')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
