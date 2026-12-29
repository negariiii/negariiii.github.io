(() => {
  const menu = document.querySelector('.workspace-menu');
  if (menu) {
    const compact = window.matchMedia('(max-width: 650px)');
    const syncMenu = () => { menu.open = !compact.matches; };
    syncMenu();
    compact.addEventListener('change', syncMenu);
  }

  const routes = {
    practice: ['QA Practice Lab', 'Practice assertions against a simulated payment response.'],
    ai: ['AI Testing Lab', 'Evaluate a simulated support chatbot against explicit expectations.'],
    api: ['API Testing Lab', 'Inspect local request and response behavior across a shopping API.'],
    bugs: ['Bug Hunting Lab', 'Investigate bugs in a store and an account manager.'],
    automation: ['Automation Playground', 'Automate stable targets, asynchronous states, uploads, and tables.'],
    accessibility: ['Accessibility Lab', 'Compare inaccessible examples with improved versions.'],
    performance: ['Performance Lab', 'Observe simulated latency, rendering, resource failures, and layout shifts.'],
    tools: ['Free QA Tools', 'Use 15 browser-based tools for fixtures, reports, and day-to-day QA.'],
    studio: ['QA Test Case Studio', 'Turn requirements into reviewable test cases, Gherkin, and exportable test suites.'],
    learning: ['Learning & Progress', 'Work through exercises from beginner to advanced.']
  };
  const path = (key) => key === 'practice' ? 'practice.html' : 'lab.html?lab=' + key;
  const progressKey = 'quality-playground:progress:v1';
  let progress = Object.create(null);
  try {
    const saved = JSON.parse(localStorage.getItem(progressKey) || '{}');
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) Object.assign(progress, saved);
  } catch { /* The exercises also work when storage is disabled. */ }

  window.QualityPlayground = {
    routes,
    path,
    progress: {
      get: (id) => typeof progress[id] === 'string' ? progress[id] : '',
      mark(id) {
        progress[id] = new Date().toISOString();
        try { localStorage.setItem(progressKey, JSON.stringify(progress)); } catch {}
      },
      reset() {
        progress = Object.create(null);
        try { localStorage.removeItem(progressKey); } catch {}
      }
    },
    download(filename, contents, type = 'text/plain;charset=utf-8') {
      const url = URL.createObjectURL(new Blob([contents], { type }));
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.hidden = true;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  };
})();
