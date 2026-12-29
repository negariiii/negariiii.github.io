import assert from 'node:assert/strict';
import {test} from 'node:test';
import {languages} from '../labs/studio-language.mjs';
import {asGherkin,assertGherkin,exportFile} from '../labs/studio-export.mjs';
import {
  coverage, methods, generateLocal, readSpec, example, labels, regenerateLocal, validateResult, localReview, inputLimits, publicWebsite
} from '../labs/studio-engine.mjs';
import {endpointStatus,generateAi,matchesOrigin} from '../server/studio-provider.mjs';
import {unzipSync,strFromU8} from '../vendor/fflate.mjs';

const rowsFrom = (cases) => cases.map((row,index)=>({...row,id:'TC-' + String(index+1).padStart(3,'0')}));
const draft = (values) => readSpec({...example,...values,fields:{...example.fields,...values?.fields}});
const openAi = {STUDIO_AI_PROVIDER:'openai',STUDIO_AI_KEY:'fixture-key',STUDIO_AI_MODEL:'fixture-model'};
const liveFixture = (value) => ({ status:'completed',output:[{ type:'message',content:[{type:'output_text',text:JSON.stringify(value)}]}] });
const jsonResult = (payload,status=200) => new Response(JSON.stringify(payload),{status,headers:{'Content-Type':'application/json'}});
const selectionSpec=draft({coverage:['positive'],methods:['steps']});
const fixture=generateLocal(selectionSpec);

for (const language of Object.keys(languages)) {
  test('all five methods generate and both Gherkin formats parse in ' + language,async()=>{
    const spec=draft({methods,coverage,language});
    const result=generateLocal(spec);
    assert.deepEqual(new Set(result.cases.map((row)=>row.method)),new Set(methods));
    assert.deepEqual(new Set(result.cases.map((row)=>row.type)),new Set(coverage));
    assert.ok(result.cases.every((row)=>row.priority===spec.priority && row.steps.length>=3));
    assert.deepEqual(validateResult(result,spec).review,result.review);
    const cases=rowsFrom(result.cases.slice(0,7));
    const text=asGherkin(spec,cases);
    const outline=asGherkin(spec,cases,{outline:true});
    const doc=await assertGherkin(text,cases.length);
    assert.equal(doc.language,language);
    assert.ok(doc.children.some((node)=>node.background));
    assert.ok(doc.children.some((node)=>node.scenario));
    const parsedOutline=await assertGherkin(outline,cases.length);
    assert.equal(parsedOutline.children.find((node)=>node.scenario).scenario.examples[0].tableBody.length,1);
    assert.match(outline,new RegExp(labels(language).gherkin[9] + ':'));
    assert.equal(languages[language].direction,['fa','ar'].includes(language)?'rtl':'ltr');
  });
}

test('flags missing criteria, wording gaps and conflicts without inventing results',()=>{
  const missing=draft({fields:{criteria:'',rules:'',preconditions:''}});
  assert.equal(localReview(missing).gaps.length,2);
  assert.ok(generateLocal(missing).cases.every((row)=>row.basis==='draft'));
  const conflict=draft({fields:{criteria:'Guests must confirm.\nGuests must not confirm.\nPerformance should be quick, etc.'}});
  const found=generateLocal(conflict);
  assert.match(found.review.risks.join(' '),/AC-1 \/ AC-2/);
  assert.match(found.review.gaps.join(' '),/AC-3/);
  assert.ok(found.cases.filter((row)=>/AC-[12]/.test(row.reference)).every((row)=>row.basis==='draft'));
  const agreement=draft({fields:{rules:'Minimum nights: 3\nMaximum nights: 2'}});
  assert.match(localReview(agreement).risks.join(' '),/BR-1 \/ BR-2/);
  assert.throws(()=>readSpec({...example,fields:{feature:' '}}),/feature name/i);
  assert.throws(()=>draft({fields:{criteria:'x'.repeat(inputLimits.criteria+1)}}),/character limit/i);
  assert.throws(()=>draft({methods:[]}),/generation method/i);
  assert.throws(()=>draft({coverage:[]}),/coverage type/i);
});

test('regeneration retains the selected method, test type and priority',()=>{
  const spec=draft();
  const [target]=generateLocal(spec).cases.map((row)=>({...row,priority:'critical'}));
  const [rebuilt]=regenerateLocal(spec,[target]);
  assert.equal(rebuilt.method,target.method);
  assert.equal(rebuilt.type,target.type);
  assert.equal(rebuilt.priority,'critical');
});

test('local coverage stays bounded without starving later methods and derives explicit integer boundaries',()=>{
  const criteria=Array.from({length:85},(_,index)=>'When shopper chooses option ' + index + ', then the updated cart opens.').join('\n');
  const spec=draft({methods,coverage,fields:{criteria}});
  const result=generateLocal(spec);
  assert.ok(result.cases.length<=160);
  for (const method of methods) assert.deepEqual(new Set(result.cases.filter((row)=>row.method===method).map((row)=>row.type)),new Set(coverage));
  assert.ok(result.review.recommendations.includes(labels('en').text.capped));
  const boundary=result.cases.find((row)=>row.type==='boundary' && row.reference==='BR-1');
  assert.match(boundary.data,/0, 1, and 2/);
  assert.equal(boundary.basis,'draft');
});

test('all export formats contain only the supplied rows and workbook metadata is valid',async()=>{
  const spec=draft({language:'fa'});
  const [row]=rowsFrom(generateLocal(spec).cases);
  const selected={...row,title:'=SUM(A1:A5)',steps:['Enter a sample.', 'Verify the result.']};
  const json=JSON.parse((await exportFile('json',spec,[selected])).contents);
  assert.deepEqual(json.cases,[selected]);
  const csv=(await exportFile('csv',spec,[selected])).contents;
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes("\"'=SUM(A1:A5)\""));
  assert.match(csv,/Enter a sample\./);
  assert.match((await exportFile('md',spec,[selected])).contents,/1\. Enter a sample\./);
  const gherkin=await exportFile('feature',spec,[selected]);
  assert.equal((await assertGherkin(gherkin.contents,1)).language,'fa');
  await assert.rejects(exportFile('feature',spec,[selected],{gherkinText:'Feature: broken\n  ???'}),/scenario/i);
  const workbook=await exportFile('xlsx',spec,[selected]);
  assert.deepEqual([...workbook.contents.slice(0,2)],[80,75]);
  const files=unzipSync(workbook.contents);
  const sheet=strFromU8(files['xl/worksheets/sheet1.xml']);
  assert.match(sheet,/autoFilter ref="A1:L2"/);
  assert.match(sheet,/topLeftCell="A2".*state="frozen"/);
  assert.match(sheet,/rightToLeft="1"/);
  assert.match(sheet,/t="inlineStr"/);
  assert.match(sheet,/=SUM\(A1:A5\)/);
  assert.doesNotMatch(sheet,/<f>/);
  assert.ok(files['xl/styles.xml']);
});

test('AI is disabled by default and rejects missing consent or access before external calls',async()=>{
  assert.deepEqual(endpointStatus({}),{enabled:false});
  assert.deepEqual(endpointStatus(openAi),{enabled:true,provider:'OpenAI',accessCodeRequired:false,websiteResearch:true});
  const fetchImpl=()=>{throw new Error('must not fetch');};
  await assert.rejects(generateAi({spec:selectionSpec,consent:true},{env:{},fetchImpl}),{status:503});
  await assert.rejects(generateAi({spec:selectionSpec},{env:openAi,fetchImpl}),{status:400});
  await assert.rejects(generateAi({spec:selectionSpec,consent:true},{env:{...openAi,STUDIO_ACCESS_CODE:'local-only'},fetchImpl}),{status:401});
  assert.equal(matchesOrigin({headers:{origin:'https://test.example',host:'test.example'}},{}),true);
  assert.equal(matchesOrigin({headers:{origin:'https://other.example',host:'test.example'}},{}),false);
});

test('real provider contract uses server-only auth and strict schema',async()=>{
  const result=await generateAi({spec:selectionSpec,consent:true},{
    env:openAi,client:'schema-openai',
    async fetchImpl(url,request){
      assert.equal(url,'https://api.openai.com/v1/responses');
      assert.equal(request.headers.Authorization,'Bearer fixture-key');
      const body=JSON.parse(request.body);
      assert.equal(body.store,false);
      assert.equal(body.text.format.strict,true);
      assert.equal(body.text.format.schema.additionalProperties,false);
      assert.match(body.input[1].content,/Cart quantity validation/);
      return jsonResult(liveFixture(fixture));
    }
  });
  assert.equal(result.provider,'OpenAI');
  assert.equal(result.cases.length,fixture.cases.length);
  assert.equal(Object.hasOwn(result,'key'),false);
});

test('compatible provider emits a Chat Completions schema and accepts an ordered regeneration',async()=>{
  const target=fixture.cases[0];
  const result=await generateAi({spec:selectionSpec,consent:true,targets:[target]},{
    env:{...openAi,STUDIO_AI_PROVIDER:'compatible',STUDIO_AI_BASE_URL:'https://provider.test/v1'},client:'schema-compatible',
    async fetchImpl(url,request){
      assert.match(url,/v1\/chat\/completions$/);
      assert.equal(JSON.parse(request.body).response_format.json_schema.strict,true);
      return jsonResult({choices:[{finish_reason:'stop',message:{content:JSON.stringify({...fixture,cases:[target]})}}]});
    }
  });
  assert.deepEqual(result.cases,[target]);
});

test('website research is restricted to public HTTPS links without credentials or URL parameters',()=>{
  assert.equal(publicWebsite('https://www.example.com/products').href,'https://www.example.com/products');
  for (const url of ['http://example.com','https://127.0.0.1','https://support.internal','https://[::1]',
    'https://user@example.com','https://example.com:8443','https://example.com/?token=sample','https://example.com/#fragment']) {
    assert.throws(()=>publicWebsite(url),/public HTTPS/);
  }
});

test('AI research requests domain-filtered search and keeps only findings backed by same-site tool sources',async()=>{
  const spec={...selectionSpec,website:'https://example.com/products'};
  const sources=[
    {url:'https://example.com/products'},
    {url:'https://other.example.com.evil.com/'}
  ];
  const observations=[
    {url:sources[0].url,finding:'The public cart shows a quantity input.'},
    {url:sources[1].url,finding:'Unrelated domain.'},
    {url:'https://example.com/unsourced',finding:'Speculation.'}
  ];
  const result=await generateAi({spec,consent:true},{
    env:openAi,client:'web-search',
    async fetchImpl(url,request){
      assert.equal(url,'https://api.openai.com/v1/responses');
      const body=JSON.parse(request.body);
      assert.deepEqual(body.tools,[{type:'web_search',filters:{allowed_domains:['example.com']}}]);
      assert.deepEqual(body.include,['web_search_call.action.sources']);
      assert.equal(body.tool_choice,'required');
      assert.ok(body.text.format.schema.required.includes('observations'));
      const response=liveFixture({...fixture,observations});
      response.output.unshift({type:'web_search_call',status:'completed',action:{sources}});
      return jsonResult(response);
    }
  });
  assert.deepEqual(result.research,{website:spec.website,findings:[observations[0]]});
  await assert.rejects(generateAi({spec,consent:true},{
    env:{...openAi,STUDIO_AI_PROVIDER:'compatible',STUDIO_AI_BASE_URL:'https://provider.test/v1'},
    fetchImpl:()=>{throw Error('must not fetch');}
  }),{status:400});
});

test('AI errors, quota, refusal and malformed references do not leak upstream content',async()=>{
  const valid={spec:selectionSpec,consent:true};
  const mocks=[
    [429,jsonResult({error:'upstream fixture details'},429)],
    [502,jsonResult({error:'upstream fixture details'},500)],
    [422,jsonResult({status:'completed',output:[{type:'message',content:[{type:'refusal',refusal:'upstream fixture details'}]}]})],
    [502,jsonResult(liveFixture({...fixture,cases:[{...fixture.cases[0],reference:'AC-999'}]}))],
    [502,jsonResult({...liveFixture(fixture),status:'incomplete'})]
  ];
  for (const [index,[status,response]] of mocks.entries()) {
    await assert.rejects(generateAi(valid,{env:openAi,client:'failure-'+index,fetchImpl:()=>response}),(error)=>{
      assert.equal(error.status,status);
      assert.doesNotMatch(error.message,/upstream fixture details/);
      return true;
    });
  }
});
