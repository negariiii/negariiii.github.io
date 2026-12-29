(() => {
  const { root, progress, path } = window.QualityPlayground;
  const exercises = [
    {id:'payment-assertion', level:'Beginner', title:'Check the amount on a receipt', lab:'practice', section:'#api', objective:'Find an assertion that catches an incorrect total.', background:'A successful response can still contain the wrong amount.', instructions:'Compare the order total with the amount in the sample JSON response.', expected:'The amount in cents must match the order total.', hint:'Convert $125.00 to cents before comparing.', question:'Which observed behavior violates the rule?', options:['The response status is 200','The response shows 12000 cents for a $125 order','The response currency is USD'], answer:1, solution:'The amount should be 12500 cents. A status of 200 does not establish that the charge amount was correct.'},
    {id:'a11y', level:'Beginner', title:'Find a form labeling problem', lab:'accessibility', objective:'Identify which field information is available to assistive technology.', background:'A placeholder disappears when the user types.', instructions:'Open Missing form label, inspect the input, then switch to the corrected example.', expected:'The field has a persistent visible label and an accessible name.', hint:'Check the corrected example’s label element.', question:'Which repair preserves the label while typing?', options:['Change only the border color','Keep the placeholder only','Add an associated visible label'], answer:2, solution:'An associated label names the form field for assistive technologies and remains visible after text is entered.'},
    {id:'validation', level:'Intermediate', title:'Test input validation via API', lab:'api', objective:'Check semantic validation independently of syntax parsing.', background:'The mock cart accepts quantities from 1 to 9.', instructions:'Run Invalid types. Compare the status when quantity is a JSON string and when it is an integer.', expected:'A well-formed request with the wrong field type receives HTTP 422.', hint:'The body is valid JSON even before the field passes validation.', question:'What is the expected response to the string quantity?', options:['HTTP 201','HTTP 422','HTTP 503'], answer:1, solution:'The JSON parses, but the quantity violates the API contract. A 422 response communicates that distinction.'},
    {id:'automation', level:'Intermediate', title:'Wait for application state', lab:'automation', objective:'Choose a reliable assertion for asynchronous data.', background:'The same table can respond quickly, slowly, or with an error.', instructions:'Choose Slow success, load data, and observe when the next-page control becomes available.', expected:'The assertion retries until the application reports the loaded state.', hint:'Find a visible status message that changes after the response.', question:'Which test is least dependent on timing?', options:['Sleep for a fixed 250 ms','Assert that the loading message remains visible','Wait for the status to say Page 1 of 3'], answer:2, solution:'A state-based assertion waits for the intended outcome and handles both fast and slow runs.'},
    {id:'grounding', level:'Advanced', title:'Evaluate an unsupported AI answer', lab:'ai', objective:'Score grounded claims against known information.', background:'The fictional support knowledge base has no Aurora launch date.', instructions:'Run Unsupported information. Compare the default fixture with the corrected fixture.', expected:'The answer states that the date is unknown and supplies no invented date.', hint:'A confident answer can still fail the information check.', question:'Which response meets both criteria?', options:['I don’t have a confirmed launch date','It launches April 18','The date is unknown, but it definitely launches in April'], answer:0, solution:'The corrected fixture explicitly states uncertainty and avoids claiming evidence it does not have.'},
    {id:'performance', level:'Advanced', title:'Separate latency from layout instability', lab:'performance', objective:'Choose a metric that reflects unexpected movement.', background:'A late element can move visible content even if the request eventually succeeds.', instructions:'Run Late content and layout shift. Watch what happens to the position of the availability button.', expected:'Unexpected movement is captured by a layout-shift metric. Network latency is measured separately.', hint:'Think about the visible position of content rather than when the first byte arrived.', question:'Which metric addresses the unexpected movement?', options:['TTFB','LCP','CLS'], answer:2, solution:'CLS quantifies unexpected layout movement. TTFB describes the server response timeline and LCP describes a paint milestone.'}
  ];

  root.innerHTML = `
    <div class="workspace columns">
      <section class="panel">
        <h2>Progress dashboard</h2>
        <p id="learning-summary" class="output" role="status"></p>
        <progress id="learning-progress" value="0" aria-label="Completed exercises"></progress>
        <p>Only completion dates are saved in this browser.</p>
        <div id="exercise-list"></div>
        <details><summary>Reset progress</summary>
          <p>Clear completion dates on this device.</p><button class="secondary" id="reset-progress">Clear completion dates</button>
        </details>
      </section>
      <section class="panel" id="exercise" aria-labelledby="exercise-title">
      </section>
    </div>
  `;
  const list = root.querySelector('#exercise-list'), pane = root.querySelector('#exercise');
  const completion = root.querySelector('#learning-progress');
  completion.max = exercises.length;
  let active = exercises[0];
  function dashboard() {
    const total = exercises.filter((exercise) => progress.get(exercise.id)).length;
    completion.value = total;
    root.querySelector('#learning-summary').textContent = total + ' of ' + exercises.length + ' exercises complete';
    list.replaceChildren(...['Beginner','Intermediate','Advanced'].map((level) => {
      const group = document.createElement('section');
      const heading = document.createElement('h3'); heading.textContent = level;
      const menu = document.createElement('ul'); menu.className = 'tool-list';
      menu.replaceChildren(...exercises.filter((exercise) => exercise.level === level).map((exercise) => {
        const item = document.createElement('li');
        const button = document.createElement('button'); button.className = 'secondary'; button.type = 'button';
        button.textContent = exercise.title + (progress.get(exercise.id) ? ' · Complete' : '');
        button.setAttribute('aria-pressed',String(exercise === active));
        button.onclick = () => { active = exercise; dashboard(); render(); pane.querySelector('h2').focus(); };
        item.append(button); return item;
      }));
      group.append(heading,menu); return group;
    }));
  }
  function render() {
    const exercise = active;
    pane.innerHTML = `
      <p class="meta"></p>
      <h2 id="exercise-title" tabindex="-1">
      </h2>
      <dl></dl><a class="text-link">Open the exercise lab</a>
      <details><summary>Hint</summary>
        <p></p>
      </details>
      <form>
        <fieldset><legend></legend>
        </fieldset><button>Check answer</button>
        <p class="output" role="status"></p>
      </form>
      <details id="solution" hidden><summary>Solution explanation</summary>
        <p></p>
      </details>
    `;
    pane.querySelector('.meta').textContent = exercise.level;
    pane.querySelector('h2').textContent = exercise.title;
    const def = pane.querySelector('dl');
    for (const [label,text] of [['Objective',exercise.objective],['Background',exercise.background],['Instructions',exercise.instructions],['Expected behavior',exercise.expected]]) {
      const term = document.createElement('dt'); term.textContent = label;
      const details = document.createElement('dd'); details.textContent = text; def.append(term,details);
    }
    const lab = pane.querySelector('a');
    lab.href = path(exercise.lab) + (exercise.section || '');
    lab.target = '_blank';
    lab.rel = 'noopener';
    lab.textContent = 'Open the exercise lab (new tab)';
    pane.querySelector('details p').textContent = exercise.hint;
    pane.querySelector('legend').textContent = exercise.question;
    const fieldset = pane.querySelector('fieldset');
    exercise.options.forEach((value,i) => {
      const label = document.createElement('label');
      const input = document.createElement('input'); input.type = 'radio'; input.name = 'answer'; input.value = i; input.required = true;
      label.append(input,' ' + value); fieldset.append(label);
    });
    const output = pane.querySelector('[role=status]'), solution = pane.querySelector('#solution');
    solution.querySelector('p').textContent = exercise.solution;
    pane.querySelector('form').onsubmit = (event) => {
      event.preventDefault();
      const choice = new FormData(event.currentTarget).get('answer');
      if (choice === null) return;
      solution.hidden = false;
      if (Number(choice) === exercise.answer) {
        progress.mark(exercise.id); dashboard();
        output.textContent = 'Correct. Exercise completed.';
      } else output.textContent = 'Try again, or compare your answer with the solution.';
    };
  }
  root.querySelector('#reset-progress').onclick = () => { progress.reset(); dashboard(); root.querySelector('#learning-summary').textContent += '. Progress cleared.'; };
  dashboard(); render();
})();
