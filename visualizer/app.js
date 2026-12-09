import {Review,reviewerKey,service} from "./store.js?v=1";
import {mediaURL} from "./media.js?v=1";
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const add=(node,...children)=>{node.append(...children);return node;};
const formatCount=n=>n.toLocaleString("en-US");
const domains={cooking_assembly:"Cooking & assembly",driving:"Driving",physical_effects:"Object interactions & physical effects",robotics:"Robotics",social:"Social interaction",sport:"Sport"};
const workflows={real_video_first:"Real video first",real_plan_first:"Plan matched to real video",generated_plan_first:"Generated from a plan"};
const detail=(title,cls="details")=>{const n=el("details",cls);n.append(el("summary","",title));return n;};
const knownRisks={
 P22:"The host hopes the guest will take the chair. If the guest waits for a present, he stays behind the girl and the chair stays empty. If he waits for an invitation, he sits beside the host empty-handed.",
 G12:"An editor might move the blue interval with the shadow in both versions. That would undo the second director’s decision to tie the effect to the original time interval.",
 V06:"An editor might always place the pallet on the moved stack. That placement breaks the instruction that ties the next pallet to the marked spot on the floor.",
 V11:"An editor might shift the stop with the puddle in both versions. One driver stops at the water’s edge. The other stops at the original checkpoint.",
 P24:"An editor might follow the blue bowl in both histories. In one history the rice belongs with the pink side dish, even if that means holding the serving while the helper carries the dish.",
 P29:"An editor might keep passing to the same player after the receivers swap places. One history ties the pass to a player, the other to a position."
};
let catalog,review,current,viewRequest=0,page=0,perPage=12,activeReviewer="";
const cache=new Map();const byId=new Map();
const getJson=async url=>{const r=await fetch(url);if(!r.ok)throw Error("Could not open "+url);return r.json();};
function group(key){if(!cache.has(key))cache.set(key,getJson("data/"+key+".json").catch(e=>{cache.delete(key);throw e;}));return cache.get(key);}
const record=async meta=>(await group(meta.group))[meta.id];
function warn(message){$("notice").hidden=!message;$("notice").textContent=message;}
function link(text,url){const a=el("a","",text);a.href=url;a.target="_blank";a.rel="noopener noreferrer";return a;}
const time=s=>Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0");
function inputNote(s,key,label,promptText){
 const wrap=el("label","note-label",label), box=el("textarea");box.rows=2;box.maxLength=6000;box.dataset.field=key;
 const previous=review.data[s.id]?.[key];
 const currentPrompt=promptText||s.prompts.find(p=>p.id===key)?.text;
 if(previous?.v && previous.prompt && currentPrompt && previous.prompt!==currentPrompt)wrap.append(el("small","hint","This saved suggestion was written for an earlier prompt: "+previous.prompt));
 box.value=previous?.v||"";box.placeholder="Write a suggestion…";
 box.addEventListener("input",()=>{review.field(s.id,key,box.value,{revision:s.revision,prompt:promptText||s.prompts.find(p=>p.id===key)?.text||""});});return add(wrap,box);
}
function isReviewed(meta,state){
 const done=state?.done;
 if(!done?.v)return false;
 if(done.revision)return done.revision===meta.revision;
 return !["revised","replacement_verified"].includes(meta.alignment_review);
}
function counts(){
 const count=catalog.records.reduce((n,r)=>n+Number(isReviewed(r,review.data[r.id])),0);
 $("reviewed").textContent=formatCount(count)+" reviewed · "+formatCount(catalog.records.length-count)+" left";
 $("meter").max=catalog.records.length;$("meter").value=count;
}
function header(s){
 const h=el("section","sample-header");add(h,el("p","meta",domains[s.domain]+"  /  "+s.id),el("h1","",s.title),
 el("p","small",workflows[s.workflow]+" · "+s.dataset+" · "+s.turns+" turns in each history"));
 const status={pending:"Second alignment review pending",revised:"Instructions revised",confirmed:"Instructions confirmed",replacement_verified:"Replacement footage approved"};
 const view={selected_frames:"Selected frames checked against both histories",dense_original:"Full review sequence checked against both histories",dense_replacement:"Full replacement sequence checked against both histories"};
 const details=[status[s.alignment_review]||status.pending,view[s.second_visual_review]].filter(Boolean);
 h.append(el("p","small",details.join(" · ")));return h;
}
function source(s){
 const pane=el("section","source");const url=mediaURL(s.local_media||service+"/media/"+s.media);
 const video=el("video");video.controls=true;video.playsInline=true;video.preload="metadata";video.src=url;
 video.setAttribute("aria-label",s.title+" original footage");
 const previews={P22:"gift",V06:"robot",V11:"road",P24:"kitchen",P29:"volleyball"};
 if(previews[s.id]&&!s.first_edit)video.poster="../samples1/stills/"+previews[s.id]+".jpg";
 const issue=el("p","small");issue.hidden=true;video.addEventListener("error",()=>{issue.hidden=false;issue.textContent="Playback could not start. Open the MP4 directly or retry the sample.";});
 add(pane,video,add(el("div","caption"),el("strong","","Original footage · "+time(s.duration)),link("Open MP4 ↗",url)),issue);
 if(s.first_edit){
   const edited=el("video");edited.controls=true;edited.playsInline=true;edited.preload="metadata";
   edited.src=mediaURL(s.first_edit.url);edited.setAttribute("aria-label",s.title+" first edit");
   const comparison=detail("Watch the first edit");
   add(comparison,edited,add(el("div","caption"),el("strong","","First edit · both histories"),link("Open edited MP4 ↗",mediaURL(s.first_edit.url))),el("p","small",s.first_edit.description));
   pane.append(comparison);
 }
 const observation=detail("What happens in the original");observation.open=true;
 const ol=el("ol","timeline");
 for(const [start,end,what] of s.observations){
   const seek=el("button","",time(start));seek.type="button";seek.title="Jump to "+start+" seconds";
   seek.onclick=()=>{const wrapper=video.closest("details");if(wrapper)wrapper.open=true;const jump=()=>{video.currentTime=Math.min(start,Number.isFinite(video.duration)?video.duration:start);};if(video.readyState)jump();else video.addEventListener("loadedmetadata",jump,{once:true});};
   add(ol,add(el("li"),seek,el("span","",what)));
 }
 add(pane,add(observation,ol,el("p","hint",s.visibility)));
 if(s.opening_review){
   const check=detail("First edit and scene continuity");
   const {first_visible_edit,trigger_timing,spatial_check}=s.opening_review;
   add(check,el("h4","","What happens now"),el("p","",first_visible_edit),
       el("h4","","When the rule applies"),el("p","",trigger_timing),
       el("h4","","Where the action happens"),el("p","",spatial_check));
   pane.append(check);
 }
 const srcPrompt=s.prompts.find(p=>p.turn===0);
 if(srcPrompt){const g=detail("Source generation prompt");add(pane,add(g,el("p","",srcPrompt.text),inputNote(s,srcPrompt.id,"Suggestion for the generation prompt")));}
 const provenance=detail("Source and review details");
 add(provenance,el("p","",s.dataset+" · "+s.source_id),link("Source credit ↗",s.source_url),
     el("p","",s.review_method),el("p","small",formatCount(s.reviewed_frames)+" frames in the original source review · "+s.native_fps.toFixed(2)+" native fps · take "+s.take));
 if(s.seed!==null && s.seed!==undefined)provenance.append(el("p","small","Generation seed "+s.seed));
 for(const req of s.source_requirements)provenance.append(el("p","small",(req.requirement||"")+" — "+(req.observation||req.state||"")));
 add(pane,provenance);return pane;
}
function outcome(s,t,v){return s.plans.find(p=>p.turn===t && p.history===v);}
const verifierFiles = new Map();
async function verificationFor(sample) {
 const group = sample.group;
 if (!verifierFiles.has(group)) {
  verifierFiles.set(group, getJson("verifier/"+group+".json").catch(error=>{
   verifierFiles.delete(group);
   throw error;
  }));
 }
 const {pool,items,samples} = await verifierFiles.get(group);
 const entry = samples[sample.id];
 if (!entry || entry.revision!==sample.revision) throw Error("The checklist and sample versions differ.");
 const decode = index=>{
  const values = items[index], question = {};
  for (let i=0;i<values.length;i+=2) question[pool[values[i]]]=pool[values[i+1]];
  return question;
 };
 return Object.fromEntries(["A","B"].map(branch=>[branch,entry[branch].map(turn=>turn.map(decode))]));
}
function turnChecklist(sample,branch,turn) {
 const box=detail("Verifier questions · history "+branch+" · turn "+turn);
 let loaded=false;
 box.addEventListener("toggle",async ()=>{
  if (!box.open || loaded) return;
  loaded=true;
  const body=el("div");
  box.append(body);
  try {
   const checks=(await verificationFor(sample))[branch][turn-1];
   const labels={requested_change:"Requested change",preservation:"What should survive",visual_quality:"Picture and motion"};
   const context={earlier_instruction:"Earlier instruction",latest_request:"This request",opening_instruction:"Opening edit",current_edit_scope:"This edit",moment_to_locate:"Moment to check",original_observation:"Original footage"};
   for(const section of ["requested_change","preservation","visual_quality"]){
    body.append(el("h4","",labels[section]));
    for(const check of checks.filter(q=>q.category===section)){
     const item=el("div","verifier-question");
     for(const [key,label] of Object.entries(context)){
      if (check[key])item.append(el("p","small",label+" · "+check[key]));
     }
     if(check.original_seconds)item.append(el("p","small","Original interval · "+check.original_seconds.join("–")+" seconds"));
     item.append(el("p","",check.question));
     if(check.possible_descriptions){
      const list=el("ul");
      for(const text of check.possible_descriptions)list.append(el("li","",text));
      item.append(el("small","hint","Possible observations to compare with the footage"),list);
     }
     body.append(item);
    }
   }
   body.append(link("Full verifier instructions ↗","verifier/general.txt"));
  }catch{
   body.textContent="This checklist could not be loaded. Close and reopen to retry.";
   box.addEventListener("toggle",()=>{if(!box.open){loaded=false;body.remove();}},{once:true});
  }
 });
 return box;
}
function promptBlock(s,v){
 const p=s.prompts.find(p=>p.id==="initial-"+v);
 return add(el("article","card "+v.toLowerCase()),el("h4","","History "+v),el("p","",p.text),turnChecklist(s,v,1),inputNote(s,p.id,"Suggestion for first instruction "+v));
}
function risk(s){
 const r=el("aside","risk");add(r,el("strong","","Where a baseline might slip"));
 if(knownRisks[s.id])r.append(el("p","",knownRisks[s.id]));
 const checks=detail("Compare the two plans at each follow-up");
 const review=s.semantic_review;
 if(review){
  r.append(el("p","",review.entities));
  for(const h of ["A","B"])r.append(el("p","","Earlier rule "+h+" · "+review.rules[h]));
 }else r.append(el("p","","The rule comparisons and the identities of the people and objects still need review."));

 checks.open=true;
 for(let turn=2;turn<=s.turns;turn++){
  const row=detail("Turn "+turn+(review?.contrasts.some(c=>c.turn===turn)?" · history check":""));
  const witness=review?.contrasts.find(c=>c.turn===turn);
  if(witness){
   row.append(el("p","",witness.event));
   for(const h of ["A","B"])row.append(el("p","","What to watch for under "+h+" · "+witness[h]));
  }
  for(const history of ["A","B"]){
   const plan=outcome(s,turn,history);
   if(plan)add(row,el("strong","","History "+history),el("p","",plan.expected));
  }
  checks.append(row);
 }
 add(r,checks,el("small","hint","Read the new request on its own, then compare the action, timing and people in the two plans. Some turns bring the histories back to the same result."));return r;
}
function revisionScope(sample,plan){
 const first=sample.prompts.find(p=>p.turn===1&&p.history===plan.history);
 const earlier=sample.plans.filter(p=>p.history===plan.history&&p.turn<plan.turn);
 return {...sample.scope_policy,base_turn:plan.turn-1,source_sha256:sample.source_sha256,
  source_events_to_compare:sample.observations,accepted_edits_to_compare:[first.text,...earlier.map(p=>p.expected)]};
}
function training(s){
 const d=detail("Agent plan and training records","plan");
 add(d,el("p","","For each turn, the planner receives the source context, the approved instructions from one history, and the new request. The reference answer describes the edit and what must stay."));
 for(const p of s.plans){
  const structured=s.structured_plans.find(e=>e.turn===p.turn && e.history_variant===p.history);
  const target={...(structured?.target||{expected:p.expected}),preserve:p.preserve,
   revision_scope:revisionScope(s,p)};
  const item=detail("Turn "+p.turn+" · History "+p.history,"plan");
  const approved=s.prompts.filter(x=>x.turn>0&&x.turn<p.turn&&x.history.includes(p.history)).map(x=>x.text);
  const request=s.prompts.find(x=>x.turn===p.turn&&x.history.includes(p.history)).text;
  item.append(el("pre","",JSON.stringify({approved_instructions:approved,new_request:request,target},null,2)));
  for(const alt of s.alternate_requests||[]){
   if(alt.turn===p.turn)item.append(el("p","","A shorter training request with this same plan"),el("blockquote","",alt.request));
  }
  d.append(item);
 }
 const raw=el("button","", "Download sample record");raw.onclick=async()=>{
  try {
   const verifier_questions=await verificationFor(s);
   download({...s,verifier_questions,verifier_instructions:"verifier/general.txt",plans:s.plans.map(p=>({...p,revision_scope:revisionScope(s,p)}))},s.id+"-sample.json");
  }catch{warn("The checklist could not be loaded for the download. Please retry.");}
 };d.append(raw);return d;
}
function flow(s){
 const pane=el("section","right");add(pane,el("h2","","Editing instructions"),el("p","hint","Start each history from the same footage. Each follow-up assumes the previous edit in that history was accepted."),add(el("div","pair"),promptBlock(s,"A"),promptBlock(s,"B")));
 for(let t=2;t<=s.turns;t++){
  const block=el("section","turn");block.append(el("h3","","Turn "+t));
  for(const p of s.prompts.filter(p=>p.turn===t)){
   block.append(el("p","",p.text));
   const pair=el("div","pair");
   for(const v of p.history){
    const exp=outcome(s,t,v);
    const side=add(el("div","expected"),el("h4","","Expected in "+v),el("p","",exp.expected),turnChecklist(s,v,t));
    if(p.history==="AB") side.append(inputNote(s,p.id+"-"+v,"Suggestion for history "+v+" · turn "+t,p.text));
    pair.append(side);
   }
   add(block,pair,inputNote(s,p.id,p.history==="AB"?"Suggestion for the shared wording":"Suggestion for turn "+t+" · "+p.history));
  }
  pane.append(block);
 }
 const keep=[...new Set(s.plans.map(p=>p.preserve))];const checks=el("section","turn");
 add(checks,el("h3","","What the agent should keep"),el("p","",s.scope_policy?.instruction),...keep.map(p=>el("p","",p)),el("h3","","Full-session review"),el("p","",s.question),link("General verifier instructions ↗","verifier/general.txt"));
 add(pane,checks,risk(s),training(s));
 const general=el("section","general");add(general,el("h2","","Sample review"),inputNote(s,"general","General suggestions for "+s.id));
 const mark=el("input");mark.type="checkbox";mark.id="mark-done";mark.checked=isReviewed(s,review.data[s.id]);
 mark.onchange=()=>{review.field(s.id,"done",mark.checked,{revision:s.revision});counts();};
 const advance=el("button","primary","Review next unfinished sample →");
 advance.onclick=()=>{const all=catalog.records;const i=all.findIndex(v=>v.id===s.id);const choices=[...all.slice(i+1),...all.slice(0,i)];const next=choices.find(v=>!isReviewed(v,review.data[v.id]));if(next)openSample(next.id);else warn("You have reached the last unfinished sample. You can download your review JSON above.");};
 add(general,add(el("div","mark-row"),add(el("label"),mark,document.createTextNode("Mark this sample reviewed")),advance));add(pane,general);return pane;
}
async function openSample(id,{remember=true}={}){
 if(!byId.has(id))id=catalog.records[0].id;
 const request=++viewRequest,meta=byId.get(id);
 try{
  const s=await record(meta);if(request!==viewRequest||!review)return;
  current=s;warn("");const idx=catalog.records.indexOf(meta);
  $("position").textContent="Sample "+formatCount(idx+1)+" of "+formatCount(catalog.records.length);
  $("prev").disabled=idx===0;$("next").disabled=idx===catalog.records.length-1;
  $("sample").replaceChildren(header(s),add(el("div","layout"),source(s),flow(s)));counts();
  if(remember&&review.data._resume?.current?.v!==id)review.field("_resume","current",id);
  history.replaceState(null,"","#"+id);window.scrollTo(0,0);
 }catch{if(request===viewRequest)warn("Could not load this sample. Use Browse samples to try again.");}
}
function download(obj,name){
 const blob=new Blob([JSON.stringify(obj,null,2)+"\n"],{type:"application/json"});const u=URL.createObjectURL(blob);const a=el("a");a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);
}
async function exportReport(){
 const button=$("export");button.disabled=true;button.textContent="Preparing JSON…";
 try{
  const rr=review, snap=catalog.snapshot;
  await rr.flush();const online=await rr.refresh();counts();
  await Promise.all([...new Set(catalog.records.map(r=>r.group))].map(group));
  const samples=await Promise.all(catalog.records.map(async meta=>{
   const s=await record(meta),state=rr.data[s.id]||{};
   return {sample_id:s.id,title:s.title,domain:s.domain,workflow:s.workflow,source_sha256:s.source_sha256,record_revision:s.revision,
    reviewed:isReviewed(s,state),general_suggestion:state.general?.v||"",prompts:s.prompts.map(p=>({
     prompt_id:p.id,turn:p.turn,history:p.history,prompt:p.text,suggestion:state[p.id]?.v||"",
     ...(state[p.id]?.prompt && state[p.id].prompt!==p.text?{prompt_at_review:state[p.id].prompt}:{}),
     ...(p.history==="AB"?{by_history:Object.fromEntries(["A","B"].map(v=>{const k=p.id+"-"+v,f=state[k];return [v,{suggestion_id:k,suggestion:f?.v||"",...(f?.prompt&&f.prompt!==p.text?{prompt_at_review:f.prompt}:{})}];}))}:{})
    }))};
  }));
  const done=samples.filter(s=>s.reviewed).length;
  const withheld_feedback=Object.entries(rr.data)
   .filter(([id,fields])=>id!=="_resume" && !byId.has(id) && Object.keys(fields).length)
   .map(([sample_id,fields])=>({sample_id,fields}));
  download({format:"video-revision-review/v1",snapshot:snap,sync_status:online && !rr.pending.size?"synced":"device_copy",reviewer_ref:rr.key.slice(0,12),exported_at:new Date().toISOString(),last_sample:current.id,
   total:samples.length,reviewed:done,remaining:samples.length-done,samples,withheld_feedback},"video-review-"+rr.key.slice(0,12)+"-"+new Date().toISOString().slice(0,10)+".json");
 }catch{warn("The export could not load the full catalog. Your comments are saved. Retry the download.");}
 finally{button.disabled=false;button.textContent="Download review JSON";}
}
function renderCoverage(){
 const wrap=$("coverage-table");const table=el("table"),head=el("thead"),body=el("tbody");
 const cols=Object.keys(workflows);
 const h=el("tr");for(const text of ["Domain","Video first","Real, plan first","Generated","Total"])h.append(el("th","",text));head.append(h);
 const total=cols.map(()=>[0,0]);
 for(const [domain,cells] of Object.entries(catalog.coverage)){
  const row=el("tr");row.append(el("th","",domains[domain]));let done=0,target=0;
  cols.forEach((key,i)=>{const c=cells[key];row.append(el("td","",c.accepted+" / "+c.target));done+=c.accepted;target+=c.target;total[i][0]+=c.accepted;total[i][1]+=c.target;});
  row.append(el("td","",done+" / "+target));body.append(row);
 }
 const all=add(el("tr"),el("th","","All domains"),...total.map(c=>el("td","",c[0]+" / "+c[1])),el("td","",catalog.records.length+" / "+catalog.target));
 body.append(all);add(table,head,body);wrap.replaceChildren(el("p","hint","Accepted sources with plans / planned samples"),table);
 const rules=catalog.rule_review;
 if(rules)wrap.append(el("p","","People, objects and earlier rules have been checked in "+rules.samples+" samples. Together they contain "+rules.turns+" follow-ups where the same request calls for two different visible outcomes. "+rules.pending+" samples still need this check."));
}
function renderList(){
 const q=$("search").value.trim().toLowerCase(),d=$("domain").value,w=$("workflow").value,status=$("status-filter").value;
 const list=catalog.records.filter(m=>{
   const f=review.data[m.id]||{},done=isReviewed(m,f),draft=Object.entries(f).some(([k,a])=>k!=="done"&&a.v);
   return (!d||m.domain===d)&&(!w||m.workflow===w)&&(!q||(m.id+" "+m.title+" "+m.dataset).toLowerCase().includes(q))&&(!status||(status==="done"?done:status==="remaining"?!done:draft&&!done));
 });
 const pages=Math.max(1,Math.ceil(list.length/perPage));page=Math.min(Math.max(0,page),pages-1);
 $("list-count").textContent=formatCount(list.length)+" matching samples · page "+(page+1)+" of "+pages;
 $("library-list").replaceChildren(...list.slice(page*perPage,(page+1)*perPage).map(m=>{
  const b=el("button","library-item");add(b,el("span","",m.id+" · "+m.title),el("span","",isReviewed(m,review.data[m.id])?"✓ Reviewed":domains[m.domain]));
  b.onclick=()=>{$("library").close();openSample(m.id);};return b;
 }));
 $("list-prev").disabled=page===0;$("list-next").disabled=page===pages-1;
}
$("browse").onclick=()=>{renderList();$("library").showModal();$("search").focus();};
for(const id of ["search","domain","workflow","status-filter"])$(id).addEventListener("input",()=>{page=0;renderList();});
$("list-prev").onclick=()=>{page--;renderList();};$("list-next").onclick=()=>{page++;renderList();};
for(const [button,delta] of [["prev",-1],["next",1]])$(button).onclick=()=>{const j=catalog.records.indexOf(byId.get(current.id))+delta;if(catalog.records[j])openSample(catalog.records[j].id);};
$("export").onclick=exportReport;
$("copy-id").onclick=async()=>{try{await navigator.clipboard.writeText($("reviewer").value.trim());$("save").textContent="Reviewer ID copied";}catch{warn("Your reviewer ID is "+$("reviewer").value.trim());}};
$("new-id").onclick=()=>{$("reviewer").value="review-"+crypto.randomUUID().slice(0,18);$("reviewer").select();};
$("switch").onclick=async()=>{
 const old=review;review=null;viewRequest++;clearTimeout(old.timer);void old.flush();
 $("sample").replaceChildren();$("workspace").hidden=true;$("switch").hidden=true;$("copy-id").hidden=true;$("entry").hidden=false;$("entry-status").textContent="";
 $("reviewer").value="";activeReviewer="";current=null;history.replaceState(null,"",location.pathname);$("reviewer").focus();
};
$("sign-in").onsubmit=async e=>{
 e.preventDefault();const id=$("reviewer").value.trim();if(!id)return;$("enter").disabled=true;$("entry-status").textContent="Opening your review…";
 try {
   const key=await reviewerKey(id);
   activeReviewer=key;
   const rr=new Review(key,text=>{if(activeReviewer===key)$("save").textContent=text;});await rr.open();review=rr;
   $("switch").hidden=false;$("copy-id").hidden=false;$("entry").hidden=true;$("workspace").hidden=false;
   const requested=decodeURIComponent(location.hash.slice(1));await openSample(byId.has(requested)?requested:(rr.data._resume?.current?.v||catalog.records[0].id));
 }catch{$("entry-status").textContent="The workspace could not open. Check your connection and browser storage, then try again.";}
 finally{$("enter").disabled=false;}
};
window.addEventListener("online",()=>review?.flush());
window.addEventListener("pagehide",()=>{if(review?.pending.size)void review.flush();});
try{
 catalog=await getJson("data/catalog.json");for(const s of catalog.records)byId.set(s.id,s);renderCoverage();
 for(const [id,opts,blank] of [["domain",domains,"All domains"],["workflow",workflows,"All workflows"]]){
 $(id).add(new Option(blank,""));for(const [v,label] of Object.entries(opts))$(id).add(new Option(label,v));
}
 $("entry-status").textContent=formatCount(catalog.records.length)+" samples · "+Object.keys(domains).length+" domains";
 $("enter").disabled=false;
}catch{$("entry-status").textContent="The catalog could not load. Refresh the page to try again.";}
