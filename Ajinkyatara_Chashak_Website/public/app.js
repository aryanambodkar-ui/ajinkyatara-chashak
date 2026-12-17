const $ = s => document.querySelector(s);
let currentUser = null;
let teams = [], athletes = [], scores = [];
const toast = msg => { const el=$("#toast"); el.textContent=msg; el.classList.add("show"); setTimeout(()=>el.classList.remove("show"),2600); };
async function api(url, options={}) {
  const res = await fetch(url, { headers: { "Content-Type":"application/json", ...(options.headers||{}) }, ...options });
  const body = await res.json().catch(()=>({}));
  if (!res.ok) throw new Error(body.error || "Something went wrong.");
  return body;
}
function escapeHtml(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function refresh(){
  [teams,athletes,scores] = await Promise.all([api("/api/teams"),api("/api/athletes"),api("/api/scores")]);
  render();
}
function render(){
  $("#teamCount").textContent=teams.length; $("#athleteCount").textContent=athletes.length; $("#scoreCount").textContent=scores.length;
  if ($("#teamsGrid"))$("#teamsGrid").innerHTML=teams.length?teams.map((t,i)=>`<article class="team-card"><span class="team-index">${String(i+1).padStart(2,"0")}</span><h3>${escapeHtml(t.name)}</h3><p>${t.coach?`Coach: ${escapeHtml(t.coach)}`:"Coach details not added"}</p>${currentUser?.role==="admin"?`<p style="margin-top:14px"><button class="delete-btn" onclick="deleteTeam('${t.id}')">Remove team</button></p>`:""}</article>`).join(""):'<p class="muted">No teams registered yet.</p>';
  $("#athleteRows").innerHTML=athletes.length?athletes.map(a=>`<tr><td><b>${escapeHtml(a.name)}</b></td><td>${escapeHtml(a.teamName)}</td><td>${a.age}</td><td><span class="event-pill">${a.category==="Pole"?"BOYS · POLE":"GIRLS · ROPE"}</span></td><td>${currentUser?.role==="admin"?`<button class="delete-btn" onclick="deleteAthlete('${a.id}')">Remove</button>`:""}</td></tr>`).join(""):'<tr><td colspan="5" class="muted">No athletes registered yet.</td></tr>';
  $("#teamSelect").innerHTML='<option value="">Select team</option>'+teams.map(t=>`<option value="${t.id}">${escapeHtml(t.name)}</option>`).join("");
  $("#athleteSelect").innerHTML='<option value="">Select athlete</option>'+athletes.map(a=>`<option value="${a.id}">${escapeHtml(a.name)} · ${a.category}</option>`).join("");
  api("/api/standings").then(data=>{
    $("#individualResults").innerHTML=data.individual.length?data.individual.map((a,i)=>`<div class="rank-row"><span class="rank-no">${String(i+1).padStart(2,"0")}</span><div><div class="rank-name">${escapeHtml(a.name)}</div><div class="rank-sub">${escapeHtml(a.teamName)} · ${a.category}</div></div><b class="rank-score">${a.total.toFixed(2)}</b></div>`).join(""):'<p class="muted">Scores will appear here once judges enter them.</p>';
    $("#teamResults").innerHTML=data.teams.length?data.teams.map((t,i)=>`<div class="rank-row"><span class="rank-no">${String(i+1).padStart(2,"0")}</span><div><div class="rank-name">${escapeHtml(t.teamName)}</div><div class="rank-sub">${t.scoredAthletes} athlete(s) with a score</div></div><b class="rank-score">${t.total.toFixed(2)}</b></div>`).join(""):'<p class="muted">Team rankings will appear here.</p>';
  });
}
function updateAuthUI(){
  const canManage=currentUser?.role==="admin";
  $("#adminPanel").classList.toggle("hidden",!currentUser);
  $("#teamForm").classList.toggle("hidden",!canManage);
  $("#athleteForm").classList.toggle("hidden",!canManage);
  $("#roleBadge").textContent=currentUser?.role==="judge"?"JUDGE ACCESS":"ORGANIZER ACCESS";
  $("#loginOpen").classList.toggle("hidden",!!currentUser);
  $("#logoutBtn").classList.toggle("hidden",!currentUser);
}
window.deleteTeam=async id=>{if(!confirm("Remove this team?"))return;try{await api("/api/teams/"+id,{method:"DELETE"});toast("Team removed.");await refresh();}catch(e){toast(e.message)}};
window.deleteAthlete=async id=>{if(!confirm("Remove this athlete and their score?"))return;try{await api("/api/athletes/"+id,{method:"DELETE"});toast("Athlete removed.");await refresh();}catch(e){toast(e.message)}};
$("#loginOpen").onclick=()=>$("#loginModal").classList.remove("hidden");
$("#loginClose").onclick=()=>$("#loginModal").classList.add("hidden");
$("#loginModal").onclick=e=>{if(e.target.id==="loginModal")$("#loginModal").classList.add("hidden")};
$("#loginForm").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);try{const r=await api("/api/login",{method:"POST",body:JSON.stringify({role:f.get("role"),password:f.get("password")})});currentUser=r.user;$("#loginModal").classList.add("hidden");$("#loginError").textContent="";e.target.reset();updateAuthUI();await refresh();toast("Signed in successfully.");}catch(err){$("#loginError").textContent=err.message;}};
$("#logoutBtn").onclick=async()=>{await api("/api/logout",{method:"POST"});currentUser=null;updateAuthUI();await refresh();toast("Logged out.");};
$("#teamForm").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);try{await api("/api/teams",{method:"POST",body:JSON.stringify({name:f.get("name"),coach:f.get("coach")})});e.target.reset();await refresh();toast("Team registered.");}catch(err){toast(err.message)}};
$("#athleteForm").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);try{await api("/api/athletes",{method:"POST",body:JSON.stringify({name:f.get("name"),age:f.get("age"),category:f.get("category"),teamId:f.get("teamId")})});e.target.reset();await refresh();toast("Athlete registered.");}catch(err){toast(err.message)}};
$("#scoreForm").onsubmit = async e => {
  e.preventDefault();

  const f = new FormData(e.target);

  try {
    await api("/api/scores", {
      method: "POST",
      body: JSON.stringify({
        athleteId: f.get("athleteId"),
        score: f.get("score")
      })
    });

    e.target.reset();
    await refresh();
    toast("Score saved and rankings updated.");

  } catch (err) {
    toast(err.message);
  }
};

(async () => {
  try {
    const r = await api("/api/me");
    currentUser = r.user;
    updateAuthUI();
    await refresh();
  } catch (e) {
    toast(e.message);
  }
})();
const adminPasswordInput = document.getElementById('adminPasswordInput');
const togglePasswordBtn = document.getElementById('togglePasswordBtn');

if (adminPasswordInput && togglePasswordBtn) {
  togglePasswordBtn.addEventListener('click', () => {
    const isHidden = adminPasswordInput.type === 'password';
    adminPasswordInput.type = isHidden ? 'text' : 'password';
    togglePasswordBtn.textContent = isHidden ? '🙈' : '👁️';
  });
}
