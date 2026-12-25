/* Email Tools Hub - all processing runs locally in the browser. */
(function(){
"use strict";
var EMAIL_RE=/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
function extractEmails(text){
  var found=String(text||"").match(EMAIL_RE)||[];
  var seen={},unique=[];
  found.forEach(function(e){var k=e.toLowerCase();if(!seen[k]){seen[k]=1;unique.push(e);}});
  return {all:found,unique:unique,total:found.length,uniqueCount:unique.length};
}
function validateEmail(addr){
  addr=String(addr||"").trim();
  if(!addr)return{email:addr,valid:false,reason:"Empty address"};
  if(/\s/.test(addr))return{email:addr,valid:false,reason:"Contains spaces"};
  var parts=addr.split("@");
  if(parts.length===1)return{email:addr,valid:false,reason:"Missing @ symbol"};
  if(parts.length>2)return{email:addr,valid:false,reason:"More than one @ symbol"};
  var local=parts[0],domain=parts[1];
  if(!local)return{email:addr,valid:false,reason:"Missing part before @"};
  if(local.length>64)return{email:addr,valid:false,reason:"Part before @ is longer than 64 characters"};
  if(!/^[A-Za-z0-9.!#$%&'*+\/=?^_`{|}~-]+$/.test(local))return{email:addr,valid:false,reason:"Invalid characters before @"};
  if(local[0]==="."||local[local.length-1]===".")return{email:addr,valid:false,reason:"Part before @ starts or ends with a dot"};
  if(local.indexOf("..")>-1)return{email:addr,valid:false,reason:"Consecutive dots before @"};
  if(!domain)return{email:addr,valid:false,reason:"Missing domain after @"};
  if(domain.indexOf(".")===-1)return{email:addr,valid:false,reason:"Domain has no dot / top-level domain"};
  if(!/^[A-Za-z0-9.-]+$/.test(domain))return{email:addr,valid:false,reason:"Invalid characters in domain"};
  var labels=domain.split(".");
  for(var i=0;i<labels.length;i++){
    if(!labels[i])return{email:addr,valid:false,reason:"Empty domain label (double dot or leading/trailing dot)"};
    if(labels[i][0]==="-"||labels[i][labels[i].length-1]==="-")return{email:addr,valid:false,reason:"Domain label starts or ends with a hyphen"};
  }
  var tld=labels[labels.length-1];
  if(!/^[A-Za-z]{2,}$/.test(tld))return{email:addr,valid:false,reason:"Top-level domain must be at least 2 letters"};
  if(addr.length>254)return{email:addr,valid:false,reason:"Address longer than 254 characters"};
  return{email:addr,valid:true,reason:"Valid format"};
}
function validateList(text){
  var items=String(text||"").split(/[\s,;]+/).filter(Boolean);
  var seen={},rows=[];
  items.forEach(function(a){var k=a.toLowerCase();if(seen[k])return;seen[k]=1;rows.push(validateEmail(a));});
  return rows;
}
function obfuscate(email){
  email=String(email||"").trim();
  var dec="",hex="";
  for(var i=0;i<email.length;i++){dec+="&#"+email.charCodeAt(i)+";";hex+="&#x"+email.charCodeAt(i).toString(16)+";";}
  var parts=email.split("@");
  return {
    decimal:dec,hex:hex,
    mailtoDecimal:'<a href="mailto:'+dec+'">'+dec+"</a>",
    atDot:parts.length===2?parts[0]+" [at] "+parts[1].replace(/\./g," [dot] "):email,
    reversed:email.split("").reverse().join("")
  };
}
function gmailDots(addr,limit){
  addr=String(addr||"").trim().toLowerCase();
  limit=limit||500;
  var m=addr.match(/^([a-z0-9]+)@(gmail\.com|googlemail\.com)$/);
  if(!m)return{error:"Enter a personal Gmail address using only letters and numbers before @gmail.com (existing dots are removed first).",list:[]};
  var user=m[1].replace(/\./g,"");
  if(user.length<2)return{error:"Username is too short for dot variations.",list:[]};
  if(user.length>20)return{error:"Username is too long; dot variations would be enormous.",list:[]};
  var gaps=user.length-1,total=Math.pow(2,gaps),list=[];
  for(var mask=0;mask<total&&list.length<limit;mask++){
    var s=user[0];
    for(var i=0;i<gaps;i++){if(mask&(1<<i))s+=".";s+=user[i+1];}
    list.push(s+"@gmail.com");
  }
  return{error:null,list:list,totalPossible:total,truncated:total>list.length};
}
var SUBJECT_TEMPLATES={
  professional:["{t}: Key Updates and Next Steps","Your Guide to {t}","{t} — What You Need to Know","Introducing Our {t} Update","{t}: A Quick Overview for You","Important Information About {t}","{t} Explained in 5 Minutes","Your {t} Checklist Is Ready"],
  friendly:["Hey! Let's Talk About {t}","A Little Note About {t}","{t} Made Simple, Just for You","Thought You'd Like This: {t}","{t}? We've Got You Covered","Your Friendly {t} Roundup","Good News About {t}!","{t} Tips You'll Actually Use"],
  promotional:["Save Big on {t} This Week","{t}: Limited-Time Offer Inside","Don't Miss Our {t} Deal","Get More From {t} — Start Today","{t} Sale Ends Soon","Unlock Exclusive {t} Benefits","{t} at a Price You'll Love","Your {t} Discount Is Waiting"],
  formal:["Official Notice Regarding {t}","{t}: Formal Announcement","Regarding {t} — Action Requested","{t} Documentation and Details","Notification: {t}","{t} — Scheduled Update","Request for Review: {t}","{t}: Terms and Information"]
};
function subjectLines(topic,tone){
  topic=String(topic||"").trim();
  if(!topic)return[];
  var list=SUBJECT_TEMPLATES[tone]||SUBJECT_TEMPLATES.professional;
  return list.map(function(t){var s=t.replace(/\{t\}/g,topic);return{text:s,length:s.length};});
}
function parseHeaders(raw){
  raw=String(raw||"");
  var unfolded=raw.replace(/\r?\n[ \t]+/g," ");
  var lines=unfolded.split(/\r?\n/),headers=[],map={};
  lines.forEach(function(line){
    var i=line.indexOf(":");
    if(i>0){var name=line.slice(0,i).trim(),value=line.slice(i+1).trim();
      headers.push({name:name,value:value});
      var k=name.toLowerCase();(map[k]=map[k]||[]).push(value);}
  });
  function first(k){return map[k]?map[k][0]:"";}
  var auth=first("authentication-results");
  function authResult(kind){
    var m=auth.match(new RegExp(kind+"\\s*=\\s*([a-z]+)","i"));
    if(m)return m[1];
    if(kind==="spf"){var s=first("received-spf");if(s)return s.split(/\s/)[0];}
    return "Not present in headers";
  }
  return{
    from:first("from"),to:first("to"),subject:first("subject"),date:first("date"),
    messageId:first("message-id"),replyTo:first("reply-to"),returnPath:first("return-path"),
    received:(map["received"]||[]).slice().reverse(),
    spf:authResult("spf"),dkim:authResult("dkim"),dmarc:authResult("dmarc"),
    headers:headers
  };
}
function decodeQP(s){
  return String(s).replace(/=\r?\n/g,"").replace(/=([0-9A-Fa-f]{2})/g,function(_,h){return String.fromCharCode(parseInt(h,16));});
}
function decodeBase64Text(s){
  var clean=String(s).replace(/[^A-Za-z0-9+/=]/g,"");
  try{
    if(typeof atob!=="undefined"){
      var bin=atob(clean),bytes=new Uint8Array(bin.length);
      for(var i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
      return new TextDecoder("utf-8").decode(bytes);
    }
    return Buffer.from(clean,"base64").toString("utf-8");
  }catch(e){return "";}
}
function decodeEncodedWord(s){
  return String(s||"").replace(/=\?([^?]+)\?([bBqQ])\?([^?]*)\?=/g,function(_,cs,enc,data){
    return enc.toLowerCase()==="b"?decodeBase64Text(data):decodeQP(data.replace(/_/g," "));
  });
}
function htmlToText(html){
  return String(html||"")
    .replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ")
    .replace(/<br\s*\/?>/gi,"\n").replace(/<\/p>/gi,"\n\n").replace(/<\/div>/gi,"\n")
    .replace(/<[^>]+>/g," ")
    .replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">")
    .replace(/&quot;/g,'"').replace(/&#39;/g,"'")
    .replace(/[ \t]+/g," ").replace(/\n{3,}/g,"\n\n").trim();
}
function parseEml(raw){
  raw=String(raw||"");
  var splitAt=raw.search(/\r?\n\r?\n/);
  var head=splitAt>-1?raw.slice(0,splitAt):raw;
  var body=splitAt>-1?raw.slice(splitAt).replace(/^\r?\n\r?\n/,""):"";
  var h=parseHeaders(head);
  var ctype=(h.headers.filter(function(x){return x.name.toLowerCase()==="content-type";})[0]||{}).value||"text/plain";
  var text="";
  function decodePart(partHead,partBody){
    var enc=((partHead.match(/Content-Transfer-Encoding:\s*([^\r\n]+)/i)||[])[1]||"").trim().toLowerCase();
    if(enc==="base64")return decodeBase64Text(partBody);
    if(enc==="quoted-printable")return decodeQP(partBody);
    return partBody;
  }
  var boundary=(ctype.match(/boundary="?([^";]+)"?/)||[])[1];
  if(boundary&&body.indexOf(boundary)>-1){
    var parts=body.split("--"+boundary),plain="",html="";
    parts.forEach(function(part){
      var p=part.replace(/^\r?\n/,"");if(!p||p.indexOf("--")===0)return;
      var s=p.search(/\r?\n\r?\n/);if(s<0)return;
      var ph=p.slice(0,s),pb=p.slice(s).replace(/^\r?\n\r?\n/,"");
      var pct=(ph.match(/Content-Type:\s*([^;\r\n]+)/i)||[])[1]||"";
      if(/text\/plain/i.test(pct))plain+=decodePart(ph,pb);
      else if(/text\/html/i.test(pct))html+=decodePart(ph,pb);
    });
    text=plain.trim()?plain.trim():htmlToText(html);
  }else{
    var decoded=decodePart(head,body);
    text=/text\/html/i.test(ctype)?htmlToText(decoded):decoded.trim();
  }
  return{
    from:decodeEncodedWord(h.from),to:decodeEncodedWord(h.to),
    subject:decodeEncodedWord(h.subject),date:h.date,messageId:h.messageId,
    body:text||"(No readable text body found in this file.)"
  };
}
function esc(s){return String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function signatureHTML(d,template){
  d=d||{};template=template||1;
  var color=d.color||"#6d28d9",font=d.font||"Arial, Helvetica, sans-serif";
  var name=esc(d.name||"Your Name"),title=esc(d.title||""),company=esc(d.company||""),
      phone=esc(d.phone||""),email=esc(d.email||""),website=esc(d.website||""),logo=esc(d.logo||"");
  var socials=(d.socials||[]).filter(Boolean).map(function(s){
    return '<a href="'+esc(s.url)+'" style="color:'+color+';text-decoration:none;">'+esc(s.label)+"</a>";
  }).join(" &nbsp;|&nbsp; ");
  var contact=[];
  if(phone)contact.push("Phone: "+phone);
  if(email)contact.push('<a href="mailto:'+email+'" style="color:'+color+';text-decoration:none;">'+email+"</a>");
  if(website)contact.push('<a href="'+website+'" style="color:'+color+';text-decoration:none;">'+website.replace(/^https?:\/\//,"")+"</a>");
  var role=[title,company].filter(Boolean).join(" | ");
  var logoImg=logo?'<img src="'+logo+'" alt="" width="72" style="display:block;border:0;max-width:72px;">':"";
  var base='font-family:'+font+';font-size:14px;color:#222222;line-height:1.5;';
  var nameHtml='<div style="font-size:17px;font-weight:bold;color:'+color+';">'+name+"</div>";
  var roleHtml=role?'<div style="color:#555555;">'+role+"</div>":"";
  var contactHtml=contact.length?'<div>'+contact.join("<br>")+"</div>":"";
  var socialHtml=socials?'<div style="margin-top:6px;">'+socials+"</div>":"";
  switch(template){
    case 2:return '<table cellpadding="0" cellspacing="0" style="'+base+'"><tr><td style="border-left:4px solid '+color+';padding-left:14px;">'+nameHtml+roleHtml+contactHtml+socialHtml+"</td></tr></table>";
    case 3:return '<table cellpadding="0" cellspacing="0" style="'+base+'"><tr>'+(logoImg?'<td style="padding-right:14px;vertical-align:top;">'+logoImg+"</td>":"")+'<td>'+nameHtml+roleHtml+contactHtml+socialHtml+"</td></tr></table>";
    case 4:return '<div style="'+base+'text-align:center;">'+(logoImg?'<div style="margin-bottom:8px;">'+logoImg+"</div>":"")+nameHtml+roleHtml+contactHtml+socialHtml+"</div>";
    case 5:return '<table cellpadding="0" cellspacing="0" style="'+base+'background:#f4f4f8;border-radius:8px;"><tr><td style="padding:16px 20px;">'+nameHtml+roleHtml+contactHtml+socialHtml+"</td></tr></table>";
    case 6:return '<div style="'+base+'"><span style="font-size:17px;font-weight:bold;">'+name+'</span>'+(role?' <span style="color:'+color+';">— '+role+"</span>":"")+"<br>"+contact.join(" &nbsp;·&nbsp; ")+(socialHtml?"<br>"+socials:"")+"</div>";
    case 7:return '<table cellpadding="0" cellspacing="0" style="'+base+'"><tr><td style="background:'+color+';color:#ffffff;padding:14px 20px;border-radius:8px 8px 0 0;"><div style="font-size:17px;font-weight:bold;">'+name+"</div>"+(role?'<div>'+role+"</div>":"")+'</td></tr><tr><td style="border:1px solid #dddddd;border-top:0;padding:12px 20px;">'+contactHtml+socialHtml+"</td></tr></table>";
    case 8:return '<div style="'+base+'border-top:3px solid '+color+';padding-top:12px;">'+nameHtml+roleHtml+contactHtml+socialHtml+"</div>";
    case 9:return '<table cellpadding="0" cellspacing="0" style="'+base+'"><tr><td style="width:52px;height:52px;background:'+color+';color:#ffffff;font-size:22px;font-weight:bold;text-align:center;border-radius:50%;">'+esc((d.name||"Y").trim().charAt(0).toUpperCase())+'</td><td style="padding-left:14px;">'+nameHtml+roleHtml+contactHtml+socialHtml+"</td></tr></table>";
    case 10:return '<div style="'+base+'letter-spacing:.2px;"><div style="font-size:15px;font-weight:bold;text-transform:uppercase;letter-spacing:1.5px;">'+name+"</div>"+roleHtml+'<div style="width:44px;border-top:2px solid '+color+';margin:8px 0;"></div>'+contactHtml+socialHtml+"</div>";
    default:return '<div style="'+base+'">'+(logoImg?'<div style="margin-bottom:8px;">'+logoImg+"</div>":"")+nameHtml+roleHtml+contactHtml+socialHtml+"</div>";
  }
}
var TEMPLATE_PRESETS={
  business:{heading:"Business Update",body:"Hello,\n\nWe are pleased to share an important update with you. Our team has been working hard to improve our service, and we would love to tell you what is new.\n\nThank you for being a valued customer.",cta:"Learn More"},
  welcome:{heading:"Welcome Aboard!",body:"Hello and welcome,\n\nThank you for joining us. Your account is ready, and you can start exploring everything we have to offer right away.\n\nIf you need any help, just reply to this email.",cta:"Get Started"},
  newsletter:{heading:"This Month's Newsletter",body:"Hello reader,\n\nHere are the highlights from this month: new articles, useful tips and stories from our community.\n\nWe hope you enjoy this edition.",cta:"Read the Stories"},
  promotional:{heading:"A Special Offer For You",body:"Hello,\n\nFor a limited time, you can enjoy a special offer on our most popular service. No codes needed — the discount is applied automatically.\n\nOffer ends soon, so do not miss out.",cta:"Shop the Offer"},
  thankyou:{heading:"Thank You!",body:"Hello,\n\nThank you so much for your support. It truly means a lot to our whole team.\n\nWe look forward to serving you again soon.",cta:"Visit Our Website"}
};
function templateHTML(d){
  d=d||{};
  var color=d.color||"#6d28d9",font=d.font||"Arial, Helvetica, sans-serif",spacing=parseInt(d.spacing,10)||24;
  var header=esc(d.header||"Your Company"),heading=esc(d.heading||"Hello"),
      cta=esc(d.cta||"Learn More"),ctaUrl=esc(d.ctaUrl||"https://example.com"),
      footer=esc(d.footer||"You received this email because you subscribed to our updates.");
  var paras=String(d.body||"").split(/\n{2,}/).map(function(p){
    return '<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#333333;">'+esc(p).replace(/\n/g,"<br>")+"</p>";
  }).join("");
  return '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>'+
  '<body style="margin:0;padding:0;background:#f2f3f8;font-family:'+font+';">'+
  '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f3f8;"><tr><td align="center" style="padding:'+spacing+'px 12px;">'+
  '<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;">'+
  '<tr><td style="background:'+color+';color:#ffffff;padding:'+spacing+'px;text-align:center;font-size:22px;font-weight:bold;">'+header+"</td></tr>"+
  '<tr><td style="padding:'+spacing+'px;"><h1 style="margin:0 0 16px;font-size:26px;color:#17203a;">'+heading+"</h1>"+paras+
  '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:20px auto;"><tr><td style="background:'+color+';border-radius:8px;"><a href="'+ctaUrl+'" style="display:inline-block;padding:13px 30px;color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px;">'+cta+"</a></td></tr></table></td></tr>"+
  '<tr><td style="padding:18px '+spacing+'px;background:#f7f8fc;color:#777777;font-size:13px;text-align:center;">'+footer+"</td></tr>"+
  "</table></td></tr></table></body></html>";
}
var api={extractEmails:extractEmails,validateEmail:validateEmail,validateList:validateList,obfuscate:obfuscate,
  gmailDots:gmailDots,subjectLines:subjectLines,parseHeaders:parseHeaders,parseEml:parseEml,
  htmlToText:htmlToText,signatureHTML:signatureHTML,templateHTML:templateHTML,TEMPLATE_PRESETS:TEMPLATE_PRESETS,esc:esc};
if(typeof module!=="undefined"&&module.exports){module.exports=api;}
if(typeof window!=="undefined"){window.EmailTools=api;}
if(typeof document==="undefined")return;

/* ---------- shared UI ---------- */
function $(id){return document.getElementById(id);}
function toast(msg){
  var t=$("toast");if(!t){t=document.createElement("div");t.id="toast";t.className="toast";t.setAttribute("role","status");document.body.appendChild(t);}
  t.textContent=msg;t.classList.add("show");setTimeout(function(){t.classList.remove("show");},2200);
}
function copyText(text,msg){
  function fallback(){
    var ta=document.createElement("textarea");ta.value=text;ta.style.position="fixed";ta.style.opacity="0";
    document.body.appendChild(ta);ta.select();
    try{document.execCommand("copy");toast(msg||"Copied to clipboard");}
    catch(e){toast("Copy blocked by browser — select the text and press Ctrl+C");}
    document.body.removeChild(ta);
  }
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(function(){toast(msg||"Copied to clipboard");},fallback);
  }else fallback();
}
function download(name,content,type){
  var blob=new Blob([content],{type:type||"text/plain;charset=utf-8"});
  var a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;
  document.body.appendChild(a);a.click();
  setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},400);
  toast("Download started: "+name);
}
function readFile(file,cb){
  var r=new FileReader();
  r.onload=function(){cb(String(r.result||""));};
  r.onerror=function(){toast("Could not read that file");};
  r.readAsText(file);
}
document.addEventListener("DOMContentLoaded",function(){
  var saved=null;try{saved=localStorage.getItem("et-theme");}catch(e){}
  if(saved)document.documentElement.setAttribute("data-theme",saved);
  var themeBtn=$("themeBtn");
  if(themeBtn)themeBtn.addEventListener("click",function(){
    var cur=document.documentElement.getAttribute("data-theme")==="dark"?"light":"dark";
    document.documentElement.setAttribute("data-theme",cur);
    try{localStorage.setItem("et-theme",cur);}catch(e){}
  });
  var menuBtn=$("menuBtn"),nav=$("mainNav");
  if(menuBtn&&nav)menuBtn.addEventListener("click",function(){
    nav.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded",nav.classList.contains("open"));
  });
  var search=$("toolSearch");
  if(search)search.addEventListener("input",function(){
    var q=search.value.toLowerCase();
    document.querySelectorAll("[data-tool-card]").forEach(function(card){
      card.style.display=card.textContent.toLowerCase().indexOf(q)>-1?"":"none";
    });
  });
  var tool=document.body.getAttribute("data-tool");
  if(tool&&TOOLS[tool])TOOLS[tool]();
});

/* ---------- tools UI ---------- */
var TOOLS={};
TOOLS["email-extractor"]=function(){
  var input=$("input"),out=$("output"),stats=$("stats"),current=[];
  function run(){
    var r=extractEmails(input.value);
    current=r.unique.slice();
    out.textContent=current.join("\n");
    stats.innerHTML="<span>Total found: "+r.total+"</span><span>Unique: "+r.uniqueCount+"</span>";
    if(!r.total)toast("No email addresses found in that text");
  }
  $("run").onclick=run;
  $("sortAsc").onclick=function(){current.sort();out.textContent=current.join("\n");};
  $("sortDesc").onclick=function(){current.sort().reverse();out.textContent=current.join("\n");};
  $("copy").onclick=function(){if(current.length)copyText(current.join("\n"));else toast("Extract emails first");};
  $("dlTxt").onclick=function(){if(current.length)download("emails.txt",current.join("\n"));else toast("Extract emails first");};
  $("dlCsv").onclick=function(){if(current.length)download("emails.csv","email\n"+current.join("\n"),"text/csv");else toast("Extract emails first");};
  $("clear").onclick=function(){input.value="";out.textContent="";stats.innerHTML="";current=[];$("file").value="";};
  $("file").addEventListener("change",function(){if(this.files[0])readFile(this.files[0],function(t){input.value=t;run();});});
};
TOOLS["email-validator"]=function(){
  var input=$("input"),out=$("output"),stats=$("stats"),rows=[];
  function run(){
    rows=validateList(input.value);
    var valid=rows.filter(function(r){return r.valid;}),invalid=rows.filter(function(r){return !r.valid;});
    stats.innerHTML='<span class="ok">Valid format: '+valid.length+'</span><span class="bad">Invalid format: '+invalid.length+"</span>";
    out.innerHTML="<strong>Valid format</strong>\n"+(valid.map(function(r){return esc(r.email);}).join("\n")||"None")+
      "\n\n<strong>Invalid format</strong>\n"+(invalid.map(function(r){return esc(r.email)+" — "+esc(r.reason);}).join("\n")||"None");
  }
  $("run").onclick=run;
  $("copyValid").onclick=function(){copyText(rows.filter(function(r){return r.valid;}).map(function(r){return r.email;}).join("\n"));};
  $("dl").onclick=function(){
    download("validation-results.csv","email,valid_format,reason\n"+rows.map(function(r){
      return '"'+r.email.replace(/"/g,'""')+'",'+(r.valid?"yes":"no")+',"'+r.reason.replace(/"/g,'""')+'"';
    }).join("\n"),"text/csv");
  };
  $("clear").onclick=function(){input.value="";out.textContent="";stats.innerHTML="";rows=[];};
};
function sigData(){
  var socials=[];
  [["LinkedIn","socialLinkedin"],["Twitter / X","socialTwitter"],["Facebook","socialFacebook"],["Instagram","socialInstagram"]].forEach(function(p){
    var el=$(p[1]);if(el&&el.value.trim())socials.push({label:p[0],url:el.value.trim()});
  });
  return{name:$("fName").value,title:$("fTitle").value,company:$("fCompany").value,phone:$("fPhone").value,
    email:$("fEmail").value,website:$("fWebsite").value,logo:$("fLogo").value,
    font:$("fFont").value,color:$("fColor").value,socials:socials};
}
TOOLS["email-signature-generator"]=function(){
  var tpl=1,preview=$("preview"),code=$("code");
  function render(){
    var html=signatureHTML(sigData(),tpl);
    preview.innerHTML=html;code.value=html;
  }
  document.querySelectorAll(".sig-opt").forEach(function(b){
    b.onclick=function(){tpl=parseInt(b.getAttribute("data-tpl"),10);
      document.querySelectorAll(".sig-opt").forEach(function(x){x.setAttribute("aria-pressed",x===b);});render();};
  });
  ["fName","fTitle","fCompany","fPhone","fEmail","fWebsite","fLogo","fFont","fColor",
   "socialLinkedin","socialTwitter","socialFacebook","socialInstagram"].forEach(function(id){
    var el=$(id);if(el)el.addEventListener("input",render);
  });
  $("copyRich").onclick=function(){
    var html=signatureHTML(sigData(),tpl);
    if(navigator.clipboard&&window.ClipboardItem){
      var item=new ClipboardItem({"text/html":new Blob([html],{type:"text/html"}),
        "text/plain":new Blob([preview.textContent],{type:"text/plain"})});
      navigator.clipboard.write([item]).then(function(){toast("Signature copied — paste it into your email settings");},
        function(){copyText(html,"HTML copied instead");});
    }else copyText(html,"HTML copied (rich copy not supported here)");
  };
  $("copyHtml").onclick=function(){copyText(code.value,"Signature HTML copied");};
  $("reset").onclick=function(){
    ["fName","fTitle","fCompany","fPhone","fEmail","fWebsite","fLogo",
     "socialLinkedin","socialTwitter","socialFacebook","socialInstagram"].forEach(function(id){$(id).value="";});
    render();toast("Signature cleared");
  };
  render();
};
TOOLS["email-template-builder"]=function(){
  var preview=$("preview"),code=$("code");
  function data(){return{header:$("tHeader").value,heading:$("tHeading").value,body:$("tBody").value,
    cta:$("tCta").value,ctaUrl:$("tCtaUrl").value,footer:$("tFooter").value,
    color:$("tColor").value,font:$("tFont").value,spacing:$("tSpacing").value};}
  function render(){var html=templateHTML(data());preview.innerHTML=html;code.value=html;}
  $("preset").addEventListener("change",function(){
    var p=TEMPLATE_PRESETS[this.value];if(!p)return;
    $("tHeading").value=p.heading;$("tBody").value=p.body;$("tCta").value=p.cta;render();
  });
  ["tHeader","tHeading","tBody","tCta","tCtaUrl","tFooter","tColor","tFont","tSpacing"].forEach(function(id){
    $(id).addEventListener("input",render);
  });
  $("viewDesktop").onclick=function(){preview.classList.remove("mobile");};
  $("viewMobile").onclick=function(){preview.classList.add("mobile");};
  $("copyHtml").onclick=function(){copyText(code.value,"Template HTML copied");};
  $("dl").onclick=function(){download("email-template.html",code.value,"text/html");};
  $("reset").onclick=function(){$("preset").value="business";$("preset").dispatchEvent(new Event("change"));toast("Template reset");};
  render();
};
TOOLS["email-subject-generator"]=function(){
  var out=$("output"),lines=[];
  $("run").onclick=function(){
    lines=subjectLines($("topic").value,$("tone").value);
    if(!lines.length){toast("Enter a topic first");return;}
    out.innerHTML=lines.map(function(l,i){
      return '<div style="display:flex;gap:10px;align-items:center;justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--border);"><span>'+esc(l.text)+
        ' <small class="note">('+l.length+' chars)</small></span><button class="btn secondary" data-copy="'+i+'">Copy</button></div>';
    }).join("");
    out.querySelectorAll("[data-copy]").forEach(function(b){
      b.onclick=function(){copyText(lines[parseInt(b.getAttribute("data-copy"),10)].text,"Subject line copied");};
    });
  };
  $("copyAll").onclick=function(){if(lines.length)copyText(lines.map(function(l){return l.text;}).join("\n"));else toast("Generate subject lines first");};
  $("clear").onclick=function(){$("topic").value="";out.innerHTML="";lines=[];};
};
TOOLS["email-obfuscator"]=function(){
  var out=$("output"),res=null;
  $("run").onclick=function(){
    var v=validateEmail($("input").value);
    if(!v.valid){toast("That does not look like a valid email format: "+v.reason);return;}
    res=obfuscate($("input").value);
    out.innerHTML="<strong>HTML entity (decimal) link:</strong>\n"+esc(res.mailtoDecimal)+
      "\n\n<strong>Decimal entities:</strong>\n"+esc(res.decimal)+
      "\n\n<strong>Hex entities:</strong>\n"+esc(res.hex)+
      "\n\n<strong>Human-readable:</strong>\n"+esc(res.atDot)+
      "\n\n<strong>Reversed (needs CSS/JS to display):</strong>\n"+esc(res.reversed)+
      '\n\n<strong>Preview:</strong> <span id="obPreview"></span>';
    $("obPreview").innerHTML=res.mailtoDecimal;
  };
  $("copy").onclick=function(){if(res)copyText(res.mailtoDecimal,"Obfuscated HTML copied");else toast("Generate first");};
  $("clear").onclick=function(){$("input").value="";out.textContent="";res=null;};
};
TOOLS["email-header-analyzer"]=function(){
  var out=$("output"),report="";
  $("run").onclick=function(){
    if(!$("input").value.trim()){toast("Paste raw email headers first");return;}
    var h=parseHeaders($("input").value);
    function row(k,v){return "<tr><th>"+k+"</th><td>"+esc(v||"—")+"</td></tr>";}
    out.innerHTML='<table class="report">'+row("From",h.from)+row("To",h.to)+row("Subject",h.subject)+
      row("Date",h.date)+row("Message-ID",h.messageId)+row("Reply-To",h.replyTo)+row("Return-Path",h.returnPath)+
      row("SPF (as reported)",h.spf)+row("DKIM (as reported)",h.dkim)+row("DMARC (as reported)",h.dmarc)+"</table>"+
      "<h3>Delivery path (Received headers, oldest first)</h3>"+
      (h.received.length?h.received.map(function(r,i){return "<p><strong>"+(i+1)+".</strong> "+esc(r)+"</p>";}).join(""):"<p>No Received headers found.</p>");
    report=["From: "+h.from,"To: "+h.to,"Subject: "+h.subject,"Date: "+h.date,"Message-ID: "+h.messageId,
      "SPF (reported): "+h.spf,"DKIM (reported): "+h.dkim,"DMARC (reported): "+h.dmarc,"",
      "Received (oldest first):"].concat(h.received).join("\n");
  };
  $("copy").onclick=function(){if(report)copyText(report,"Header report copied");else toast("Analyze headers first");};
  $("clear").onclick=function(){$("input").value="";out.innerHTML="";report="";};
};
TOOLS["gmail-dot-generator"]=function(){
  var out=$("output"),stats=$("stats"),list=[];
  $("run").onclick=function(){
    var r=gmailDots($("input").value,parseInt($("limit").value,10)||500);
    if(r.error){toast(r.error);out.textContent="";stats.innerHTML="";list=[];return;}
    list=r.list;out.textContent=list.join("\n");
    stats.innerHTML="<span>Generated: "+list.length+"</span><span>Total possible: "+r.totalPossible.toLocaleString()+"</span>"+
      (r.truncated?"<span>(limited for performance)</span>":"");
  };
  $("copyAll").onclick=function(){if(list.length)copyText(list.join("\n"));else toast("Generate variations first");};
  $("dl").onclick=function(){if(list.length)download("gmail-dot-variations.txt",list.join("\n"));else toast("Generate variations first");};
  $("clear").onclick=function(){$("input").value="";out.textContent="";stats.innerHTML="";list=[];};
};
TOOLS["eml-to-text"]=function(){
  var out=$("output"),text="";
  function show(raw){
    try{
      var m=parseEml(raw);
      text="From: "+m.from+"\nTo: "+m.to+"\nSubject: "+m.subject+"\nDate: "+m.date+"\n\n"+m.body;
      out.textContent=text;
    }catch(e){out.textContent="Could not parse this file. It may be malformed or not a real .eml message.";text="";}
  }
  $("file").addEventListener("change",function(){if(this.files[0])readFile(this.files[0],show);});
  $("runPaste").onclick=function(){if($("input").value.trim())show($("input").value);else toast("Paste .eml content or choose a file");};
  $("copy").onclick=function(){if(text)copyText(text,"Email text copied");else toast("Convert an email first");};
  $("dl").onclick=function(){if(text)download("email.txt",text);else toast("Convert an email first");};
  $("clear").onclick=function(){$("input").value="";$("file").value="";out.textContent="";text="";};
};
})();
