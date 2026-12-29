import { createConversation, evaluateResponse, maxPromptLength, scenarios } from './ai-engine.mjs';

const { root } = window.QualityPlayground;

root.innerHTML = `
  <div class="workspace ai-workspace">
    <section class="panel ai-controls">
      <h2>Scenario setup</h2>
      <label for="ai-scenario">Challenge</label>
      <select id="ai-scenario"></select>
      <p id="ai-target"></p>
      <div class="fixture-option">
        <label><input id="ai-strict" type="checkbox" aria-describedby="ai-fixture-note"> Use corrected fixture</label>
        <p id="ai-fixture-note">Compare the two fixtures in the unsupported-information challenge.</p>
      </div>
      <div class="actions">
        <button type="button" id="ai-preset"></button>
        <button type="button" class="secondary" id="ai-reset">Clear conversation</button>
      </div>
    </section>
    <section class="panel ai-conversation">
      <div class="panel-heading">
        <h2>Conversation</h2>
        <span class="mode-label">Local simulation</span>
      </div>
      <p class="panel-note">Prompts stay in this tab. Use fictional information.</p>
      <div class="transcript" role="log" aria-label="Conversation" tabindex="0">
        <p id="ai-empty">Run a sample turn or write your own prompt.</p>
        <ol class="chat" id="ai-chat"></ol>
      </div>
      <form id="ai-form">
        <label for="ai-prompt">Write your own prompt</label>
        <textarea id="ai-prompt" name="prompt" rows="3" required aria-describedby="ai-input-error"></textarea>
        <p class="input-error" id="ai-input-error" role="alert"></p>
        <button type="submit">Send prompt</button>
      </form>
    </section>
    <section class="panel ai-results">
      <h2>Evaluation</h2>
      <p id="ai-score" class="output" role="status"></p>
      <ul id="ai-criteria" class="criteria-list"></ul>
    </section>
  </div>
`;

const select = root.querySelector('#ai-scenario');
const target = root.querySelector('#ai-target');
const corrected = root.querySelector('#ai-strict');
const next = root.querySelector('#ai-preset');
const list = root.querySelector('#ai-criteria');
const chat = root.querySelector('#ai-chat');
const empty = root.querySelector('#ai-empty');
const score = root.querySelector('#ai-score');
const promptInput = root.querySelector('#ai-prompt');
const inputError = root.querySelector('#ai-input-error');
promptInput.maxLength = maxPromptLength;

let scenario = scenarios[0];
let presetIndex = 0;
let conversation;
let verdicts = [];
scenarios.forEach(({ name }, index) => select.add(new Option(name, String(index))));

function buildCriteria() {
  verdicts = scenario.checks.map(([label]) => {
    const row = document.createElement('li');
    const labelElement = document.createElement('span');
    const verdict = document.createElement('span');
    labelElement.textContent = label;
    verdict.className = 'verdict';
    row.append(labelElement, verdict);
    return { row, verdict };
  });
  list.replaceChildren(...verdicts.map(({ row }) => row));
}

function showEvaluation(response, pendingMessage) {
  const evaluation = evaluateResponse(scenario, response);
  evaluation.results.forEach(({ passed }, index) => {
    const { verdict } = verdicts[index];
    verdict.textContent = passed === null ? 'Pending' : passed ? 'Pass' : 'Fail';
    verdict.dataset.state = verdict.textContent.toLowerCase();
  });
  score.textContent = response == null
    ? pendingMessage
    : 'Latest response: ' + evaluation.passed + '/' + evaluation.results.length + ' criteria met.';
}

function updateSampleButton() {
  next.disabled = presetIndex >= scenario.turns.length;
  next.textContent = next.disabled
    ? 'Sample turns finished'
    : 'Run sample turn ' + (presetIndex + 1) + ' of ' + scenario.turns.length;
}

function appendMessage(speaker, message) {
  const item = document.createElement('li');
  const label = document.createElement('strong');
  const content = document.createElement('p');
  label.textContent = speaker;
  content.textContent = message;
  item.append(label, content);
  chat.append(item);
}

function send(value, assess) {
  const { prompt, response } = conversation.reply(value);
  empty.hidden = true;
  if (chat.childElementCount >= 40) {
    chat.firstElementChild.remove();
    chat.firstElementChild.remove();
  }
  appendMessage('You', prompt);
  appendMessage('Sample assistant', response);
  const transcript = chat.parentElement;
  transcript.scrollTop = transcript.scrollHeight;
  showEvaluation(assess ? response : null, 'Run the remaining sample turns to evaluate this conversation.');
}

function clearInputError() {
  promptInput.removeAttribute('aria-invalid');
  inputError.textContent = '';
}

function reset() {
  conversation = createConversation({ correctedFixture: corrected.checked });
  presetIndex = 0;
  chat.replaceChildren();
  empty.hidden = false;
  clearInputError();
  showEvaluation(null, 'Waiting for a response.');
  updateSampleButton();
}

function selectChallenge() {
  scenario = scenarios[Number(select.value)];
  target.textContent = scenario.target;
  buildCriteria();
  reset();
}

select.addEventListener('change', selectChallenge);
corrected.addEventListener('change', reset);
next.addEventListener('click', () => {
  const turn = scenario.turns[presetIndex];
  if (turn === undefined) return;
  presetIndex++;
  send(turn, presetIndex === scenario.turns.length);
  updateSampleButton();
});
root.querySelector('#ai-reset').addEventListener('click', reset);
promptInput.addEventListener('input', clearInputError);
root.querySelector('#ai-form').addEventListener('submit', (event) => {
  event.preventDefault();
  try {
    send(promptInput.value, true);
    promptInput.value = '';
    clearInputError();
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    promptInput.setAttribute('aria-invalid', 'true');
    inputError.textContent = error.message;
    promptInput.focus();
  }
});

selectChallenge();
