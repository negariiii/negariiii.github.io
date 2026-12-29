import { languages } from './studio-language.mjs';

export const inputLimits = {
  feature: 180, description: 3500, story: 2000, criteria: 6000, preconditions: 2400, rules: 4000, instructions: 1800
};
export const methods = ['steps', 'bdd', 'exploratory', 'scenario', 'api'];
export const coverage = ['positive', 'negative', 'boundary', 'equivalence', 'validation', 'errors', 'auth', 'integration', 'regression', 'edge', 'security'];
export const priorities = ['critical', 'high', 'medium', 'low'];
export const bases = ['confirmed', 'draft', 'manual'];
export const reviewKeys = ['gaps', 'risks', 'missing', 'assumptions', 'recommendations'];
export const columns = ['id','title','objective','preconditions','data','steps','expected','priority','type','reference','method','basis'];
export const caseTextLimits = { title:350, objective:1000, preconditions:2400, data:2200, expected:2200, reference:180 };
export const maxCases = 160;
export const maxStepLength = 1000;
export const websiteLimit = 500;
const maxInput = 16000;

const messageKeys = [
  'open', 'prepare', 'execute', 'compare', 'clarify', 'synthetic', 'verify', 'bdd', 'explore',
  'highLevel', 'apiPrepare', 'apiSend', 'explicit', 'noPreconditions', 'missingCriteria', 'ambiguous',
  'conflict', 'uncovered', 'assumeSynthetic', 'confirmDraft', 'noApi', 'capped', 'reviewCoverage',
  'requirement', 'expected', 'observation', 'environmentReady', 'recordDraft', 'feature', 'inputClass',
  'negative', 'boundary', 'equivalence', 'validation', 'errors', 'auth', 'integration', 'regression',
  'edge', 'security', 'positive', 'avoidAssertion', 'referToSource', 'reviewGenerated'
];

export const labels = (language) => {
  const pack = languages[language];
  const pairs = (keys, values) => Object.fromEntries(keys.map((key, index) => [key, values[index]]));
  return {
    ...pack, text: pairs(messageKeys, pack.common), columns: pairs(columns, pack.headings),
    type: pairs(coverage, pack.types), method: pairs(methods, pack.methods),
    priority: pairs(priorities, pack.priorities), basis: pairs(bases, pack.bases), reviewText: pairs(reviewKeys, pack.review)
  };
};

export const example = {
  fields: {
    feature:'Cart quantity validation',
    description:'Shoppers can update the number of items on a cart line. The cart requires at least one item per line.',
    story:'As a shopper, I want to update the cart quantity so I can buy the number of items I need.',
    criteria:'When a shopper enters 2 as the quantity, then the cart line displays 2 items.\nWhen a shopper enters 0 as the quantity, then the cart rejects the update and displays a quantity error.\nWhen a shopper enters a negative quantity, then the cart rejects the update and displays a quantity error.',
    preconditions:'The cart is open with one in-stock item.',
    rules:'Minimum quantity: 1 item.',
    instructions:'Use the same product for each case. Change only the quantity.'
  },
  methods:['steps','bdd'], coverage:['positive','negative','boundary'], priority:'high', language:'en'
};

const object = (value) => value && typeof value === 'object' && !Array.isArray(value);
const bounded = (value, limit) => typeof value === 'string' && value.length <= limit;
const picks = (values, options) => Array.isArray(values) && values.length > 0 && values.length <= options.length &&
  new Set(values).size === values.length && values.every((value) => options.includes(value));

export function publicWebsite(value) {
  if (typeof value !== 'string' || value.length > websiteLimit) throw new Error('Enter a public website URL.');
  if (!value.trim()) return null;
  let url;
  try { url = new URL(value.trim()); } catch { throw new Error('Enter a full HTTPS website URL.'); }
  const host = url.hostname;
  if (url.protocol !== 'https:' || url.username || url.password || url.port || url.search || url.hash ||
      !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:[a-z]{2,}|xn--[a-z0-9-]+)$/i.test(host) ||
      /\.(?:local|localhost|internal|test|invalid|example|onion|lan|home)$/i.test(host)) {
    throw new Error('Use a public HTTPS page URL without credentials, a custom port, query, or fragment.');
  }
  return url;
}

export function readSpec(data) {
  if (!object(data) || !object(data.fields)) throw new Error('Enter a feature description.');
  const fields = {};
  for (const [field,limit] of Object.entries(inputLimits)) {
    const value = data.fields[field] ?? '';
    if (!bounded(value,limit)) throw new Error('A requirement field exceeds its character limit.');
    fields[field] = value.trim().replace(/\r\n?/g,'\n');
  }
  if (!fields.feature) throw new Error('Enter a feature name.');
  if (!fields.description && !fields.story && !fields.criteria && !fields.rules) {
    throw new Error('Add a description, user story, acceptance criterion, or business rule.');
  }
  if (Object.values(fields).reduce((sum,value) => sum + value.length,0) > maxInput) {
    throw new Error('The combined requirements exceed 16,000 characters.');
  }
  if (!picks(data.methods,methods)) throw new Error('Choose at least one generation method.');
  if (!picks(data.coverage,coverage)) throw new Error('Choose at least one test coverage type.');
  if (!Object.hasOwn(languages,data.language) || !priorities.includes(data.priority)) {
    throw new Error('Choose a supported language and priority.');
  }
  const website = publicWebsite(data.website ?? '');
  return {fields, methods:[...data.methods], coverage:[...data.coverage], language:data.language, priority:data.priority,
    ...(website ? {website:website.href} : {})};
}

export const splitLines = (value) => value.replace(/\r\n?/g,'\n').split('\n').map((line) => line.trim()).filter(Boolean);
const textLines = (value) => splitLines(value).map((line) => line.replace(/^(?:[-*•]\s+|\d+[.)]\s+)/u,'')).filter(Boolean);
const oneLine = (value) => value.replace(/\s+/g,' ').trim();
const unique = (values) => [...new Set(values)];

export function sourceItems(fields) {
  const items = (value,prefix) => unique(textLines(value)).map((text,index) => ({id:prefix + '-' + (index + 1), text}));
  const references = [...items(fields.criteria,'AC'), ...items(fields.rules,'BR')];
  if (fields.description) references.push({id:'DESC',text:oneLine(fields.description)});
  if (fields.story) references.push({id:'US',text:oneLine(fields.story)});
  return references;
}

const classifiers = {
  negative: /reject|denied|block|forbid|must not|invalid|should not|not allowed|مجاز نیست|نامعتبر|رد شود|مرفوض|invalid|rechaz|abgelehnt|رفض|redded/i,
  boundary: /minim|maxim|at least|at most|threshold|\bboundary\b|کمینه|بیشینه|حداقل|حداکثر|الحد الأدنى|الحد الأقصى|en az|en fazla/i,
  auth: /permission|authorized|authorised|role|sign.in|login|مجوز|ورود به حساب|صلاحيات|مصادق|autoris|permis|yetki/i,
  integration: /integration|webhook|sync|یکپارچ|هماهنگ|تكامل|integraci|intégration|entegrasyon/i,
  errors: /timeout|unavailable|server error|retry|exception|استثنا|تلاش مجدد|مهلة|انقطاع|erreur serveur|error del servidor|zaman aşımı/i,
  validation: /required field|format|validat|mandatory|فیلد الزامی|قالب|تحقق|formato|formatı/i
};
const vague = /\b(?:appropriate|as needed|user-friendly|quickly|normally|usually|etc)\b|آسان|سریع|مناسب|عند الحاجة|approprié|rápido|geeignet|gerektiğinde/i;
const splitAction = /^(?:(?:when|wenn|quand|lorsque|cuando|هنگامی(?: که)?|وقتی(?: که)?|عندما|متى|eğer ki)\s+)?(.+?)[,،;]\s*(?:then|dann|alors|entonces|آنگاه|سپس|ثم|اذاً|o zaman)\s+(.+)$/iu;

function classify(text) {
  for (const [key, pattern] of Object.entries(classifiers)) if (pattern.test(text)) return key;
  return 'positive';
}

function lookForConflicts(items) {
  const result = [];
  for (let i=0; i<items.length; i++) {
    for (let j=i+1; j<items.length; j++) {
      const first=items[i], second=items[j];
      if (first.text.length > 500 || second.text.length > 500) continue;
      const normalize = (text) => oneLine(text.toLowerCase().replace(/[\p{P}]/gu,' '));
      const a=normalize(first.text), b=normalize(second.text);
      const unnegated = (text) => oneLine(text.replace(/\b(?:not|never|nicht|kein|pas|no|değil)\b|نمی‌تواند|نباید|لا يجوز/giu,' ').replace('must be','must'));
      if (a !== b && unnegated(a) === unnegated(b)) result.push(first.id + ' / ' + second.id);
      const min=/^(?:minimum|min)\s+(.+?)\s*[:=]\s*(\d+(?:\.\d+)?)/i;
      const max=/^(?:maximum|max)\s+(.+?)\s*[:=]\s*(\d+(?:\.\d+)?)/i;
      const crossed=(lower,upper)=>{
        const x=lower.match(min),y=upper.match(max);
        return x && y && x[1].toLowerCase()===y[1].toLowerCase() && Number(x[2])>Number(y[2]);
      };
      if (crossed(first.text,second.text) || crossed(second.text,first.text)) result.push(first.id + ' / ' + second.id);
    }
  }
  return unique(result).slice(0,12);
}

export function localReview(spec) {
  const t = labels(spec.language).text;
  const items = sourceItems(spec.fields).filter(({id}) => id.startsWith('AC-') || id.startsWith('BR-'));
  const apiInfo = /\b(GET|POST|PUT|PATCH|DELETE)\s+\/\S+/.test(Object.values(spec.fields).join('\n'));
  const gaps = [];
  if (!spec.fields.criteria) gaps.push(t.missingCriteria);
  if (!spec.fields.preconditions) gaps.push(t.noPreconditions);
  if (spec.methods.includes('api') && !apiInfo) gaps.push(t.noApi);
  gaps.push(...items.filter(({text}) => vague.test(text) || text.endsWith('?')).slice(0,10).map(({id}) => t.ambiguous + ' ' + id));
  const risks = lookForConflicts(items).map((pair) => t.conflict + ' ' + pair);
  const classified = new Set(items.flatMap(({text}) => {
    const types = Object.entries(classifiers).filter(([,pattern]) => pattern.test(text)).map(([key]) => key);
    return types.length ? types : ['positive'];
  }));
  const missing = spec.coverage.filter((key) => !classified.has(key)).map((key) => t.uncovered + ' ' + labels(spec.language).type[key]);
  return {
    gaps, risks, missing,
    assumptions:[t.assumeSynthetic],
    recommendations:[t.confirmDraft, ...(spec.methods.includes('api') ? [t.referToSource] : []),t.avoidAssertion,
      ...textLines(spec.fields.instructions).slice(0,5).map((line)=>line.slice(0,700))]
  };
}

function caseFor(spec,method,type,reference,allowExpected) {
  const language = labels(spec.language);
  const t = language.text;
  const quoted = oneLine(reference.text).slice(0,700);
  const pair = quoted.match(splitAction);
  const confirmed = allowExpected && (reference.id.startsWith('AC-') || reference.id.startsWith('BR-')) && !vague.test(quoted) && !quoted.endsWith('?') &&
    (Boolean(pair) || !['boundary','equivalence'].includes(type));
  const api = method === 'api';
  const endpointPattern = /\b(?:GET|POST|PUT|PATCH|DELETE)\s+\/[\w./{}?=&%:-]*/g;
  const endpoints = unique(Object.values(spec.fields).join('\n').match(endpointPattern) || []);
  const endpoint = (quoted.match(endpointPattern) || [])[0] || (endpoints.length === 1 ? endpoints[0] : '');
  const basis = confirmed && (!api || endpoint) ? 'confirmed' : 'draft';
  const action = pair?.[1] || quoted;
  const purpose = {steps:t.verify,bdd:t.bdd,exploratory:t.explore,scenario:t.highLevel,api:t.apiPrepare}[method];
  const setup = api ? t.apiPrepare + (endpoint ? ' ' + endpoint : '') : method === 'exploratory' ? t.explore : method === 'scenario' ? t.highLevel : t.open;
  const coverageAction = t[type] || t.positive;
  const sourceExpected = pair?.[2] || (t.explicit + ' ' + quoted);
  const bound = type === 'boundary' && quoted.match(/(?:minimum|maximum|at least|at most|حداقل|حداکثر|en az|en fazla)[^\d.,-]{0,40}(\d+)(?![\d.]|,\d)/i);
  const limit = bound ? Number(bound[1]) : NaN;
  const boundaryData = Number.isSafeInteger(limit) && limit >= 1 && limit < Number.MAX_SAFE_INTEGER
    ? new Intl.ListFormat(spec.language).format([limit-1,limit,limit+1].map((value)=>new Intl.NumberFormat(spec.language,{useGrouping:false}).format(value)))
    : '';
  return {
    title: (language.type[type] + ' · ' + (allowExpected ? action : t.reviewCoverage + ' ' + spec.fields.feature)).slice(0,350),
    objective: purpose + ' ' + action,
    preconditions: spec.fields.preconditions || t.noPreconditions,
    data: boundaryData ? coverageAction + ' ' + boundaryData + ' [' + reference.id + ']' : basis === 'confirmed' ? t.synthetic : coverageAction,
    steps: [setup, t.prepare, api ? (endpoint ? t.apiSend + ' ' + endpoint + ' [' + reference.id + ']' : t.referToSource) : (allowExpected ? t.execute + ' ' + action : coverageAction),
      basis === 'confirmed' ? t.compare : t.recordDraft],
    expected: basis === 'confirmed' ? sourceExpected : t.clarify,
    priority: spec.priority, type, reference:reference.id, method, basis
  };
}

export function generateLocal(spec) {
  const references = sourceItems(spec.fields);
  const criteria = references.filter(({id}) => /^(AC|BR)-/.test(id));
  const fallback = references.find(({id}) => id === 'DESC' || id === 'US') || criteria[0] || {id:'',text:spec.fields.feature};
  const review = localReview(spec);
  const rows = [];
  const methodBudget = Math.floor(maxCases / spec.methods.length);
  let capped = false;
  for (const method of spec.methods) {
    const seen = new Set();
    const planned = [];
    for (const item of criteria) {
      const inferred = classify(item.text);
      const type = spec.coverage.includes(inferred) ? inferred : inferred !== 'negative' && spec.coverage.includes('positive') ? 'positive' : null;
      if (!type) continue;
      const conflicts = review.risks.some((risk) => risk.split(/\s+/).includes(item.id));
      planned.push(caseFor(spec,method,type,item,!conflicts));
      seen.add(type);
    }
    const required = spec.coverage.filter((type)=>!seen.has(type)).map((type)=>{
      const source = type === 'boundary' ? criteria.find(({text})=>classifiers.boundary.test(text)) || fallback : fallback;
      return caseFor(spec,method,type,source,false);
    });
    const allowance = methodBudget - required.length;
    if (planned.length > allowance) {
      capped = true;
      const firstByType = [...seen].map((type)=>planned.find((row)=>row.type===type));
      const retained = new Set(firstByType);
      for (const row of planned) {
        if (retained.size >= allowance) break;
        retained.add(row);
      }
      rows.push(...planned.filter((row)=>retained.has(row)),...required);
    } else {
      rows.push(...planned,...required);
    }
  }
  if (capped) review.recommendations.push(labels(spec.language).text.capped);
  return {cases:rows,review};
}

export function regenerateLocal(spec, targets) {
  const references = sourceItems(spec.fields);
  return targets.map((target) => {
    const reference = references.find(({id}) => id === target.reference) || references[0] || {id:'',text:spec.fields.feature};
    const conflicts = localReview(spec).risks.some((risk) => risk.split(/\s+/).includes(reference.id));
    return caseFor({...spec,priority:target.priority},target.method,target.type,reference,target.basis === 'confirmed' && !conflicts);
  });
}

export function cleanCase(row) {
  if (!object(row)) throw new Error('Invalid test case.');
  const value = {};
  for (const [key,limit] of Object.entries(caseTextLimits)) {
    if (!bounded(row[key],limit)) throw new Error('Invalid test case field: ' + key);
    value[key] = row[key].trim();
  }
  if (!value.title || !value.objective || !value.expected) throw new Error('Add a title, objective, and expected result.');
  if (!Array.isArray(row.steps) || row.steps.length < 1 || row.steps.length > 20 ||
      !row.steps.every((step) => bounded(step,maxStepLength) && step.trim())) throw new Error('Add 1–20 execution steps, one per line.');
  for (const [key,options] of Object.entries({method:methods,type:coverage,priority:priorities,basis:bases})) {
    if (!options.includes(row[key])) throw new Error('Unknown test case field: ' + key);
    value[key] = row[key];
  }
  return {...value,steps:row.steps.map((step) => oneLine(step))};
}

export function validateResult(value,spec,targets=[]) {
  if (!object(value) || !Array.isArray(value.cases) || value.cases.length > maxCases || !object(value.review) ||
      (targets.length && value.cases.length !== targets.length)) throw new Error('The response did not contain the expected test case structure.');
  const references = sourceItems(spec.fields);
  const cases = value.cases.map((row,index) => {
    const clean = cleanCase(row);
    const target = targets[index];
    if (target ? (clean.method !== target.method || clean.type !== target.type || clean.priority !== target.priority) :
      (!spec.methods.includes(clean.method) || !spec.coverage.includes(clean.type) || clean.priority !== spec.priority)) {
      throw new Error('The response changed a selected method, coverage type, or priority.');
    }
    if ((clean.reference && !references.some(({id}) => clean.reference === id)) ||
        (clean.basis === 'confirmed' && !/^(?:AC|BR)-\d+$/.test(clean.reference)) || clean.basis === 'manual') {
      throw new Error('The response cited an unsupported requirement or basis.');
    }
    return clean;
  });
  const review = {};
  for (const key of reviewKeys) {
    const items = value.review[key];
    if (!Array.isArray(items) || items.length > 25 || !items.every((item) => bounded(item,700))) {
      throw new Error('The response did not contain a valid QA review.');
    }
    review[key] = unique(items.map((item) => item.trim()).filter(Boolean));
  }
  return {cases,review};
}
