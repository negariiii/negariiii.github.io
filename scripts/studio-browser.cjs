const assert = require('node:assert/strict');
const { once } = require('node:events');
const { readFile } = require('node:fs/promises');
const { chromium, webkit } = require('@playwright/test');

async function run() {
  const {createPreviewServer}=await import('./serve.mjs');
  const server=createPreviewServer().listen(0,'127.0.0.1');
  await once(server,'listening');
  const baseURL='http://127.0.0.1:'+server.address().port;
  const engine=process.env.PLAYGROUND_BROWSER_ENGINE==='webkit'?webkit:chromium;
  let browser;
  try {
    browser=await engine.launch(process.env.PLAYGROUND_BROWSER_CHANNEL?{channel:process.env.PLAYGROUND_BROWSER_CHANNEL}:{});
    const page=await browser.newPage({baseURL,acceptDownloads:true});
    page.setDefaultTimeout(7500);
    page.on('dialog',(dialog)=>dialog.accept());
    const errors=[];
    page.on('pageerror',(error)=>errors.push(error.message));
    const status=page.locator('#studio-status');
    const text=async (locator,value)=>locator.filter({hasText:value}).waitFor();
    const click=(name)=>page.getByRole('button',{name,exact:true}).click();
    const download=async()=>{
      const [file]=await Promise.all([page.waitForEvent('download'),click('Download file')]);
      return {name:file.suggestedFilename(),data:await readFile(await file.path())};
    };
    await page.goto('/lab.html?lab=studio');
    await page.getByRole('heading',{name:'QA Test Case Studio'}).waitFor();
    await click('Continue');
    await text(status,'Enter a feature name');
    await click('Load cart example');
    await click('Continue');
    await page.getByLabel('Exploratory',{exact:true}).check();
    await page.getByLabel('High-level',{exact:true}).check();
    await page.getByLabel('API',{exact:true}).check();
    await click('Continue');
    await page.getByRole('combobox',{name:'Output language'}).selectOption('fa');
    await click('Continue');
    await page.getByLabel('Integration',{exact:true}).check();
    await page.getByRole('combobox',{name:'Default priority'}).selectOption('critical');
    await click('Continue');
    await click('Generate test cases');
    await text(status,'test cases generated');
    assert.equal(await page.locator('.studio-table').getAttribute('dir'),'rtl');
    assert.equal(await page.locator('#studio-review').getAttribute('lang'),'fa');
    const cases=page.locator('.studio-table tbody tr');
    const count=await cases.count();
    assert.ok(count>=20);
    await page.getByRole('combobox',{name:'Priority filter'}).selectOption('low');
    await text(page.locator('#studio-empty'),'No test cases match');
    await page.getByRole('combobox',{name:'Priority filter'}).selectOption('');
    await page.getByRole('combobox',{name:'Test type filter'}).selectOption('negative');
    assert.ok(await cases.count()<count);
    await page.getByRole('combobox',{name:'Test type filter'}).selectOption('');
    await page.getByRole('searchbox',{name:'Search cases'}).fill('missing-trace-item');
    await text(page.locator('#studio-empty'),'No test cases match');
    await page.getByRole('searchbox',{name:'Search cases'}).clear();

    await page.getByRole('button',{name:/^Open TC-001 /}).click();
    await page.locator('#studio-editor').getByLabel('عنوان',{exact:true}).fill('Edited cart case');
    await click('Save test case');
    await page.getByRole('button',{name:/^Open TC-001 Edited cart case/}).waitFor();
    await page.getByRole('button',{name:'Duplicate TC-001'}).click();
    assert.equal(await cases.count(),count+1);
    const duplicate=await cases.nth(1).getAttribute('data-case-id');
    await page.getByRole('button',{name:'Move '+duplicate+' up'}).click();
    assert.equal(await cases.first().getAttribute('data-case-id'),duplicate);
    await page.getByRole('button',{name:'Move '+duplicate+' down'}).click();
    assert.equal(await cases.first().getAttribute('data-case-id'),'TC-001');
    await page.getByRole('button',{name:new RegExp('^Open '+duplicate+' ')}).click();
    await click('Copy case');
    if (await page.locator('#studio-copy-dialog').isVisible()) {
      assert.match(await page.locator('#studio-copy-dialog textarea').inputValue(),/Edited cart case/);
      await click('Close');
    }
    await click('Delete case');
    assert.equal(await cases.count(),count);
    await click('Add test case');
    const editor=page.locator('#studio-editor');
    await editor.getByLabel('عنوان',{exact:true}).fill('Custom case');
    await editor.getByLabel('هدف',{exact:true}).fill('Confirm a covered outcome');
    await editor.getByLabel('مراحل اجرا',{exact:true}).fill('Open the cart form.\nChoose the sample quantity.');
    await editor.getByLabel('نتایج مورد انتظار',{exact:true}).fill('The documented behavior is shown.');
    await click('Save test case');
    await page.getByRole('button',{name:/^Open TC-\d+ Custom case/}).waitFor();

    await page.getByRole('checkbox',{name:'Select TC-002',exact:true}).check();
    await click('Regenerate selected');
    await text(status,'1 selected cases updated');
    assert.match(await cases.first().textContent(),/Edited cart case/);
    await page.getByRole('checkbox',{name:'Select TC-001',exact:true}).check();
    await page.getByRole('combobox',{name:'Export scope'}).selectOption('selected');
    await page.getByRole('combobox',{name:'File format'}).selectOption('json');
    let file=await download();
    const selected=JSON.parse(file.data.toString('utf8'));
    assert.deepEqual(selected.cases.map((row)=>row.id),['TC-001','TC-002']);
    await page.getByRole('combobox',{name:'File format'}).selectOption('xlsx');
    file=await download();
    assert.deepEqual([...file.data.subarray(0,2)],[80,75]);
    await page.getByRole('combobox',{name:'File format'}).selectOption('csv');
    assert.match((await download()).data.toString('utf8'),/Edited cart case/);
    await page.getByRole('combobox',{name:'File format'}).selectOption('md');
    assert.match((await download()).data.toString('utf8'),/TC-001 Edited cart case/);
    await page.getByText('Preview and edit Gherkin',{exact:true}).click();
    await page.getByLabel('Use Scenario Outline and Examples').check();
    const preview=page.getByLabel('Gherkin source');
    const original=await preview.inputValue();
    assert.match(original,/# language: fa/);
    await preview.fill('# invalid');
    await click('Validate syntax');
    await text(status,'needs a Feature');
    await preview.fill(original+'\n# Edited in the browser');
    await click('Validate syntax');
    await text(status,'syntax validated');
    await page.getByRole('combobox',{name:'File format'}).selectOption('feature');
    assert.match((await download()).data.toString('utf8'),/Edited in the browser/);
    await page.getByRole('combobox',{name:'Export scope'}).selectOption('all');
    assert.doesNotMatch(await preview.inputValue(),/Edited in the browser/);
    await click('Save in this browser');
    await text(status,'Saved to this browser');
    await page.reload();
    await click('Restore saved project');
    await text(status,'Saved project restored');
    await page.getByRole('button',{name:/^Open TC-001 Edited cart case/}).waitFor();
    assert.equal(await cases.count(),count+1);

    await page.setViewportSize({width:320,height:780});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await click('Edit requirements');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await click('Reset workspace');
    assert.equal(await page.getByRole('textbox',{name:'Feature name'}).inputValue(),'');
    await click('Restore saved project');
    await text(status,'Saved project restored');

    const fixture={cases:[{
      title:'Provider fixture test',objective:'Confirm the documented route',preconditions:'The form is open',data:'Fixed sample dates',
      steps:['Open the documented cart form.','Submit the valid quantity.'],expected:'The cart displays the new quantity.',
      priority:'high',type:'positive',reference:'AC-1',method:'steps',basis:'confirmed'
    }],review:{gaps:[],risks:[],missing:[],assumptions:[],recommendations:[]},provider:'Fixture provider',model:'fixture-model',
      research:{website:'https://example.com/products',findings:[{url:'https://example.com/products',finding:'The product page shows a quantity input.'}]}};
    let requests=0;
    await page.route('**/api/studio-generate',async(route)=>{
      const request=route.request();
      if(request.method()==='GET') return route.fulfill({json:{enabled:true,provider:'Fixture provider',accessCodeRequired:true,websiteResearch:true}});
      const body=request.postDataJSON();
      assert.equal(body.consent,true);
      assert.equal(body.spec.website,'https://example.com/products');
      assert.equal(request.headers()['x-studio-access-code'],'browser-fixture');
      requests++;
      return requests===1?route.fulfill({status:502,json:{error:'Fixture AI provider is unavailable.'}}):route.fulfill({json:fixture});
    });
    await page.setViewportSize({width:1120,height:840});
    await page.reload();
    await click('Load cart example');
    await page.getByLabel('Public website URL (optional)').fill('https://localhost/products');
    await click('5. Review & generate');
    await text(status,'Use a public HTTPS page URL');
    await page.getByLabel('Public website URL (optional)').fill('https://example.com/products');
    await click('5. Review & generate');
    assert.equal(await page.getByRole('combobox',{name:'Generation mode'}).inputValue(),'ai');
    await page.getByLabel('Studio access code').fill('browser-fixture');
    await click('Generate test cases');
    await text(status,'Confirm permission');
    assert.equal(requests,0);
    await page.getByLabel('I allow this Studio server and the configured AI provider to process the requirements I submit.').check();
    await click('Generate test cases');
    await text(status,'Fixture AI provider is unavailable');
    await click('Retry AI request');
    await text(page.locator('#studio-provenance'),'Fixture provider');
    assert.equal(requests,2);
    await page.getByRole('button',{name:/^Open TC-001 Provider fixture test/}).waitFor();
    await text(page.locator('#studio-review'),'The product page shows a quantity input.');
    assert.equal(await page.getByRole('link',{name:'example.com/products'}).getAttribute('href'),'https://example.com/products');
    assert.deepEqual(errors,[]);
    console.log('Studio browser: guided inputs, RTL, operations, selection, all five downloads, editor, save/restore, mobile and AI consent/error/retry.');
  } finally {await browser?.close();await new Promise((resolve)=>server.close(resolve));}
}
run().catch((error)=>{console.error(error);process.exitCode=1;});
