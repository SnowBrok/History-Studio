import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {makeRecord,toJSON,toTSV,parseImport} from './formats.js';
import {readImportFile} from './monthly-backup.js';
const rows=Array.from({length:20000},(_,i)=>makeRecord('https://example.com/'+i,1760000000000+i+.25,'link','测试 '+i));
const json=toJSON(rows),tsv=toTSV(rows);
for(const [name,content] of [['backup.json',json],['backup.tsv',tsv],['backup.json.gz',gzipSync(json)],['renamed.txt',gzipSync(json)],['decompressed.json.gz',json],['utf16.tsv',Buffer.concat([Buffer.from([255,254]),Buffer.from(tsv,'utf16le')])]]){
 const file=new File([content],name);const parsed=parseImport(await readImportFile(file));assert.equal(parsed.errors.length,0);assert.equal(parsed.records.length,rows.length);assert.deepEqual(parsed.records.map(r=>[r.key,r.time,r.title]),rows.map(r=>[r.key,r.time,r.title]));
}
await assert.rejects(()=>readImportFile(new File([Uint8Array.from([31,139,0,0])],'bad.gz')),/GZIP 解压失败/);
console.log('Restore: 20,000 records per format, JSON/TSV/gzip, renamed and decompressed backups, UTF-16, truncated gzip passed');
