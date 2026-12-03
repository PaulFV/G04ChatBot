/* G04 Rotor – Spracherkennung für den Chat (nur Windows, ohne Internet): Windows-Spracherkennung (System.Speech).
   Electron selbst kann keine Sprache erkennen (dafür bräuchte es einen Google-Schlüssel). Eine PowerShell bleibt im
   Hintergrund offen; auf „L“ hört sie einmal zu und schreibt den erkannten Satz zurück. Braucht die deutsche
   Windows-Spracherkennung (bei deutschem Windows meist dabei, sonst: Einstellungen → Zeit und Sprache → Sprache → Deutsch → Spracherkennung). */
const {spawn} = require('node:child_process');

// Zuerst die moderne Windows-Spracherkennung (Windows.Media.SpeechRecognition, dieselbe wie bei Win+H): versteht frei
// gesprochenes Deutsch viel besser, braucht aber „Online-Spracherkennung“ in den Windows-Datenschutz-Einstellungen.
// Geht die nicht, nimmt sie die alte (System.Speech, ohne Internet), die ohne Sprachtraining oft danebenliegt.
const SCRIPT = `
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$mode = ''; $modern = $null; $classic = $null; $why = ''
function Hear-Classic {
  try { $x = $script:classic.Recognize([TimeSpan]::FromSeconds(20)) } catch { $x = $null }
  if (-not $x -or -not $x.Text) { return '' }
  if ($x.Grammar.Name -ne 'befehle' -and $x.Confidence -lt 0.25) { return '' }
  $alts = @($x.Text); foreach ($a in $x.Alternates) { if ($a.Text -and $alts -notcontains $a.Text -and $alts.Count -lt 6) { $alts += $a.Text } }
  return ($alts -join [char]9)
}
function Start-Classic {
  try { Add-Type -AssemblyName System.Speech } catch { return 'Windows-Spracherkennung fehlt' }
  $infos = [System.Speech.Recognition.SpeechRecognitionEngine]::InstalledRecognizers()
  $info = $infos | Where-Object { $_.Culture.Name -eq 'de-DE' } | Select-Object -First 1
  if (-not $info) { $info = $infos | Where-Object { $_.Culture.Name -like 'de*' } | Select-Object -First 1 }
  if (-not $info) { return 'NODE:' + (($infos | ForEach-Object { $_.Culture.Name }) -join ',') }
  $r = New-Object System.Speech.Recognition.SpeechRecognitionEngine($info)
  # feste Befehle als eigene Grammatik: kurze Wörter wie „schlafen“ erkennt die alte Erkennung so viel sicherer als beim freien Diktat
  $words = New-Object System.Speech.Recognition.Choices
  $words.Add([string[]]@('schlafen', 'geh schlafen', 'schlaf', 'gute Nacht', 'wach auf', 'tanzen', 'tanz mal', 'Party', 'Musik', 'Sport', 'mach Sport', 'Mega Rotor', 'Super Rotor', 'SMS Rotor', 'Stopp', 'Tschüss', 'das wars', 'mach Pause', 'erzähl einen Witz', 'Ton an', 'Ton aus', 'leise', 'denk mal nach'))
  $gb = New-Object System.Speech.Recognition.GrammarBuilder
  $gb.Culture = $info.Culture
  $gb.Append($words)
  $cg = New-Object System.Speech.Recognition.Grammar($gb); $cg.Name = 'befehle'; $cg.Weight = 1.0; $cg.Priority = 10
  $r.LoadGrammar($cg)
  $dict = New-Object System.Speech.Recognition.DictationGrammar; $dict.Weight = 0.6
  $r.LoadGrammar($dict)
  try { $r.SetInputToDefaultAudioDevice() } catch { return 'MIC' }
  $r.InitialSilenceTimeout = [TimeSpan]::FromSeconds(8)
  $r.EndSilenceTimeout = [TimeSpan]::FromMilliseconds(1200)
  $r.BabbleTimeout = [TimeSpan]::FromSeconds(8)
  $script:classic = $r; $script:mode = 'classic'
  return ''
}
try {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  $asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
  function Await($op, $type) { $t = $asTask.MakeGenericMethod($type).Invoke($null, @($op)); $t.Wait(-1) | Out-Null; $t.Result }
  [void][Windows.Media.SpeechRecognition.SpeechRecognizer,Windows.Media.SpeechRecognition,ContentType=WindowsRuntime]
  [void][Windows.Globalization.Language,Windows.Globalization,ContentType=WindowsRuntime]
  $lang = New-Object Windows.Globalization.Language('de-DE')
  $m = New-Object Windows.Media.SpeechRecognition.SpeechRecognizer($lang)
  $m.Constraints.Add((New-Object Windows.Media.SpeechRecognition.SpeechRecognitionTopicConstraint([Windows.Media.SpeechRecognition.SpeechRecognitionScenario]::Dictation, 'diktat')))
  $c = Await ($m.CompileConstraintsAsync()) ([Windows.Media.SpeechRecognition.SpeechRecognitionCompilationResult])
  if ($c.Status -ne [Windows.Media.SpeechRecognition.SpeechRecognitionResultStatus]::Success) { throw ('Status ' + $c.Status) }
  $m.Timeouts.InitialSilenceTimeout = [TimeSpan]::FromSeconds(8)
  $m.Timeouts.EndSilenceTimeout = [TimeSpan]::FromMilliseconds(1200)
  $m.Timeouts.BabbleTimeout = [TimeSpan]::FromSeconds(12)
  $modern = $m; $mode = 'modern'
} catch { $why = $_.Exception.Message }
if (-not $modern) { $e = Start-Classic; if ($e) { [Console]::Out.WriteLine('ERR:' + $e); [Console]::Out.Flush(); exit } }
[Console]::Out.WriteLine('READY:' + $mode + ':' + $why.Replace([char]10, ' ').Replace([char]13, ' ')); [Console]::Out.Flush()
while ($true) {
  $cmd = [Console]::In.ReadLine()
  if ($cmd -eq $null -or $cmd -eq 'Q') { break }
  if ($cmd -ne 'L') { continue }
  $text = ''
  if ($mode -eq 'modern') {
    try {
      $res = Await ($modern.RecognizeAsync()) ([Windows.Media.SpeechRecognition.SpeechRecognitionResult])
      if ($res.Status -eq [Windows.Media.SpeechRecognition.SpeechRecognitionResultStatus]::Success -and $res.Confidence -ne [Windows.Media.SpeechRecognition.SpeechRecognitionConfidence]::Rejected -and $res.Text) {
        $alts = @($res.Text); try { foreach ($a in $res.GetAlternates(5)) { if ($a.Text -and $alts -notcontains $a.Text) { $alts += $a.Text } } } catch { }
        $text = $alts -join [char]9
      }
    } catch {
      # meist: „Online-Spracherkennung“ ist in Windows aus. Dann ab jetzt die alte Erkennung
      $msg = $_.Exception.Message
      $e = Start-Classic
      if ($e) { [Console]::Out.WriteLine('ERR:' + $e); [Console]::Out.Flush(); exit }
      [Console]::Out.WriteLine('MODE:classic:' + $msg.Replace([char]10, ' ').Replace([char]13, ' '))
      $text = Hear-Classic
    }
  } else {
    $text = Hear-Classic
  }
  if ($text) { [Console]::Out.WriteLine('OK:' + $text) } else { [Console]::Out.WriteLine('NONE') }
  [Console]::Out.Flush()
}`;

let child = null, ready = null, waiting = [], buf = '', failed = '', mode = '', why = '', onLog = () => {};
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
        if (line.startsWith('READY:')) { [mode, why] = [line.slice(6).split(':')[0], line.slice(6).split(':').slice(1).join(':').trim()]; onLog('Spracherkennung:', mode, why ? '(moderne ging nicht: ' + why + ')' : ''); resolve(true); }
        else if (line.startsWith('MODE:')) { mode = 'classic'; why = line.slice(13); onLog('Spracherkennung jetzt alt:', why); }   // moderne Erkennung ging nicht (z. B. Online-Spracherkennung aus)
        else if (line.startsWith('ERR:')) {
          failed = line === 'ERR:MIC' ? 'Ich finde kein Mikrofon. Ist eins angeschlossen und in Windows erlaubt?'
            : line.startsWith('ERR:NODE:') ? 'Auf diesem PC ist keine deutsche Windows-Spracherkennung installiert. Windows-Einstellungen → Zeit und Sprache → Sprache und Region → Deutsch → Sprachoptionen → Spracherkennung hinzufügen.'
            : 'Die Windows-Spracherkennung fehlt auf diesem PC.';
          resolve(false);
        } else if (waiting.length) { const alts = line.startsWith('OK:') ? line.slice(3).split('\t').map(t => t.trim()).filter(Boolean) : []; waiting.shift()(alts.length ? {text: alts[0], alts} : {text: ''}); }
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
// 'modern' (gut), 'classic' (alte, ungenau) oder '' (noch nicht gestartet)
const speechMode = () => mode;
const speechWhy = () => why;
const speechLog = fn => { onLog = fn; };
module.exports = {listenOnce, stopSpeech, speechMode, speechWhy, speechLog};
