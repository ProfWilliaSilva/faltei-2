import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
const SUPABASE_URL="https://kdaesgzbshbriuirtuvw.supabase.co";
const SUPABASE_PUBLISHABLE_KEY="sb_publishable_WMNvgjggOH1uRTJCrpf4Bg_F2HKyIKr";
const supabase=createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
const tbody=document.querySelector("#body"), msg=document.querySelector("#msg");
let rows=[];
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function load(){
 tbody.innerHTML='<tr><td colspan="4" class="empty">Carregando...</td></tr>';msg.textContent="";
 const {data:{session}}=await supabase.auth.getSession();
 if(!session){location.replace("./index.html");return;}
 const {data:me,error:meErr}=await supabase.from("profiles").select("role,active").eq("id",session.user.id).maybeSingle();
 if(meErr||!me||me.role!=="admin"||!me.active){await supabase.auth.signOut();location.replace("./index.html");return;}
 const {data:profiles,error}=await supabase.from("profiles").select("id,full_name,email,active").eq("role","teacher").order("full_name");
 if(error){tbody.innerHTML='<tr><td colspan="4" class="empty">Falha ao carregar professores.</td></tr>';msg.textContent=error.message;return;}
 const ids=(profiles||[]).map(x=>x.id);let teachers=[];
 if(ids.length){const r=await supabase.from("teachers").select("id,employee_code").in("id",ids);if(r.error){msg.textContent=r.error.message;return;}teachers=r.data||[];}
 const codes=new Map(teachers.map(x=>[x.id,x.employee_code]));
 rows=(profiles||[]).map(p=>({...p,employee_code:codes.get(p.id)||""}));render();
}
function render(){
 const q=document.querySelector("#search").value.trim().toLowerCase();
 const found=rows.filter(p=>[p.full_name,p.email,p.employee_code].some(v=>String(v||"").toLowerCase().includes(q)));
 tbody.innerHTML=found.length?found.map(p=>`<tr><td><b>${esc(p.full_name)}</b></td><td>${esc(p.email)}</td><td>${esc(p.employee_code||"—")}</td><td><span class="pill ${p.active?"on":"off"}">${p.active?"Ativo":"Inativo"}</span></td></tr>`).join(""):'<tr><td colspan="4" class="empty">Nenhum professor encontrado.</td></tr>';
}
document.querySelector("#search").addEventListener("input",render);
document.querySelector("#refresh").addEventListener("click",load);
document.querySelector("#new").addEventListener("click",()=>document.querySelector("#modal").classList.add("open"));
document.querySelector("#close").addEventListener("click",()=>document.querySelector("#modal").classList.remove("open"));
load();
