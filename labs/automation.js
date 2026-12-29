(() => {
  const { root } = window.QualityPlayground;
  root.innerHTML = `
    <div class="workspace columns">
      <section class="panel">
        <h2>Fixture controls</h2>
        <form id="auto-form" data-testid="contact-form">
          <label>Sample email <input name="email" type="email" data-testid="sample-email" required></label>
          <label for="automation-role">Role</label>
          <select id="automation-role" name="role" data-testid="sample-role" required>
            <option value="">Select a role</option>
            <option value="tester">Tester</option>
            <option value="developer">Developer</option>
          </select>
          <button data-testid="save-contact">Save sample contact</button>
        </form>
        <p id="auto-status" data-testid="contact-status" class="output" role="status"></p>
        <div class="actions"><button id="open-fixture-dialog" class="secondary" data-testid="open-dialog">Open modal</button><button id="show-fixture-alert" class="secondary" data-testid="open-alert">Show browser alert</button>
        </div>
        <div class="file-fixture">
          <label>Sample .txt or .csv file <input id="fixture-file" data-testid="sample-file" type="file" accept=".txt,.csv"></label>
          <p class="output" id="file-result" data-testid="file-result" role="status"></p>
        </div>
      </section>
      <section class="panel">
        <h2>Asynchronous data table</h2>
        <label>Simulated response <select id="table-mode" data-testid="table-mode"><option value="ok">Success</option><option value="slow">Slow success</option><option value="failed">Error</option></select></label><button id="load-data" data-testid="load-data">Load sample data</button>
        <p id="table-status" class="output" data-testid="table-status" role="status"></p>
        <div class="scroll-table">
          <table data-testid="fixture-table" hidden>
            <thead>
              <tr><th scope="col">ID</th><th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
            </tbody>
          </table>
        </div>
        <div id="paginate" class="actions" hidden><button class="secondary" id="prev-page" data-testid="previous-page">Previous</button><button class="secondary" id="next-page" data-testid="next-page">Next</button>
        </div>
      </section>
    </div>
    <section class="panel examples-panel">
      <h2>Automation exercises</h2>
      <p>Assert that an invalid email prevents submission, wait for the table’s loaded state before checking pagination, and test the modal dismissal with Escape. Check accessible names where possible and use stable test IDs for dynamic fixtures.</p>
      <details><summary>Playwright example</summary>
        <pre><code id="playwright-example"></code>
        </pre>
      </details>
      <details><summary>Cypress example</summary>
        <pre><code id="cypress-example"></code>
        </pre>
      </details>
      <p><a class="button secondary" href="downloads/quality-playground-playwright.zip" download>Download the Playwright starter project</a>
      </p>
    </section>
    <dialog id="fixture-dialog" data-testid="fixture-dialog" aria-labelledby="modal-heading">
      <h2 id="modal-heading">Sample confirmation</h2>
      <p>Choose Confirm or dismiss with Escape.</p>
      <form method="dialog"><button value="confirm" data-testid="confirm-modal">Confirm</button><button value="cancel" class="secondary">Cancel</button>
      </form>
    </dialog>
  `;
  const get = (selector) => root.querySelector(selector);
  const contact = get('#auto-form'), contactStatus = get('#auto-status');
  const dialog = get('#fixture-dialog'), fileResult = get('#file-result');
  const rows = ['QA-101','QA-102','QA-103','QA-104','QA-105'].map((id,i) => [id, i % 2 ? 'Pending' : 'Ready']);
  const table = get('table'), tableStatus = get('#table-status'), pages = get('#paginate');
  const previous = get('#prev-page'), next = get('#next-page'), load = get('#load-data');
  let page = 0;
  contact.onsubmit = (event) => {
    event.preventDefault();
    contactStatus.textContent = 'Sample contact saved as ' + contact.elements.role.value + '.';
  };
  contact.oninput = () => { contactStatus.textContent = ''; };
  get('#open-fixture-dialog').onclick = () => { dialog.returnValue = ''; dialog.showModal(); };
  dialog.addEventListener('close', () => { contactStatus.textContent = dialog.returnValue === 'confirm' ? 'Modal confirmed.' : 'Modal dismissed.'; });
  get('#show-fixture-alert').onclick = () => alert('Sample automation alert');
  get('#fixture-file').onchange = (event) => {
    const file = event.target.files[0];
    fileResult.textContent = !file ? '' : !/\.(txt|csv)$/i.test(file.name) || file.size > 1024 * 1024
      ? 'Choose a .txt or .csv file under 1 MB.' : 'Sample upload accepted: ' + file.name + ' (' + file.size + ' bytes).';
  };
  function render() {
    table.querySelector('tbody').innerHTML = rows.slice(page * 2,page * 2 + 2).map(([id,status]) => '<tr><td>' + id + '</td><td>' + status + '</td></tr>').join('');
    previous.disabled = page === 0;
    next.disabled = (page + 1) * 2 >= rows.length;
    tableStatus.textContent = 'Loaded. Page ' + (page + 1) + ' of ' + Math.ceil(rows.length / 2) + '.';
  }
  load.onclick = async () => {
    const mode = get('#table-mode').value;
    load.disabled = true; table.hidden = pages.hidden = true;
    tableStatus.textContent = 'Loading fixtures…';
    await new Promise((resolve) => setTimeout(resolve,mode === 'slow' ? 1000 : 230));
    if (mode === 'failed') tableStatus.textContent = 'Simulated network error. Select Success and retry.';
    else { page = 0; table.hidden = pages.hidden = false; render(); }
    load.disabled = false;
  };
  previous.onclick = () => { if (page > 0) { page--; render(); } };
  next.onclick = () => { if ((page + 1) * 2 < rows.length) { page++; render(); } };
  get('#playwright-example').textContent = "await page.goto('/lab.html?lab=automation');\nawait page.getByTestId('load-data').click();\nawait expect(page.getByTestId('table-status')).toContainText('Page 1 of 3');\nawait page.getByTestId('next-page').click();\nawait expect(page.getByRole('cell', { name: 'QA-103' })).toBeVisible();";
  get('#cypress-example').textContent = "cy.visit('/lab.html?lab=automation');\ncy.get('[data-testid=sample-email]').type('tester@example.com');\ncy.get('[data-testid=sample-role]').select('tester');\ncy.get('[data-testid=save-contact]').click();\ncy.get('[data-testid=contact-status]').should('contain', 'saved as tester');";
})();
