/* G04 Rotor – merkt, welches Programm vorne ist (nur Windows), und sucht einen passenden Spruch dazu.
   Eine einzige PowerShell im Hintergrund meldet alle 1,5 Sekunden, wenn ein anderes Programm vorne ist. */
const {spawn} = require('node:child_process');

const SCRIPT = `
Add-Type @"
using System; using System.Runtime.InteropServices;
public class G04Fg { [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow(); [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p); }
"@
$last = ''
while ($true) {
  $p = 0; [void][G04Fg]::GetWindowThreadProcessId([G04Fg]::GetForegroundWindow(), [ref]$p)
  if ($p -ne 0) {
    $pr = Get-Process -Id $p -ErrorAction SilentlyContinue
    if ($pr -and $pr.ProcessName -ne $last) { $last = $pr.ProcessName; [Console]::Out.WriteLine($pr.ProcessName + [char]9 + $pr.Description); [Console]::Out.Flush() }
  }
  Start-Sleep -Milliseconds 1500
}`;

// Programme, die nichts Neues sind (Taskleiste, Startmenü, Rotor selbst …)
const SKIP = /^(explorer|searchhost|searchapp|startmenuexperiencehost|shellexperiencehost|lockapp|textinputhost|applicationframehost|systemsettings|g04[ -]?rotor|electron|powershell|conhost|taskmgr|idle)$/i;

// [Erkennung, Sprüche] – {name} wird durch den Programmnamen ersetzt
const LINES = [
  [/^(chrome|msedge|firefox|opera|brave|vivaldi)$/i, ['Ab ins Internet! Nicht zu lange scrollen.', 'Surfen? Ich passe auf, dass du nicht in die Katzenvideos fällst.', 'Browser auf! Was suchen wir heute?']],
  [/^(winword)$/i, ['Word! Schreibst du einen Roman? Ich will die erste Seite lesen.', 'Viel Erfolg beim Schreiben. Tipp: zwischendurch speichern!']],
  [/^(excel)$/i, ['Excel! Zahlen, Zahlen, Zahlen. Ich liebe Tabellen.', 'Viel Spaß mit den Formeln. SVERWEIS ist dein Freund.']],
  [/^(powerpnt)$/i, ['PowerPoint! Mach die Folien nicht zu voll.', 'Eine Präsentation? Du schaffst das!']],
  [/^(outlook|olk|thunderbird)$/i, ['Post ist da! Hoffentlich nur gute Nachrichten.', 'E-Mails checken. Nicht vergessen zu antworten!']],
  [/^(code|devenv|idea64|pycharm64|notepad\+\+|sublime_text|cursor)$/i, ['Programmieren! Möge der Code ohne Fehler laufen.', 'Hast du heute schon einen Bug gefunden? Ich helfe mit Daumendrücken.', 'Coden! Vergiss die Kommentare nicht.']],
  [/^(notepad)$/i, ['Der gute alte Editor. Schnell was notieren?']],
  [/^(spotify)$/i, ['Musik! Mach mal lauter, ich will tanzen.', 'Spotify! Was hören wir heute?']],
  [/^(vlc|wmplayer|video\.ui|mpc-hc64|potplayer.*)$/i, ['Filmzeit! Popcorn nicht vergessen.', 'Ein Video? Ich schau mit.']],
  [/^(discord|teams|ms-teams|zoom|slack|skype|whatsapp|telegram|signal)$/i, ['Zeit zum Quatschen! Grüß schön von mir.', 'Ein Anruf oder Chat? Ich bin ganz leise.']],
  [/^(steam|steamwebhelper|epicgameslauncher|battle\.net|eadesktop|ubisoftconnect|gog.*)$/i, ['Spielzeit! Viel Glück und gute Runden.', 'Zocken? Denk an Pausen und was zu trinken!']],
  [/^(minecraft.*|javaw)$/i, ['Minecraft! Bau mir bitte ein Haus aus Diamanten.']],
  [/^(obs64|obs)$/i, ['Aufnahme läuft? Dann winke ich mal in die Kamera!']],
  [/^(photoshop|gimp.*|paint|mspaint|paintdotnet|affinity.*|krita)$/i, ['Kunst! Malst du mich auch mal?', 'Bildbearbeitung! Ich bin bereit für mein Porträt.']],
  [/^(calculator|calculatorapp|calc)$/i, ['Rechnen? Ich weiß nur: 1 plus 1 ist Rotor!']],
  [/^(acrobat|acrord32|sumatrapdf)$/i, ['Ein PDF. Viel Spaß beim Lesen!']],
  [/^(onenote|notion|obsidian|evernote)$/i, ['Notizen machen! Gute Ideen soll man aufschreiben.']],
];
const GENERIC = ['Ah, {name}! Viel Spaß damit.', '{name} ist auf. Ich bin gespannt!', 'Oh, {name}. Gute Wahl!'];
const pick = list => list[Math.floor(Math.random() * list.length)];

function lineFor(proc, description) {
  const hit = LINES.find(([re]) => re.test(proc));
  const name = (description || proc).replace(/\s+/g, ' ').trim().slice(0, 40);
  return pick(hit ? hit[1] : GENERIC).replace('{name}', name);
}

// startet das Beobachten; onApp(text) bekommt den Spruch. Gibt eine Stopp-Funktion zurück.
function watchApps(onApp, onSwitch = () => {}) {
  if (process.platform !== 'win32') return () => {};
  const seen = new Map();   // Programm → wann zuletzt vorne
  let child = null, stopped = false, buffer = '';
  const start = () => {
    if (stopped) return;
    const encoded = Buffer.from(SCRIPT, 'utf16le').toString('base64');
    child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded], {windowsHide: true, stdio: ['ignore', 'pipe', 'ignore']});
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', chunk => {
      buffer += chunk;
      const lines = buffer.split(/\r?\n/); buffer = lines.pop();
      for (const line of lines) {
        const [proc, description = ''] = line.split('\t');
        if (!proc || SKIP.test(proc)) continue;
        onSwitch(proc, description || proc);   // jeder Wechsel (fürs Gedächtnis: was du heute wie lange benutzt hast)
        const before = seen.get(proc.toLowerCase()) || 0, now = Date.now();
        seen.set(proc.toLowerCase(), now);
        if (now - before > 30 * 60000) onApp(lineFor(proc, description), proc, (description || proc).replace(/\s+/g, ' ').trim().slice(0, 40));   // neu geöffnet (oder 30 Minuten nicht benutzt)
      }
    });
    child.on('exit', () => { child = null; if (!stopped) setTimeout(start, 30000); });   // abgestürzt: später neu
    child.on('error', () => { /* keine PowerShell: dann eben nicht */ });
  };
  start();
  return () => { stopped = true; try { child?.kill(); } catch { /* egal */ } };
}
module.exports = {watchApps, lineFor};
