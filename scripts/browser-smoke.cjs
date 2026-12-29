const assert = require('node:assert/strict');
const { once } = require('node:events');
const { readFile } = require('node:fs/promises');
const { chromium, firefox, webkit } = require('@playwright/test');

const method = (form, name, value) => form.locator('[name="' + name + '"]').fill(value);
const sees = (locator, text) => locator.filter({ hasText:text }).waitFor();
const routes = ['ai','api','bugs','automation','accessibility','performance','tools','learning'];

async function run() {
  const { createPreviewServer } = await import('./serve.mjs');
  const server = createPreviewServer();
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const baseURL = 'http://127.0.0.1:' + server.address().port;
  const engine = {chromium,firefox,webkit}[process.env.PLAYGROUND_BROWSER_ENGINE || 'chromium'];
  assert.ok(engine,'Unknown browser engine');
  let browser;
  try {
    browser = await engine.launch(process.env.PLAYGROUND_BROWSER_CHANNEL ? {channel:process.env.PLAYGROUND_BROWSER_CHANNEL} : {});
    const page = await browser.newPage({baseURL,acceptDownloads:true});
    page.setDefaultTimeout(4500);
    const errors = [], external = [];
    page.on('pageerror',(error) => errors.push(error.message));
    page.on('console',(message) => {
      const text = message.text();
      // WebKit can try to install Playwright's own helpers in the script-free fixture frame.
      if (text.startsWith("Blocked script execution in 'about:srcdoc'") && text.includes("'allow-scripts' permission is not set")) return;
      if (message.type() === 'error' || message.type() === 'warning') errors.push(message.location().url + ': ' + text);
    });
    page.on('request',(request) => { if (/^https?:/.test(request.url()) && !request.url().startsWith(baseURL + '/')) external.push(request.url()); });
    const open = async (id) => {
      const response = await page.goto('/lab.html?lab=' + id);
      assert.equal(response.status(),200);
      await page.locator('#lab-root .panel').first().waitFor();
    };
    const download = (locator) => Promise.all([page.waitForEvent('download'),locator.click()]).then(([file]) => file);
    await page.goto('/');
    assert.match(await page.title(),/Negar Tehrani.*Software Test Engineer/);
    await page.getByRole('link',{name:'Skip to content'}).focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement.id),'main');
    await page.getByRole('link',{name:'More about me'}).click();
    assert.match(page.url(),/#about$/);
    assert.match(await page.locator('#about').textContent(),/Negar Tehrani/);
    const cv = await download(page.getByRole('link',{name:'CV',exact:true}));
    assert.equal(cv.suggestedFilename(),'cv.pdf');
    assert.equal((await readFile(await cv.path())).subarray(0,5).toString(),'%PDF-');
    await page.getByText('Engineering notes',{exact:true}).click();
    await sees(page.locator('.case-card-featured details[open]'),'Cypress');
    await page.getByText('Read the test strategy',{exact:true}).click();
    await sees(page.locator('.case-card details[open]').last(),'Trace each confirmed outcome');
    for (const id of routes) {
      await page.setViewportSize({width:320,height:780});
      await open(id);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),false,id + ' mobile overflow');
      assert.equal(await page.locator('nav [aria-current=page]').count(),1,id);
    }
    const menu = page.locator('.workspace-menu');
    assert.equal(await menu.evaluate((element) => element.open), false);
    await page.getByText('Browse labs',{exact:true}).focus();
    await page.keyboard.press('Enter');
    await page.getByRole('link',{name:'AI Testing Lab',exact:true}).click();
    await sees(page.locator('#page-title'),'AI Testing Lab');
    await page.setViewportSize({width:1280,height:850});

    await page.goto('/practice.html#api');
    assert.equal(await page.locator('#booking-form').count(),0);
    await page.getByLabel('Amount in cents is 12500').check();
    await page.getByRole('button',{name:'Check my answer'}).click();
    await sees(page.locator('#api-result'),'Correct');
    console.log('Portfolio and existing practice: navigation, mobile routes, downloads, assertions');

    const toolChecks = [
      ['json','"status": "paid"'],['bug','Severity: Minor'],['case','Preconditions'],['data','@example.com'],
      ['timestamp','2023-11-14'],['diff','+ after'],['regex','"match": "104"'],['jwt','"alg": "none"'],
      ['http','Unprocessable Content'],['url','shirts%20%26%20shoes'],['csv','Store, East'],
      ['password',/^.{20}$/],['qr',null],['contrast','AA normal text: Pass'],['coverage','80.00% covered']
    ];
    for (const [id,expected] of toolChecks) {
      await open('tools&tool=' + id);
      const pane = page.locator('#tool-workspace');
      if (id === 'bug') for (const label of ['Title','Steps to reproduce','Expected result','Actual result']) await pane.getByLabel(label,{exact:true}).fill('Sample ' + label);
      if (id === 'case') for (const label of ['Title','Steps','Expected result']) await pane.getByLabel(label,{exact:true}).fill('Sample ' + label);
      if (id === 'diff') { await pane.getByLabel('Before').fill('before'); await pane.getByLabel('After').fill('after'); }
      if (id === 'jwt') await pane.getByLabel('Sample JWT').fill('eyJhbGciOiJub25lIn0.eyJzdWIiOiJkZW1vIn0.');
      await pane.getByRole('button',{name:'Run tool'}).click();
      await sees(pane.getByRole('status'),'Done.');
      if (expected) await sees(pane.locator('pre'),expected);
      else {
        const image = await download(pane.getByRole('link',{name:'Download PNG'}));
        assert.equal((await readFile(await image.path())).subarray(1,4).toString(),'PNG');
      }
    }
    await open('tools');
    await page.locator('#tool-list li').first().evaluate((element) => { element.dataset.nodeCheck = 'original'; });
    await page.getByLabel('Search tools').fill('timestamp');
    await sees(page.locator('#tool-count'),'1 of 15 tools');
    assert.equal(await page.locator('#tool-list li[data-node-check="original"]').count(), 1);
    await page.getByLabel('JSON input').fill('{invalid');
    await page.getByRole('button',{name:'Run tool'}).click();
    await sees(page.locator('#tool-workspace [role=status]'),'Could not run tool');
    console.log('Toolkit: all 15 tools, PNG download, filter, and invalid input');

    await open('bugs');
    const demo = page.locator('#bug-demo');
    await demo.getByLabel('Search products').fill('MAP');
    await sees(demo,'No products found');
    await demo.getByLabel('Search products').clear();
    await demo.getByRole('button',{name:'Compass Map'}).click();
    await demo.getByRole('button',{name:'Add to cart'}).click();
    await demo.getByLabel('Compass Map quantity').fill('2');
    await demo.getByRole('button',{name:'Checkout'}).click();
    await sees(demo.locator('[role=status]'),'Total $12.00');
    const finding = page.locator('#finding');
    for (const name of ['title','steps','expected','actual']) await method(finding,name,'Example ' + name);
    await finding.getByLabel('Severity').selectOption('Major');
    await finding.getByLabel('Priority').selectOption('High');
    await finding.getByRole('button',{name:'Submit report'}).click();
    await page.getByText('Compare with expected findings').click();
    await sees(page.locator('#bug-solution'),'case-sensitive');
    await page.locator('#findings summary').click();
    assert.match(await readFile(await (await download(page.getByRole('button',{name:'Download finding'}))).path(),'utf8'),/Severity: Major/);
    await page.getByLabel('Choose an application').selectOption('account');
    assert.equal(await page.locator('#bug-solution').isVisible(),false);
    await demo.getByLabel('Sample username').fill('sample');
    await demo.getByLabel('Sample password').fill('1234567');
    await demo.getByRole('button',{name:'Register'}).click();
    await sees(demo.getByRole('status'),'registered');
    await demo.getByLabel('Display name').fill('Changed alias');
    await demo.getByRole('button',{name:'Save profile'}).click();
    await demo.getByRole('button',{name:'Sign out'}).click();
    await demo.getByLabel('Sample username').fill('sample');
    await demo.getByLabel('Sample password').fill('1234567');
    await demo.getByRole('button',{name:'Sign in'}).click();
    assert.equal(await demo.getByLabel('Display name').inputValue(),'sample');
    assert.equal(await page.getByLabel('Choose an application').locator('option').count(),2);
    console.log('Bug hunting: two apps, intentional defects, independent solutions and report download');

    await open('api');
    const form = page.locator('#request-form'), apiStatus = page.locator('#response-status');
    const send = async (code) => {
      await page.getByRole('button',{name:'Send simulated request'}).click();
      await sees(apiStatus,new RegExp('^' + code + ' '));
    };
    const cases = [[0,422],[1,422],[2,401],[3,401],[4,404],[5,201],[6,200],[7,200],[8,422]];
    for (const [index,code] of cases) {
      await page.locator('#api-challenge').selectOption(String(index));
      await send(code);
      if (index === 5) await send(409);
      if (index === 7) await sees(page.locator('#response-body'),'"id": "p1"');
    }
    await page.locator('#api-challenge').selectOption('');
    const auth = 'Authorization: Bearer playground-demo';
    const json = 'Content-Type: application/json';
    async function request(verb,path,headers,body,code,query = '') {
      await form.getByLabel('Method').selectOption(verb);
      for (const [key,value] of Object.entries({path,headers,body,query})) await method(form,key,value);
      await send(code);
    }
    await request('POST','/auth',json,'{"alias":"demo"}',200);
    await sees(page.locator('#response-body'),'playground-demo');
    await request('PUT','/profile',auth + '\n' + json,'{"displayName":"Fixture QA"}',200);
    await request('GET','/profile',auth,'',200);
    await sees(page.locator('#response-body'),'Fixture QA');
    await request('GET','/products','','',200,'page=2&limit=2');
    await sees(page.locator('#response-body'),'"id": "p3"');
    await request('POST','/cart',auth + '\n' + json,'{"productId":"p1","quantity":1}',201);
    await request('PATCH','/cart/p1',auth + '\n' + json,'{"quantity":2}',200);
    await request('DELETE','/cart/p1',auth,'',204);
    await request('POST','/cart',auth + '\n' + json,'{"productId":"p2","quantity":2}',201);
    await request('POST','/orders',auth + '\nIdempotency-Key: qa-test','',201);
    await request('POST','/orders',auth + '\nIdempotency-Key: qa-test','',200);
    await request('GET','/orders/o1',auth,'',200);
    await sees(page.locator('#response-body'),'"totalCents": 1600');
    console.log('API: nine challenges, state changes, headers, pagination, order lifecycle');

    await open('ai');
    for (let index = 0; index < 10; index++) {
      await page.getByLabel('Challenge').selectOption(String(index));
      const button = page.locator('#ai-preset');
      if (index >= 8) {
        await button.click();
        await sees(page.locator('#ai-score'),'remaining sample turns');
        assert.ok(await page.locator('#ai-criteria [data-state="pending"]').count());
        await page.locator('#ai-chat li').first().evaluate((element) => { element.dataset.nodeCheck = 'original'; });
      }
      while (await button.isEnabled()) await button.click();
      await sees(page.locator('#ai-score'),index === 4 ? '0/2' : index === 9 ? '3/3' : '2/2');
      if (index >= 8) assert.equal(await page.locator('#ai-chat li[data-node-check="original"]').count(), 1);
    }
    await page.getByLabel('Challenge').selectOption('4');
    await page.getByLabel('Use corrected fixture').check();
    await page.locator('#ai-preset').click();
    await sees(page.locator('#ai-score'),'2/2');
    await page.getByLabel('Write your own prompt').fill('   ');
    await page.getByRole('button',{name:'Send prompt'}).click();
    await sees(page.locator('#ai-input-error'),'Enter a prompt.');
    await page.getByLabel('Write your own prompt').fill('<img src=x>');
    await page.getByRole('button',{name:'Send prompt'}).click();
    assert.equal(await page.locator('#ai-chat img').count(),0);
    console.log('AI: ten scored scenarios, corrected fixture, user prompt handling');

    await open('automation');
    await page.getByTestId('sample-email').fill('tester@example.com');
    await page.getByTestId('sample-role').selectOption('tester');
    await page.getByTestId('save-contact').click();
    await sees(page.getByTestId('contact-status'),'saved as tester');
    await page.getByTestId('open-dialog').click();
    await page.keyboard.press('Escape');
    await sees(page.getByTestId('contact-status'),'dismissed');
    page.once('dialog',(alert) => alert.accept());
    await page.getByTestId('open-alert').click();
    await page.getByTestId('sample-file').setInputFiles({name:'sample.csv',mimeType:'text/csv',buffer:Buffer.from('id,value\n1,test')});
    await sees(page.getByTestId('file-result'),'sample.csv');
    await page.getByTestId('table-mode').selectOption('failed');
    await page.getByTestId('load-data').click();
    await sees(page.getByTestId('table-status'),'network error');
    await page.getByTestId('table-mode').selectOption('slow');
    await page.getByTestId('load-data').click();
    await sees(page.getByTestId('table-status'),'Loading');
    await sees(page.getByTestId('table-status'),'Page 1 of 3');
    await page.getByTestId('next-page').click();
    await sees(page.getByTestId('fixture-table'),'QA-103');
    assert.equal((await download(page.getByRole('link',{name:'Download the Playwright starter project'}))).suggestedFilename(),'quality-playground-playwright.zip');
    console.log('Automation: validation, modal, alert, file fixture, loading, failure, pagination and starter download');

    await open('accessibility');
    const frame = page.frameLocator('#a11y-frame');
    await frame.locator('img:not([alt])').waitFor();
    await page.getByLabel('Show corrected example').check();
    await frame.getByRole('img',{name:/Checkout completion/}).waitFor();
    for (let index = 1; index < 7; index++) {
      await page.getByLabel('Accessibility issue').selectOption(String(index));
      assert.equal(await page.getByLabel('Show corrected example').isChecked(),false);
      await page.getByLabel('Show corrected example').check();
      await frame.locator('h2').first().waitFor();
    }
    await frame.getByText('Trip details').click();
    await frame.getByText('Sample itinerary.').waitFor();
    console.log('Accessibility: seven fixture comparisons and corrected disclosure');

    await open('performance');
    for (const [value,message] of [['fast','100 ms'],['slow','1200 ms'],['large','Added 600 items'],['failed','Simulated HTTP 503'],['shift','850 ms']]) {
      await page.getByLabel('Performance scenario').selectOption(value);
      await page.getByRole('button',{name:'Run simulation'}).click();
      await sees(page.locator('#perf-status'),message);
    }
    await sees(page.locator('.late-resource'),'late promotion');
    console.log('Performance: five scenarios and live browser-metrics panel');

    await open('learning');
    await page.getByLabel('The response shows 12000 cents for a $125 order').check();
    await page.getByRole('button',{name:'Check answer'}).click();
    await sees(page.locator('#learning-summary'),'1 of 6');
    await page.reload();
    await sees(page.locator('#learning-summary'),'1 of 6');
    await page.getByText('Reset progress',{exact:true}).click();
    await page.getByRole('button',{name:'Clear completion dates'}).click();
    await sees(page.locator('#learning-summary'),'0 of 6');
    console.log('Learning: graded answers, browser persistence and reset');
    assert.deepEqual(errors,[]);
    assert.deepEqual(external,[]);
  } finally {
    await browser?.close();
    await new Promise((resolve) => server.close(resolve));
  }
}
run().catch((error) => { console.error(error); process.exitCode = 1; });
