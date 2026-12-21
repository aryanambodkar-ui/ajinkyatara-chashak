const express = require("express");
const session = require("express-session");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3001;
const DATA_FILE = path.join(__dirname, "data.json");

app.use(express.json({ limit: "1mb" }));
app.use(session({
  secret: process.env.SESSION_SECRET || "development-only-change-this-secret",
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "lax", secure: false, maxAge: 8 * 60 * 60 * 1000 }
}));
app.use(express.static(path.join(__dirname, "public")));

const initialData = { teams: [], athletes: [], scores: [], teamScores: [] };
function readData() {
  try { return JSON.parse(fs.readFileSync(DATA_FILE, "utf8")); }
  catch { writeData(initialData); return structuredClone(initialData); }
}
function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}
function clean(value) { return String(value ?? "").trim(); }
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.session.user || !roles.includes(req.session.user.role)) {
      return res.status(401).json({ error: "Please log in with the required account." });
    }
    next();
  };
}
function id() { return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`; }

app.post("/api/login", (req, res) => {
  const role = clean(req.body.role);
  const password = String(req.body.password || "");
  const admin = process.env.ADMIN_PASSWORD || "admin123";
    if (role === "admin" && password === admin) {
    req.session.user = { role };
    return res.json({ user: req.session.user });
  }
  res.status(401).json({ error: "Incorrect role or password." });
});
app.post("/api/logout", (req, res) => req.session.destroy(() => res.json({ ok: true })));
app.get("/api/me", (req, res) => res.json({ user: req.session.user || null }));

app.get("/api/teams", (req, res) => res.json(readData().teams));
app.post("/api/teams", requireRole("admin"), (req, res) => {
  const name = clean(req.body.name);
  const coach = clean(req.body.coach);
  if (!name) return res.status(400).json({ error: "Team name is required." });
  const data = readData();
  if (data.teams.some(t => t.name.toLowerCase() === name.toLowerCase()))
    return res.status(409).json({ error: "That team already exists." });
  const team = { id: id(), name, coach, createdAt: new Date().toISOString() };
  data.teams.push(team); writeData(data); res.status(201).json(team);
});
app.delete("/api/teams/:id", requireRole("admin"), (req, res) => {
  const data = readData();
  if (data.athletes.some(a => a.teamId === req.params.id))
    return res.status(409).json({ error: "Move or remove this team's athletes before deleting the team." });
  data.teams = data.teams.filter(t => t.id !== req.params.id);
  writeData(data); res.json({ ok: true });
});

app.get("/api/athletes", (req, res) => {
  const data = readData();
  res.json(data.athletes.map(a => ({ ...a, teamName: data.teams.find(t => t.id === a.teamId)?.name || "Unknown team" })));
});
app.post("/api/athletes", requireRole("admin"), (req, res) => {
  const name = clean(req.body.name), category = clean(req.body.category), teamId = clean(req.body.teamId);
  const age = clean(req.body.age);
  const data = readData();
  if (!name || !teamId || !["Pole", "Rope"].includes(category) || !age)
    return res.status(400).json({ error: "Enter a name, valid age group, team and event (Pole or Rope)." });
  if (!data.teams.some(t => t.id === teamId)) return res.status(400).json({ error: "Select a valid team." });
  const athlete = { id: id(), name, age, category, teamId };
  data.athletes.push(athlete); writeData(data); res.status(201).json(athlete);
});
app.delete("/api/athletes/:id", requireRole("admin"), (req, res) => {
  const data = readData();
  data.athletes = data.athletes.filter(a => a.id !== req.params.id);
  data.scores = data.scores.filter(s => s.athleteId !== req.params.id);
  writeData(data); res.json({ ok: true });
});

app.get("/api/scores", (req, res) => res.json(readData().scores));
app.post("/api/scores", requireRole("admin", "judge"), (req, res) => {
  const athleteId = clean(req.body.athleteId);
  const scoreValue = Number(req.body.score);

  if (!Number.isFinite(scoreValue) || scoreValue < 0 || scoreValue > 30)
    return res.status(400).json({ error: "Final score must be between 0 and 30." });

  const data = readData();

  if (!data.athletes.some(a => a.id === athleteId))
    return res.status(404).json({ error: "Athlete not found." });

  const existing = data.scores.find(s => s.athleteId === athleteId);

  const score = {
    id: existing?.id || id(),
    athleteId,
    total: Number(scoreValue.toFixed(2)),
    updatedAt: new Date().toISOString()
  };

  if (existing) Object.assign(existing, score);
  else data.scores.push(score);

  writeData(data);
  res.json(score);
});
app.get("/api/team-scores", (req, res) => {
  const data = readData();
  const groupQuery = clean(req.query.group).toLowerCase();

  const scoredAthletes = data.athletes
    .map(a => {
      const scoreObj = data.scores.find(s => s.athleteId === a.id);
      const teamObj = data.teams.find(t => t.id === a.teamId);
      return {
        name: a.name,
        teamId: a.teamId,
        teamName: teamObj?.name || "Unknown",
        age: (a.age || "").trim(),
        score: scoreObj && scoreObj.total !== null ? Number(scoreObj.total) : null
      };
    })
    .filter(a => a.score !== null && (!groupQuery || a.age.toLowerCase() === groupQuery));

  // Group strictly by (Team ID + Age Group) so each team is calculated separately
  const grouped = new Map();
  for (const item of scoredAthletes) {
    const key = `${item.teamId}__${item.age.toLowerCase()}`;
    if (!grouped.has(key)) {
      grouped.set(key, {
        teamId: item.teamId,
        teamName: item.teamName,
        age: item.age,
        players: []
      });
    }
    grouped.get(key).players.push({ name: item.name, score: item.score });
  }

  // Sort each team's players highest-to-lowest and sum ONLY the top 3
  const results = Array.from(grouped.values()).map(entry => {
    const top3 = entry.players.sort((a, b) => b.score - a.score).slice(0, 3);
    const total = top3.reduce((sum, p) => sum + p.score, 0);
    return {
      teamId: entry.teamId,
      teamName: entry.teamName,
      age: entry.age,
      topPlayers: top3,
      total: Number(total.toFixed(2))
    };
  });

  results.sort((a, b) => b.total - a.total);
  res.json(results);
});


app.get("/api/standings", (req, res) => {
  const data = readData();
  const athletes = data.athletes.map(a => {
    const score = data.scores.find(s => s.athleteId === a.id);
    const team = data.teams.find(t => t.id === a.teamId);
    return { ...a, teamName: team?.name || "Unknown", total: score?.total ?? null };
  });
  const individual = [...athletes].filter(a => a.total !== null).sort((a,b) => b.total-a.total);
  const teamMap = new Map();
  for (const a of athletes) {
    if (!teamMap.has(a.teamId)) teamMap.set(a.teamId, { teamId: a.teamId, teamName: a.teamName, total: 0, scoredAthletes: 0 });
    if (a.total !== null) {
      const t = teamMap.get(a.teamId); t.total += a.total; t.scoredAthletes += 1;
    }
  }
  const teams = [...teamMap.values()].map(t => ({ ...t, total: Number(t.total.toFixed(2)) }))
    .sort((a,b) => b.total-a.total);
  res.json({ individual, teams, counts: { teams: data.teams.length, athletes: data.athletes.length, scored: data.scores.length } });
});
app.get("*", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Ajinkyatara Chashak running on port ${PORT}`);
});
