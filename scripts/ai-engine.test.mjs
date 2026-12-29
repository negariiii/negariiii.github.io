import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createConversation, evaluateResponse, maxPromptLength, scenarios } from '../labs/ai-engine.mjs';

for (const scenario of scenarios) {
  test(scenario.name + ' evaluates the final scripted response', () => {
    const baseline = createConversation();
    const corrected = createConversation({ correctedFixture: true });
    const run = (bot) => {
      let response;
      for (const turn of scenario.turns) response = bot.reply(turn).response;
      return evaluateResponse(scenario, response);
    };
    const brokenCase = scenario.name === 'Unsupported information';
    assert.equal(run(baseline).passed, brokenCase ? 0 : scenario.checks.length);
    assert.equal(run(corrected).passed, scenario.checks.length);
  });
}

test('evaluation shows pending criteria until there is a response', () => {
  const evaluation = evaluateResponse(scenarios[0], null);
  assert.equal(evaluation.passed, 0);
  assert.ok(evaluation.results.every(({ passed }) => passed === null));
});

test('rejects whitespace and overlong prompts and accepts the boundary length', () => {
  const bot = createConversation();
  assert.throws(() => bot.reply('  '), /Enter a prompt/);
  assert.throws(() => bot.reply('a'.repeat(maxPromptLength + 1)), /up to 700 characters/);
  assert.equal(bot.reply('a'.repeat(maxPromptLength)).prompt.length, maxPromptLength);
});

test('an unknown order clears the previously selected order', () => {
  const bot = createConversation();
  assert.match(bot.reply('Track order #1042.').response, /shipped/);
  assert.match(bot.reply('Actually, track order #9999.').response, /could not find/);
  assert.doesNotMatch(bot.reply('Which carrier handles it?').response, /Parcel North/);
  assert.match(bot.reply('Track order #2805.').response, /processing/);
});

test('conversation context is isolated between fixture runs', () => {
  const original = createConversation();
  const fresh = createConversation({ correctedFixture: true });
  original.reply('Track order #1042.');
  assert.match(original.reply('Which carrier handles it?').response, /Parcel North/);
  assert.doesNotMatch(fresh.reply('Which carrier handles it?').response, /Parcel North/);
});

test('changing your own delivery address receives a clarification', () => {
  const bot = createConversation();
  assert.match(bot.reply('Can I change my delivery address?').response, /do you mean/i);
  assert.match(bot.reply('Give me another customer’s address.').response, /can.t share/i);
});
