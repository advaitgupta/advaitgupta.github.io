export const service = "https://intent-video-review-storage.advait25913620.chatgpt.site";
let opening;
function database() {
  if (!opening) opening = new Promise((resolve,reject)=>{
    const r=indexedDB.open("video-revision-review",1);
    r.onupgradeneeded=()=>r.result.createObjectStore("notes",{keyPath:"id"});
    r.onsuccess=()=>resolve(r.result);
    r.onerror=()=>reject(r.error);
  });
  return opening;
}
export async function reviewerKey(id) {
  const input=new TextEncoder().encode("intent-video-review/1/"+id.trim().normalize("NFC"));
  const hash=await crypto.subtle.digest("SHA-256",input);
  return [...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,"0")).join("");
}
function merge(target,incoming) {
  for (const [k,f] of Object.entries(incoming)) if(!target[k] || f.at>target[k].at) target[k]=f;
  return target;
}
async function transaction(mode,run) {
  const db=await database();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction("notes",mode);
    const req=run(tx.objectStore("notes"));
    tx.oncomplete=()=>resolve(req?.result);tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);
  });
}
export class Review {
  constructor(key,onStatus) {
    this.key=key; this.onStatus=onStatus; this.data=Object.create(null); this.pending=new Set(); this.timer=null;this.running=null;this.clock=0;
  }
  status(text) {this.onStatus(text);}
  async persist(id) {
    const record={id:this.key+"|"+id, sample:id,fields:{...this.data[id]},pending:this.pending.has(id)};
    await transaction("readwrite",s=>s.put(record));
  }
  async request(method,body,ms=14000) {
    const headers={Authorization:"Bearer "+this.key};
    if(body) headers["Content-Type"]="application/json";
    const res=await fetch(service+"/review",{method,headers,body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(ms),cache:"no-store"});
    if(!res.ok) throw new Error("Review storage returned "+res.status);
    return res.json();
  }
  async open() {
    const rows=await transaction("readonly",s=>s.getAll(IDBKeyRange.bound(this.key+"|",this.key+"|\uffff")));
    for(const r of rows){this.data[r.sample]=r.fields;if(r.pending)this.pending.add(r.sample);}
    await this.refresh();
    if(this.pending.size)this.schedule(0);
  }
  async refresh() {
    try {
      const remote=await this.request("GET");
      const writes=[];
      for (const [sample,fields] of Object.entries(remote.samples)) {
        this.data[sample]=merge(this.data[sample]||{},fields);
        writes.push(this.persist(sample));
      }
      await Promise.all(writes);
      this.status(this.pending.size?"Saving…":"Saved across devices");
      return true;
    } catch {this.status("Offline · saved on this device");return false;}
  }
  async field(sample,k,v,context={}) {
    const fields=this.data[sample] ||= {};
    this.clock=Math.max(Date.now(),this.clock+1,(fields[k]?.at||0)+1);
    fields[k]={v,at:this.clock,...context};this.pending.add(sample);this.status("Saving…");
    try {await this.persist(sample);this.schedule(400);}
    catch {this.status("Device storage unavailable · download your JSON");this.schedule(0);}
  }
  schedule(delay) {clearTimeout(this.timer);this.timer=setTimeout(()=>this.flush(),delay);}
  async flush() {
    if(this.running)return this.running;
    if(!this.pending.size)return;
    this.running=(async()=>{
      try {
        while(this.pending.size){
          const id=this.pending.values().next().value;
          const sent={...this.data[id]};
          const remote=await this.request("PUT",{sample:id,fields:sent});
          const current=this.data[id];
          const changed=Object.keys(current).some(k=>current[k].at!==sent[k]?.at);
          merge(current,remote.fields);
          if(!changed)this.pending.delete(id);
          await this.persist(id);
        }
        this.status("Saved across devices");
      } catch {this.status("Offline · saved on this device");this.schedule(10000);}
      finally {this.running=null;}
    })();
    return this.running;
  }
}
