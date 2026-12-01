const test=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const Core=require('../assets/data-core.js');

const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.csv':'text/csv'};
function serveRoot(){
  const server=http.createServer((request,response)=>{
    const prefix='/ecu-atlas/';
    if(!request.url.startsWith(prefix)){response.writeHead(404).end();return;}
    const relative=decodeURIComponent(new URL(request.url,'http://127.0.0.1').pathname.slice(prefix.length));
    const file=path.resolve(root,relative||'index.html');
    if(file!==root&&!file.startsWith(root+path.sep)){response.writeHead(400).end();return;}
    fs.readFile(file,(error,body)=>{if(error){response.writeHead(404).end();return;}response.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream','cache-control':'no-store'}).end(body);});
  });
  return new Promise(resolve=>server.listen(0,'127.0.0.1',()=>resolve(server)));
}
function fixture(records){return {format:'ecu-atlas-dataset',schemaVersion:1,records};}
async function waitForModel(page,model){await page.waitForFunction(name=>document.querySelector('#cards')?.textContent.includes(name),model);}
async function importJson(page,name,value){await page.locator('#datasetFile').setInputFiles({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value))});}

test('Chromium validates subpath, local imports, roundtrip, currencies, filters, comparison and untrusted text', {timeout:90000}, async()=>{
  const server=await serveRoot();
  const address=server.address();
  const base=`http://127.0.0.1:${address.port}/ecu-atlas/`;
  const requests=[],httpFailures=[],consoleErrors=[];
  const chromePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
  const launchOptions={headless:true};
  if(fs.existsSync(chromePath)) launchOptions.executablePath=chromePath;
  let browser;
  try{
    browser=await chromium.launch(launchOptions);
    const page=await browser.newPage({viewport:{width:1280,height:900}});
    page.setDefaultTimeout(7000);
    page.on('request',request=>requests.push(request.url()));
    page.on('response',response=>{if(response.status()>=400)httpFailures.push(`${response.status()} ${response.url()}`)});
    page.on('pageerror',error=>consoleErrors.push(error.message));
    page.on('console',message=>{if(message.type()==='error')consoleErrors.push(message.text())});

    await page.goto(base,{waitUntil:'networkidle'});
    assert.equal(await page.locator('#cards .card').count(),16,'synthetic demo loads under /ecu-atlas/');
    await page.locator('#brandSearch').fill('Demo Maker A');
    assert.equal(await page.locator('#cards .card').count(),4,'manufacturer filter matches');
    await page.locator('#brandSearch').fill('');

    const roundTrip=fixture([{
      id:'release-roundtrip-01',brand:'Maker Ω',model:'Model, "A"\nline',status:'synthetic test',
      notes:'General note, "quoted"\nsecond line',confidence:'test-only',source:'local fixture',
      price:{amount:1234.5,currency:'BRL',basis:'synthetic test'},
      specs:{can:true,lin:false,total_inputs:0,notes:'Technical observation λ, "quoted"\nline 2',engine_type:'Bench 漢字'},
      custom:{'field.with.dot':'Unicode Ω, comma, "quote"\nand newline','formula.value':'=SUM(1,1)'}
    }]);
    await importJson(page,'roundtrip.json',roundTrip);
    await waitForModel(page,'Model, "A"');
    assert.equal(await page.locator('#cards .card').count(),1,'valid JSON import replaces data');
    await page.locator('#cards button[data-action="detail"]').click();
    const details=await page.locator('#detailContent').textContent();
    assert.match(details,/General note/);assert.match(details,/Technical observation λ/);
    await page.locator('#detailModal [data-close="detailModal"]').click();
    const downloadWait=page.waitForEvent('download');await page.locator('#exportCsv').click();
    const download=await downloadWait;const csv=fs.readFileSync(await download.path(),'utf8');
    assert.match(csv,/__ecu_atlas_types/);assert.match(csv,/"'=SUM\(1,1\)"/);
    const parsed=Core.parseDataset('browser-roundtrip.csv',csv);
    assert.equal(parsed.ok,true,parsed.errors.join('; '));
    assert.equal(parsed.records[0].id,'release-roundtrip-01');
    assert.equal(parsed.records[0].specs.notes,roundTrip.records[0].specs.notes);
    assert.equal(parsed.records[0].custom['formula.value'],'=SUM(1,1)');
    await page.locator('#datasetFile').setInputFiles({name:'roundtrip.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
    await waitForModel(page,'Model, "A"');
    await page.locator('#cards button[data-action="detail"]').click();
    assert.match(await page.locator('#detailContent').textContent(),/Technical observation λ/);
    await page.locator('#detailModal [data-close="detailModal"]').click();

    const multiCurrency=fixture([
      {id:'brl-profile',brand:'Demo Currency Lab',model:'BRL profile',price:{amount:50,currency:'BRL'},specs:{can:true}},
      {id:'usd-profile',brand:'Demo Currency Lab',model:'USD profile',price:{amount:100,currency:'USD'},specs:{can:false}},
      {id:'unknown-price',brand:'Demo Currency Lab',model:'Unpriced profile',specs:{can:null}}
    ]);
    await importJson(page,'currencies.json',multiCurrency);await waitForModel(page,'BRL profile');
    assert.equal(await page.locator('#budget').isDisabled(),true,'budget waits for an explicit currency');
    assert.match(await page.locator('#currencyNotice').textContent(),/no conversion/i);
    await page.locator('#sort').selectOption('price');
    assert.deepEqual(await page.locator('#cards h3').allTextContents(),['BRL profile','USD profile','Unpriced profile'],'price sort groups currencies and leaves unknown price last');
    await page.locator('#budgetCurrency').selectOption('USD');
    assert.equal(await page.locator('#budget').isDisabled(),false);
    await page.locator('#budget').evaluate(element=>{element.value='100';element.dispatchEvent(new Event('input',{bubbles:true}));element.dispatchEvent(new Event('change',{bubbles:true}));});
    assert.deepEqual((await page.locator('#cards h3').allTextContents()).sort(),['USD profile','Unpriced profile'],'budget excludes other currency without conversion');
    await page.locator('#excludeUnpriced').check();
    assert.deepEqual(await page.locator('#cards h3').allTextContents(),['USD profile'],'optional unpriced exclusion applies');
    await page.locator('#resetFilters').click();
    await page.locator('#cards button[data-action="compare"]').nth(0).click();
    await page.locator('#cards button[data-action="compare"]').nth(1).click();
    await page.locator('#openCompare').click();
    assert.match(await page.locator('#compareContent').textContent(),/not converted/i);
    await page.locator('#compareModal [data-close="compareModal"]').click();

    const malicious=fixture([{id:'html-payload',brand:'<img src=x onerror=alert(1)>',model:'<script>alert(1)</script>',specs:{can:true}}]);
    let dialog=false;page.on('dialog',async popup=>{dialog=true;await popup.dismiss()});
    await importJson(page,'untrusted.json',malicious);await waitForModel(page,'<script>alert(1)</script>');
    assert.equal(await page.locator('#cards img,#cards script,#cards svg').count(),0,'untrusted markup remains text');
    assert.equal(dialog,false,'untrusted JavaScript did not execute');
    await page.locator('#restoreDemo').click();assert.equal(await page.locator('#cards .card').count(),16);

    await page.setViewportSize({width:390,height:844});
    assert.equal(await page.evaluate(()=>document.body.scrollWidth),390,'mobile viewport has no horizontal overflow');
    assert.ok(requests.length>0);assert.ok(requests.every(url=>url.startsWith(base)),`unexpected external request: ${requests.find(url=>!url.startsWith(base))}`);
    assert.deepEqual(httpFailures,[]);assert.deepEqual(consoleErrors,[]);

    const filePage=await browser.newPage();
    const localRequests=[];filePage.on('request',request=>localRequests.push(request.url()));
    await filePage.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'load'});
    assert.equal(await filePage.locator('#cards .card').count(),16,'offline file entrypoint loads');
    assert.ok(localRequests.every(url=>url.startsWith('file:')),'file entrypoint requested no remote resources');
  }finally{
    if(browser)await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
});
