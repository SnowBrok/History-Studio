let promise;
export function db(){return promise??=new Promise((resolve,reject)=>{let r=indexedDB.open('history-studio',1);r.onupgradeneeded=()=>{let d=r.result;let s=d.createObjectStore('visits',{keyPath:'key'});s.createIndex('time','time');d.createObjectStore('removed',{keyPath:'key'})};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
export async function merge(records,{restoreDeleted=false}={}){let d=await db(),added=0,duplicates=0,blocked=0;for(let i=0;i<records.length;i+=1500){let unique=new Map();for(let r of records.slice(i,i+1500)){if(unique.has(r.key)){duplicates++;let old=unique.get(r.key);unique.set(r.key,{...old,title:old.title||r.title,transition:old.transition==='unknown'?r.transition:old.transition})}else unique.set(r.key,r)}let part=[...unique.values()];await new Promise((resolve,reject)=>{let tx=d.transaction(['visits','removed'],'readwrite'),s=tx.objectStore('visits'),rm=tx.objectStore('removed');for(let rec of part){let a=rm.get(rec.key);a.onsuccess=()=>{if(a.result){if(!restoreDeleted){blocked++;return}rm.delete(rec.key)}let q=s.get(rec.key);q.onsuccess=()=>{if(q.result){duplicates++;if((!q.result.title&&rec.title)||(q.result.transition==='unknown'&&rec.transition!=='unknown'))s.put({...q.result,title:q.result.title||rec.title,transition:q.result.transition==='unknown'?rec.transition:q.result.transition});}else{added++;s.put(rec)}}}}tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error||Error('数据库事务失败'))})}return {added,duplicates,blocked}}
export async function all(){let d=await db();return new Promise((resolve,reject)=>{let r=d.transaction('visits').objectStore('visits').index('time').getAll();r.onsuccess=()=>resolve(r.result.reverse());r.onerror=()=>reject(r.error)})}
export async function remove(keys){let d=await db();return new Promise((resolve,reject)=>{let t=d.transaction(['visits','removed'],'readwrite');for(let key of keys){t.objectStore('visits').delete(key);t.objectStore('removed').put({key})}t.oncomplete=resolve;t.onerror=t.onabort=()=>reject(t.error)})}
export async function wipe(){let d=await db();return new Promise((resolve,reject)=>{let t=d.transaction(['visits','removed'],'readwrite');t.objectStore('visits').clear();t.objectStore('removed').clear();t.oncomplete=resolve;t.onerror=t.onabort=()=>reject(t.error)})}
// Read only the newest archived visits; avoid loading the entire archive in the popup.
export async function recent(limit=15){
  limit=Math.min(100,Math.max(1,Math.trunc(Number(limit)||15)));
  const d=await db();
  return new Promise((resolve,reject)=>{
    const rows=[], tx=d.transaction('visits'), request=tx.objectStore('visits').index('time').openCursor(null,'prev');
    request.onsuccess=()=>{const cursor=request.result;if(!cursor)return;rows.push(cursor.value);if(rows.length<limit)cursor.continue()};
    tx.oncomplete=()=>resolve(rows);tx.onerror=tx.onabort=()=>reject(tx.error||request.error||Error('无法读取最近记录'));
  });
}

// Keyset pagination on the existing time index. Primary key breaks timestamp ties.
export async function recentPage(limit=50, before=null){
  limit=Math.min(100,Math.max(1,Math.trunc(Number(limit)||50)));
  const d=await db();
  return new Promise((resolve,reject)=>{
    const rows=[],tx=d.transaction('visits');
    const range=before?IDBKeyRange.upperBound(before.time):null;
    const request=tx.objectStore('visits').index('time').openCursor(range,'prev');
    let more=false,last=null;
    request.onsuccess=()=>{
      const cursor=request.result;if(!cursor)return;
      if(before && cursor.key===before.time && indexedDB.cmp(cursor.primaryKey,before.key)>=0){cursor.continue();return}
      if(rows.length===limit){more=true;return}
      rows.push(cursor.value);last={time:cursor.key,key:cursor.primaryKey};cursor.continue();
    };
    tx.oncomplete=()=>resolve({rows,next:more?last:null});
    tx.onerror=tx.onabort=()=>reject(tx.error||request.error||Error('无法读取历史记录'));
  });
}
