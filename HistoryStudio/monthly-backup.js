import {all} from './db.js';
import {toJSON} from './formats.js';
const mode={mode:'readwrite'};
export function monthKey(date=new Date()){return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`}
export function nextMonth(date=new Date()){return +new Date(date.getFullYear(),date.getMonth()+1,1)}
export function due(settings,date=new Date()){return !!settings.monthlyEnabled && settings.monthlyPeriod!==monthKey(date)}
// Separate database: the existing history archive is unchanged.
let handles;
function handleDB(){return handles??=new Promise((resolve,reject)=>{const r=indexedDB.open('history-studio-backup',1);r.onupgradeneeded=()=>r.result.createObjectStore('config');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
export async function folderHandle(){const d=await handleDB();return new Promise((resolve,reject)=>{const r=d.transaction('config').objectStore('config').get('folder');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
export async function saveFolder(handle){const d=await handleDB();await new Promise((resolve,reject)=>{const t=d.transaction('config','readwrite');t.objectStore('config').put(handle,'folder');t.oncomplete=resolve;t.onerror=t.onabort=()=>reject(t.error)});}
export async function readImportFile(file){
 const bytes=new Uint8Array(await file.slice(0,3).arrayBuffer());
 // Detect the actual contents: macOS or a cloud client may rename/decompress a file.
 let content=file;
 if(bytes[0]===0x1f&&bytes[1]===0x8b){
  try{content=await new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).blob()}
  catch{throw Error('GZIP 解压失败：文件可能损坏或尚未完整同步，请重新下载备份。')}
 }
 const prefix=new Uint8Array(await content.slice(0,3).arrayBuffer());
 if(prefix[0]===0xff&&prefix[1]===0xfe)return new TextDecoder('utf-16le').decode(await content.arrayBuffer());
 if(prefix[0]===0xfe&&prefix[1]===0xff)return new TextDecoder('utf-16be').decode(await content.arrayBuffer());
 return content.text();
}
export async function writeSnapshot(folder,records,date=new Date(),id=crypto.randomUUID()){
 if(!folder||await folder.queryPermission(mode)!=='granted')throw Error('文件夹写入权限失效，请在设置中重新授权。');
 const filename=`History-${monthKey(date)}-${date.toISOString().replace(/[:.]/g,'-')}-${id}.json.gz`;
 const blob=await new Response(new Blob([toJSON(records)]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
 const file=await folder.getFileHandle(filename,{create:true});
 const writer=await file.createWritable();
 try{await writer.write(blob);await writer.close()}catch(e){try{await writer.abort()}catch{}throw e}
 // Verify persisted bytes before marking the month successful.
 const saved=await file.getFile();
 if(saved.size!==blob.size)throw Error('备份文件大小校验失败');
 const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await b.arrayBuffer()))).join(',');
 if(await digest(saved)!==await digest(blob))throw Error('备份文件完整性校验失败');
 return {filename,count:records.length,bytes:blob.size};
}
export async function backupMonthly(force=false){
 const settings=await chrome.storage.local.get(['monthlyEnabled','monthlyPeriod']);
 const date=new Date();if(!force&&!due(settings,date))return {skipped:true};
 try{const folder=await folderHandle();if(!folder)throw Error('尚未选择备份文件夹');
 if(await folder.queryPermission(mode)!=='granted')throw Error('文件夹写入权限失效，请在设置中重新授权。');
 const records=await all();if(!records.length)throw Error('当前归档为空，未生成备份；有历史记录后将重试。');
 const result=await writeSnapshot(folder,records,date);
 await chrome.storage.local.set({monthlyPeriod:monthKey(date),monthlyLast:Date.now(),monthlyFile:result.filename,monthlyCount:result.count,monthlyBytes:result.bytes,monthlyError:''});return {ok:true,...result};
 }catch(e){const error=String(e.message||e);await chrome.storage.local.set({monthlyError:error});return {error}}
}
