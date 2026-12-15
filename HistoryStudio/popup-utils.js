export function safePageURL(value){try{const url=new URL(value);return ['https:','http:','file:','ftp:'].includes(url.protocol)?url.href:null}catch{return null}}
export function dateKey(time){const d=new Date(time);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
export function dateLabel(time,now=Date.now()){const yesterday=new Date(now);yesterday.setDate(yesterday.getDate()-1);const key=dateKey(time);return key===dateKey(now)?'今天':key===dateKey(+yesterday)?'昨天':key}

// Normalize known tracking parameters for display only. Keep meaningful query and hash data.
const tracking=new Set(['gclid','dclid','fbclid','msclkid','igshid','mc_cid','mc_eid']);
const biliTracking=new Set(['spm_id_from','from_spmid','vd_source','from','share_source','share_medium','share_plat','share_session_id','share_tag','timestamp','unique_k','up_id','buvid','is_story_h5','plat_id','bbid','ts','trackid','session_id','t','start_progress','broadcast_type','is_live','live_from','share_from','share_times']);
export function displayURL(value){
  try{
    const u=new URL(value);
    if(!['http:','https:'].includes(u.protocol))return value;
    const bili=/^(www\.|m\.)?bilibili\.com$/.test(u.hostname);
    const video=bili&&/^\/video\/(?:BV[0-9A-Za-z]+|av\d+)\/?$/.test(u.pathname);
    for(const k of [...u.searchParams.keys()]){
      const lower=k.toLowerCase();
      if(lower.startsWith('utm_')||tracking.has(lower)||(video&&biliTracking.has(lower)))u.searchParams.delete(k);
    }
    if(bili){
      if(video){u.hostname='www.bilibili.com';u.pathname=u.pathname.replace(/\/$/,'');if(u.searchParams.get('p')==='1'&&u.searchParams.getAll('p').length===1)u.searchParams.delete('p');}
    }
    u.searchParams.sort();
    return u.href;
  }catch{return value}
}
export function meaningfulTitle(row){
  const title=String(row.title??'').trim();
  if(!title||title===row.url||/^(?:https?:\/\/|ftp:\/\/|file:\/\/|chrome(?:-extension)?:\/\/)/i.test(title))return '';
  return title;
}
// Descending input order. Keep newest visit/URL; enrich its display title from an older duplicate.
// A longer window is used when a missing title suggests a navigation/load pair.
export function createDisplayDeduper(windowMs=10000,untitledWindowMs=30000,onTitle=()=>{}){
  const recent=new Map();
  const maxWindow=Math.max(windowMs,untitledWindowMs);
  return {
    reset(){recent.clear()},
    filter(rows){const visible=[];for(const row of rows){
      if(typeof row.url!=='string'||!row.url||!Number.isFinite(row.time)){visible.push(row);continue}
      for(const [key,entry] of recent){if(entry.time-row.time<=maxWindow)break;recent.delete(key)}
      const key=displayURL(row.url), prior=recent.get(key), title=meaningfulTitle(row);
      if(prior){
        const oldTitle=meaningfulTitle(prior), interval=(!title||!oldTitle)?maxWindow:windowMs;
        if(Math.abs(prior.time-row.time)<=interval){
          if(title&&!oldTitle){prior.title=title;onTitle(prior)}
          continue;
        }
      }
      const copy={...row};
      recent.delete(key);recent.set(key,copy);visible.push(copy);
    }return visible}
  };
}
