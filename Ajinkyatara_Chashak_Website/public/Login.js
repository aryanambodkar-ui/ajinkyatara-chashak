
(() => {
  const form = document.getElementById("loginPageForm");
  const msg = document.getElementById("loginMsg");
  const btn = document.getElementById("submitBtn");
  const pw = document.getElementById("password");
  const toggle = document.getElementById("togglePw");

  // Already logged in? Go to the main page.
  fetch("/api/me")
    .then(r => r.json())
    .then(d => { if (d.user) window.location.replace("/"); })
    .catch(() => {});

  // Reset the button if the user comes back with the browser Back button
  window.addEventListener("pageshow", () => {
    btn.disabled = false;
    btn.textContent = "Log in";
  });

  toggle.addEventListener("click", () => {
    const hidden = pw.type === "password";
    pw.type = hidden ? "text" : "password";
    toggle.textContent = hidden ? "Hide" : "Show";
    toggle.setAttribute("aria-label", hidden ? "Hide password" : "Show password");
  });

  form.addEventListener("submit", async e => {
    e.preventDefault();
    msg.textContent = "";
    if (!pw.value) { msg.textContent = "Enter your password."; pw.focus(); return; }

    btn.disabled = true;
    btn.textContent = "Logging in…";
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: form.role.value, password: pw.value })
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Could not log in.");
      window.location.href = "/";
    } catch (err) {
      msg.textContent = err.message;
      btn.disabled = false;
      btn.textContent = "Log in";
      pw.select();
    }
  });
})();
