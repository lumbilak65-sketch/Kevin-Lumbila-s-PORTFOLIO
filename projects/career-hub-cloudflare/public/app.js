const $ = (s) => document.querySelector(s);
const content = $("#content");
let page = "overview";
let overview = {activeJobs:0,saved:0,submitted:0,readiness:0};
const esc = (s="") => String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function api(path, options={}) {
  const r = await fetch("/api"+path,{...options,headers:{"content-type":"application/json",...(options.headers||{})}});
  const data = await r.json().catch(()=>({error:"Unexpected server response"}));
  if(!r.ok) throw new Error(data.error || "Request failed");
  return data;
}
function toast(message){const t=$("#toast");t.textContent=message;t.style.display="block";setTimeout(()=>t.style.display="none",2800)}
function shell(title,subtitle,body){$("#crumb").textContent=title.toUpperCase();content.innerHTML=`<div class="eyebrow">A LITTLE PROGRESS, EVERY DAY</div><div class="section-head"><div><h2>${title}</h2><p class="muted">${subtitle}</p></div></div>${body}`}
function jobCard(j){return `<article class="job-card"><div><span class="tag">${esc(j.remote_type||"Opportunity")}</span> <span class="tag">${esc(j.employment_type||"")}</span></div><h3>${esc(j.title)}</h3><b>${esc(j.employer)}</b><p class="muted">${esc(j.location||"Location not specified")} · ${j.pay_min?("$"+j.pay_min+(j.pay_max?"–$"+j.pay_max:"")+" / "+esc(j.pay_unit||"hour")):"Pay not listed"}</p><div class="search-row"><button class="button secondary" data-save="${esc(j.id)}">${j.is_saved?"Saved":"Save job"}</button><a class="button ghost" href="${esc(j.apply_url)}" target="_blank" rel="noopener">View posting ↗</a></div></article>`}
async function render(){
  document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
  try {
    if(page==="overview"){
      overview=await api("/overview");
      shell("Your next role starts here.","Build your story. Find the right opportunity. Send an application you're proud of.",`<div class="hero"><button class="button" data-go="jobs">＋ Explore opportunities</button></div><div class="stats"><div class="stat"><small>ACTIVE JOBS</small><strong>${overview.activeJobs}</strong><span class="muted">In your feed</span></div><div class="stat"><small>SAVED OPPORTUNITIES</small><strong>${overview.saved}</strong><span class="muted">Worth a closer look</span></div><div class="stat"><small>APPLICATIONS SENT</small><strong>${overview.submitted}</strong><span class="muted">Confirmed submissions</span></div><div class="stat"><small>PROFILE READINESS</small><strong>${overview.readiness}%</strong><span class="muted">Your introduction</span></div></div><div class="grid"><div class="panel"><h3>Find your next opportunity</h3><p class="muted">Your independent job feed will appear here once a data provider is connected.</p><button class="button secondary" data-go="jobs">Open incoming jobs</button></div><div class="panel"><h3>Keep your applications organized</h3><p class="muted">Track saved roles, approvals and confirmed submissions in one place.</p><button class="button secondary" data-go="applications">Open application studio</button></div></div>`);
    } else if(page==="jobs"){
      const jobs=await api("/jobs");
      shell("Incoming jobs","Search and review opportunities. Add a job manually while the automated job source is being connected.",`<div class="search-row"><input class="search" id="job-search" placeholder="Search title, company or location"><button class="button" id="search-btn">Search</button></div><div class="panel"><h3>Add an opportunity</h3><div class="grid"><div class="field"><label>Job title</label><input id="j-title"></div><div class="field"><label>Employer</label><input id="j-employer"></div><div class="field"><label>Location</label><input id="j-location"></div><div class="field"><label>Application URL</label><input id="j-url" type="url"></div></div><button class="button" id="add-job">Add job</button></div><div id="job-list">${jobs.length?jobs.map(jobCard).join(""):'<div class="empty">No jobs in your feed yet. Add an opportunity above to get started.</div>'}</div>`);
      $("#search-btn").onclick=async()=>{const q=$("#job-search").value;const list=await api("/jobs?q="+encodeURIComponent(q));$("#job-list").innerHTML=list.length?list.map(jobCard).join(""):'<div class="empty">No matching jobs found.</div>';};
      $("#add-job").onclick=async()=>{try{await api("/jobs",{method:"POST",body:JSON.stringify({title:$("#j-title").value,employer:$("#j-employer").value,location:$("#j-location").value,apply_url:$("#j-url").value})});toast("Opportunity added");render()}catch(e){toast(e.message)}};
    } else if(page==="shortlist"){
      const jobs=await api("/shortlist");
      shell("Job shortlist","Your saved opportunities.",jobs.length?jobs.map(j=>jobCard({...j,is_saved:1})).join(""):'<div class="empty">You have not saved any jobs yet.</div>');
    } else if(page==="applications"){
      const apps=await api("/applications");
      shell("Application studio","Keep an accurate record of applications and their status.",`<div class="panel"><h3>Record an application</h3><div class="grid"><div class="field"><label>Employer</label><input id="a-employer"></div><div class="field"><label>Role</label><input id="a-role"></div></div><div class="field"><label>Notes</label><textarea id="a-notes" placeholder="Recruiter, date, follow-up, or next step"></textarea></div><button class="button" id="add-app">Save application record</button></div><div class="section-head"><h2>Application history</h2></div>${apps.length?apps.map(a=>`<article class="job-card"><span class="tag">${esc(a.status)}</span><h3>${esc(a.role_title)}</h3><b>${esc(a.employer)}</b><p class="muted">${esc(a.notes||"No notes yet")}</p></article>`).join(""):'<div class="empty">No application records yet.</div>'}`);
      $("#add-app").onclick=async()=>{try{await api("/applications",{method:"POST",body:JSON.stringify({employer:$("#a-employer").value,role_title:$("#a-role").value,notes:$("#a-notes").value})});toast("Application record saved");render()}catch(e){toast(e.message)}};
    } else if(page==="profile"){
      const p=await api("/profile");
      shell("My profile","Keep your career information accurate and ready.",`<div class="panel"><div class="field"><label>Name</label><input id="p-name" value="${esc(p.display_name||"")}"></div><div class="field"><label>Location</label><input id="p-location" value="${esc(p.location||"")}"></div><div class="field"><label>Professional summary</label><textarea id="p-summary">${esc(p.summary||"")}</textarea></div><button class="button" id="save-profile">Save profile</button></div>`);
      $("#save-profile").onclick=async()=>{try{await api("/profile",{method:"PUT",body:JSON.stringify({display_name:$("#p-name").value,location:$("#p-location").value,summary:$("#p-summary").value})});toast("Profile saved")}catch(e){toast(e.message)}};
    } else if(page==="resumes"){
      shell("Résumé vault","Private document storage will be enabled after the secure file-storage service is configured.",'<div class="empty">Résumé storage is not connected yet. Your résumé files have not been uploaded or copied.</div>');
    } else if(page==="assisted"||page==="candidate"){
      shell(page==="assisted"?"Assisted apply":"Candidate page",page==="assisted"?"Prepare and review applications before taking action.":"Control the information you choose to share publicly.",page==="assisted"?'<div class="panel"><h3>Approval comes first</h3><p class="muted">This workspace will never submit an application without your explicit approval of the specific role, résumé and answers. Automated submission is not enabled.</p></div>':'<div class="empty">Public candidate-page publishing is disabled until you choose what information to share.</div>');
    }
  } catch(e){content.innerHTML=`<div class="empty"><b>Workspace is not connected yet.</b><p>${esc(e.message)}</p><p>Cloudflare Access and the D1 database must be configured before private data can load.</p></div>`}
}
$("#navigation").addEventListener("click",e=>{const b=e.target.closest("[data-page]");if(b){page=b.dataset.page;render()}});
content.addEventListener("click",async e=>{const go=e.target.closest("[data-go]");if(go){page=go.dataset.go;render();return}const save=e.target.closest("[data-save]");if(save){try{await api("/shortlist",{method:"POST",body:JSON.stringify({job_id:save.dataset.save})});toast("Saved to shortlist");render()}catch(err){toast(err.message)}}});
$("#menu").onclick=()=>document.querySelector(".sidebar").classList.toggle("open");
render();
