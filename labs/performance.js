(() => {
  const { root } = window.QualityPlayground;
  const scenarios = {
    fast:{delay:100,rows:6,shift:false,fail:false},
    slow:{delay:1200,rows:6,shift:false,fail:false},
    large:{delay:300,rows:600,shift:false,fail:false},
    failed:{delay:420,rows:0,shift:false,fail:true},
    shift:{delay:850,rows:6,shift:true,fail:false}
  };
  root.innerHTML = `
    <div class="workspace columns">
      <section class="panel">
        <h2>Simulated run</h2>
        <label>Performance scenario <select id="perf-select"><option value="fast">Fast response</option><option value="slow">Slow response</option><option value="large">Large content</option><option value="failed">Failed resource</option><option value="shift">Late content and layout shift</option></select></label><button id="perf-run">Run simulation</button>
        <p id="perf-status" class="output" role="status"></p>
        <div id="perf-area">
          <p>Sample product and order controls.</p><button class="secondary" id="perf-interact">Check availability</button>
          <p id="perf-feedback" class="output" role="status"></p>
        </div>
        <div id="perf-rows"></div>
      </section>
      <section class="panel">
        <h2>Metrics from this browser</h2>
        <p>These observations describe this page load on your device. They are separate from the configured delays on the left.</p>
        <dl id="browser-metrics"><dt>Navigation TTFB</dt><dd id="real-ttfb">Unavailable</dd><dt>Latest observed LCP entry</dt><dd id="real-lcp">Waiting for browser entry</dd><dt>Largest observed layout shift window</dt><dd id="real-cls">Waiting for browser entries</dd><dt>Longest observed interaction sample</dt><dd id="real-inp">Waiting for browser entries</dd>
        </dl>
        <details><summary>What LCP, INP, CLS, and TTFB measure</summary>
          <ul><li><strong>LCP:</strong> time until the largest visible content element is painted.</li><li><strong>INP:</strong> how quickly the page responds visually to interactions over the visit. The interaction sample above is not a full INP calculation.</li><li><strong>CLS:</strong> how much visible content shifts unexpectedly, grouped into session windows.</li><li><strong>TTFB:</strong> time from navigation start to the first response byte. Local file previews have no HTTP TTFB.</li>
          </ul>
        </details>
      </section>
    </div>
  `;
  const get = (selector) => root.querySelector(selector);
  const output = get('#perf-status'), area = get('#perf-area'), result = get('#perf-rows');
  const select = get('#perf-select'), button = get('#perf-run');
  const navigation = performance.getEntriesByType('navigation')[0];
  const format = (value) => Math.round(value) + ' ms';
  if (/^https?:$/.test(location.protocol) && navigation?.responseStart > 0) get('#real-ttfb').textContent = format(navigation.responseStart);

  function observe(type, selector, read) {
    if (!window.PerformanceObserver?.supportedEntryTypes?.includes(type)) {
      get(selector).textContent = 'Unavailable in this browser';
      return;
    }
    const observer = new PerformanceObserver((records) => read(records.getEntries()));
    observer.observe({type,buffered:true,...(type === 'event' ? {durationThreshold:16} : {})});
  }
  observe('largest-contentful-paint','#real-lcp',(records) => {
    if (records.length) get('#real-lcp').textContent = format(records.at(-1).startTime);
  });
  let first = -Infinity, previous = -Infinity, running = 0, highest = 0;
  observe('layout-shift','#real-cls',(records) => {
    for (const shift of records) {
      if (shift.hadRecentInput) continue;
      if (shift.startTime - previous > 1000 || shift.startTime - first > 5000) { first = shift.startTime; running = 0; }
      previous = shift.startTime;
      running += shift.value;
      highest = Math.max(highest,running);
    }
    get('#real-cls').textContent = highest.toFixed(3);
  });
  let longest = 0;
  observe('event','#real-inp',(records) => {
    for (const event of records) if (event.interactionId) longest = Math.max(longest,event.duration);
    if (longest) get('#real-inp').textContent = format(longest);
  });
  get('#perf-interact').onclick = () => { get('#perf-feedback').textContent = 'Sample product is available.'; };

  button.onclick = async () => {
    const config = scenarios[select.value];
    select.disabled = button.disabled = true;
    area.querySelector('.late-resource')?.remove();
    result.replaceChildren();
    output.textContent = 'Loading simulated resource…';
    const started = performance.now();
    try {
      await new Promise((resolve) => setTimeout(resolve,config.delay));
      if (config.fail) { output.textContent = 'Simulated HTTP 503 after ' + config.delay + ' ms. Select Fast response and retry.'; return; }
      if (config.shift) {
        const late = document.createElement('p');
        late.className = 'late-resource';
        late.textContent = 'A late promotion loaded above the controls without reserved space.';
        area.prepend(late);
      }
      const list = document.createElement('ul');
      for (let i = 1; i <= config.rows; i++) {
        const item = document.createElement('li'); item.textContent = 'Fixture item ' + i; list.append(item);
      }
      result.replaceChildren(list);
      output.textContent = 'Configured delay: ' + config.delay + ' ms. Added ' + config.rows + ' items. Elapsed during the fixture run: ' + format(performance.now() - started) + '.';
    } finally { select.disabled = button.disabled = false; }
  };
})();
