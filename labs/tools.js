(() => {
  const { root, download } = window.QualityPlayground;
  const field = (label, type = 'text', value = '') => ({ label, type, value });
  const quote = (value) => '"' + String(value).replaceAll('"', '""') + '"';
  const lines = (text) => text.replace(/\r\n?/g, '\n').split('\n');
  const required = (text) => { if (!text.trim()) throw new Error('Complete all required fields.'); return text.trim(); };
  const whole = (text, min, max) => {
    const value = Number(required(text));
    if (!Number.isInteger(value) || value < min || value > max) throw new Error('Enter a whole number between ' + min + ' and ' + max + '.');
    return value;
  };

  function csvRows(source) {
    const rows = [];
    let row = [], value = '', quoted = false, closed = false;
    const fieldDone = () => { row.push(value); value = ''; closed = false; };
    for (let i = 0; i < source.length; i++) {
      const current = source[i];
      if (quoted) {
        if (current === '"' && source[i + 1] === '"') { value += '"'; i++; }
        else if (current === '"') { quoted = false; closed = true; }
        else value += current;
      } else if (current === ',') fieldDone();
      else if (current === '\n' || current === '\r') {
        fieldDone(); rows.push(row); row = [];
        if (current === '\r' && source[i + 1] === '\n') i++;
      } else if (current === '"' && value === '' && !closed) quoted = true;
      else if (current === '"' || closed) throw new Error('Invalid character after a quoted CSV field.');
      else value += current;
    }
    if (quoted) throw new Error('Unclosed quoted CSV field.');
    if (row.length || value || closed) { fieldDone(); rows.push(row); }
    return rows;
  }

  function diff(before, after) {
    const a = lines(before), b = lines(after);
    if (Math.max(a.length, b.length) > 250) throw new Error('Use up to 250 lines per side.');
    const table = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
    for (let i = a.length - 1; i >= 0; i--) {
      for (let j = b.length - 1; j >= 0; j--) table[i][j] = a[i] === b[j] ? 1 + table[i + 1][j + 1] : Math.max(table[i + 1][j], table[i][j + 1]);
    }
    const result = [];
    let i = 0, j = 0;
    while (i < a.length || j < b.length) {
      if (i < a.length && j < b.length && a[i] === b[j]) { result.push('  ' + a[i]); i++; j++; }
      else if (i < a.length && (j >= b.length || table[i + 1][j] >= table[i][j + 1])) result.push('- ' + a[i++]);
      else result.push('+ ' + b[j++]);
    }
    return result.join('\n');
  }

  async function regex(pattern, flags, input) {
    const job = `
      self.onmessage = ({ data: [pattern, flags, input] }) => {
        try {
          const scanFlags = /[gy]/.test(flags) ? flags : flags + 'g';
          const expression = new RegExp(pattern, scanFlags);
          const result = [];
          while (result.length < 100) {
            const match = expression.exec(input);
            if (!match) break;
            result.push({ match: match[0], index: match.index, groups: match.slice(1) });
            if (match[0]) continue;
            if (expression.lastIndex >= input.length) break;
            const codePoint = input.codePointAt(expression.lastIndex);
            const isUnicode = expression.unicode || expression.unicodeSets;
            expression.lastIndex += isUnicode && codePoint > 0xffff ? 2 : 1;
          }
          self.postMessage({ result });
        } catch (error) {
          self.postMessage({ error: error.message });
        }
      };
    `;
    const url = URL.createObjectURL(new Blob([job], { type: 'text/javascript' }));
    let worker, timer;
    try {
      worker = new Worker(url);
      const response = await new Promise((resolve, reject) => {
        worker.onmessage = ({ data }) => resolve(data);
        worker.onerror = () => reject(new Error('The regex worker could not run.'));
        timer = setTimeout(() => reject(new Error('The regular expression exceeded the time limit.')), 500);
        worker.postMessage([pattern, flags, input]);
      });
      if (response.error) throw new Error(response.error);
      return JSON.stringify(response.result, null, 2);
    } finally { clearTimeout(timer); worker?.terminate(); URL.revokeObjectURL(url); }
  }

  const jwtPart = (source) => {
    if (!/^[\w-]+$/.test(source)) throw new Error('Invalid Base64URL segment.');
    const bytes = Uint8Array.from(atob(source.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  };
  const uniform = (size) => {
    const value = new Uint8Array(1);
    const limit = 256 - 256 % size;
    do { crypto.getRandomValues(value); } while (value[0] >= limit);
    return value[0] % size;
  };
  const requestScript = (src) => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      reject(new Error('QR encoder could not load.'));
    };
    document.head.append(script);
  });

  let qrEncoder;
  async function qr(contents) {
    const text = required(contents);
    qrEncoder ??= requestScript('vendor/qrcode.js').catch((error) => {
      qrEncoder = undefined;
      throw error;
    });
    await qrEncoder;
    window.qrcode.stringToBytes = window.qrcode.stringToBytesFuncs['UTF-8'];
    const code = window.qrcode(0, 'M');
    code.addData(text);
    code.make();
    const modules = code.getModuleCount();
    const size = 5, margin = 4;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = (modules + margin * 2) * size;
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#000';
    for (let row = 0; row < modules; row++) {
      for (let col = 0; col < modules; col++) {
        if (code.isDark(row, col)) context.fillRect((col + margin) * size, (row + margin) * size, size, size);
      }
    }
    const link = document.createElement('a');
    link.className = 'button secondary';
    link.download = 'quality-playground-qr.png';
    link.href = canvas.toDataURL('image/png');
    link.textContent = 'Download PNG';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Generated QR code');
    const result = document.createElement('div');
    result.className = 'qr-result';
    result.append(canvas, link);
    return result;
  }

  function luminance(source) {
    const color = source.trim().replace(/^#/, '');
    if (!/^(?:[a-f0-9]{3}|[a-f0-9]{6})$/i.test(color)) throw new Error('Enter a three- or six-digit hexadecimal color.');
    const hex = color.length === 3 ? Array.from(color, (x) => x + x).join('') : color;
    const channels = hex.match(/../g).map((part) => {
      const value = parseInt(part, 16) / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  }

  const statuses = {
    200:'OK. Request succeeded.', 201:'Created. A new resource was created.', 202:'Accepted. Work may still be pending.',
    204:'No Content. Success with no response body.', 301:'Moved Permanently. A new URL replaces the old one.',
    302:'Found. Temporary redirect.', 304:'Not Modified. The cached response can be reused.',
    400:'Bad Request. Check request syntax and parameters.', 401:'Unauthorized. Authentication is missing or invalid.',
    403:'Forbidden. The caller cannot perform this action.', 404:'Not Found. The resource does not exist.',
    405:'Method Not Allowed. The resource does not support this method.', 408:'Request Timeout. The server timed out waiting for the request.',
    409:'Conflict. The request conflicts with resource state.', 415:'Unsupported Media Type. Check the Content-Type header.',
    422:'Unprocessable Content. The request is syntactically valid but fails validation.', 429:'Too Many Requests. The caller exceeded a rate limit.',
    500:'Internal Server Error. The server encountered an unexpected condition.', 502:'Bad Gateway. An upstream response was invalid.',
    503:'Service Unavailable. The service is temporarily unavailable.', 504:'Gateway Timeout. An upstream response timed out.'
  };

  const tools = [
    ['json', 'JSON Formatter & Validator', 'Format valid JSON and see errors for malformed input.', [field('JSON input','area','{"status":"paid","amountCents":12500}')], ([value]) => JSON.stringify(JSON.parse(value), null, 2), 'formatted.json'],
    ['bug', 'Bug Report Generator', 'Create a Markdown report from the evidence you enter.', [field('Title'), field('Steps to reproduce','area'), field('Expected result','area'), field('Actual result','area'), field('Severity','select','Minor|Major|Critical'), field('Priority','select','Low|Medium|High')], ([title,steps,expected,actual,severity,priority]) => '# ' + required(title) + '\n\nSeverity: ' + severity + '\nPriority: ' + priority + '\n\n## Steps to reproduce\n' + required(steps) + '\n\n## Expected\n' + required(expected) + '\n\n## Actual\n' + required(actual), 'bug-report.md'],
    ['case', 'Test Case Generator', 'Build one test case and export it as CSV.', [field('Test case ID','text','QA-001'), field('Title'), field('Preconditions','area'), field('Steps','area'), field('Expected result','area')], (values) => 'ID,Title,Preconditions,Steps,Expected result\n' + values.map((value, i) => { const clean = i === 2 ? value.trim() : required(value); return quote(/^[=+\-@\t\r]/.test(clean) ? "'" + clean : clean); }).join(','), 'test-case.csv'],
    ['data', 'Test Data Generator', 'Generate reproducible synthetic records with example.com addresses.', [field('Count','number','5'), field('Seed','text','qa')], ([count,seed]) => JSON.stringify(Array.from({ length: whole(count,1,100) }, (_,i) => { const id = (required(seed).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20) || 'qa') + '-' + String(i + 1).padStart(3,'0'); return {id, name:'Test User ' + (i + 1), email:id + '@example.com', active:i % 3 !== 2}; }), null, 2), 'fixtures.json'],
    ['timestamp', 'Timestamp Converter', 'Convert Unix seconds, milliseconds, or a date with a timezone.', [field('Value','text','1700000000'), field('Input format','select','Unix seconds|Unix milliseconds|ISO date with timezone')], ([value,format]) => {
      const raw = required(value);
      if (format.startsWith('Unix') && !/^[+-]?\d+(?:\.\d+)?$/.test(raw)) throw new Error('Enter a numeric timestamp.');
      if (format.startsWith('ISO') && !/^\d{4}-\d\d-\d\dT.+(?:Z|[+-]\d\d:\d\d)$/i.test(raw)) throw new Error('Include a timezone such as Z or +01:00.');
      const time = format.startsWith('ISO') ? Date.parse(raw) : Number(raw) * (format === 'Unix seconds' ? 1000 : 1);
      const date = new Date(time);
      if (Number.isNaN(date.getTime())) throw new Error('Invalid date or timestamp.');
      return 'UTC: ' + date.toISOString() + '\nUnix seconds: ' + date.getTime() / 1000 + '\nUnix milliseconds: ' + date.getTime();
    }],
    ['diff', 'Text Diff Checker', 'Compare added and removed lines.', [field('Before','area'),field('After','area')], ([a,b]) => diff(a,b)],
    ['regex', 'Regex Tester', 'Run a JavaScript pattern with a time limit and see up to 100 matches.', [field('Pattern','text','\\d+'),field('Flags','text','g'),field('Test input','area','Order 104 and 105')], ([a,b,c]) => regex(a,b,c)],
    ['jwt', 'JWT Decoder', 'Inspect a sample token header and payload. The signature is not verified. Use synthetic values only.', [field('Sample JWT','area')], ([value]) => {
      const parts = required(value).split('.');
      if (parts.length !== 3) throw new Error('A compact JWT has three dot-separated segments.');
      return JSON.stringify({ header:jwtPart(parts[0]), payload:jwtPart(parts[1]) }, null, 2);
    }],
    ['http', 'HTTP Status Code Explorer', 'Look up common HTTP response codes.', [field('Status code','number','422')], ([value]) => {
      const status = whole(value,100,599);
      return status + ' · ' + (statuses[status] || 'Class ' + String(status)[0] + 'xx. See the HTTP status code registry for this code.');
    }],
    ['url', 'URL Encoder / Decoder', 'Encode or decode a URL component. Use form mode for + as space.', [field('Value','area','shirts & shoes'),field('Mode','select','Encode component|Decode component|Decode form value')], ([value,mode]) => mode === 'Encode component' ? encodeURIComponent(value) : decodeURIComponent(mode === 'Decode form value' ? value.replaceAll('+',' ') : value)],
    ['csv', 'CSV to JSON Converter', 'Convert header-based CSV with quoted fields to JSON.', [field('CSV input','area','id,name\n1,"Store, East"')], ([value]) => {
      const source = value.replace(/^\uFEFF/, '');
      required(source);
      const [header,...rows] = csvRows(source);
      if (!header.every((name) => name.trim()) || new Set(header).size !== header.length) throw new Error('CSV headers must be nonempty and unique.');
      return JSON.stringify(rows.map((row,i) => {
        if (row.length !== header.length) throw new Error('Column count mismatch on data row ' + (i + 1) + '.');
        return Object.fromEntries(header.map((name,j) => [name,row[j]]));
      }), null, 2);
    }, 'converted.json'],
    ['password', 'Password Generator', 'Generate a password using browser randomness. The output is never saved.', [field('Length','number','20')], ([value]) => {
      const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%&*+-_';
      return Array.from({ length:whole(value,12,128) }, () => alphabet[uniform(alphabet.length)]).join('');
    }],
    ['qr', 'QR Code Generator', 'Create a downloadable PNG QR code with local encoding.', [field('Text or URL','area','https://negariiii.github.io/')], ([value]) => qr(value)],
    ['contrast', 'Color Contrast Checker', 'Compare two colors against WCAG text contrast thresholds.', [field('Foreground hex','text','#13213b'), field('Background hex','text','#ffffff')], ([a,b]) => {
      const x = luminance(a), y = luminance(b);
      const ratio = (Math.max(x,y) + 0.05) / (Math.min(x,y) + 0.05);
      return ratio.toFixed(2) + ':1\nAA normal text: ' + (ratio >= 4.5 ? 'Pass' : 'Fail') + '\nAA large text: ' + (ratio >= 3 ? 'Pass' : 'Fail') + '\nAAA normal text: ' + (ratio >= 7 ? 'Pass' : 'Fail');
    }],
    ['coverage', 'Test Coverage Calculator', 'Calculate the percentage of items covered by tests.', [field('Total items','number','25'),field('Covered items','number','20')], ([total,covered]) => {
      const denominator = whole(total,1,1000000000);
      const numerator = whole(covered,0,denominator);
      return (100 * numerator / denominator).toFixed(2) + '% covered (' + numerator + ' of ' + denominator + ')';
    }]
  ];

  root.innerHTML = `
    <div class="workspace columns">
      <section class="panel">
        <h2>Tool directory</h2>
        <label>Search tools <input id="tool-search" type="search" placeholder="JSON, regex, contrast…"></label>
        <p class="output" id="tool-count" role="status"></p>
        <ul class="tool-list" id="tool-list"></ul>
      </section>
      <section class="panel" id="tool-workspace" aria-labelledby="tool-heading">
      </section>
    </div>
  `;
  const list = root.querySelector('#tool-list');
  const pane = root.querySelector('#tool-workspace');
  const search = root.querySelector('#tool-search');
  const counter = root.querySelector('#tool-count');
  const requested = new URLSearchParams(location.search).get('tool');
  let active = tools.find(([id]) => id === requested) || tools[0];

  const toolOptions = tools.map((tool) => {
    const [, title, description] = tool;
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary';
    button.textContent = title;
    button.setAttribute('aria-pressed', String(active === tool));
    button.addEventListener('click', () => {
      active = tool;
      for (const option of toolOptions) {
        option.button.setAttribute('aria-pressed', String(option.button === button));
      }
      paintTool();
      pane.querySelector('h2').focus();
    });
    item.append(button);
    return { item, button, searchText: (title + ' ' + description).toLowerCase() };
  });
  list.append(...toolOptions.map(({ item }) => item));

  function filterTools() {
    const query = search.value.toLowerCase().trim();
    let matches = 0;
    for (const { item, searchText } of toolOptions) {
      item.hidden = !searchText.includes(query);
      if (!item.hidden) matches++;
    }
    counter.textContent = matches
      ? matches + ' of ' + tools.length + ' tools'
      : 'No tools match your search.';
  }

  function paintTool() {
    const [id,title,description,fields,run,filename] = active;
    pane.innerHTML = '<h2 id="tool-heading" tabindex="-1"></h2><p></p><form></form><p class="output" role="status"></p><pre aria-label="Tool output"></pre><div class="tool-extra"></div>';
    pane.querySelector('h2').textContent = title;
    pane.querySelector('p').textContent = description;
    const form = pane.querySelector('form');
    const status = pane.querySelector('[role=status]');
    const output = pane.querySelector('pre');
    const extra = pane.querySelector('.tool-extra');
    const inputs = fields.map(({label,type,value}) => {
      const wrap = document.createElement('label');
      wrap.textContent = label;
      const input = document.createElement(type === 'area' ? 'textarea' : type === 'select' ? 'select' : 'input');
      if (type === 'select') for (const option of value.split('|')) input.add(new Option(option, option));
      else {
        if (type === 'area') { input.rows = 4; input.maxLength = id === 'qr' ? 450 : 16000; }
        else { input.type = type; input.maxLength = 1000; }
        input.value = value;
      }
      input.autocomplete = 'off';
      input.spellcheck = false;
      wrap.append(input); form.append(wrap);
      return input;
    });
    const button = document.createElement('button');
    button.textContent = 'Run tool';
    form.append(button);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      button.disabled = true;
      status.textContent = 'Working…'; output.textContent = ''; extra.replaceChildren();
      try {
        const result = await run(inputs.map((input) => input.value));
        status.textContent = 'Done.';
        if (result instanceof HTMLElement) extra.append(result);
        else {
          output.textContent = result || '(empty result)';
          if (filename) {
            const save = document.createElement('button');
            save.type = 'button'; save.className = 'secondary'; save.textContent = 'Download ' + filename;
            save.addEventListener('click', () => download(filename, result));
            extra.append(save);
          }
        }
      } catch (error) {
        status.textContent = 'Could not run tool: ' + (error.message || String(error));
      } finally { button.disabled = false; }
    });
  }
  search.addEventListener('input', filterTools);
  filterTools();
  paintTool();
})();
