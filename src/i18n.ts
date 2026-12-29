import { store } from './store';

/** Idiomas compatibles con el resto de PF Juegos (misma clave `pf-lang` y mismo parámetro ?lang=). */
export type Lang = 'es' | 'en' | 'both';
type Entry = [es: string, en: string, esPrincesa?: string, enPrincesa?: string];

export const D = {
  title: ['Comando Sigilo', 'Stealth Squad', 'Escuadrón Real', 'Royal Squad'],
  tagline: ['Cuatro especialistas, cinco misiones y nadie te tiene que ver.', 'Four specialists, five missions, and nobody must see you.', 'Cuatro princesas valientes al rescate del castillo hechizado.', 'Four brave princesses on a mission to save the enchanted castle.'],
  play: ['¡Jugar!', 'Play!'], rewards: ['Premios', 'Rewards'], help: ['Cómo se juega', 'How to play'], credits: ['Créditos', 'Credits'],
  princess: ['Modo Princesa', 'Princess Mode'], normal: ['Modo Comando', 'Commando Mode'],
  offlineOk: ['Listo para jugar sin internet', 'Ready to play offline'],
  donate: ['Gratis para todos. Si te gusta, invitame un cafecito', 'Free for everyone. If you like it, buy me a coffee'],
  allGames: ['Todos los juegos', 'All games'], back: ['Volver', 'Back'], next: ['Seguir', 'Continue'], close: ['Cerrar', 'Close'], ready: ['¡Listo!', 'Ready!'],
  who: ['¿Quién juega?', "Who's playing?"], addPlayer: ['Sumar jugador', 'Add player'], player: ['Jugador {0}', 'Player {0}'], name: ['Nombre', 'Name'], remove: ['Sacar', 'Remove'], changeFace: ['Cambiar cara', 'Change face'],
  mode: ['¿Cómo se turnan?', 'How do you take turns?'],
  modeMission: ['Una misión cada uno', 'One mission each'], modeMissionD: ['Todos juegan la misma misión, uno por vez. Gana quien suma más puntos.', 'Everyone plays the same mission, one at a time. Most points wins.'],
  modeSpec: ['Un especialista cada uno', 'One specialist each'], modeSpecD: ['Juegan en equipo: cada uno maneja a su especialista y se pasan el control.', 'Play as a team: each one controls a specialist and passes the device.', 'Juegan en equipo: cada uno maneja a su princesa y se pasan el control.', 'Play as a team: each one controls a princess and passes the device.'],
  diff: ['Dificultad', 'Difficulty'], easy: ['Fácil', 'Easy'], normalD: ['Normal', 'Normal'], hard: ['Experto', 'Expert'],
  easyD: ['Guardias distraídos y vidas sin límite', 'Sleepy guards and unlimited lives', 'Caballeros distraídos y vidas sin límite', 'Sleepy knights and unlimited lives'],
  normalDD: ['3 vidas', '3 lives'], hardD: ['Ven más lejos, 2 vidas', 'They see further, 2 lives'],
  missions: ['Misiones', 'Missions'], locked: ['Terminá la misión anterior', 'Finish the previous mission'], best: ['Mejor', 'Best'], pts: ['pts', 'pts'],
  objectives: ['Objetivos', 'Objectives'], squad: ['Tu equipo', 'Your team'], medals: ['Medallas', 'Medals'], start: ['¡Empezar!', 'Start!'],
  turnOf: ['Turno de {0}', "{0}'s turn"], passTo: ['Pasale el control a {0}', 'Pass the device to {0}'], controls: ['Maneja: {0}', 'Controls: {0}'],

  m1: ['Operación Guau', 'Operation Woof', 'El perrito real', 'The Royal Puppy'],
  m1d: ['La Banda del Sombrero Negro se llevó a Pancho, el perrito del equipo. ¡A buscarlo!', 'The Black Hat Gang took Pancho, the team puppy. Go get him!', 'Los caballeros hechizados encerraron a Pancho, el perrito del palacio. ¡A buscarlo!', 'The enchanted knights locked up Pancho, the palace puppy. Go get him!'],
  m2: ['La playa secreta', 'The Secret Beach', 'La laguna encantada', 'The Enchanted Lagoon'],
  m2d: ['Hay que cruzar el agua. El Buzo nada sin que lo vean y seca el canal con la compuerta.', 'You need to cross the water. The Diver swims unseen and drains the channel with the floodgate.', 'Hay que cruzar la laguna. La Princesa del Mar nada sin que la vean y seca el canal con la esfera mágica.', 'You need to cross the lagoon. The Sea Princess swims unseen and drains the channel with the magic orb.'],
  m3: ['Puertas y humo', 'Doors and Smoke', 'Hechizos y humo', 'Spells and Smoke'],
  m3d: ['El Artificiero abre puertas, pone redes y tapa la vista con humo.', 'The Sapper opens doors, sets nets and blocks the view with smoke.', 'La Maga Real abre puertas, pone redes y tapa la vista con humo mágico.', 'The Royal Mage opens doors, sets nets and blocks the view with magic smoke.'],
  m4: ['¡Al auto!', 'To the Car!', 'La carroza rosa', 'The Pink Carriage'],
  m4d: ['El Conductor maneja: adentro del auto nadie sospecha. Pasá a buscar a todos y rompé las cajas.', "The Driver takes the wheel: nobody suspects the car. Pick everyone up and smash the crates.", 'La Amazona Real maneja la carroza: adentro nadie sospecha. Pasá a buscar a todas y rompé las cajas.', 'The Royal Rider drives the carriage: nobody suspects it. Pick everyone up and smash the crates.'],
  m5: ['La fortaleza final', 'The Final Fortress', 'El castillo hechizado', 'The Enchanted Castle'],
  m5d: ['Todo el equipo junto: compuertas, puertas, humo y auto para rescatar al Profesor.', 'The whole team together: floodgates, doors, smoke and car to rescue the Professor.', 'Todas juntas: esferas, puertas, humo y carroza para rescatar al Rey y a la Reina.', 'All together: orbs, doors, smoke and carriage to rescue the King and the Queen.'],

  boina: ['Boina Verde', 'Green Beret', 'Princesa Valiente', 'Brave Princess'], buzo: ['Buzo', 'Diver', 'Princesa del Mar', 'Sea Princess'],
  artificiero: ['Artificiero', 'Sapper', 'Maga Real', 'Royal Mage'], conductor: ['Conductor', 'Driver', 'Amazona Real', 'Royal Rider'],
  boinaD: ['Rápido. Trepa muros bajos, hace ruido con el señuelo y duerme guardias por atrás.', 'Fast. Climbs low walls, makes noise with the decoy and puts guards to sleep from behind.', 'Rápida. Trepa muros bajos, distrae con la cajita musical y duerme caballeros por atrás.', 'Fast. Climbs low walls, distracts with the music box and puts knights to sleep from behind.'],
  buzoD: ['Nada por el agua sin que lo vean y abre compuertas.', 'Swims unseen and opens floodgates.', 'Nada sin que la vean y activa esferas mágicas.', 'Swims unseen and activates magic orbs.'],
  artificieroD: ['Abre puertas, pone redes y tira humo.', 'Opens doors, sets nets and throws smoke.'],
  conductorD: ['Maneja el auto y distrae con la bocina.', 'Drives the car and distracts with the horn.', 'Maneja la carroza y distrae con la bocina.', 'Drives the carriage and distracts with the horn.'],

  mascota: ['Pancho', 'Pancho'], aliado1: ['Profesor', 'Professor', 'Rey', 'King'], aliado2: ['Explorador', 'Scout', 'Reina', 'Queen'], aliado3: ['Espía', 'Spy', 'Príncipe', 'Prince'],
  oRescue: ['Rescatar: {0}', 'Rescue: {0}'], oArtifact: ['Recuperar los planos', 'Recover the plans', 'Recuperar la corona', 'Recover the crown'],
  oExit: ['Llegar todos a la bandera', 'Everyone to the flag', 'Llegar todas a la bandera', 'Everyone to the flag'], oCar: ['Escapar todos en el auto', 'Everyone escapes in the car', 'Escapar todas en la carroza', 'Everyone escapes in the carriage'],

  aSleep: ['Dormir', 'Sleep'], aRescue: ['Rescatar', 'Rescue'], aDoor: ['Abrir', 'Open'], aLever: ['Compuerta', 'Floodgate', 'Esfera', 'Orb'], aBoard: ['Subir', 'Get in'], aExit: ['Bajar', 'Get out'], aNone: ['Acción', 'Action'],
  decoy: ['Señuelo', 'Decoy', 'Cajita musical', 'Music box'], net: ['Red', 'Net'], smoke: ['Humo', 'Smoke'], horn: ['Bocina', 'Horn'],
  aim: ['Tocá una celda azul', 'Tap a blue tile'], cancel: ['Cancelar', 'Cancel'],
  needArt: ['Para la puerta necesitás al Artificiero', 'You need the Sapper for that door', 'Para la puerta necesitás a la Maga Real', 'You need the Royal Mage for that door'],
  needBuzo: ['Para la compuerta necesitás al Buzo', 'You need the Diver for that floodgate', 'Para la esfera necesitás a la Princesa del Mar', 'You need the Sea Princess for that orb'],
  needBoina: ['Solo Boina Verde puede dormir guardias', 'Only the Green Beret can put guards to sleep', 'Solo la Princesa Valiente puede dormir caballeros', 'Only the Brave Princess can put knights to sleep'],
  needDriver: ['Falta quien maneje', 'You need a driver'], tooFar: ['No se puede ir ahí', "Can't go there"], notReady: ['Primero cumplí los objetivos', 'Finish the objectives first'],

  suspect: ['¿Qué fue eso?', 'What was that?'], alert: ['¡Te vieron! Escondete', 'They saw you! Hide'], caught: ['¡Te atraparon! Volvés al punto de control', 'Caught! Back to the checkpoint'], checkpoint: ['Punto de control', 'Checkpoint'],
  gotObjective: ['¡Objetivo cumplido!', 'Objective complete!'], goExit: ['¡Todos a la bandera!', 'Everyone to the flag!', '¡Todas a la bandera!', 'Everyone to the flag!'], goCar: ['¡Todos al auto y a la salida!', 'Everyone in the car, to the exit!', '¡Todas a la carroza y a la salida!', 'Everyone in the carriage, to the exit!'],
  drained: ['¡Se secó el canal! Ya se puede cruzar', 'The channel is dry! You can cross now'],

  pause: ['Pausa', 'Paused'], resume: ['Seguir jugando', 'Resume'], restart: ['Empezar de nuevo', 'Restart'], quit: ['Salir de la misión', 'Leave mission'], music: ['Música', 'Music'], sfx: ['Sonidos', 'Sounds'], fullscreen: ['Pantalla completa', 'Full screen'],
  fsIos: ['En iPhone: tocá Compartir y "Agregar a inicio" para jugar en pantalla completa', 'On iPhone: tap Share, then "Add to Home Screen" to play full screen'],
  zoom: ['Ver todo el mapa', 'See the whole map'], lives: ['Vidas', 'Lives'],

  win: ['¡Misión cumplida!', 'Mission complete!'], fail: ['Casi, casi…', 'So close…'], failD: ['Se terminaron las vidas. ¿Probamos de nuevo?', 'No lives left. Shall we try again?'], failP: ['Se terminaron las vidas. ¡Buen intento!', 'No lives left. Nice try!'], retry: ['Otra vez', 'Try again'], nextMission: ['Próxima misión', 'Next mission'], nextPlayer: ['Ahora juega {0}', '{0} is next'], podium: ['Podio', 'Podium'], toMissions: ['Ir a misiones', 'Go to missions'],
  st1: ['Misión cumplida', 'Mission complete'], st2: ['Cero alertas', 'Zero alerts'], st3: ['En menos de {0}', 'Under {0}'], md1: ['Fantasma: nadie sospechó', 'Ghost: nobody suspected'], md2: ['Todas las gemas', 'All the gems'], points: ['Puntos', 'Points'], time: ['Tiempo', 'Time'], newRecord: ['¡Récord!', 'New record!'], teamwork: ['Aporte de cada uno', 'What each one did'],
  unlocked: ['¡Premio nuevo!', 'New reward!'], allDone: ['¡Terminaste todas las misiones!', 'You finished every mission!'],

  rwTitle: ['Premios', 'Rewards'], rwHint: ['Ganá estrellas y medallas para abrir premios. Tocá uno para usarlo.', 'Earn stars and medals to unlock rewards. Tap one to use it.'], rwNeed: ['Faltan {0}', '{0} to go'], rwOn: ['En uso', 'In use'], rwOff: ['Usar', 'Use'],
  rwPet: ['Pancho te acompaña', 'Pancho comes along'], rwBoina: ['Traje ninja', 'Ninja suit', 'Vestido del bosque', 'Forest dress'], rwBuzo: ['Escafandra dorada', 'Golden diving suit', 'Capa violeta', 'Purple cape'], rwArt: ['Traje robot', 'Robot suit', 'Sombrero esmeralda', 'Emerald hat'], rwCon: ['Traje esqueleto', 'Skeleton suit', 'Túnica dorada', 'Golden tunic'], rwFast: ['Botas veloces', 'Speedy boots'], rwCrown: ['Leyenda del sigilo', 'Legend of stealth', 'Reina del sigilo', 'Queen of stealth'],

  h1: ['Tocá el mapa para caminar. Tocá una puerta, jaula o guardia y tu personaje va y lo resuelve.', 'Tap the map to walk. Tap a door, cage or guard and your character goes and handles it.'],
  h2: ['Los cuadraditos muestran lo que ve cada guardia: verde está tranquilo, amarillo sospecha, rojo te vio.', 'The coloured tiles show what each guard sees: green is calm, yellow is suspicious, red saw you.', 'Los cuadraditos muestran lo que ve cada caballero: verde está tranquilo, amarillo sospecha, rojo te vio.', 'The coloured tiles show what each knight sees: green is calm, yellow is suspicious, red saw you.'],
  h3: ['El pasto alto te esconde. El agua esconde a quien sabe nadar. El humo tapa la vista.', 'Tall grass hides you. Water hides the swimmer. Smoke blocks the view.'],
  h4: ['Cambiá de personaje tocando su cara.', 'Switch characters by tapping their face.'],
  h5: ['Teclado: flechas para moverse, Enter para la acción, 1 a 4 para elegir personaje, 5 y 6 habilidades, 7 mapa, P pausa, F pantalla completa.', 'Keyboard: arrows to move, Enter for the action, 1 to 4 to pick a character, 5 and 6 abilities, 7 map, P pause, F full screen.'],
  h6: ['Tele: flechas y OK. Los números funcionan igual que en el teclado y Volver es pausa.', 'TV: arrows and OK. Numbers work like on the keyboard and Back is pause.'],

  t0: ['Tocá el pasto (o usá las flechas) para caminar hasta la marca.', 'Tap the grass (or use the arrows) to walk to the marker.'],
  t1: ['¿Ves los cuadraditos? Es lo que ve el guardia. Escondete en el pasto alto y mirá cómo camina.', 'See the coloured tiles? That is what the guard sees. Hide in the tall grass and watch him walk.', '¿Ves los cuadraditos? Es lo que ve el caballero. Escondete en las plantas y mirá cómo camina.', 'See the coloured tiles? That is what the knight sees. Hide in the plants and watch him walk.'],
  t2: ['Cuando te dé la espalda, tocalo: te acercás por atrás y lo hacés dormir. También podés pasar sin que te vea.', 'When he turns his back, tap him: you sneak up and put him to sleep. Or just slip past.'],
  t3: ['Este no se mueve y vigila la entrada. Quedate en la marca, tocá Señuelo y tiralo lejos, del otro lado del muro.', 'This one stays put and watches the entrance. Stand on the marker, tap Decoy and throw it far, past the wall.', 'Este no se mueve y vigila la entrada. Quedate en la marca, tocá Cajita musical y tirala lejos, del otro lado del muro.', 'This one stays put and watches the entrance. Stand on the marker, tap Music box and throw it far, past the wall.'],
  t4: ['¡Fue a ver qué suena! Ahora pasá por atrás o hacelo dormir.', "He went to check the noise! Now slip behind him or put him to sleep."],
  t5: ['Trepá el muro bajo y rescatá a Pancho: tocá la jaula.', 'Climb the low wall and rescue Pancho: tap the cage.'],
  t6: ['¡Muy bien! Volvé a trepar y llevá a Pancho hasta la bandera.', 'Great! Climb back and take Pancho to the flag.'],
  tip2: ['Cambiá al Buzo tocando su cara y nadá hasta la compuerta roja.', 'Switch to the Diver by tapping his face and swim to the red floodgate.', 'Cambiá a la Princesa del Mar tocando su cara y nadá hasta la esfera roja.', 'Switch to the Sea Princess by tapping her face and swim to the red orb.'],
  tip3: ['El Artificiero abre la puerta amarilla. Poné una red donde camina el guardia, y humo para tapar al que vigila.', 'The Sapper opens the yellow door. Set a net where the guard walks, and smoke to blind the one on watch.', 'La Maga Real abre la puerta rosa. Poné una red donde camina el caballero, y humo para tapar al que vigila.', 'The Royal Mage opens the pink door. Set a net where the knight walks, and smoke to blind the one on watch.'],
  tip4: ['El auto está en el garaje, detrás de la puerta. El Buzo tiene que secar el río para que pueda pasar.', 'The car is in the garage, behind the door. The Diver must drain the river so it can cross.', 'La carroza está en el garaje, detrás de la puerta. La Princesa del Mar tiene que secar el río para que pueda pasar.', 'The carriage is in the garage, behind the door. The Sea Princess must drain the river so it can cross.'],
  tip5: ['Dos compuertas: una abre el foso y la otra el canal de adentro. Boina Verde puede entrar trepando.', 'Two floodgates: one opens the moat, the other the inner channel. The Green Beret can climb in.', 'Dos esferas: una abre el foso y la otra el canal de adentro. La Princesa Valiente puede entrar trepando.', 'Two orbs: one opens the moat, the other the inner channel. The Brave Princess can climb in.'],

  crArt: ['Personajes, mapas, efectos y música: Pixel-boy (Superpowers y Ninja Adventure), CC0. Emotes, medallas, sonidos y voces: Kenney (kenney.nl), CC0. Letra: Fredoka, licencia OFL. Arte 3D de la misión 1: generado con IA (Google Gemini).', 'Characters, maps, effects and music: Pixel-boy (Superpowers and Ninja Adventure), CC0. Emotes, medals, sounds and voices: Kenney (kenney.nl), CC0. Font: Fredoka, OFL licence. Mission 1 3D art: AI generated (Google Gemini).'],
  crBy: ['Un juego de PF Juegos. Homenaje a los clásicos de táctica y sigilo de los 90.', 'A PF Juegos game. A tribute to the stealth tactics classics of the 90s.'],
} satisfies Record<string, Entry>;
export type Key = keyof typeof D;

let lang: Lang = 'es'; let princess = false;
const subs: (() => void)[] = [];
{
  const q = new URLSearchParams(typeof location === 'undefined' ? '' : location.search).get('lang'), s = store.raw('pf-lang');
  const ok = (v: string | null): v is Lang => v === 'es' || v === 'en' || v === 'both';
  lang = ok(q) ? q : ok(s) ? s : 'es'; if (ok(q)) store.setRaw('pf-lang', q);
}
export const getLang = () => lang;
export function setLang(l: Lang) { if (l === lang) return; lang = l; store.setRaw('pf-lang', l); apply(); subs.forEach((f) => f()); }
export function setPrincess(v: boolean) { princess = v; apply(); }
export const onLang = (f: () => void) => { subs.push(f); };
function apply() { if (typeof document === 'undefined') return; document.documentElement.lang = lang === 'en' ? 'en' : 'es'; document.title = t('title'); }

export const pick = (e: Entry, l: 'es' | 'en') => (l === 'en' ? (princess && e[3]) || e[1] : (princess && e[2]) || e[0]);
const fill = (s: string, a: (string | number)[]) => s.replace(/\{(\d)\}/g, (_, i) => String(a[+i] ?? ''));
/** Texto corto en el idioma principal. */
export function t(k: Key, ...a: (string | number)[]): string { return fill(pick(D[k] as Entry, lang === 'en' ? 'en' : 'es'), a); }
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
/** Texto largo en HTML: en modo "los dos" agrega el inglés debajo. */
export function th(k: Key, ...a: (string | number)[]): string {
  const m = esc(t(k, ...a)); if (lang !== 'both') return m; const e = esc(fill(pick(D[k] as Entry, 'en'), a)); return e === m ? m : `${m}<span class="en">${e}</span>`;
}
export function langUrl(u: string): string { return u + (u.includes('?') ? '&' : '?') + 'lang=' + lang; }
