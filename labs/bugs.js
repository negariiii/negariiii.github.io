(() => {
  const { root, download } = window.QualityPlayground;
  const cases = {
    store: { name:'E-commerce', goal:'Search by product name regardless of capitalization. Every bag total must equal unit price × quantity. Inspect details before checkout.', answers:['Search for MAP to find a Compass Map. The search is case-sensitive.', 'Add a $12 Map and change the quantity to 2. Checkout should show $24, but still uses $12.'] },
    account: { name:'User Management', goal:'A new sample password needs at least eight characters. A profile edit should stay visible after sign-out and sign-in.', answers:['The sign-up form accepts a seven-character sample password.', 'Save a new display name, sign out, then sign in again. The edit is lost because the update only changed the visible session.'] }
  };
  root.innerHTML = `
    <div class="workspace columns">
      <section class="panel">
        <h2>Challenge application</h2>
        <label>Choose an application <select id="bug-app"></select></label>
        <p id="bug-goal"></p>
        <div id="bug-demo"></div>
      </section>
      <section class="panel">
        <h2>Report a finding</h2>
        <form id="finding">
          <label>Title <input name="title" maxlength="160" required></label>
          <label>Steps to reproduce <textarea name="steps" maxlength="2000" rows="3" required></textarea></label>
          <label>Expected result <textarea name="expected" maxlength="1000" required></textarea></label>
          <label>Actual result <textarea name="actual" maxlength="1000" required></textarea></label>
          <label>Severity <select name="severity"><option>Minor</option><option>Major</option><option>Critical</option></select></label>
          <label>Priority <select name="priority"><option>Low</option><option>Medium</option><option>High</option></select></label><button>Submit report</button>
        </form>
        <p id="finding-status" class="output" role="status"></p>
        <div id="findings"></div>
        <details id="bug-solution" hidden><summary>Compare with expected findings</summary>
          <ul></ul>
        </details>
      </section>
    </div>
  `;
  const select = root.querySelector('#bug-app'), demo = root.querySelector('#bug-demo');
  const goal = root.querySelector('#bug-goal'), report = root.querySelector('#finding');
  const status = root.querySelector('#finding-status'), findings = root.querySelector('#findings');
  const solution = root.querySelector('#bug-solution');
  const reports = { store:[], account:[] };
  for (const [id, app] of Object.entries(cases)) select.add(new Option(app.name,id));
  const names = ['title','steps','expected','actual','severity','priority'];
  const labels = ['Title','Steps to reproduce','Expected result','Actual result','Severity','Priority'];

  function showFindings() {
    const submitted = reports[select.value];
    findings.replaceChildren(...submitted.map((entry) => {
      const details = document.createElement('details');
      const heading = document.createElement('summary'); heading.textContent = entry[0];
      const save = document.createElement('button'); save.type = 'button'; save.className = 'secondary'; save.textContent = 'Download finding';
      const text = entry.map((value,i) => labels[i] + ': ' + value).join('\n\n');
      save.onclick = () => download('qa-finding.md', '# ' + cases[select.value].name + '\n\n' + text);
      const pre = document.createElement('pre'); pre.textContent = text;
      details.append(heading,pre,save);
      return details;
    }));
    solution.hidden = submitted.length === 0;
  }
  report.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(report);
    const entry = names.map((name) => data.get(name).trim());
    if (entry.some((x) => !x)) { status.textContent = 'Complete every report field.'; return; }
    reports[select.value].push(entry);
    report.reset(); showFindings();
    status.textContent = 'Finding saved for this session. Download it or compare with the worked findings.';
  });

  function store() {
    const products = [
      {id:'map',name:'Compass Map',category:'Gear',price:12},
      {id:'mug',name:'Trail Mug',category:'Kitchen',price:8},
      {id:'pack',name:'Day Pack',category:'Gear',price:32}
    ];
    const bag = new Map();
    demo.innerHTML = '<h3>Trail Supply</h3><label>Search products <input type="search" id="store-search"></label><label>Category <select id="store-category"><option>All</option><option>Gear</option><option>Kitchen</option></select></label><div id="store-list"></div><div id="store-details"></div><h3>Shopping cart</h3><div id="cart"></div><button id="checkout" disabled>Checkout</button><p class="output" id="store-status" role="status"></p>';
    const search = demo.querySelector('#store-search'), category = demo.querySelector('#store-category');
    const list = demo.querySelector('#store-list'), cart = demo.querySelector('#cart');
    const checkout = demo.querySelector('#checkout'), output = demo.querySelector('#store-status');
    function listProducts() {
      const items = products.filter((p) => p.name.toLowerCase().includes(search.value.trim()) && (category.value === 'All' || p.category === category.value));
      list.innerHTML = items.map((p) => '<p><button class="secondary" data-product="' + p.id + '">' + p.name + ' · $' + p.price + '</button></p>').join('') || '<p>No products found.</p>';
    }
    function renderCart() {
      cart.innerHTML = [...bag].map(([id,line]) => '<label>' + line.product.name + ' quantity <input data-quantity="' + id + '" type="number" min="1" max="9" value="' + line.quantity + '"></label>').join('') || '<p>Cart is empty.</p>';
      checkout.disabled = !bag.size;
    }
    list.addEventListener('click', (event) => {
      const product = products.find((p) => p.id === event.target.dataset.product);
      if (!product) return;
      const details = demo.querySelector('#store-details');
      details.innerHTML = '<h4>' + product.name + '</h4><p>' + product.category + ' · $' + product.price + '</p><button>Add to cart</button>';
      details.querySelector('button').onclick = () => {
        const line = bag.get(product.id);
        if (line) line.quantity = Math.min(9,line.quantity + 1);
        else bag.set(product.id,{product,quantity:1,bookedQuantity:1});
        renderCart(); output.textContent = product.name + ' added.';
      };
    });
    cart.addEventListener('change', (event) => {
      const line = bag.get(event.target.dataset.quantity);
      if (!line) return;
      line.quantity = Math.min(9,Math.max(1,Math.trunc(Number(event.target.value) || 1)));
      event.target.value = line.quantity;
    });
    checkout.onclick = () => {
      const total = [...bag.values()].reduce((sum,line) => sum + line.product.price * line.bookedQuantity,0);
      output.textContent = 'Mock order confirmed. Total $' + total.toFixed(2) + '.';
      bag.clear(); renderCart();
    };
    search.oninput = category.onchange = listProducts;
    listProducts(); renderCart();
  }

  function account() {
    let profile = { alias:'demo', password:'Sample123', name:'Demo Tester' };
    let active = false;
    demo.innerHTML = '<h3>Sample Account Manager</h3><p>Use made-up values. Try demo / Sample123.</p><form id="account-form"><label>Sample username <input name="alias" maxlength="30" autocomplete="off" required></label><label>Sample password <input name="password" maxlength="30" autocomplete="off" required></label><div class="actions"><button value="login">Sign in</button><button value="register" class="secondary">Register</button></div></form><form id="profile-form" hidden><label>Display name <input name="display" maxlength="40" required></label><button>Save profile</button><button id="signout" class="secondary" type="button">Sign out</button></form><p class="output" id="account-status" role="status"></p>';
    const form = demo.querySelector('#account-form'), edit = demo.querySelector('#profile-form');
    form.elements.password.type = 'password';
    const output = demo.querySelector('#account-status');
    function render() { form.hidden = active; edit.hidden = !active; if (active) edit.elements.display.value = profile.name; }
    form.onsubmit = (event) => {
      event.preventDefault();
      const alias = form.elements.alias.value.trim(), password = form.elements.password.value;
      if (!/^[a-z0-9_-]{2,30}$/i.test(alias)) { output.textContent = 'Use a fictional username with letters, numbers, hyphens, or underscores.'; return; }
      if (event.submitter?.value === 'register') {
        if (password.length < 7) { output.textContent = 'Sample password is too short.'; return; }
        if (alias === profile.alias) { output.textContent = 'Username is already used.'; return; }
        profile = {alias,password,name:alias};
        output.textContent = 'Sample account registered and signed in.';
      } else {
        if (alias !== profile.alias || password !== profile.password) { output.textContent = 'Sample credentials do not match.'; return; }
        output.textContent = 'Signed in.';
      }
      active = true;
      form.reset();
      render();
      edit.elements.display.focus();
    };
    edit.onsubmit = (event) => {
      event.preventDefault();
      output.textContent = edit.elements.display.value.trim() ? 'Display name saved for this session.' : 'Enter a display name.';
    };
    edit.querySelector('#signout').onclick = () => {
      active = false;
      output.textContent = 'Signed out.';
      render();
      form.elements.alias.focus();
    };
  }

  const apps = { store, account };
  function load() {
    goal.textContent = cases[select.value].goal;
    solution.open = false;
    solution.querySelector('ul').replaceChildren(...cases[select.value].answers.map((answer) => {
      const item = document.createElement('li'); item.textContent = answer; return item;
    }));
    report.reset(); status.textContent = ''; apps[select.value](); showFindings();
  }
  select.onchange = load; load();
})();
