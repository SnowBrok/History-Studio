import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {monthKey,nextMonth,due,writeSnapshot,readImportFile} from './monthly-backup.js';
import {makeRecord,parseImport} from './formats.js';
globalThis.crypto??=webcrypto;
const d=new Date(2026,11,15,12),jan=new Date(2027,0,1);
assert.equal(monthKey(d),'2026-12');assert.equal(nextMonth(d),+jan);assert.equal(due({monthlyEnabled:true,monthlyPeriod:'2026-12'},d),false);assert.equal(due({monthlyEnabled:true,monthlyPeriod:'2026-12'},jan),true);assert.equal(due({monthlyEnabled:false},jan),false);
const files=new Map();let permission='granted';
const folder={queryPermission:async()=>permission,async getFileHandle(name){return {async createWritable(){let temp;return {async write(blob){temp=blob},async close(){files.set(name,temp)},async abort(){}}},async getFile(){return files.get(name)}}}};
const records=[makeRecord('https://example.com/a',123456.25,'typed','标题'),makeRecord('https://example.com/b',987654,'link','历史')];
let first=await writeSnapshot(folder,records,d,'one');let second=await writeSnapshot(folder,[...records,makeRecord('https://example.com/c',999999,'link','新记录')],jan,'two');
assert.equal(first.count,2);assert.equal(second.count,3);assert.equal(files.size,2);
for(const [info,count] of [[first,2],[second,3]]){const blob=files.get(info.filename);const content=await readImportFile(blob);const result=parseImport(content);assert.equal(result.records.length,count);assert.equal(result.errors.length,0);assert.deepEqual(result.records.slice(0,2),records)}
permission='prompt';await assert.rejects(()=>writeSnapshot(folder,records,d,'blocked'),/权限失效/);assert.equal(files.size,2);
console.log('Monthly tests passed: calendar rollover, independent complete gzip backups, import round trips, permission denied without writing');
