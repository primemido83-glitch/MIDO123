const KEY = "unireg_login";
const demo = [
  { id: 1, role: "admin", name: "Admin", username: "admin", email: "admin@uni.edu",
    salt: "e1014fdaec6642febc2bef0bb122739f",
    hash: "a54dfdc72a663c5f06a3231e472893b6b7029d9adc2ecfb03c61763446076516" },
  { id: 2, role: "student", name: "Sara", username: "sara", email: "sara@uni.edu",
    salt: "cb1f379d31ad40518e6f09384a0529a3",
    hash: "4d9d514354306161be39072302f955c59c170d331fdd3c0e8ae956fc1e96fa16" }
];

const $ = selector => document.querySelector(selector);
const workspace = role => role === "admin" ? "admin.html" : "courses.html";
const normalize = text => text.trim().toLowerCase();

const load = () => JSON.parse(localStorage.getItem(KEY)) ?? { accounts: demo, userId: null };
const save = state => localStorage.setItem(KEY, JSON.stringify(state));

function notice(text, error = false) {
  $("#notice").textContent = text;
  $("#notice").classList.toggle("error", error);
}

async function passwordHash(password, salt) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({
    name: "PBKDF2", salt: encoder.encode(salt), iterations: 100000, hash: "SHA-256"
  }, key, 256);
  return Array.from(new Uint8Array(bits), byte => byte.toString(16).padStart(2, "0")).join("");
}

function bind(id, submit) {
  const form = $(id);
  let pending = false;
  form.onsubmit = async event => {
    event.preventDefault();
    if (pending) return;
    pending = true;
    try {
      await submit(Object.fromEntries(new FormData(form, event.submitter)));
    } catch {
      notice("Use a local server and allow browser storage to sign in or save changes.", true);
    } finally {
      pending = false;
    }
  };
}

bind("#login-form", async ({ username, password, role, demo: preset }) => {
  if (preset) {
    role = preset;
    [username, password] = role === "admin" ? ["admin", "admin123"] : ["sara", "1234"];
  }
  const state = load();
  const account = state.accounts.find(item => normalize(item.username) === normalize(username) && item.role === role);
  if (!account || account.hash !== await passwordHash(password, account.salt)) {
    notice("Check your username, password, and account type.", true);
    return;
  }
  state.userId = account.id;
  save(state);
  location.href = workspace(role);
});

bind("#register-form", async ({ name, username, email, password }) => {
  const salt = crypto.randomUUID();
  const hash = await passwordHash(password, salt);
  const state = load();
  const duplicate = state.accounts.some(item => normalize(item.username) === normalize(username) || normalize(item.email) === normalize(email));
  if (!name.trim() || !username.trim() || duplicate) return notice("Enter a name and a unique username and email.", true);
  state.accounts.push({ id: crypto.randomUUID(), role: "student", name: name.trim(), username: username.trim(), email, salt, hash });
  save(state);
  $("#register-form").reset();
  location.hash = "sign-in";
  notice("Account created. You can sign in now.");
});

bind("#reset-form", async ({ email, password }) => {
  const salt = crypto.randomUUID();
  const hash = await passwordHash(password, salt);
  const state = load();
  const account = state.accounts.find(item => normalize(item.email) === normalize(email));
  if (!account) return notice("No account matches that email.", true);
  Object.assign(account, { salt, hash });
  save(state);
  $("#reset-form").reset();
  location.hash = "sign-in";
  notice("Password updated.");
});

try {
  const state = load();
  if (location.hash === "#sign-out") {
    state.userId = null;
    save(state);
    history.replaceState(null, "", "#sign-in");
    notice("You have been signed out.");
  }
  const account = state.accounts.find(item => item.id === state.userId);
  $("#continue").hidden = !account;
  if (account) $("#continue").href = workspace(account.role);
} catch {
  notice("Enable browser storage to use your UniReg account.", true);
}
