const $ = s => document.querySelector(s);
let teams = [], athletes = [], scores = [], teamScores = [], currentUser = null;
const toast = msg => { const el=$("#toast"); el.textContent=msg; el.classList.add("show"); setTimeout(()=>el.classList.remove("show"),2600); };

async function api(url, options={}) {
  const res = await fetch(url, { headers: { "Content-Type":"application/json", ...(options.headers||{}) }, ...options });
  const body = await res.json().catch(()=>({}));
  if (!res.ok) throw new Error(body.error || "Something went wrong.");
  return body;
}
function escapeHtml(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function refresh() {
  [teams, athletes, scores, teamScores] = await Promise.all([
    api("/api/teams"),
    api("/api/athletes"),
    api("/api/scores"),
    api("/api/team-scores")
  ]);
  render();
}

function render() {
  const params = new URLSearchParams(window.location.search);
const selectedAge = (params.get("group") || params.get("age") || params.get("category") || "").trim().toLowerCase();

  // Filter athletes if we are on category.html with an age parameter
  const filteredAthletes = selectedAge
    ? athletes.filter(a => (a.age || "").trim().toLowerCase() === selectedAge)
    : athletes;

  // Safely update index.html counters & dropdowns only if they exist on the page
  if ($("#teamCount")) $("#teamCount").textContent = teams.length;
  if ($("#athleteCount")) $("#athleteCount").textContent = athletes.length;
  if ($("#scoreCount")) $("#scoreCount").textContent = scores.length;

  if ($("#teamsGrid")) {
    $("#teamsGrid").innerHTML = teams.length
      ? teams.map((t, i) => `<article class="team-card"><span>${i + 1}</span><h3>${escapeHtml(t.name)}</h3></article>`).join("")
      : "<p>No teams registered yet.</p>";
  }

  if ($("#teamSelect")) {
    $("#teamSelect").innerHTML = '<option value="">Select team</option>' +
      teams.map(t => `<option value="${t.id}">${escapeHtml(t.name)}</option>`).join("");
  }
  if ($("#teamScoreSelect")) {
    $("#teamScoreSelect").innerHTML = '<option value="">Select team</option>' +
      teams.map(t => `<option value="${t.id}">${escapeHtml(t.name)}</option>`).join("");
  }

  if ($("#athleteSelect")) {
    $("#athleteSelect").innerHTML = '<option value="">Select athlete</option>' +
      athletes.map(a => `<option value="${a.id}">${escapeHtml(a.name)}</option>`).join("");
  }
  renderAdminAthletes();

  // Render standings
  api("/api/standings").then(data => {
    const indList = selectedAge
      ? (data.individual || []).filter(a => (a.age || "").trim().toLowerCase() === selectedAge)
      : (data.individual || []);

    if ($("#individualResults")) {
      $("#individualResults").innerHTML = indList.length
        ? indList.map((a, i) => `<div class="rank-row"><span class="rank">#${i + 1}</span> <b>${escapeHtml(a.name)}</b> (${escapeHtml(a.teamName || "")}) — ${a.score ?? 0}</div>`).join("")
        : "<p>No scores recorded yet.</p>";
    }

    if ($("#teamResults")) {
      $("#teamResults").innerHTML = (data.teams || []).length
        ? data.teams.map((t, i) => `<div class="rank-row"><span class="rank">#${i + 1}</span> <b>${escapeHtml(t.name)}</b> — ${t.score ?? 0}</div>`).join("")
        : "<p>No team scores yet.</p>";
    }
    });
   renderAdminAthletes();
  renderAdminTeamScores();
}


function renderAdminTeamScores() {
  const tbody = $("#adminTeamScoreRows");
  if (!tbody) return;
  const ageFilter = ($("#teamScoreFilterAge")?.value || "").toLowerCase();
  const filtered = teamScores.filter(ts => !ageFilter || (ts.age || "").toLowerCase() === ageFilter);

  tbody.innerHTML = filtered.length
    ? filtered.map(ts => {
        const names = (ts.topPlayers || [])
          .map(p => `${escapeHtml(p.name)} (${Number(p.score).toFixed(2)})`)
          .join(", ");
        return `
          <tr>
            <td><strong>${escapeHtml(ts.teamName)}</strong><br><small style="color:#64748b;">Top ${ts.topPlayers?.length || 0}: ${names}</small></td>
            <td>${escapeHtml(ts.age)}</td>
            <td><strong>${Number(ts.total).toFixed(2)}</strong></td>
          </tr>
        `;
      }).join("")
    : `<tr><td colspan="3" style="color: #64748b;">No scored athletes in this age group yet.</td></tr>`;
}

if ($("#teamScoreFilterAge")) {
  $("#teamScoreFilterAge").onchange = renderAdminTeamScores;
}

function renderAdminAthletes() {
  if (!$("#athleteRows")) return;

  const query = ($("#adminAthleteSearch")?.value || "").trim().toLowerCase();
  const ageFilter = ($("#adminAgeFilter")?.value || "").trim().toLowerCase();

  const matchingAthletes = athletes.filter(a => {
    const matchesAge = !ageFilter || (a.age || "").trim().toLowerCase() === ageFilter;
    const matchesSearch = !query ||
      (a.name || "").toLowerCase().includes(query) ||
      (a.teamName || "").toLowerCase().includes(query) ||
      (a.category || "").toLowerCase().includes(query);
    return matchesAge && matchesSearch;
  });

     $("#athleteRows").innerHTML = matchingAthletes.length
    ? matchingAthletes.map(a => {
      const s = scores.find(x => String(x.athleteId) === String(a.id));
      return `
      <tr>
        <td><b>${escapeHtml(a.name)}</b></td>
        <td>${escapeHtml(a.age || "")}</td>
        <td>${escapeHtml(a.category || "")}</td>
        <td>${escapeHtml(a.teamName || "")}</td>
        <td>${s ? (s.total ?? "-") : "-"}</td>
        <td><button class="danger" onclick="deleteAthlete('${a.id}')">Delete</button></td>
      </tr>`;
    }).join("")
    : `<tr><td colspan="6">No matching athletes found.</td></tr>`;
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
if ($("#teamScoreForm")) {
  $("#teamScoreForm").onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      await api("/api/team-scores", {
        method: "POST",
        body: JSON.stringify({
          teamId: f.get("teamId"),
          age: f.get("age"),
          score: f.get("score")
        })
      });
      e.target.reset();
      toast("Team championship score saved.");
    } catch (err) {
      toast(err.message);
    }
  };
}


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
