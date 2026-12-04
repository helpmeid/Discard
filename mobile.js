(()=>{"use strict";
const chat=document.getElementById("chatView"),header=document.getElementById("conversationHeader"),back=document.getElementById("mobileChatBack");
if(!chat||!header||!back)return;
const phone=matchMedia("(max-width:760px), (max-height:500px) and (pointer:coarse)");
function sync(){chat.dataset.mobileChat=header.classList.contains("hidden")?"list":"open";}
new MutationObserver(sync).observe(header,{attributes:true,attributeFilter:["class"]});
new MutationObserver(sync).observe(chat,{attributes:true,attributeFilter:["class"]});
sync();
back.addEventListener("click",()=>{document.querySelector("#conversationActions .close-chat")?.click();sync();});
function viewport(){if(!phone.matches){document.documentElement.style.removeProperty("--discard-mobile-height");return;}const h=window.visualViewport?.height||window.innerHeight;const area=document.getElementById("messageArea"),near=area&&area.scrollHeight-area.scrollTop-area.clientHeight<90;document.body.classList.toggle("discard-keyboard-open",Math.max(window.innerHeight,document.documentElement.clientHeight)-h>120);document.documentElement.style.setProperty("--discard-mobile-height",Math.round(h)+"px");if(near)requestAnimationFrame(()=>{area.scrollTop=area.scrollHeight;});}
window.visualViewport?.addEventListener("resize",viewport);window.addEventListener("resize",viewport);phone.addEventListener?.("change",viewport);viewport();
})();
(()=>{
 const nav=document.createElement("nav");nav.id="discardMobileNav";nav.setAttribute("aria-label","Discard navigation");
 const icons={Chats:'<path d="M4 4h16v12H9l-5 4z"/>',Friends:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5"/>',Games:'<rect x="3" y="6" width="18" height="12" rx="5"/><path d="M7 12h6m-3-3v6m6-4h.01m2 3h.01"/>',Apps:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',Settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3"/>'};
 const bar=()=>document.getElementById("discardBrowser"), click=id=>document.getElementById(id)?.click();
 function selected(name){for(const b of nav.children)b.setAttribute("aria-current",String(b.dataset.page===name));}
 function home(){window.discardBrowserTabs?.activate("discard");}
 const actions={Chats:()=>{home();click("mobileChatBack")},Friends:()=>{home();click("friendsToggle")},Games:()=>{home();click("gamesToggle")},Apps:()=>{bar()?.classList.toggle("mobile-tabs-open")},Settings:()=>{home();click("settingsToggle")}};
 for(const name of Object.keys(actions)){const b=document.createElement("button");b.type="button";b.dataset.page=name;b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[name]+'</svg><span>'+name+'</span>';b.addEventListener("click",()=>{if(name!=="Apps")bar()?.classList.remove("mobile-tabs-open");actions[name]();selected(name)});nav.append(b)}
 document.body.append(nav);selected("Chats");
 document.addEventListener("click",e=>{if(e.target.closest?.(".db-tab-select")){bar()?.classList.remove("mobile-tabs-open");selected(window.discardBrowserTabs?.activeTab()==="discard"?"Chats":"Games")}});
 const chat=document.getElementById("chatView");let start=null;
 chat?.addEventListener("touchstart",e=>{const t=e.touches[0];start=e.touches.length===1&&t.clientX<24&&chat.dataset.mobileChat==="open"?[t.clientX,t.clientY]:null},{passive:true});
 chat?.addEventListener("touchend",e=>{if(!start)return;const t=e.changedTouches[0];if(t.clientX-start[0]>80&&Math.abs(t.clientY-start[1])<50)click("mobileChatBack");start=null},{passive:true});
 chat?.addEventListener("touchcancel",()=>{start=null},{passive:true});
})();
