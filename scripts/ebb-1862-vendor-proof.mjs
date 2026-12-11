import { readFile } from 'node:fs/promises';
import { compare } from '../dist/tools/vendor-drift/compare.js';
import { publish } from '../dist/tools/vendor-drift/publish.js';
import { loadRegistries } from '../dist/tools/check-sources.js';
const id = 'nodejs.runtime.eol-16';
const source = 'https://raw.githubusercontent.com/nodejs/Release/main/schedule.json';
const old = 'https://raw.githubusercontent.com/nodejs/Release/69a3c71fb10a87415e072de77f7d4c65cb52d38e/schedule.json';
const archived = 'https://raw.githubusercontent.com/nodejs/Release/c3e8696312969c95643cb52f05f124c161db87b2/schedule.json';
async function read(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!response.ok || response.url !== url) throw new Error(`Could not read ${url} (${response.status})`);
  return response.text();
}
const [live, original, snapshot] = await Promise.all([source, old, archived].map(read));
if (JSON.parse(original).v16.end !== '2024-04-30' || JSON.parse(live).v16.end !== '2023-09-11' || live !== snapshot) {
  throw new Error('The official version history did not match the recorded date transition.');
}
const registries = await loadRegistries('registry');
const rules = new Map(registries.flatMap(({registry}) => registry.rules.map(rule => [rule.id, rule])));
const locators = JSON.parse(await readFile('tools/vendor-drift/locators.json', 'utf8'))[source];
const selected = locators.map(locator => ({...locator, targets:locator.targets.filter(({ruleId}) => ruleId === id)})).filter(({targets})=>targets.length);
const result = compare(live, selected, rules);
if (result.errors.length || result.drift.length !== 1 || result.drift[0].observed !== '2023-09-11') throw new Error('The fixture did not produce the expected date change.');
const day = new Date().toISOString().slice(0, 10);
const output = await publish({day,state:{month:day.slice(0, 7),hashes:{}},results:[{source,...result,result:'drift'}]}, process.env.RUNNER_TEMP + '/ebb-fixture-state.json', async () => ({capture:{url:archived,day},content:snapshot}));
process.stdout.write(output);
if (!output.includes('Auto-merge requested')) process.exitCode = 1;
