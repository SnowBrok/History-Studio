import {parseImport,toTSV,toJSON} from './formats.js';
import assert from 'node:assert/strict';
const x=parseImport('\uFEFFhttps://example.com\tU1384634958041.754\t1\t示例\r\nhttps://example.org\tU1384634958042\tlink\tTest\ninvalid\tU2\t1\tbad');
assert.equal(x.records.length,2);assert.equal(x.errors.length,1);assert.equal(x.records[0].transition,'typed');assert.equal(x.records[0].time,1384634958041.754);assert.deepEqual(parseImport(toTSV(x.records)).records.map(r=>r.key),x.records.map(r=>r.key));assert.equal(parseImport(toJSON(x.records)).records.length,2);
const raw=parseImport('URL\tHost\tDomain\tVisit Time (ms)\tVisit Time (string)\tDay of Week\tTransition Type\tPage Title\nhttps://sub.example.com\tsub.example.com\texample.com\t1384634958041.754\t2013-11-16\t6\tlink\tTest');assert.equal(raw.records[0].domain,'example.com');
const duplicate=parseImport(toTSV([x.records[0],x.records[0]]));assert.equal(duplicate.records[0].key,duplicate.records[1].key);
console.log('PASS: UTF-8 BOM, 4/8-column TSV, numerical transition, precision, invalid rows, duplicate key, TSV/JSON round trips');
