(()=>{"use strict";
const chat=document.getElementById("chatView"),header=document.getElementById("conversationHeader"),back=document.getElementById("mobileChatBack");
if(!chat||!header||!back)return;
const phone=matchMedia("(max-width:760px)");
function sync(){chat.dataset.mobileChat=header.classList.contains("hidden")?"list":"open";}
new MutationObserver(sync).observe(header,{attributes:true,attributeFilter:["class"]});
new MutationObserver(sync).observe(chat,{attributes:true,attributeFilter:["class"]});
sync();
back.addEventListener("click",()=>{document.querySelector("#conversationActions .close-chat")?.click();sync();});
function viewport(){if(!phone.matches){document.documentElement.style.removeProperty("--discard-mobile-height");return;}const h=window.visualViewport?.height||window.innerHeight;const area=document.getElementById("messageArea"),near=area&&area.scrollHeight-area.scrollTop-area.clientHeight<90;document.body.classList.toggle("discard-keyboard-open",window.innerHeight-h>120);document.documentElement.style.setProperty("--discard-mobile-height",Math.round(h)+"px");if(near)requestAnimationFrame(()=>{area.scrollTop=area.scrollHeight;});}
window.visualViewport?.addEventListener("resize",viewport);window.addEventListener("resize",viewport);phone.addEventListener?.("change",viewport);viewport();
})();