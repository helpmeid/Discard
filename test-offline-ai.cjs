const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
(async()=>{
  const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  try {
    const page=await browser.newPage();
    const remote=[];
    await page.route(/^https?:\/\//,r=>{if(r.request().url()==='http://localhost:8123/')return r.fulfill({contentType:'text/html',body:'<html><body class="db-ready"><div id="chatView"></div></body></html>'});remote.push(r.request().url());return r.abort();});
    page.on('console',m=>console.log('browser:',m.text().slice(0,500)));
    page.on('pageerror',e=>console.log('page error:',e.stack));
    page.on('worker',w=>console.log('worker created:',w.url()));
    await page.goto('http://localhost:8123/');
    await page.evaluate(async()=>{const u=URL.createObjectURL(new Blob(['postMessage("ok")'],{type:'text/javascript'}));try{await new Promise((resolve,reject)=>{const w=new Worker(u,{type:'module'});w.onmessage=e=>{w.terminate();e.data==='ok'?resolve():reject(Error('Unexpected message'));};w.onerror=e=>reject(Error(e.message||'Module worker probe failed'));setTimeout(()=>reject(Error('Worker probe timed out')),5000);});console.log('Module worker probe passed');}finally{URL.revokeObjectURL(u);}});
    await page.addScriptTag({path:'gemini.js'});
    await page.evaluate(()=>{window.openDiscardGemini();document.getElementById('geminiRoot').classList.remove('db-away');});
    const files=fs.readdirSync('discard-ai-offline').filter(f=>f.endsWith('.js')||f.endsWith('.mjs')||f.endsWith('.wasm')||f.endsWith('.onnx')||f.endsWith('.json')).map(f=>path.resolve('discard-ai-offline',f));
    await page.locator('#gaFiles').setInputFiles(files);
    await page.waitForFunction(()=>/pack ready|AI installed|session/i.test(document.querySelector('.ga-status').textContent),{},{timeout:30000});
    await page.locator('#geminiRoot textarea').fill('What is 2 plus 2? Answer briefly.');
    await page.locator('#geminiRoot button[type=submit]').click();
    await page.waitForFunction(()=>{const el=document.querySelector('.ga-status');return el&&(/AI could not finish/.test(el.textContent)||document.querySelector('.ga-model .ga-copy'));},{},{timeout:180000});
    const status=await page.locator('.ga-status').innerText();
    const answer=await page.locator('.ga-model').count()?await page.locator('.ga-model').last().innerText():'';
    console.log({status,answer,remote});
    if(!answer||!answer.replace(/Copy/g,'').trim()||remote.length||/could not finish/.test(status))throw Error('Offline inference failed: '+status);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
