/* G04ChatBot – feste Fakten für häufige Sachfragen (Entfernungen, Größen, Alter, Geschwindigkeiten).
   Jede Gruppe muss in der Frage vorkommen (Wortanfänge), sonst passt der Fakt nicht. Ohne Netz, sofort. */
const FACT_FAR = ['entfern', 'abstand', 'weit', 'kilometer', 'km', 'distanz'];
const FACTS = [
  [[['sonne'], ['erde'], FACT_FAR], 'Die Erde ist im Mittel rund 149,6 Millionen Kilometer von der Sonne entfernt. Diese Strecke heißt Astronomische Einheit (AE). Das Licht der Sonne braucht dafür etwa 8 Minuten und 20 Sekunden. Im Januar ist die Erde der Sonne mit etwa 147 Millionen km am nächsten, Anfang Juli mit etwa 152 Millionen km am fernsten.'],
  [[['mond'], FACT_FAR], 'Der Mond ist im Mittel etwa 384.400 Kilometer von der Erde entfernt (zwischen rund 356.000 und 407.000 km). Licht braucht dafür gut eine Sekunde.', ['sonne', 'mars', 'jupiter']],
  [[['mars'], FACT_FAR], 'Der Mars ist je nach Stellung zwischen etwa 55 und 401 Millionen Kilometer von der Erde entfernt.', ['sonne', 'mond']],
  [[['sonne'], FACT_FAR], 'Die Sonne ist im Mittel rund 149,6 Millionen Kilometer von der Erde entfernt, das ist eine Astronomische Einheit. Ihr Licht braucht etwa 8 Minuten und 20 Sekunden bis zu uns.', ['mars', 'mond', 'jupiter', 'saturn', 'venus', 'merkur', 'neptun', 'uranus', 'pluto']],
  [[['proxima', 'naechste stern', 'naechster stern', 'naechsten stern'], FACT_FAR.concat(['lichtjahr'])], 'Der nächste Stern nach der Sonne ist Proxima Centauri, rund 4,24 Lichtjahre entfernt, das sind etwa 40 Billionen Kilometer.'],
  [[['lichtjahr']], 'Ein Lichtjahr ist die Strecke, die Licht in einem Jahr zurücklegt: rund 9,46 Billionen Kilometer.'],
  [[['licht', 'lichtgeschwindigkeit'], ['schnell', 'geschwindigkeit', 'km']], 'Licht ist im Vakuum genau 299.792,458 Kilometer pro Sekunde schnell, also rund 300.000 km/s oder etwa 1,08 Milliarden km/h.'],
  [[['schall', 'schallgeschwindigkeit'], ['schnell', 'geschwindigkeit']], 'Schall ist in Luft bei 20 °C etwa 343 Meter pro Sekunde schnell, das sind rund 1.235 km/h. In Wasser ist er etwa 1.480 m/s schnell.'],
  [[['erde'], ['alt', 'alter']], 'Die Erde ist etwa 4,54 Milliarden Jahre alt.'],
  [[['sonne'], ['alt', 'alter']], 'Die Sonne ist etwa 4,6 Milliarden Jahre alt und etwa zur Hälfte ihres Lebens.'],
  [[['universum', 'weltall', 'urknall'], ['alt', 'alter', 'wann']], 'Das Universum ist etwa 13,8 Milliarden Jahre alt, so lange ist der Urknall her.'],
  [[['erde'], ['umfang']], 'Der Erdumfang beträgt am Äquator etwa 40.075 Kilometer.'],
  [[['erde'], ['gross', 'durchmesser', 'groesse']], 'Die Erde hat einen Durchmesser von etwa 12.742 Kilometern (am Äquator 12.756 km), ihr Umfang am Äquator ist etwa 40.075 km.'],
  [[['mond'], ['gross', 'durchmesser', 'groesse']], 'Der Mond hat einen Durchmesser von etwa 3.474 Kilometern, gut ein Viertel der Erde.'],
  [[['sonne'], ['gross', 'durchmesser', 'groesse']], 'Die Sonne hat einen Durchmesser von etwa 1,39 Millionen Kilometern, rund 109-mal so viel wie die Erde.'],
  [[['sonne'], ['heiss', 'warm', 'temperatur']], 'Die Oberfläche der Sonne ist etwa 5.500 °C heiß, im Kern sind es rund 15 Millionen °C.'],
  [[['erde'], ['sonne'], ['schnell', 'geschwindigkeit', 'lange', 'dauer', 'umrund']], 'Die Erde umrundet die Sonne in etwa 365,25 Tagen und ist dabei im Mittel rund 30 Kilometer pro Sekunde schnell (etwa 107.000 km/h).'],
  [[['everest'], ['hoch', 'hoehe', 'gross']], 'Der Mount Everest ist 8.849 Meter hoch, der höchste Berg der Erde.'],
  [[['hoechste', 'hoechster'], ['berg'], ['welt', 'erde']], 'Der höchste Berg der Erde ist der Mount Everest mit 8.849 Metern.'],
  [[['zugspitze', 'hoechste berg deutschland', 'hoechster berg deutschland', 'hoechste berg in deutschland', 'hoechster berg in deutschland'], ['hoch', 'hoehe', 'berg']], 'Die Zugspitze ist mit 2.962 Metern der höchste Berg Deutschlands.'],
  [[['marianengraben', 'tiefste stelle', 'tiefste meer'], ['tief', 'tiefe', 'stelle', 'meer']], 'Die tiefste Stelle der Meere liegt im Marianengraben im Pazifik, rund 11.000 Meter unter dem Meeresspiegel.'],
  [[['rhein'], ['lang', 'laenge']], 'Der Rhein ist rund 1.230 Kilometer lang, davon fließen etwa 865 km durch Deutschland.'],
  [[['deutschland'], ['einwohner', 'menschen', 'leben']], 'In Deutschland leben rund 83 bis 84 Millionen Menschen.'],
  [[['welt', 'erde'], ['einwohner', 'menschen', 'leben']], 'Auf der Erde leben über 8 Milliarden Menschen.'],
  [[['wasser'], ['kocht', 'siedet', 'siedepunkt', 'grad']], 'Wasser kocht auf Meereshöhe bei 100 °C. Auf hohen Bergen schon früher, auf dem Mount Everest bei etwa 70 °C.'],
  [[['erdanziehung', 'fallbeschleunigung', 'erdbeschleunigung', 'schwerkraft']], 'Die Fallbeschleunigung auf der Erde beträgt etwa 9,81 m/s². Auf dem Mond ist sie etwa ein Sechstel davon.'],
];
const factHit = (core, term) => term.includes(' ') ? core.includes(term) : core.split(' ').some(w => w.startsWith(term));
function factAnswer(question) {
  const core = chatNorm(question);
  const hit = FACTS.find(([groups, , not = []]) => groups.every(g => g.some(t => factHit(core, t))) && !not.some(t => factHit(core, t)));
  return hit ? hit[1] : null;
}
chatExtraSources.unshift(async question => factAnswer(question));
