import {siteIcon} from './favicon.js';
import {recentPage} from './db.js';
import {safePageURL,dateKey,dateLabel,meaningfulTitle,createDisplayDeduper} from './popup-utils.js';
const $=s=>document.querySelector(s), list=$('#entries'), summary=$('#summary'), message=$('#message');
const element=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
function notice(text=''){message.textContent=text;message.hidden=!text}
async function open(url){try{await chrome.tabs.create({url});window.close()}catch(e){notice('打开失败：'+e.message)}}
const records=$('#records'),more=$('#more'),end=$('#end');
let previous='',count=0,next=null,busy=false,paused=false,dirty=false;
const displayedRows=new WeakMap();
const displayDeduper=createDisplayDeduper(10000,30000,record=>{const row=displayedRows.get(record);if(!row)return;const title=meaningfulTitle(record)||record.url;row.querySelector('.title').textContent=title;row.title=title+'\n'+record.url;row.setAttribute('aria-label',title+' · '+(record.host||record.domain||record.url));});
function render(rows){const now=Date.now(),fragment=document.createDocumentFragment();for(const record of rows){const key=dateKey(record.time);if(key!==previous){fragment.append(element('div','date-label',dateLabel(record.time,now)));previous=key}const host=record.host||record.domain||record.url,title=meaningfulTitle(record)||record.url,url=safePageURL(record.url),row=element('button','entry');row.type='button';row.title=title+'\n'+record.url;row.disabled=!url;row.setAttribute('aria-label',title+' · '+host);const mark=siteIcon(record.url,{lazy:true});const main=element('span','entry-main');main.append(element('span','title',title),element('span','host',host));const time=element('span','time',new Date(record.time).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false}));row.append(mark,main,time);if(url)row.addEventListener('click',()=>open(url));displayedRows.set(record,row);fragment.append(row)}records.append(fragment)}
const PAGE_SIZE=50;
function updateSummary(){summary.textContent=`已显示 ${count} 条记录（已合并短时重复）`+(paused?' · 已暂停记录':'')+(dirty?' · 有更新，可刷新':'')}
function updateTail(){more.hidden=!next;more.disabled=busy;end.hidden=Boolean(next)&&!busy;end.textContent=busy?'正在读取…':count?'已到最早记录':'';}
async function load(reset=false){
  if(busy||(!reset&&!next))return;
  busy=true;$('#refresh').disabled=true;list.setAttribute('aria-busy','true');notice();
  if(reset){records.replaceChildren();list.scrollTop=0;previous='';count=0;next=null;dirty=false;displayDeduper.reset();}
  updateTail();
  let failed=false;
  try{
    const [page,settings]=await Promise.all([recentPage(PAGE_SIZE,reset?null:next),chrome.storage.local.get(['theme','paused','syncing','syncError'])]);
    document.documentElement.dataset.theme=settings.theme||'system';paused=Boolean(settings.paused);
    const visible=displayDeduper.filter(page.rows);render(visible);count+=visible.length;next=page.next;updateSummary();
    if(!count)records.append(element('div','empty','暂无历史归档。可进入完整历史页面同步或导入。'));
    if(settings.syncing)notice('正在同步历史，最新访问可能尚未归档。');else if(settings.syncError)notice('历史同步异常，请进入完整历史页面检查。');
  }catch(e){failed=true;notice('无法读取归档：'+e.message);if(!count)summary.textContent='读取失败';}
  finally{busy=false;$('#refresh').disabled=false;list.setAttribute('aria-busy','false');updateTail();if(failed){end.hidden=true;more.hidden=false;more.textContent='重试';}else more.textContent='加载更早记录';}
  if(!failed && next && list.scrollHeight-list.clientHeight-list.scrollTop<100)requestAnimationFrame(()=>load(false));
}
$('#history').addEventListener('click',()=>open(chrome.runtime.getURL('index.html')+'#history'));$('#overview').addEventListener('click',()=>open(chrome.runtime.getURL('index.html')+'#overview'));$('#refresh').addEventListener('click',()=>load(true));more.addEventListener('click',()=>load(!count));
list.addEventListener('scroll',()=>{if(!busy&&next&&list.scrollHeight-list.clientHeight-list.scrollTop<100)load(false)},{passive:true});
chrome.storage.onChanged.addListener((changes,area)=>{if(area!=='local')return;if(changes.theme)document.documentElement.dataset.theme=changes.theme.newValue||'system';if(changes.paused){paused=Boolean(changes.paused.newValue);updateSummary()}if(changes.lastSync){dirty=true;updateSummary()}});load(true);
