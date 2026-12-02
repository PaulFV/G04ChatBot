/* G04 Rotor – Spracherkennung für den Chat (nur Windows, ohne Internet): Windows-Spracherkennung (System.Speech).
   Electron selbst kann keine Sprache erkennen (dafür bräuchte es einen Google-Schlüssel). Eine PowerShell bleibt im
   Hintergrund offen; auf „L“ hört sie einmal zu und schreibt den erkannten Satz zurück. Braucht die deutsche
   Windows-Spracherkennung (bei deutschem Windows meist dabei, sonst: Einstellungen → Zeit und Sprache → Sprache → Deutsch → Spracherkennung). */
const {spawn} = require('node:child_process');

const SCRIPT = `
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
try { Add-Type -AssemblyName System.Speech } catch { [Console]::Out.WriteLine('ERR:Windows-Spracherkennung fehlt'); [Console]::Out.Flush(); exit }
$infos = [System.Speech.Recognition.SpeechRecognitionEngine]::InstalledRecognizers()
$info = $infos | Where-Object { $_.Culture.Name -eq 'de-DE' } | Select-Object -First 1
if (-not $info) { $info = $infos | Where-Object { $_.Culture.Name -like 'de*' } | Select-Object -First 1 }
if (-not $info) { [Console]::Out.WriteLine('ERR:NODE:' + (($infos | ForEach-Object { $_.Culture.Name }) -join ',')); [Console]::Out.Flush(); exit }
$r = New-Object System.Speech.Recognition.SpeechRecognitionEngine($info)
$r.LoadGrammar((New-Object System.Speech.Recognition.DictationGrammar))
try { $r.SetInputToDefaultAudioDevice() } catch { [Console]::Out.WriteLine('ERR:MIC'); [Console]::Out.Flush(); exit }
$r.InitialSilenceTimeout = [TimeSpan]::FromSeconds(7)
$r.EndSilenceTimeout = [TimeSpan]::FromMilliseconds(900)
$r.BabbleTimeout = [TimeSpan]::FromSeconds(6)
[Console]::Out.WriteLine('READY:' + $info.Culture.Name); [Console]::Out.Flush()
while ($true) {
  $cmd = [Console]::In.ReadLine()
  if ($cmd -eq $null -or $cmd -eq 'Q') { break }
  if ($cmd -eq 'L') {
    try { $res = $r.Recognize([TimeSpan]::FromSeconds(20)) } catch { $res = $null }
    if ($res -and $res.Text) { [Console]::Out.WriteLine('OK:' + $res.Text) } else { [Console]::Out.WriteLine('NONE') }
    [Console]::Out.Flush()
  }
}`;

let child = null, ready = null, waiting = [], buf = '', failed = '';
function start() {
  if (process.platform !== 'win32') { failed = 'Spracherkennung gibt es nur unter Windows.'; return; }
  const encoded = Buffer.from(SCRIPT, 'utf16le').toString('base64');
  child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded], {windowsHide: true, stdio: ['pipe', 'pipe', 'ignore']});
  ready = new Promise(resolve => {
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', chunk => {
      buf += chunk;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).replace(/\r$/, ''); buf = buf.slice(i + 1);
        if (line.startsWith('READY:')) resolve(true);
        else if (line.startsWith('ERR:')) {
          failed = line === 'ERR:MIC' ? 'Ich finde kein Mikrofon. Ist eins angeschlossen und in Windows erlaubt?'
            : line.startsWith('ERR:NODE:') ? 'Auf diesem PC ist keine deutsche Windows-Spracherkennung installiert. Windows-Einstellungen → Zeit und Sprache → Sprache und Region → Deutsch → Sprachoptionen → Spracherkennung hinzufügen.'
            : 'Die Windows-Spracherkennung fehlt auf diesem PC.';
          resolve(false);
        } else if (waiting.length) waiting.shift()(line.startsWith('OK:') ? {text: line.slice(3).trim()} : {text: ''});
      }
    });
    child.on('exit', () => { child = null; ready = null; waiting.splice(0).forEach(f => f({error: failed || 'Die Spracherkennung wurde beendet.'})); resolve(false); });
    child.on('error', () => { failed = 'PowerShell ließ sich nicht starten.'; resolve(false); });
  });
}
// einmal zuhören → {text} (leer bei Stille) oder {error}
async function listenOnce() {
  if (failed) return {error: failed};
  if (!child) start();
  if (failed) return {error: failed};
  if (!(await ready)) return {error: failed || 'Die Spracherkennung startet nicht.'};
  if (waiting.length) return {error: 'Ich höre schon zu.'};
  return new Promise(resolve => { waiting.push(resolve); try { child.stdin.write('L\n'); } catch { waiting.pop(); resolve({error: 'Die Spracherkennung antwortet nicht.'}); } });
}
function stopSpeech() { try { child?.stdin.write('Q\n'); } catch { /* egal */ } try { child?.kill(); } catch { /* egal */ } child = null; ready = null; failed = ''; }
module.exports = {listenOnce, stopSpeech};
