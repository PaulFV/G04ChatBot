/* Android: window.desk wie im Desktop-Rotor, über die Java-Brücke AndroidDesk */
(() => {
  const A = window.AndroidDesk, handlers = {};
  if (!A) return;
  window.desk = {
    settings: () => JSON.parse(A.settings()),
    save: patch => Promise.resolve(JSON.parse(A.save(JSON.stringify(patch)))),
    setIgnore: () => {},
    openSettings: () => A.openSettings(),
    test: what => A.test(String(what)),
    on: (channel, fn) => { (handlers[channel] = handlers[channel] || []).push(fn); },
  };
  window.deskEmit = (channel, data) => (handlers[channel] || []).forEach(fn => { try { fn(data); } catch (e) { console.error(e); } });
  // Vorlesen: die WebView hat keine Stimme, Android liest vor
  if (!('speechSynthesis' in window) && A.speak) {
    const voice = {name: 'Android-Stimme', lang: 'de-DE', localService: true, default: true, voiceURI: 'android'};
    let now = null;
    window.SpeechSynthesisUtterance = function (text) { this.text = String(text || ''); this.volume = 1; this.rate = 1; this.pitch = 1; };
    window.speechSynthesis = {
      speaking: false, pending: false,
      getVoices: () => [voice], addEventListener() {}, resume() {}, pause() {},
      speak(u) {
        if (!u || !u.text.trim() || u.volume === 0) return;
        now = u; this.speaking = true;
        A.speak(u.text, u.rate || 1, u.pitch || 1);
      },
      cancel() { now = null; this.speaking = false; A.hush(); },
    };
    window.androidSpoken = () => { const u = now; now = null; speechSynthesis.speaking = false; if (u && u.onend) u.onend(); };
  }
})();
