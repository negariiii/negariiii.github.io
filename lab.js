(() => {
  const site = window.QualityPlayground;
  const root = document.querySelector('#lab-root');
  const status = document.querySelector('#lab-status');
  const showError = (message) => { status.textContent = message; };
  const key = new URLSearchParams(location.search).get('lab');
  if (!Object.hasOwn(site.routes, key) || key === 'practice') {
    showError('Choose a lab from the navigation.');
    return;
  }
  const [title, description] = site.routes[key];
  document.title = title + ' | Quality Playground';
  document.querySelector('#page-title').textContent = title;
  document.querySelector('#page-description').textContent = description;
  document.querySelector('nav a[href="' + site.path(key) + '"]').setAttribute('aria-current', 'page');
  site.root = root;
  const script = document.createElement('script');
  if (key === 'ai' || key === 'studio') script.type = 'module';
  script.src = 'labs/' + key + '.js';
  script.addEventListener('error', () => {
    showError('This lab could not load. Return to All labs and try again.');
  }, { once: true });
  document.head.append(script);
})();
