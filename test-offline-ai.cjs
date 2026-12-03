const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
(async()=>{
  const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  try {
    const page=await browser.newPage();
    const remote=[];
    await page.route(/^https?:\/\//,r=>{remote.push(r.request().url());return r.abort();});
    page.on('console',m=>console.log('browser:',m.text().slice(0,500)));
    await page.goto('about:blank');
    await page.setContent('<html><body class="db-ready"><div id="chatView"></div></body></html>');
    await page.addScriptTag({path:'gemini.js'});
    await page.evaluate(()=>{window.openDiscardGemini();document.getElementById('geminiRoot').classList.remove('db-away');});
    const files=fs.readdirSync('discard-ai-offline').filter(f=>f.endsWith('.js')||f.endsWith('.mjs')||f.endsWith('.wasm')||f.endsWith('.onnx')||f.endsWith('.json')).map(f=>path.resolve('discard-ai-offline',f));
    await page.locator('#gaFiles').setInputFiles(files);
    await page.waitForFunction(()=>/pack ready|AI installed|session/i.test(document.querySelector('.ga-status').textContent),{},{timeout:30000});
    await page.locator('#geminiRoot textarea').fill('What is 2 plus 2? Answer briefly.');
    await page.locator('#geminiRoot button[type=submit]').click();
    await page.waitForFunction(()=>{const el=document.querySelector('.ga-status');return el&&(/AI could not finish/.test(el.textContent)||document.querySelector('.ga-model .ga-copy'));},{},{timeout:180000});
    const status=await page.locator('.ga-status').innerText();
    const answer=await page.locator('.ga-model').last().innerText().catch(()=> '');
    console.log({status,answer,remote});
    if(!answer||!answer.replace(/Copy/g,'').trim()||remote.length||/could not finish/.test(status))throw Error('Offline inference failed: '+status);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
