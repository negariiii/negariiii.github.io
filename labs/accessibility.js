(() => {
  const { root } = window.QualityPlayground;
  const samples = [
    ['Missing image alternative','Non-text content · WCAG 1.1.1','Inspect the image’s accessible name. The chart conveys one key result.', '<h2>Checkout results</h2><img src="IMAGE" width="180" height="100">', '<h2>Checkout results</h2><img src="IMAGE" width="180" height="100" alt="Checkout completion increased from 62% to 81%.">', 'A meaningful image needs a text alternative conveying the same information.'],
    ['Heading hierarchy','Info and Relationships · WCAG 1.3.1','Use a heading list and examine how the sections are nested.', '<h1>Training</h1><h4>Automation exercises</h4><h2>Resources</h2>', '<h1>Training</h1><h2>Automation exercises</h2><h2>Resources</h2>', 'Headings communicate document structure. Use logical levels as titles and subtitles.'],
    ['Missing form label','Labels or Instructions · WCAG 3.3.2','Inspect how a screen reader identifies this text field.', '<h2>Early access</h2><input placeholder="Email">', '<h2>Early access</h2><label>Email <input type="email" placeholder="tester@example.com"></label>', 'A visible, programmatically associated label stays available while a field is being edited.'],
    ['Low text contrast','Contrast (Minimum) · WCAG 1.4.3','Compare the gray text against the white background.', '<h2>Receipt</h2><p style="color:#aaa">Payment status: paid</p>', '<h2>Receipt</h2><p style="color:#465671">Payment status: paid</p>', 'Normal text needs at least 4.5:1 contrast for WCAG AA, with limited exceptions.'],
    ['Keyboard-inaccessible control','Keyboard · WCAG 2.1.1','Try to Tab to the control and activate it with the keyboard.', '<h2>Shipping information</h2><span style="display:inline-block;background:#ddd;padding:10px">View shipping policy</span>', '<h2>Shipping information</h2><details><summary>View shipping policy</summary><p>Delivery takes 3–5 business days.</p></details>', 'Use native interactive controls so keyboard and assistive technology users can operate them.'],
    ['Missing focus indicator','Focus Visible · WCAG 2.4.7','Tab across both controls and check whether focus is visible.', '<h2>Choose a category</h2><style>button:focus{outline:none}</style><button>Hotels</button> <button>Trains</button>', '<h2>Choose a category</h2><style>button:focus-visible{outline:3px solid #235fc6;outline-offset:3px}</style><button>Hotels</button> <button>Trains</button>', 'A clear focus indicator helps keyboard users locate the currently focused control.'],
    ['Incorrect ARIA state','Name, Role, Value · WCAG 4.1.2','Compare the announced state with the panel’s visible state.', '<h2>Trip summary</h2><button aria-expanded="true" aria-controls="trip">Trip details</button><p id="trip" hidden>Sample itinerary.</p>', '<h2>Trip summary</h2><details><summary>Trip details</summary><p>Sample itinerary.</p></details>', 'Announced states must reflect actual UI states. Native disclosure controls keep their expanded state in sync.']
  ];
  const chart = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="180" height="100"><rect width="180" height="100" fill="#eef3fc"/><rect x="35" y="38" width="35" height="62" fill="#305aa1"/><rect x="100" y="19" width="35" height="81" fill="#204980"/></svg>');
  root.innerHTML = `
    <div class="workspace columns">
      <section class="panel">
        <h2>Inspect the demo</h2>
        <label>Accessibility issue <select id="a11y-select"></select></label>
        <p id="a11y-task"></p>
        <label><input id="a11y-fixed" type="checkbox"> Show corrected example</label><iframe title="Isolated accessibility example" id="a11y-frame" sandbox></iframe>
        <details><summary>Explanation and WCAG concept</summary>
          <p id="a11y-reference"></p>
          <p id="a11y-explanation"></p>
        </details>
      </section>
      <section class="panel">
        <h2>Inspection checklist</h2>
        <label><input type="checkbox"> Identify what the affected user needs to do.</label>
        <label><input type="checkbox"> Try to reach and operate every control with the keyboard.</label>
        <label><input type="checkbox"> Inspect the name, role, and state in the accessibility tree.</label>
        <label><input type="checkbox"> Check text contrast and heading structure.</label>
        <label><input type="checkbox"> Recheck the corrected example with the same method.</label>
        <p><a href="https://www.w3.org/WAI/WCAG22/quickref/">WCAG 2.2 Quick Reference</a>
        </p>
      </section>
    </div>
  `;
  const select = root.querySelector('#a11y-select'), fixed = root.querySelector('#a11y-fixed');
  samples.forEach(([title],index) => select.add(new Option(title,String(index))));
  function render() {
    const [,reference,task,broken,improved,explanation] = samples[Number(select.value)];
    root.querySelector('#a11y-task').textContent = task;
    root.querySelector('#a11y-reference').textContent = reference;
    root.querySelector('#a11y-explanation').textContent = explanation;
    root.querySelector('iframe').srcdoc = '<!doctype html><html lang="en"><title>Accessibility fixture</title><style>body{margin:16px;font:16px system-ui;color:#17233b;background:white} button,summary,input{font:inherit}</style><body>' + (fixed.checked ? improved : broken).replace('IMAGE',chart) + '</body></html>';
  }
  select.onchange = () => { fixed.checked = false; root.querySelector('details').open = false; render(); };
  fixed.onchange = render;
  render();
})();
