import { languages } from './studio-language.mjs';
import {
  inputLimits, caseTextLimits, methods, coverage, priorities, reviewKeys, labels, example, maxCases, maxStepLength,
  readSpec, cleanCase, validateResult, generateLocal, regenerateLocal, splitLines, localReview, sourceItems, publicWebsite, websiteLimit
} from './studio-engine.mjs';
import { asGherkin, assertGherkin, exportFile, formats } from './studio-export.mjs';

const {root, download} = window.QualityPlayground;
const english = labels('en');
const steps = ['Describe feature','Select methods','Choose language','Set coverage','Review & generate'];
const inputLabels = {
  feature:'Feature name', description:'Feature description', story:'User story', criteria:'Acceptance criteria',
  preconditions:'Preconditions', rules:'Business rules', instructions:'Additional testing instructions'
};
const descriptions = {
  feature:'Cart quantity validation', description:'What does the feature do, and who uses it?',
  story:'As a guest, I want to … so that …', criteria:'Add one observable criterion per line. Given / When / Then is optional.',
  preconditions:'Environment, permissions, and any documented setup.',
  rules:'Limits, roles, allowed values, dependencies, and constraints.',
  instructions:'Include any test data, platforms, or coverage instructions.'
};
const storageKey = 'quality-playground:studio:v1';
const endpoint = new URL('api/studio-generate',location.href);
const defaultState = {
  website:'',
  fields:Object.fromEntries(Object.keys(inputLimits).map((field) => [field,''])),
  methods:['steps'], coverage:['positive','negative','boundary'], priority:'medium', language:'en'
};

const stylesheet = document.createElement('link');
stylesheet.rel = 'stylesheet';
stylesheet.href = 'studio.css';
document.head.append(stylesheet);
root.classList.add('studio');
root.innerHTML = [
  '<div class="studio-project actions" aria-label="Project controls">',
  '<button class="secondary" id="studio-example" type="button">Load cart example</button>',
  '<button class="secondary" id="studio-save" type="button">Save in this browser</button>',
  '<button class="secondary" id="studio-restore" type="button">Restore saved project</button>',
  '<button class="secondary" id="studio-reset" type="button">Reset workspace</button>',
  '</div>',
  '<p id="studio-status" role="status" class="studio-notice" hidden></p>',
  '<section id="studio-builder" aria-labelledby="studio-build-heading">',
  '<div class="studio-stepbar" aria-label="Generation steps"></div>',
  '<div class="studio-setup">',
  '<form class="panel studio-form" novalidate><h2 id="studio-build-heading" tabindex="-1"></h2><div id="studio-fields"></div>',
  '<div class="actions studio-wizard-actions"><button type="button" class="secondary" id="studio-back">Back</button>',
  '<button id="studio-next" type="submit">Continue</button></div></form>',
  '<aside class="panel studio-plan" aria-labelledby="studio-plan-heading"><h2 id="studio-plan-heading">Generation plan</h2><dl></dl>',
  '<p class="output">Local templates keep requirements in this tab unless you save the project to this browser.</p></aside>',
  '</div></section>',
  '<section id="studio-results" hidden aria-labelledby="studio-results-heading">',
  '<div class="studio-results-header"><div><p class="meta" id="studio-provenance"></p><h2 id="studio-results-heading" tabindex="-1">Test case workspace</h2></div>',
  '<button class="secondary" id="studio-edit-setup" type="button">Edit requirements</button></div>',
  '<section class="panel studio-workset" aria-labelledby="studio-table-heading"><h3 id="studio-table-heading">Test cases</h3>',
  '<div class="studio-filters"><label>Search cases <input id="studio-search" type="search" maxlength="160" placeholder="ID, title, reference"></label>',
  '<label>Priority filter <select id="studio-filter-priority"></select></label><label>Test type filter <select id="studio-filter-type"></select></label></div>',
  '<div class="actions studio-table-actions"><button id="studio-add" type="button">Add test case</button><button class="secondary" id="studio-regenerate" type="button">Regenerate selected</button>',
  '<span id="studio-case-count" class="output" role="status"></span></div>',
  '<div class="scroll-table studio-table-wrap"><table class="studio-table" aria-label="Test case list"><thead><tr></tr></thead><tbody></tbody></table></div>',
  '<p id="studio-empty" class="output" hidden></p></section>',
  '<div class="studio-output-grid"><section class="panel" aria-labelledby="studio-qa-heading"><h3 id="studio-qa-heading">QA Review</h3><div id="studio-review"></div></section>',
  '<section class="panel studio-export" aria-labelledby="studio-export-heading"><h3 id="studio-export-heading">Export center</h3>',
  '<div class="studio-filters studio-export-options"><label>Export scope <select id="studio-scope"><option value="all">All test cases</option><option value="selected">Selected test cases</option></select></label>',
  '<label>File format <select id="studio-format"></select></label></div>',
  '<button id="studio-download" type="button">Download file</button>',
  '<details class="studio-gherkin"><summary>Preview and edit Gherkin</summary>',
  '<label><input id="studio-outline" type="checkbox"> Use Scenario Outline and Examples</label>',
  '<label>Gherkin source <textarea id="studio-gherkin-text" rows="10" spellcheck="false" maxlength="2000000" wrap="off"></textarea></label>',
  '<div class="actions"><button type="button" class="secondary" id="studio-gherkin-check">Validate syntax</button>',
  '<button type="button" class="secondary" id="studio-gherkin-reset">Restore generated preview</button>',
  '<button type="button" class="secondary" id="studio-gherkin-copy">Copy Gherkin</button></div></details>',
  '<details><summary>Generation history</summary><ol id="studio-history"></ol><button type="button" class="secondary" id="studio-history-download">Download history</button></details>',
  '</section></div></section>',
  '<dialog class="studio-dialog" id="studio-editor" aria-labelledby="studio-editor-heading"><form id="studio-case-form" class="panel" novalidate>',
  '<h2 id="studio-editor-heading"></h2><div id="studio-editor-fields"></div><p id="studio-editor-error" role="alert"></p>',
  '<div class="actions"><button type="submit">Save test case</button><button class="secondary" id="studio-editor-cancel" type="button">Cancel</button></div></form></dialog>',
  '<dialog class="studio-dialog" id="studio-copy-dialog" aria-labelledby="studio-copy-heading"><div class="panel"><h2 id="studio-copy-heading">Copy content</h2>',
  '<label>Text to copy <textarea rows="7" readonly></textarea></label><button class="secondary" type="button">Close</button></div></dialog>',
  '<button type="button" class="secondary" id="studio-retry" hidden>Retry AI request</button>'
].join('');

let step = 0;
let state = structuredClone(defaultState);
let resultSpec = null;
let rows = [];
let review = {};
let research = null;
let nextId = 1;
let selected = new Set();
let provenance = '';
let history = [];
let gherkinDraft = null;
let mode = 'local';
let consent = false;
let accessCode = '';
let availability = null;
let busy = false;
let failedTask = null;
let editorId = null;

const q = (selector) => root.querySelector(selector);
const setup = q('.studio-form'), fields = q('#studio-fields'), plan = q('.studio-plan dl');
const builder = q('#studio-builder'), results = q('#studio-results'), status = q('#studio-status');
const tbody = q('.studio-table tbody'), header = q('.studio-table thead tr');
const exportScope = q('#studio-scope'), formatInput = q('#studio-format'), preview = q('#studio-gherkin-text');
const editor = q('#studio-editor'), editorFields = q('#studio-editor-fields');
const retryButton = q('#studio-retry'), editorError = q('#studio-editor-error');
status.after(retryButton);

const el = (tag,text,className) => {
  const node=document.createElement(tag);
  if (text !== undefined) node.textContent=text;
  if (className) node.className=className;
  return node;
};
const button = (text, action, className = 'secondary') => {
  const control = el('button',text,className); control.type='button';
  control.addEventListener('click',action);
  return control;
};
const option = (value,text) => new Option(text,value);
const fixedText = (node,key) => node.setAttribute('aria-label',key);

function announce(message, type='info') {
  status.hidden = !message;
  status.textContent = message;
  status.dataset.kind = type;
}

function control(label,type,value,{name='',limit=0,placeholder='',choices=[],dir='auto'}={}) {
  const wrapper = el('label',label);
  const input = el(type === 'textarea' ? 'textarea' : type === 'select' ? 'select' : 'input');
  if (type === 'select') input.replaceChildren(...choices.map(([key,text]) => option(key,text)));
  if (type === 'textarea') { input.rows=3; input.spellcheck=true; }
  if (input.tagName === 'INPUT') input.type=type;
  if (limit) input.maxLength=limit;
  if (placeholder) input.placeholder=placeholder;
  if (name) input.name=name;
  input.dir=dir;
  input.value=value;
  wrapper.append(input);
  return [wrapper,input];
}

function checkGroup(title,options,chosen,translator,onChange) {
  const group=el('fieldset',undefined,'studio-choice-group');
  group.append(el('legend',title));
  const grid=el('div',undefined,'studio-options');
  for (const key of options) {
    const label=el('label',undefined,'studio-option');
    const input=el('input'); input.type='checkbox'; input.checked=chosen.includes(key);
    input.value=key;
    input.onchange=() => onChange([...grid.querySelectorAll('input:checked')].map((check)=>check.value));
    label.append(input,el('span',translator[key]));
    grid.append(label);
  }
  group.append(grid);
  return group;
}

function showPlan() {
  const output = labels(state.language);
  const parts = [
    ['Feature',state.fields.feature || 'Untitled feature'],
    ...(state.website ? [['Website research',state.website]] : []),
    ['Methods',state.methods.map((key) => english.method[key]).join(', ') || 'None selected'],
    ['Output language',output.name],
    ['Coverage',state.coverage.length + ' test types'],
    ['Priority',english.priority[state.priority]]
  ];
  plan.replaceChildren(...parts.map(([title,text]) => {
    const node=el('div'); node.append(el('dt',title),el('dd',text)); return node;
  }));
}

function drawStep() {
  const bar=q('.studio-stepbar');
  bar.replaceChildren(...steps.map((title,index) => {
    const control=button((index+1) + '. ' + title,() => goToStep(index));
    if (index === step) control.setAttribute('aria-current','step');
    control.disabled=busy;
    return control;
  }));
  q('#studio-build-heading').textContent=steps[step];
  fields.replaceChildren();
  q('#studio-back').hidden=step===0;
  q('#studio-back').disabled=busy;
  q('#studio-next').textContent=busy ? 'Generating…' : step===4 ? 'Generate test cases' : 'Continue';
  q('#studio-next').disabled=busy;
  if (step === 0) {
    for (const key of Object.keys(inputLimits)) {
      const [wrapper,input]=control(inputLabels[key],key==='feature'?'text':'textarea',state.fields[key],{name:key,limit:inputLimits[key],placeholder:descriptions[key]});
      if (key === 'feature') input.required=true;
      input.oninput=() => {state.fields[key]=input.value; showPlan();};
      fields.append(wrapper);
      if (key === 'feature') {
        const [websiteLabel,websiteInput]=control('Public website URL (optional)','url',state.website || '',{
          name:'website',limit:websiteLimit,placeholder:'https://example.com/products',dir:'ltr'
        });
        const hint=el('p','Add a public page and describe the product task below. AI can look up public information on that domain.','output');
        hint.id='studio-website-hint';
        websiteInput.setAttribute('aria-describedby',hint.id);
        websiteInput.oninput=()=>{
          state.website=websiteInput.value;
          mode=state.website.trim()?'ai':'local';
          consent=false;
          showPlan();
        };
        fields.append(websiteLabel,hint);
      }
    }
    fields.append(el('p','Add at least one description, user story, acceptance criterion, or business rule.', 'output'));
  } else if (step === 1) {
    fields.append(checkGroup('Generation methods',methods,state.methods,english.method,(values)=>{state.methods=values; showPlan();}));
    fields.append(el('p','Choose one or more methods. Each row keeps its generation method and requirement reference.','output'));
  } else if (step === 2) {
    const [wrapper,input]=control('Output language','select',state.language,{choices:Object.entries(languages).map(([key,value])=>[key,value.name])});
    input.onchange=()=>{state.language=input.value;showPlan();};
    fields.append(wrapper,el('p','Local template instructions are localized. Quotes and requirement names stay in the language you entered. AI can generate the full prose in the selected language.','output'));
  } else if (step === 3) {
    fields.append(checkGroup('Test coverage',coverage,state.coverage,english.type,(values)=>{state.coverage=values;showPlan();}));
    const [wrapper,input]=control('Default priority','select',state.priority,{choices:priorities.map((key)=>[key,english.priority[key]])});
    input.onchange=()=>{state.priority=input.value;showPlan();};
    fields.append(wrapper);
  } else {
    const [wrapper,input]=control('Generation mode','select',mode,{choices:[['local','Local templates'],['ai','AI via server']]});
    input.onchange=()=>{mode=input.value;consent=false;accessCode='';drawStep();};
    fields.append(wrapper);
    if (mode === 'ai') {
      const available=availability?.enabled;
      const message = availability === null ? 'Checking AI availability…' : available ?
        'This request sends your requirements to ' + availability.provider + ' through the Studio server.' :
        'AI is not configured on this host. Switch to Local templates or configure the server integration.';
      fields.append(el('p',message,'output'));
      if (available) fields.append(el('p','Use public or synthetic requirements. Remove private company details, credentials, and sensitive customer information before sending a request.','output'));
      if (state.website?.trim()) fields.append(el('p',available && !availability.websiteResearch
        ? 'This provider supports test case generation but not website research. Use OpenAI or remove the URL.'
        : 'Research uses public pages on the supplied domain. The test cases are recommendations for you to run.', 'output'));
      if (available) {
        const label=el('label',undefined,'studio-option studio-consent');
        const checkbox=el('input'); checkbox.type='checkbox'; checkbox.checked=consent;
        checkbox.onchange=()=>{consent=checkbox.checked;};
        label.append(checkbox,el('span','I allow this Studio server and the configured AI provider to process the requirements I submit.'));
        fields.append(label);
        if (availability.accessCodeRequired) {
          const [wrap,code]=control('Studio access code','password',accessCode,{limit:512});
          code.autocomplete='off'; code.oninput=()=>{accessCode=code.value;};
          fields.append(wrap);
        }
      }
    } else {
      fields.append(el('p','Local templates use deterministic rules and identify cases that need your confirmation.','output'));
      if (state.website?.trim()) fields.append(el('p','The URL will be ignored in local mode. Select AI via server to look up the website.','output'));
    }
    try {
      const inspected=localReview(readSpec(state));
      const total=inspected.gaps.length + inspected.risks.length;
      fields.append(el('p',total ? total + ' requirement gaps or potential conflicts to review.' : 'No basic requirement gaps or conflicts detected.', 'output'));
    } catch { /* Earlier steps have direct validation. */ }
  }
  showPlan();
}

function goToStep(index) {
  if (busy) return;
  if (index>step) {
    if (!state.fields.feature.trim() || !['description','story','criteria','rules'].some((key)=>state.fields[key].trim())) {
      step=0;drawStep();q('#studio-build-heading').focus();
      announce('Enter a feature name and describe the behavior you want to test.','error');
      return;
    }
    if (index>1 && !state.methods.length) {
      step=1;drawStep();q('#studio-build-heading').focus();announce('Choose at least one generation method.','error');return;
    }
    try {publicWebsite(state.website || '');}
    catch (error) {
      step=0;drawStep();q('[name="website"]').focus();announce(error.message,'error');return;
    }
    if (index>3 && !state.coverage.length) {
      step=3;drawStep();q('#studio-build-heading').focus();announce('Choose at least one test coverage type.','error');return;
    }
  }
  step=index;drawStep();q('#studio-build-heading').focus();announce('');
}

function createId() {
  return 'TC-' + String(nextId++).padStart(3,'0');
}
function selectedRows() {
  return rows.filter((row)=>selected.has(row.id));
}
function exportRows() {
  return exportScope.value==='selected' ? selectedRows() : rows;
}
function resetFilters() {
  q('#studio-search').value='';
  q('#studio-filter-priority').value='';
  q('#studio-filter-type').value='';
}

async function remote(spec, targets) {
  if (availability?.enabled !== true) throw new Error('AI is unavailable on this host. Choose Local templates.');
  if (spec.website && !availability.websiteResearch) throw new Error('Website research requires the OpenAI provider. Remove the URL or choose Local templates.');
  if (!consent) throw new Error('Confirm permission to send these requirements to the AI provider.');
  if (targets.length>12) throw new Error('In AI mode, regenerate up to 12 selected cases at a time.');
  const headers={'Content-Type':'application/json'};
  if (accessCode) headers['X-Studio-Access-Code']=accessCode;
  const response=await fetch(endpoint,{method:'POST',headers,body:JSON.stringify({spec,targets,consent:true}),signal:AbortSignal.timeout(55_000)});
  const payload=await response.json().catch(()=>({}));
  if (!response.ok) throw new Error(payload.error || 'AI request failed. Retry or use local templates.');
  return {...validateResult(payload,spec,targets), provider:payload.provider, model:payload.model,
    research:validatedResearch(payload.research,spec.website)};
}

function validatedResearch(value, website) {
  if (!website || value?.website !== website || !Array.isArray(value.findings)) return null;
  const target=publicWebsite(website);
  const findings=value.findings.slice(0,12).flatMap((item)=>{
    try {
      const url=publicWebsite(item?.url);
      if (!url || !(url.hostname === target.hostname || url.hostname.endsWith('.' + target.hostname)) ||
          typeof item.finding !== 'string' || !item.finding.trim()) return [];
      return [{url:url.href,finding:item.finding.trim().slice(0,700)}];
    } catch {return [];}
  });
  return {website,findings};
}

function remember(spec,count,method,regenerated) {
  history.push({time:new Date().toISOString(),feature:spec.fields.feature,language:spec.language,mode:method,cases:count,operation:regenerated?'regenerated':'generated'});
  history=history.slice(-30);
}

async function generate(spec, modeForRun, targets=[]) {
  if (busy) return;
  const regenerated=targets.length>0;
  failedTask=null;retryButton.hidden=true;
  busy=true;
  drawStep();drawTable();
  announce(modeForRun==='ai' ? 'Waiting for the AI provider…' : 'Generating local test cases…');
  try {
    let output;
    if (modeForRun==='ai') output=await remote(spec,targets);
    else if (regenerated) output={cases:regenerateLocal(spec,targets),review};
    else output=generateLocal(spec);

    if (regenerated) {
      if (output.research) research=output.research;
      const replacements=new Map(targets.map((target,index)=>[target.id,output.cases[index]]));
      rows=rows.map((row)=>replacements.has(row.id) ? {...replacements.get(row.id),id:row.id} : row);
      review=Object.fromEntries(reviewKeys.map((key)=>[key,[...new Set([...(review[key] || []),...output.review[key]])].slice(0,25)]));
    } else {
      nextId=1;
      rows=output.cases.map((row)=>({...row,id:createId()}));selected=new Set();
      resultSpec=spec;
      review=output.review;gherkinDraft=null;
      research=output.research || null;
      resetFilters();
      exportScope.value='all';
    }
    provenance=(regenerated ? 'Selected cases regenerated with ' : 'Generated with ') + (modeForRun==='ai' ? (output.provider || 'configured AI') + (output.model ? ' · ' + output.model : '') : 'local templates');
    remember(spec,output.cases.length,modeForRun,regenerated);
    builder.hidden=true;results.hidden=false;
    renderResults();
    q('#studio-results-heading').focus();
    announce(output.cases.length ? (regenerated ? output.cases.length + ' selected cases updated.' : output.cases.length + ' test cases generated.') : 'The AI returned a review without cases. Check QA Review.');
  } catch (error) {
    announce(error.name==='TimeoutError' ? 'The request timed out. Retry or use local templates.' : error.message,'error');
    if (modeForRun==='ai') {failedTask=()=>generate(spec,modeForRun,targets);retryButton.hidden=false;}
  } finally {busy=false;drawStep();drawTable();}
}

setup.onsubmit=(event)=>{
  event.preventDefault();
  if (step<4) {goToStep(step+1);return;}
  try {const spec=readSpec(state);generate(spec,mode);}
  catch (error) {announce(error.message,'error');}
};
q('#studio-back').onclick=()=>goToStep(step-1);
q('#studio-edit-setup').onclick=()=>{
  if (busy) return;
  results.hidden=true;builder.hidden=false;step=0;drawStep();q('#studio-build-heading').focus();
};
retryButton.onclick=()=>failedTask?.();
q('#studio-example').onclick=()=>{
  if (busy) return;
  state=structuredClone(example);step=0;results.hidden=true;builder.hidden=false;drawStep();q('#studio-build-heading').focus();
  announce('Cart example loaded. Continue through the steps to generate cases.');
};

function drawReview(language) {
  const reviewRoot=q('#studio-review');
  reviewRoot.lang=resultSpec.language;reviewRoot.dir=language.direction;
  reviewRoot.replaceChildren(...reviewKeys.map((key)=>{
    const entries=review[key] || [];
    const detail=el('details');detail.open=Boolean(entries.length && ['gaps','risks'].includes(key));
    detail.append(el('summary',language.reviewText[key] + ' (' + entries.length + ')'));
    if (entries.length) {
      const list=el('ul');
      list.replaceChildren(...entries.map((item)=>el('li',item)));
      detail.append(list);
    }
    return detail;
  }));
  if (research || resultSpec.website) {
    const sources=el('details');sources.open=true;
    sources.append(el('summary','Website evidence'));
    if (!research?.findings.length) {
      sources.append(el('p',research ? 'No relevant public findings could be cited for this website.' : 'The site was not searched for this generation.'));
    } else {
      const list=el('ul');
      for (const {url,finding} of research.findings) {
        const link=el('a',new URL(url).hostname + new URL(url).pathname);
        link.href=url;link.target='_blank';link.rel='noopener noreferrer';
        const item=el('li');item.append(el('span',finding + ' '),link);list.append(item);
      }
      sources.append(list);
    }
    reviewRoot.prepend(sources);
  }
}

function moveCase(id,offset) {
  if (busy) return;
  const index=rows.findIndex((row)=>row.id===id);
  if (index<0 || index+offset<0 || index+offset>=rows.length) return;
  [rows[index],rows[index+offset]]=[rows[index+offset],rows[index]];
  drawTable();updateGherkin(true);
  const command=offset<0?'up':'down';
  const moved = q('[data-case-id="' + id + '"]');
  const next = moved?.querySelector('[data-move="' + command + '"]:not(:disabled)');
  (next || moved?.querySelector('[data-edit]'))?.focus();
  announce(id + ' reordered.');
}

function rowFor(item,language) {
  const row=el('tr');row.dataset.caseId=item.id;
  const choice=el('input');choice.type='checkbox';choice.checked=selected.has(item.id);choice.disabled=busy;
  fixedText(choice,'Select ' + item.id);
  choice.onchange=()=>{if(choice.checked)selected.add(item.id);else selected.delete(item.id);drawControls();};
  const mark=el('td');mark.append(choice);
  const title=el('td',undefined,'studio-case-title');const edit=button(item.title,()=>openEditor(item),'studio-case-link');
  edit.dataset.edit='';fixedText(edit,'Open ' + item.id + ' ' + item.title);edit.disabled=busy;
  title.append(el('small',item.id + (item.reference ? ' · ' + item.reference : '')),edit);
  const type=el('td');type.append(el('span',language.type[item.type]),el('small',language.method[item.method]));
  const priorityCell=el('td');const priority=el('span',language.priority[item.priority],'studio-priority');priority.dataset.level=item.priority;
  priorityCell.append(priority,el('small',language.basis[item.basis]));
  const actions=el('td',undefined,'studio-row-actions');
  const actionList=el('div');
  const up=button('↑',()=>moveCase(item.id,-1)),down=button('↓',()=>moveCase(item.id,1));
  up.dataset.move='up';down.dataset.move='down';
  fixedText(up,'Move ' + item.id + ' up');fixedText(down,'Move ' + item.id + ' down');
  up.disabled=busy || rows[0]===item;down.disabled=busy || rows.at(-1)===item;
  const duplicate=button('Duplicate',()=>{
    if (busy || rows.length>=maxCases) return;
    const copy={...item,id:createId(),steps:[...item.steps],basis:'manual'};
    rows.splice(rows.indexOf(item)+1,0,copy);drawTable();updateGherkin(true);
    q('[data-case-id="' + copy.id + '"] [data-edit]')?.focus();announce(copy.id + ' duplicated.');
  });
  duplicate.disabled=busy || rows.length>=maxCases;fixedText(duplicate,'Duplicate ' + item.id);
  actionList.append(up,down,duplicate);actions.append(actionList);
  row.append(mark,title,type,priorityCell,actions);
  return row;
}

function visibleRows() {
  const search=q('#studio-search').value.trim().toLocaleLowerCase();
  const priority=q('#studio-filter-priority').value;
  const type=q('#studio-filter-type').value;
  return rows.filter((row)=> (!priority || row.priority===priority) && (!type || row.type===type) &&
    (!search || [row.id,row.title,row.objective,row.data,row.expected,row.reference,...row.steps].some((value)=>value.toLocaleLowerCase().includes(search))));
}

function drawControls() {
  if (!resultSpec) return;
  const visible=visibleRows(), count=visible.filter((row)=>selected.has(row.id)).length;
  const choose=q('#studio-select-visible');
  if (choose) {choose.checked=visible.length>0 && count===visible.length;choose.indeterminate=count>0 && count<visible.length;choose.disabled=busy || !visible.length;}
  q('#studio-case-count').textContent=visible.length + ' of ' + rows.length + ' shown · ' + selected.size + ' selected';
  q('#studio-regenerate').disabled=busy || !selected.size;
  q('#studio-add').disabled=busy || rows.length>=maxCases;
  const available=exportRows().length>0;
  q('#studio-download').disabled=busy || !available;
  q('#studio-gherkin-check').disabled=busy || !available;
  q('#studio-gherkin-copy').disabled=busy || !available;
  q('#studio-gherkin-reset').disabled=busy || !available;
  preview.disabled=busy || !available;
  updateGherkin();
}

function drawTable() {
  if (!resultSpec) return;
  const language=labels(resultSpec.language);
  const shown=visibleRows();
  const check=el('input');check.type='checkbox';check.id='studio-select-visible';
  fixedText(check,'Select all visible cases');
  check.onchange=()=>{
    for (const row of shown) if (check.checked) selected.add(row.id); else selected.delete(row.id);
    drawTable();q('#studio-select-visible').focus();
  };
  const cell=el('th');cell.scope='col';cell.append(check);
  const labelsForHeader=['title','type','priority'].map((key)=>language.columns[key]);
  header.replaceChildren(cell,...[...labelsForHeader,'Actions'].map((name)=>{const head=el('th',name);head.scope='col';return head;}));
  q('.studio-table').lang=resultSpec.language; q('.studio-table').dir=language.direction;
  tbody.replaceChildren(...shown.map((item)=>rowFor(item,language)));
  const empty=q('#studio-empty');empty.hidden=shown.length>0;
  empty.textContent=rows.length ? 'No test cases match the filters.' : 'No cases yet. Add a case or update your requirements.';
  drawControls();
}

function formatChoices(input,keys,dictionary,title) {
  const active=input.value;
  input.replaceChildren(option('',title),...keys.map((key)=>option(key,dictionary[key])));
  if (keys.includes(active)) input.value=active;
}

function renderResults() {
  const language=labels(resultSpec.language);
  q('#studio-provenance').textContent=provenance;
  formatChoices(q('#studio-filter-priority'),priorities,english.priority,'All priorities');
  formatChoices(q('#studio-filter-type'),coverage,english.type,'All test types');
  drawReview(language);drawTable();
  q('#studio-history').replaceChildren(...history.slice().reverse().map((entry)=>
    el('li',new Date(entry.time).toLocaleString() + ' · ' + entry.feature + ' · ' + entry.cases + ' ' + entry.operation + ' · ' + entry.mode)));
}

function openEditor(item) {
  if (busy) return;
  editorId=item?.id || null;
  const language=labels(resultSpec.language);
  const defaults={title:'',objective:'',preconditions:resultSpec.fields.preconditions,data:'',steps:[],expected:'',reference:'',priority:resultSpec.priority,type:resultSpec.coverage[0],method:resultSpec.methods[0],basis:'manual'};
  const data=item || defaults;
  q('#studio-editor-heading').textContent=item ? 'Test case ' + item.id : 'Add test case';
  editorFields.lang=resultSpec.language;editorFields.dir=language.direction;
  editorFields.replaceChildren();
  for (const key of ['title','objective','preconditions','data','steps','expected','priority','type','reference','method','basis']) {
    const values={priority:language.priority,type:language.type,method:language.method,basis:language.basis}[key];
    const type=values?'select':key==='title'||key==='reference'?'text':'textarea';
    const value=key==='steps'?data.steps.join('\n'):data[key];
    const limit=key==='steps'?12000:caseTextLimits[key] || 0;
    const [wrap,input]=control(language.columns[key],type,value,{name:key,limit,choices:values?Object.entries(values):[],dir:values?'auto':language.direction});
    if (['title','objective','expected','steps'].includes(key)) input.required=true;
    editorFields.append(wrap);
    if (key==='steps') {
      const hint=el('small','Enter one actionable step per line.');
      input.setAttribute('aria-describedby','studio-steps-hint');hint.id='studio-steps-hint';editorFields.append(hint);
    }
  }
  editorError.textContent='';
  q('#studio-editor-copy')?.remove();q('#studio-editor-delete')?.remove();
  if (item) {
    const copy=button('Copy case',()=>copyText(caseText(item,language)));copy.id='studio-editor-copy';
    const remove=button('Delete case',()=>{
      if (!confirm('Delete ' + item.id + ' from this project?')) return;
      rows=rows.filter((row)=>row.id!==item.id);selected.delete(item.id);editor.close();drawTable();updateGherkin(true);
      q('#studio-add').focus();announce(item.id + ' deleted.');
    });
    remove.id='studio-editor-delete';remove.classList.add('studio-danger');
    q('#studio-case-form .actions').append(copy,remove);
  }
  editor.showModal();
  editorFields.querySelector('input').focus();
}

function caseText(item,language) {
  return [item.id + ' · ' + item.title, ...['objective','preconditions','data','steps','expected','priority','type','reference','method','basis'].map((key)=>{
    const value=key==='steps'?item.steps.map((line,index)=>(index+1) + '. ' + line).join('\n') : ((language[key]?.[item[key]]) || item[key]);
    return language.columns[key] + ':\n' + value;
  })].join('\n\n');
}

q('#studio-case-form').onsubmit=(event)=>{
  event.preventDefault();
  if (busy) return;
  try {
    const data=Object.fromEntries(new FormData(event.currentTarget));
    data.steps=splitLines(data.steps || '');
    if (data.steps.some((line)=>line.length>maxStepLength)) throw new Error('Each step must be at most 1,000 characters.');
    const cleaned=cleanCase(data);
    if (cleaned.basis==='confirmed' && !sourceItems(resultSpec.fields).some(({id})=>id===cleaned.reference && /^(AC|BR)-/.test(id))) {
      throw new Error('Use an existing acceptance criterion or business rule to mark the case “From requirement”.');
    }
    const row={...cleaned,id:editorId || createId()};
    if (editorId) rows=rows.map((item)=>item.id===editorId?row:item);
    else rows.push(row);
    editor.close();drawTable();updateGherkin(true);
    q('[data-case-id="' + row.id + '"] [data-edit]')?.focus();announce(row.id + ' saved.');
  } catch (error) {editorError.textContent=error.message;}
};
q('#studio-editor-cancel').onclick=()=>editor.close();
q('#studio-add').onclick=()=>openEditor();
q('#studio-regenerate').onclick=()=>{const targets=selectedRows();if(targets.length)generate(resultSpec,mode,targets);};
for (const id of ['studio-search','studio-filter-priority','studio-filter-type']) q('#'+id).addEventListener('input',drawTable);

function previewKey() {
  return JSON.stringify([resultSpec?.language,resultSpec?.fields.feature,exportScope.value,q('#studio-outline').checked,exportRows()]);
}

let lastPreviewKey = '';
function updateGherkin(force=false) {
  if (!resultSpec) return;
  const key=previewKey();
  if (!force && key===lastPreviewKey) return;
  lastPreviewKey=key;
  const scope=exportRows();
  preview.lang=resultSpec.language;preview.dir=labels(resultSpec.language).direction;
  preview.value=!scope.length ? '' : gherkinDraft?.key===key ? gherkinDraft.text :
    asGherkin(resultSpec,scope,{outline:q('#studio-outline').checked});
}

async function copyText(value) {
  if (!value) return;
  try {await navigator.clipboard.writeText(value);announce('Copied to clipboard.');}
  catch {
    const dialog=q('#studio-copy-dialog'), text=dialog.querySelector('textarea');
    text.value=value;dialog.showModal();text.select();
  }
}

q('#studio-copy-dialog button').onclick=()=>q('#studio-copy-dialog').close();
preview.oninput=()=>{gherkinDraft={key:previewKey(),text:preview.value};};
exportScope.onchange=()=>drawControls();
q('#studio-outline').onchange=()=>updateGherkin(true);
q('#studio-gherkin-reset').onclick=()=>{gherkinDraft=null;updateGherkin(true);announce('Generated Gherkin restored.');};
q('#studio-gherkin-copy').onclick=()=>copyText(preview.value);
q('#studio-gherkin-check').onclick=async()=>{
  try {await assertGherkin(preview.value,exportRows().length);announce('Gherkin syntax validated.');}
  catch (error) {announce(error.message,'error');}
};

for (const [key,[,label]] of Object.entries(formats)) formatInput.add(option(key,label));
q('#studio-download').onclick=async()=>{
  const scope=exportRows(),type=formatInput.value;
  if (!scope.length || busy) return;
  const downloadButton=q('#studio-download');
  downloadButton.disabled=true;
  try {
    const file=await exportFile(type,resultSpec,scope,{gherkinText:preview.value,outline:q('#studio-outline').checked});
    download(file.filename,file.contents,file.mime);announce('Downloaded ' + scope.length + ' test cases as ' + formats[type][1] + '.');
  } catch (error) {announce(error.message,'error');}
  finally {downloadButton.disabled=busy || !exportRows().length;}
};

q('#studio-history-download').onclick=()=>{
  if (!history.length) {announce('Generate cases to create a history entry.');return;}
  download('qa-studio-history.json',JSON.stringify(history,null,2),'application/json;charset=utf-8');
};

function serializeProject() {
  return {version:1,state,resultSpec,rows,review,research,nextId,provenance,history,gherkinDraft};
}
function loadProject(saved) {
  if (!saved || saved.version!==1 || !saved.state || !Array.isArray(saved.rows) || saved.rows.length>maxCases) throw new Error('Invalid saved project.');
  const restored=structuredClone(defaultState);
  if (typeof saved.state.website==='string') restored.website=saved.state.website.slice(0,websiteLimit);
  for (const [key,limit] of Object.entries(inputLimits)) {
    if (typeof saved.state.fields?.[key]==='string') restored.fields[key]=saved.state.fields[key].slice(0,limit);
  }
  if (Object.hasOwn(languages,saved.state.language)) restored.language=saved.state.language;
  if (priorities.includes(saved.state.priority)) restored.priority=saved.state.priority;
  if (Array.isArray(saved.state.methods)) restored.methods=methods.filter((key)=>saved.state.methods.includes(key));
  if (Array.isArray(saved.state.coverage)) restored.coverage=coverage.filter((key)=>saved.state.coverage.includes(key));
  const spec=saved.resultSpec ? readSpec(saved.resultSpec):null;
  const cases=saved.rows.map((item)=>{
    if (typeof item.id!=='string' || !/^TC-\d{3,8}$/.test(item.id)) throw new Error('Invalid saved case identifier.');
    return {...cleanCase(item),id:item.id};
  });
  if (new Set(cases.map(({id})=>id)).size!==cases.length || (cases.length && !spec)) throw new Error('Invalid saved case set.');
  state=restored;
  resultSpec=spec;
  research=validatedResearch(saved.research,spec?.website);
  rows=cases;selected=new Set();step=0;mode='local';consent=false;accessCode='';
  review=Object.fromEntries(reviewKeys.map((key)=>[key,Array.isArray(saved.review?.[key]) ? saved.review[key].filter((value)=>typeof value==='string').slice(0,25).map((value)=>value.slice(0,700)) : []]));
  nextId=1+Math.max(0,...cases.map((item)=>Number(item.id.slice(3))));
  if (Number.isSafeInteger(saved.nextId) && saved.nextId>nextId && saved.nextId<100000000) nextId=saved.nextId;
  provenance=typeof saved.provenance==='string' ? saved.provenance.slice(0,250) : 'Restored project';
  history=(Array.isArray(saved.history)?saved.history:[]).filter((entry)=>entry && typeof entry.feature==='string' && typeof entry.time==='string').slice(-30);
  gherkinDraft=saved.gherkinDraft && typeof saved.gherkinDraft.key==='string' && typeof saved.gherkinDraft.text==='string' && saved.gherkinDraft.text.length<=2000000 ? saved.gherkinDraft : null;
  failedTask=null;retryButton.hidden=true;lastPreviewKey='';resetFilters();exportScope.value='all'; builder.hidden=Boolean(spec);results.hidden=!spec;
  drawStep();
  if (spec) renderResults();
}

q('#studio-save').onclick=()=>{
  if (busy) return;
  try {localStorage.setItem(storageKey,JSON.stringify(serializeProject()));announce('Saved to this browser. Saving again replaces the previous project.');}
  catch {announce('This browser could not save the project. Export your work to keep a copy.','error');}
};
q('#studio-restore').onclick=()=>{
  if (busy) return;
  try {
    const value=localStorage.getItem(storageKey);
    if (!value) {announce('No saved project in this browser.');return;}
    if ((rows.length || Object.values(state.fields).some((value)=>value.trim())) && !confirm('Replace the current workspace with the saved project?')) return;
    loadProject(JSON.parse(value));announce('Saved project restored.');
  } catch (error) {announce('Could not restore the saved project. ' + error.message,'error');}
};
q('#studio-reset').onclick=()=>{
  if (busy || !confirm('Clear the current workspace? A saved browser project stays available to restore.')) return;
  loadProject({version:1,state:defaultState,rows:[]});announce('Workspace reset.');
};

drawStep();
fetch(endpoint,{method:'GET',cache:'no-store',signal:AbortSignal.timeout(5000)})
  .then((response)=>response.ok?response.json():({enabled:false}))
  .then((value)=>{availability=value;})
  .catch(()=>{availability={enabled:false};})
  .finally(()=>{if(step===4 && mode==='ai' && !busy) drawStep();});
