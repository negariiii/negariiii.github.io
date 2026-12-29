(() => {
  const { root } = window.QualityPlayground;
  const catalog = [
    {id:'p1',name:'Compass Map',priceCents:1200}, {id:'p2',name:'Trail Mug',priceCents:800},
    {id:'p3',name:'Day Pack',priceCents:3200}, {id:'p4',name:'Pocket Light',priceCents:1800}
  ];
  const sessionHeaders = 'Authorization: Bearer playground-demo';
  const jsonHeader = 'Content-Type: application/json';
  const protectedHeaders = sessionHeaders + '\n' + jsonHeader;
  const challenges = [
    ['Missing fields','POST','/users','',jsonHeader,'{"alias":"tester"}',422,'Registration requires both alias and displayName.'],
    ['Invalid types','POST','/cart','',protectedHeaders,'{"productId":"p1","quantity":"2"}',422,'Quantity must be an integer rather than a JSON string.'],
    ['Unauthorized request','GET','/profile','','','',401,'A profile request needs the predefined sample token.'],
    ['Expired token','GET','/profile','','Authorization: Bearer playground-expired','',401,'Expired credentials return 401 and an explanatory body.'],
    ['Unknown resource','GET','/products/p99','','','',404,'An unknown product ID returns 404.'],
    ['Duplicate order','POST','/orders','',sessionHeaders + '\nIdempotency-Key: demo-key','',200,'Run twice. The second request should return the original order with status 200. This fixture intentionally returns 409.'],
    ['Incorrect status','POST','/users','',jsonHeader,'{"alias":"new-user","displayName":"Test User"}',201,'A new resource should return 201. This fixture intentionally returns 200.'],
    ['Pagination issue','GET','/products','page=2&limit=2','','',200,'Page 2 should contain p3 and p4. This fixture intentionally returns p1 and p2.'],
    ['Validation limit','PATCH','/profile','',protectedHeaders,'{"displayName":" "}',422,'A display name must be nonempty after trimming.']
  ];
  const labels = {200:'OK',201:'Created',204:'No Content',400:'Bad Request',401:'Unauthorized',404:'Not Found',405:'Method Not Allowed',409:'Conflict',415:'Unsupported Media Type',422:'Unprocessable Content'};
  const createState = () => ({
    users:new Map([['demo',{id:'u1',alias:'demo',displayName:'Demo Tester'}]]),
    profile:{id:'u1',alias:'demo',displayName:'Demo Tester'},
    cart:new Map(), orders:new Map(), keys:new Map()
  });
  let state = createState();
  let activeChallenge = '';
  root.innerHTML = `
    <div class="workspace columns">
      <section class="panel">
        <h2>Request builder</h2>
        <p>Requests run in this page against a fictional shopping service. Use sample values only.</p>
        <label>Challenge <select id="api-challenge"><option value="">Free exploration</option></select></label>
        <p class="output" id="api-goal"></p>
        <form id="request-form">
          <label>Method <select name="method"><option>GET</option><option>POST</option><option>PUT</option><option>PATCH</option><option>DELETE</option></select></label>
          <label>Endpoint path <input name="path" value="/products" maxlength="160" required></label>
          <label>Query parameters <input name="query" placeholder="page=1&amp;limit=2" maxlength="250"></label>
          <label>Headers (one per line) <textarea name="headers" rows="3" maxlength="1500" placeholder="Authorization: Bearer playground-demo"></textarea></label>
          <label>JSON request body <textarea name="body" rows="4" maxlength="8000" spellcheck="false"></textarea></label>
          <div class="actions"><button id="send-request">Send simulated request</button><button type="button" class="secondary" id="reset-api">Reset fixtures</button>
          </div>
        </form>
      </section>
      <section class="panel">
        <h2>Response</h2>
        <p id="response-status" class="output" role="status">Send a request to inspect its response.</p>
        <pre id="response-headers" aria-label="Response headers"></pre>
        <pre id="response-body" aria-label="Response body"></pre>
        <details id="api-answer" hidden><summary>Compare with the API contract</summary>
          <p></p>
        </details>
        <details><summary>Available endpoints and sample values</summary>
          <ul><li>POST /users with alias and displayName</li><li>POST /auth with alias demo. Returns a fictional token.</li><li>GET, PUT, PATCH /profile with sample authorization</li><li>GET /products?page=1&amp;limit=2 or GET /products/p1</li><li>GET, POST /cart and PATCH, DELETE /cart/p1. POST takes productId and quantity.</li><li>POST /orders and GET /orders/o1 with sample authorization</li>
          </ul>
        </details>
      </section>
    </div>
  `;
  const form = root.querySelector('#request-form'), select = root.querySelector('#api-challenge');
  const status = root.querySelector('#response-status'), answer = root.querySelector('#api-answer');
  const responseHeaders = root.querySelector('#response-headers'), responseBody = root.querySelector('#response-body');
  challenges.forEach(([name],index) => select.add(new Option(name,String(index))));

  const response = (statusCode, body, headers = {}) => ({ statusCode, body, headers });
  const fail = (statusCode, message) => response(statusCode, { error:message });
  const allow = (methods) => response(405, {error:'Method not allowed.'}, { Allow:methods });
  const text = (value) => typeof value === 'string' && value.trim().length > 0;
  const cartContents = () => [...state.cart].map(([id,quantity]) => ({productId:id,quantity,priceCents:catalog.find((product) => product.id === id).priceCents}));
  const orderView = (order) => ({...order, items:order.items.map((item) => ({ ...item }))});
  const validQuantity = (quantity) => Number.isInteger(quantity) && quantity > 0 && quantity < 10;

  function parseHeaders(source) {
    const headers = new Map();
    for (const line of source.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const split = line.indexOf(':');
      const name = line.slice(0,split).trim().toLowerCase();
      if (split < 1 || !/^[a-z0-9-]+$/.test(name) || headers.has(name)) throw new Error('Use unique Name: value headers, one per line.');
      headers.set(name,line.slice(split + 1).trim());
    }
    return headers;
  }

  function run(method,path,query,headers,raw) {
    if (!/^\/[a-z0-9/-]*$/i.test(path)) return fail(400,'Enter a local endpoint such as /products.');
    const protectedPath = /^\/(?:profile|cart|orders)(?:\/|$)/.test(path);
    if (protectedPath && headers.get('authorization') !== 'Bearer playground-demo') {
      return fail(401,headers.get('authorization') === 'Bearer playground-expired' ? 'Sample token has expired.' : 'Use the fictional bearer token from POST /auth.');
    }
    let body = {};
    if (raw.trim()) {
      if (headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return fail(415,'Set Content-Type: application/json.');
      try { body = JSON.parse(raw); } catch { return fail(400,'Malformed JSON.'); }
      if (!body || typeof body !== 'object' || Array.isArray(body)) return fail(422,'Request body must be an object.');
    }
    if (path === '/users') {
      if (method !== 'POST') return allow('POST');
      if (!text(body.alias) || !text(body.displayName)) return fail(422,'alias and displayName are required strings.');
      const alias = body.alias.trim();
      if (state.users.has(alias)) return fail(409,'Alias already exists.');
      const user = {id:'u' + (state.users.size + 1),alias,displayName:body.displayName.trim()};
      state.users.set(alias,user);
      return response(activeChallenge === 'Incorrect status' ? 200 : 201,user,{Location:'/profile'});
    }
    if (path === '/auth') {
      if (method !== 'POST') return allow('POST');
      if (body.alias !== 'demo') return fail(401,'Use the sample alias demo.');
      return response(200,{accessToken:'playground-demo',tokenType:'Bearer',expiresIn:3600});
    }
    if (path === '/profile') {
      if (method === 'GET') return response(200,state.profile);
      if (method !== 'PUT' && method !== 'PATCH') return allow('GET, PUT, PATCH');
      if (!text(body.displayName)) return fail(422,'displayName must be a nonempty string.');
      state.profile = {...state.profile,displayName:body.displayName.trim()};
      return response(200,state.profile);
    }
    if (path === '/products') {
      if (method !== 'GET') return allow('GET');
      const params = new URLSearchParams(query);
      const page = Number(params.get('page') ?? 1), limit = Number(params.get('limit') ?? 2);
      if (!Number.isInteger(page) || !Number.isInteger(limit) || page < 1 || limit < 1 || limit > 20) return fail(400,'Use a positive integer page and a limit from 1 to 20.');
      const offset = activeChallenge === 'Pagination issue' ? 0 : (page - 1) * limit;
      return response(200,{items:catalog.slice(offset,offset + limit),page,limit,total:catalog.length});
    }
    if (path.startsWith('/products/')) {
      if (method !== 'GET') return allow('GET');
      const product = catalog.find((item) => '/products/' + item.id === path);
      return product ? response(200,product) : fail(404,'Product not found.');
    }
    if (path === '/cart') {
      if (method === 'GET') return response(200,{items:cartContents()});
      if (method !== 'POST') return allow('GET, POST');
      if (!validQuantity(body.quantity) || !text(body.productId)) return fail(422,'productId and integer quantity 1–9 are required.');
      if (!catalog.some((product) => product.id === body.productId)) return fail(404,'Product not found.');
      if (state.cart.has(body.productId)) return fail(409,'Item already in cart. Use PATCH.');
      state.cart.set(body.productId,body.quantity);
      return response(201,{items:cartContents()},{Location:'/cart/' + body.productId});
    }
    if (path.startsWith('/cart/')) {
      if (!['PATCH','DELETE'].includes(method)) return allow('PATCH, DELETE');
      const id = path.slice(6);
      if (!state.cart.has(id)) return fail(404,'Item not in cart.');
      if (method === 'DELETE') { state.cart.delete(id); return response(204); }
      if (!validQuantity(body.quantity)) return fail(422,'Quantity must be an integer from 1 to 9.');
      state.cart.set(id,body.quantity);
      return response(200,{items:cartContents()});
    }
    if (path === '/orders') {
      if (method !== 'POST') return allow('POST');
      const key = headers.get('idempotency-key');
      if (key && state.keys.has(key)) {
        return activeChallenge === 'Duplicate order' ? fail(409,'Duplicate order request.') : response(200,orderView(state.keys.get(key)));
      }
      const items = cartContents();
      if (!items.length) return fail(422,'Cart is empty.');
      const order = { id:'o' + (state.orders.size + 1), status:'confirmed', items, totalCents:items.reduce((sum,item) => sum + item.priceCents * item.quantity,0) };
      state.orders.set(order.id,order);
      if (key) state.keys.set(key,order);
      state.cart.clear();
      return response(201,orderView(order),{Location:'/orders/' + order.id});
    }
    if (path.startsWith('/orders/')) {
      if (method !== 'GET') return allow('GET');
      const order = state.orders.get(path.slice(8));
      return order ? response(200,orderView(order)) : fail(404,'Order not found.');
    }
    return fail(404,'Endpoint not found.');
  }

  function reset() {
    state = createState();
    if (activeChallenge === 'Duplicate order') state.cart.set('p1',1);
    status.textContent = 'Fixtures reset. Send a request to continue.';
    responseHeaders.textContent = responseBody.textContent = '';
    answer.hidden = true; answer.open = false;
  }
  select.onchange = () => {
    const challenge = select.value === '' ? null : challenges[Number(select.value)];
    activeChallenge = challenge?.[0] || '';
    reset();
    root.querySelector('#api-goal').textContent = challenge ? 'Predict the response for this case. Send twice for the duplicate-order case.' : '';
    if (!challenge) return;
    const [,method,path,query,headers,body] = challenge;
    Object.assign(form.elements.method,{value:method});
    for (const [name,value] of Object.entries({path,query,headers,body})) form.elements.namedItem(name).value = value;
  };
  root.querySelector('#reset-api').onclick = reset;
  form.onsubmit = async (event) => {
    event.preventDefault();
    const [method,path,query,headers,body] = ['method','path','query','headers','body'].map((name) => form.elements.namedItem(name).value);
    const button = root.querySelector('#send-request'), resetButton = root.querySelector('#reset-api');
    button.disabled = resetButton.disabled = select.disabled = true;
    status.textContent = 'Waiting for simulated response…';
    responseHeaders.textContent = responseBody.textContent = '';
    const latency = 170;
    await new Promise((resolve) => setTimeout(resolve,latency));
    try {
      let result;
      try { result = run(method,path.trim(),query,parseHeaders(headers),body); }
      catch (error) { result = fail(400,error.message); }
      const {statusCode,body:payload,headers:reply} = result;
      status.textContent = statusCode + ' ' + labels[statusCode] + ' · ' + latency + ' ms simulated';
      responseHeaders.textContent = ['X-Playground: local-mock', ...(statusCode === 204 ? [] : ['Content-Type: application/json']), ...Object.entries(reply).map(([key,value]) => key + ': ' + value)].join('\n');
      responseBody.textContent = payload === undefined ? '(no response body)' : JSON.stringify(payload,null,2);
      const challenge = activeChallenge && challenges[Number(select.value)];
      answer.hidden = !challenge;
      if (challenge) answer.querySelector('p').textContent = 'Contract: HTTP ' + challenge[6] + '. ' + challenge[7];
    } finally { button.disabled = resetButton.disabled = select.disabled = false; }
  };
})();
