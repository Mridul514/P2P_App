import { joinRoom } from "https://esm.run/trystero@0.26.0";

// StudyMesh: browser-to-browser study collaboration using Trystero/WebRTC.
const APP_ID = "com.studymesh.peer-study.v1";
const $ = (id) => document.getElementById(id);
const state = {
  name: localStorage.getItem("studymesh_name") || "Student",
  room: null, roomCode: "", peers: new Map(), messages: [], tasks: [], notes: "",
  actions: {}, seen: new Set()
};
let toastTimer;

function toast(message) {
  const el = $("toast"); el.textContent = message; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2400);
}
function safeText(value) { return String(value ?? ""); }
function makeId() { return crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`; }
function initials(name) { return safeText(name).trim().charAt(0).toUpperCase() || "S"; }
function updateProfile() { $("my-name").textContent = state.name; $("my-avatar").textContent = initials(state.name); }
function updatePeers() {
  const count = state.peers.size;
  $("peer-count").textContent = `${count} peer${count === 1 ? "" : "s"} online`;
  $("member-count").textContent = count;
  $("connection-label").textContent = state.room ? "Room connected" : "Not connected";
  $("status-dot").classList.toggle("connected", !!state.room);
  $("room-tag").textContent = state.room ? "CONNECTED" : "OFFLINE";
  $("peer-list").innerHTML = count ? [...state.peers.values()].map(peer =>
    `<div class="peer-row"><div class="peer-avatar">${initials(peer.name)}</div><div><strong>${escapeHTML(peer.name)}</strong><small>Connected</small></div></div>`).join("") : '<div class="peer-placeholder">Join a room to see connected classmates.</div>';
}
function escapeHTML(value) { return safeText(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function renderMessages() {
  const box = $("chat-messages");
  if (!state.messages.length) {
    box.innerHTML = '<div class="empty-state"><div class="empty-icon">✦</div><h3>Your study room starts here</h3><p>Join the same room code with classmates to start a direct conversation.</p></div>'; return;
  }
  box.innerHTML = state.messages.map(m => `<div class="message ${m.author === state.name ? "mine" : ""}"><div class="message-avatar">${escapeHTML(initials(m.author))}</div><div class="message-content"><div class="message-top"><strong>${escapeHTML(m.author)}</strong><time>${new Date(m.time).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</time></div><p>${escapeHTML(m.text)}</p></div></div>`).join("");
  box.scrollTop = box.scrollHeight;
}
function renderTasks() {
  const list = $("task-list");
  if (!state.tasks.length) { list.innerHTML = '<div class="empty-state compact"><div class="empty-icon">✓</div><h3>No tasks yet</h3><p>Add the first task for your study group.</p></div>'; return; }
  list.innerHTML = state.tasks.map(t => `<div class="task-item ${t.done ? "done" : ""}"><input type="checkbox" data-task-toggle="${escapeHTML(t.id)}" ${t.done ? "checked" : ""} aria-label="Mark task complete"><span>${escapeHTML(t.text)}</span><button class="delete-task" data-task-delete="${escapeHTML(t.id)}" aria-label="Delete task">×</button></div>`).join("");
}
function showPanel(panel) {
  document.querySelectorAll(".nav-link").forEach(b => b.classList.toggle("active", b.dataset.panel === panel));
  document.querySelectorAll(".panel").forEach(p => p.classList.toggle("active", p.id === `panel-${panel}`));
  const labels = {chat:"Room chat",notes:"Shared notes",tasks:"Study tasks"}; $("page-heading").textContent = labels[panel];
}
function send(type, payload) { try { state.actions[type]?.send(payload); } catch (error) { console.error("Peer transmission failed", error); toast("Could not send to peers."); } }
function validMessage(m) { return m && typeof m.id === "string" && typeof m.author === "string" && typeof m.text === "string" && m.text.length <= 1000 && Number.isFinite(m.time); }
function receiveMessage(message) {
  if (!validMessage(message) || state.seen.has(message.id)) return;
  state.seen.add(message.id); state.messages.push(message); state.messages = state.messages.slice(-300); renderMessages();
}
function broadcastTasks() { send("tasks", {tasks:state.tasks}); }
async function joinStudyRoom(rawCode) {
  const code = rawCode.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").slice(0,40);
  if (code.length < 4) { toast("Room code must have at least 4 characters."); return; }
  if (state.room) { await state.room.leave(); state.peers.clear(); state.room = null; }
  state.roomCode = code;
  const room = joinRoom({appId:APP_ID, password:code}, code); state.room = room;
  const [messageAction, profileAction, notesAction, tasksAction] = ["chat","profile","notes","tasks"].map(type => room.makeAction(`studymesh-${type}-v1`));
  state.actions = {chat:messageAction,profile:profileAction,notes:notesAction,tasks:tasksAction};
  messageAction.onMessage = receiveMessage;
  profileAction.onMessage = (profile, context) => {
    if (!profile || typeof profile.name !== "string" || !context?.peerId) return;
    state.peers.set(context.peerId, {name:profile.name.slice(0,32)}); updatePeers();
    profileAction.send({name:state.name}, {target:context.peerId});
    notesAction.send({text:state.notes}, {target:context.peerId});
    tasksAction.send({tasks:state.tasks}, {target:context.peerId});
  };
  notesAction.onMessage = payload => {
    if (payload && typeof payload.text === "string" && payload.text.length <= 12000) {
      state.notes = payload.text; $("shared-notes").value = state.notes; $("note-status").textContent = "Latest notes received from a peer.";
    }
  };
  tasksAction.onMessage = payload => {
    if (payload && Array.isArray(payload.tasks)) {
      state.tasks = payload.tasks.filter(t => t && typeof t.id === "string" && typeof t.text === "string" && t.text.length <= 120 && typeof t.done === "boolean").slice(0,200);
      renderTasks();
    }
  };
  room.onPeerJoin = peerId => {
    state.peers.set(peerId,{name:"Connecting…"}); updatePeers();
    profileAction.send({name:state.name},{target:peerId});
  };
  room.onPeerLeave = peerId => { state.peers.delete(peerId); updatePeers(); };
  $("room-title").textContent = `Room: ${code}`;
  $("room-subtitle").textContent = "You're connected. Invite classmates using the same room code.";
  $("room-code").value = code; $("copy-room").disabled = false;
  const url = new URL(location.href); url.searchParams.set("room",code); history.replaceState({},"",url);
  updatePeers(); toast(`Joined study room: ${code}`);
}
function setupEvents() {
  document.querySelectorAll(".nav-link").forEach(button => button.addEventListener("click", () => showPanel(button.dataset.panel)));
  $("join-room").addEventListener("click", () => joinStudyRoom($("room-code").value));
  $("room-code").addEventListener("keydown", e => { if (e.key === "Enter") joinStudyRoom(e.target.value); });
  $("copy-room").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(location.href); toast("Invite link copied."); }
    catch { toast("Copy unavailable. Copy the page URL manually."); }
  });
  $("chat-form").addEventListener("submit", e => {
    e.preventDefault(); if (!state.room) { toast("Join a room before sending messages."); return; }
    const text = $("chat-input").value.trim(); if (!text) return;
    const message = {id:makeId(),author:state.name,text,time:Date.now()}; receiveMessage(message); send("chat",message); $("chat-input").value = "";
  });
  $("share-notes").addEventListener("click", () => {
    if (!state.room) { toast("Join a room before sharing notes."); return; }
    state.notes = $("shared-notes").value; send("notes",{text:state.notes}); $("note-status").textContent = "Notes shared with connected peers."; toast("Notes shared with your room.");
  });
  $("shared-notes").addEventListener("input", () => { state.notes = $("shared-notes").value; $("note-status").textContent = "Unsynced changes — share notes to send them."; });
  $("task-form").addEventListener("submit", e => {
    e.preventDefault(); if (!state.room) { toast("Join a room before adding shared tasks."); return; }
    const text = $("task-input").value.trim(); if (!text) return;
    state.tasks.push({id:makeId(),text,done:false}); renderTasks(); broadcastTasks(); $("task-input").value = "";
  });
  $("task-list").addEventListener("change", e => {
    const id = e.target.dataset.taskToggle; if (!id) return;
    const task = state.tasks.find(t => t.id === id); if (task) { task.done = e.target.checked; renderTasks(); broadcastTasks(); }
  });
  $("task-list").addEventListener("click", e => {
    const id = e.target.dataset.taskDelete; if (!id) return;
    state.tasks = state.tasks.filter(t => t.id !== id); renderTasks(); broadcastTasks();
  });
  $("edit-name").addEventListener("click", () => { $("name-input").value = state.name; $("name-dialog").showModal(); });
  $("name-form").addEventListener("submit", e => {
    e.preventDefault(); state.name = $("name-input").value.trim().slice(0,32) || "Student";
    localStorage.setItem("studymesh_name",state.name); updateProfile(); $("name-dialog").close();
    if (state.room) send("profile",{name:state.name}); toast("Display name updated.");
  });
}
function init() {
  updateProfile(); setupEvents(); updatePeers(); renderMessages(); renderTasks();
  const invite = new URLSearchParams(location.search).get("room"); if (invite) joinStudyRoom(invite);
}
init();
