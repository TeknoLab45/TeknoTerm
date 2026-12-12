"use strict";
// TeknoTerm kurucu arayüzü. Derleme adımı yok; Tauri genel nesnesi (withGlobalTauri) kullanılır.
const { invoke } = window.__TAURI__.core;
const { listen } = window.__TAURI__.event;
const $ = (id) => document.getElementById(id);

const TR = {
  close: "Kapat", browse: "Gözat", noAdmin: "Yönetici izni gerektirmez",
  optDesktop: "Masaüstüne kısayol oluştur", optLaunch: "Kurulum bitince TeknoTerm'i başlat",
  freshTitle: "TeknoTerm kuruluma hazır", freshSub: "Tek tıkla kurulur. Adım adım sihirbaz yok.", freshBtn: "Hemen Kur",
  updTitle: "Güncelleme hazır", updSub: "Ayarlarınız, kayıtlı sunucularınız ve parolalarınız korunur.", updBtn: "Güncelle",
  repTitle: "TeknoTerm zaten kurulu", repSub: "Aynı sürüm yeniden kurulur; eksik dosya ve kısayollar onarılır. Verileriniz korunur.", repBtn: "Yeniden kur (onar)",
  downTitle: "Daha yeni bir sürüm kurulu", downSub: "Bu kurucu daha eski bir sürüm içeriyor. Verileriniz korunur.", downBtn: "Bu sürümü yine de kur",
  downNote: (v) => `Daha yeni sürüm (${v}) kurulu. Eski sürüme dönmek istediğinizden eminseniz devam edin.`,
  runNote: "TeknoTerm açık. Devam ederseniz kapatılacak; kaydedilmemiş işiniz varsa önce kaydedin.", runBtn: "Kapat ve devam et",
  dirLocked: "Mevcut kurulum klasörü korunur", dirFree: "Klasörü değiştirebilirsiniz", dirAdmin: "Bu klasör yönetici izni ister; başka bir yer seçin.",
  dirBad: "Geçersiz klasör yolu.", dirNoWrite: "Bu klasöre yazılamıyor; başka bir yer seçin.",
  busyFresh: "TeknoTerm kuruluyor…", busyUpd: "TeknoTerm güncelleniyor…", busyRep: "TeknoTerm yeniden kuruluyor…",
  s_prepare: "Hazırlanıyor", s_files: "Dosyalar kuruluyor", s_shortcuts: "Kısayollar ayarlanıyor", s_verify: "Doğrulanıyor", s_done: "Tamamlandı", s_close: "TeknoTerm kapatılıyor",
  doneFresh: "TeknoTerm kuruldu", doneUpd: "TeknoTerm güncellendi", doneRep: "TeknoTerm yeniden kuruldu",
  doneSub: "Kurulum tamamlandı.", doneLaunch: "TeknoTerm başlatılıyor…", open: "TeknoTerm'i aç",
  errTitle: "Kurulum tamamlanamadı", retry: "Tekrar dene", openLog: "Günlüğü aç",
  e_payload_write: "Geçici dosyalar yazılamadı (disk dolu ya da erişim engelli olabilir).",
  e_inner_start: "Kurulum programı başlatılamadı. Antivirüs engellemiş olabilir.",
  e_inner: (c) => `Kurulum ${c} koduyla bitti.`, e_verify: "Kurulum bitti ama sonuç doğrulanamadı.",
  e_close_failed: "TeknoTerm kapatılamadı. Elle kapatıp tekrar deneyin.", e_unknown: "Beklenmeyen bir hata oluştu.",
};
const EN = {
  close: "Close", browse: "Browse", noAdmin: "No administrator rights needed",
  optDesktop: "Create a desktop shortcut", optLaunch: "Start TeknoTerm when setup finishes",
  freshTitle: "TeknoTerm is ready to install", freshSub: "One click. No step-by-step wizard.", freshBtn: "Install now",
  updTitle: "Update ready", updSub: "Your settings, saved servers and passwords are kept.", updBtn: "Update",
  repTitle: "TeknoTerm is already installed", repSub: "The same version is reinstalled; missing files and shortcuts are repaired. Your data is kept.", repBtn: "Reinstall (repair)",
  downTitle: "A newer version is installed", downSub: "This installer contains an older version. Your data is kept.", downBtn: "Install this version anyway",
  downNote: (v) => `A newer version (${v}) is installed. Continue only if you really want to go back.`,
  runNote: "TeknoTerm is running. It will be closed if you continue; save your work first.", runBtn: "Close and continue",
  dirLocked: "The current install folder is kept", dirFree: "You can change the folder", dirAdmin: "This folder needs administrator rights; pick another one.",
  dirBad: "Invalid folder path.", dirNoWrite: "Cannot write to this folder; pick another one.",
  busyFresh: "Installing TeknoTerm…", busyUpd: "Updating TeknoTerm…", busyRep: "Reinstalling TeknoTerm…",
  s_prepare: "Preparing", s_files: "Installing files", s_shortcuts: "Setting up shortcuts", s_verify: "Verifying", s_done: "Done", s_close: "Closing TeknoTerm",
  doneFresh: "TeknoTerm is installed", doneUpd: "TeknoTerm is updated", doneRep: "TeknoTerm is reinstalled",
  doneSub: "Setup is complete.", doneLaunch: "Starting TeknoTerm…", open: "Open TeknoTerm",
  errTitle: "Setup could not finish", retry: "Try again", openLog: "Open log",
  e_payload_write: "Temporary files could not be written (disk full or access denied).",
  e_inner_start: "The installer could not be started. Antivirus may have blocked it.",
  e_inner: (c) => `Setup ended with code ${c}.`, e_verify: "Setup finished but the result could not be verified.",
  e_close_failed: "TeknoTerm could not be closed. Close it manually and try again.", e_unknown: "An unexpected error occurred.",
};
let T = (navigator.language || "en").toLowerCase().startsWith("tr") ? TR : EN;
function applyLang(l) {
  if (l) T = l === "tr" ? TR : EN;
  document.documentElement.lang = T === TR ? "tr" : "en";
  document.querySelectorAll("[data-i18n]").forEach((e) => (e.textContent = T[e.dataset.i18n]));
  document.querySelectorAll("[data-i18n-title]").forEach((e) => { e.title = T[e.dataset.i18nTitle]; e.setAttribute("aria-label", T[e.dataset.i18nTitle]); });
}
applyLang();

let S = null;       // setup_state
let busy = false;   // kurulum sürüyor: kapatma kapalı
let timer = null;
let view = "ready";

function show(v) {
  view = v;
  ["Ready", "Busy", "Done", "Err"].forEach((n) => ($("v" + n).hidden = n.toLowerCase() !== v));
  $("btnClose").disabled = busy;
}

// Yol gösterimi: kullanıcı klasörünü %LOCALAPPDATA% kısaltmasıyla yaz.
function shortPath(p, def) {
  if (!p) return "";
  const lad = def.replace(/\\TeknoTerm$/i, "");
  return p.toLowerCase().startsWith(lad.toLowerCase()) ? "%LOCALAPPDATA%" + p.slice(lad.length) : p;
}
function expandPath(p, def) {
  const lad = def.replace(/\\TeknoTerm$/i, "");
  return p.replace(/^%LOCALAPPDATA%/i, lad);
}

function render() {
  const k = S.kind;
  $("ver").textContent = k === "update" ? `${S.installed.version} → ${S.version}` : "v" + S.version;
  const pre = { fresh: "fresh", update: "upd", repair: "rep", downgrade: "down" }[k];
  $("readyTitle").textContent = T[pre + "Title"];
  $("readySub").textContent = T[pre + "Sub"];
  const btn = $("btnPrimary");
  btn.textContent = S.running ? T.runBtn : T[pre + "Btn"];
  btn.classList.toggle("secondary", k === "downgrade");

  const note = $("note");
  const notes = [];
  if (k === "downgrade") notes.push(T.downNote(S.installed.version));
  if (S.running) notes.push(T.runNote);
  note.hidden = notes.length === 0;
  note.textContent = notes.join(" ");

  const locked = k !== "fresh";
  const dir = locked ? S.installed.dir : S.defaultDir;
  $("dirInput").value = shortPath(dir, S.defaultDir);
  $("dirInput").disabled = locked;
  $("btnBrowse").hidden = locked;
  setHint(locked ? T.dirLocked : T.dirFree, false);
  // Güncelleme/onarımda mevcut masaüstü kısayolu durumu korunur.
  $("optDesktop").checked = k === "fresh" ? true : S.desktopShortcut;
}

function setHint(t, err) { $("dirHint").textContent = t; $("dirHint").classList.toggle("err", err); }

async function checkDir() {
  if (S.kind !== "fresh") return true;
  try {
    await invoke("setup_check_dir", { dir: expandPath($("dirInput").value, S.defaultDir) });
    setHint(T.dirFree, false);
    return true;
  } catch (e) {
    setHint(e === "dir_admin" ? T.dirAdmin : e === "dir_invalid" ? T.dirBad : T.dirNoWrite, true);
    return false;
  }
}

function errText(e) {
  const s = String(e);
  if (s.startsWith("inner_exit:")) return T.e_inner(s.split(":")[1]);
  if (s.startsWith("verify_")) return T.e_verify;
  if (s === "dir_admin") return T.dirAdmin;
  if (s === "dir_unwritable") return T.dirNoWrite;
  return T["e_" + s] || T.e_unknown;
}

// İç NSIS ilerleme bildirmez: çubuk adım tabanlıdır, dosya kurulurken %90'a yavaşça yaklaşır.
let pct = 0;
function setPct(v) { pct = v; $("pbar").style.width = v + "%"; $("busyPct").textContent = Math.round(v) + "%"; }
function setStep(id) {
  const label = T["s_" + id];
  $("busyStep").textContent = label;
  $("strip").textContent = label;
  $("busyDetail").textContent = id === "files" ? "teknoterm.exe" : "";
  clearInterval(timer);
  const base = { close: 3, prepare: 8, files: 15, shortcuts: 93, verify: 97, done: 100 }[id] ?? pct;
  setPct(Math.max(pct, base));
  if (id === "files") timer = setInterval(() => setPct(pct + (90 - pct) * 0.06), 120);
}

async function run(auto) {
  busy = true;
  show("busy");
  pct = 0; setPct(0);
  const pre = { fresh: "Fresh", update: "Upd", repair: "Rep", downgrade: "Fresh" }[S.kind];
  $("busyTitle").textContent = T["busy" + pre];
  const un = await listen("setup-step", (e) => { if (e.payload.id !== "done") setStep(e.payload.id); });
  try {
    if (S.running) { setStep("close"); await invoke("setup_close_running"); }
    const desktop = auto ? (S.kind === "fresh" ? true : S.desktopShortcut) : $("optDesktop").checked;
    const dir = S.kind !== "fresh" ? null : auto ? S.defaultDir : expandPath($("dirInput").value, S.defaultDir);
    const t0 = Date.now();
    await invoke("setup_install", { opts: { dir, desktop } });
    // Kurulum çoğu zaman 1 sn'den kısa sürer; ilerleme ekranı en az ~1,2 sn görünür kalır.
    const wait = 1200 - (Date.now() - t0);
    if (wait > 0) { await new Promise((r) => setTimeout(r, wait)); }
    setStep("done");
    clearInterval(timer);
    const launch = auto ? true : $("optLaunch").checked;
    busy = false;
    $("doneTitle").textContent = T["done" + pre];
    $("doneSub").textContent = launch ? T.doneLaunch : T.doneSub;
    $("btnOpen").textContent = T.open;
    $("btnDoneClose").textContent = T.close;
    $("btnOpen").hidden = launch;
    show("done");
    if (launch) {
      await invoke("setup_launch").catch(() => {});
      setTimeout(() => invoke("setup_exit"), 1000);
    } else {
      $("btnOpen").focus();
    }
  } catch (e) {
    clearInterval(timer);
    busy = false;
    invoke("setup_log", { msg: "hata: " + (e && e.stack ? e.stack : String(e)) }).catch(() => {});
    $("errMsg").textContent = errText(e);
    show("err");
  } finally { un(); }
}

async function start() {
  S = await invoke("setup_state");
  if (S.lang) applyLang(S.lang);
  if (S.mode === "progress") { busy = true; return run(true); }
  render();
  show("ready");
  $("btnPrimary").focus();
}

$("btnPrimary").onclick = async () => { if (await checkDir()) run(false); };
$("btnBrowse").onclick = async () => {
  const p = await invoke("setup_pick_dir");
  if (p) { $("dirInput").value = shortPath(p.replace(/[\\/]+$/, "").replace(/\\TeknoTerm$/i, "") + "\\TeknoTerm", S.defaultDir); checkDir(); }
};
$("dirInput").onchange = checkDir;
$("btnClose").onclick = $("btnDoneClose").onclick = $("btnErrClose").onclick = () => { if (!busy) invoke("setup_exit"); };
$("btnOpen").onclick = async () => { await invoke("setup_launch").catch(() => {}); invoke("setup_exit"); };
$("btnRetry").onclick = () => start();
$("btnLog").onclick = () => invoke("setup_open_log");
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !busy) invoke("setup_exit");
  if (e.key === "Enter" && view === "ready" && document.activeElement && document.activeElement.tagName !== "BUTTON") $("btnPrimary").click();
});
document.addEventListener("contextmenu", (e) => e.preventDefault());
start();
