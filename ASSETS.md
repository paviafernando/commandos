# Assets de Comando Sigilo

Todo el arte y el audio está en `public/assets/` y viaja con el juego. El audio y el arte pixelado salen de packs **CC0**; el arte 3D de la misión 1 está generado con IA (Google Gemini, no es CC0): no se descarga nada de otros sitios al jugar. El juego dibuja solo con `drawImage` (cero `fillRect`, `arc`, etc.) y no usa voces del navegador. `npm run build` lo verifica.

## Vista en diagonal (modo Comando, las 5 misiones): `assets/normal/iso/`

| Archivo | Qué es | Formato |
|---|---|---|
| `boina`, `buzo`, `artificiero`, `conductor`, `guardia`, `jefe`, `aliado1` a `aliado3`, `perro` `.webp` | hoja de **8 columnas × 2 filas** (arriba de frente, abajo de espaldas, mirando a la derecha; la izquierda se espeja) | cuadro de 320×310; pies a 12 px del borde de abajo; figura de pie de 240 px |
| `wall`, `sandbag`, `pine`, `tree`, `bush`, `barrel`, `rock`, `cage`, `flag`, `medal`, `clock`, `crates` `.webp` | objetos sueltos, recortados al borde | 88 a 256 px de ancho |
| `door`, `barricade`, `lever0`, `lever1`, `boat`, `house`, `net`, `cloud`, `bomb`, `jeepf`, `jeepb`, `reeds` `.webp` | más objetos (jeep de frente y de espaldas, mirando a la derecha) | 96 a 384 px de ancho |
| `water`, `road`, `stone`, `sand`, `shore` `.webp` | río, camino, piso de fortaleza, arena y orilla | como el pasto |
| `ic_*.webp` | iconos flotantes | hasta 128 px |
| `grass.webp`, `dirt.webp` | pasto (cubre 8×8 celdas y se repite) y mancha de sendero | 1024×1024 y 256×256 |

Columnas de las hojas: quieto, paso 1 a 4, agachado, acción, extra (frente: sorpresa o dormido; espaldas: festejo). Se generan desde las láminas de `tools/art/` con `python3 -I tools/build_iso.py`, que también reescribe los retratos del escuadrón, los aliados, `guardia` y `mascota` (128×128). Los trajes de premio todavía no tienen versión 3D. Si corrés `tools/build_assets.py`, corré después `build_iso.py`.

## Cómo reemplazar un sprite por arte propio

1. Guardá el PNG **con el mismo nombre y en la misma carpeta**. No hay que tocar código.
2. Respetá la **proporción y la cantidad de cuadros**, no el tamaño: podés usar 2×, 4× u 8× (por ejemplo, un personaje de 64×112 puede pasar a 512×896). El juego calcula el tamaño de cada cuadro dividiendo la imagen.
3. Fondo transparente (PNG con alfa), sin márgenes extra. La base de la unidad es la celda: **16×16 px**.
4. Corré `npm run build`. Si falta algún archivo, avisa cuál.

> En `road`, `water` y `wall` las piezas tienen que encajar entre sí en los bordes.

## Personajes: `assets/{normal,princess}/chars/`

Hoja de **4 columnas × 7 filas**.

| | Columna 1 | Columna 2 | Columna 3 | Columna 4 |
|---|---|---|---|---|
| Filas 1 a 4 | caminar hacia abajo | arriba | izquierda | derecha |
| Fila 5 | acción abajo | arriba | izquierda | derecha |
| Fila 6 | salto abajo | arriba | izquierda | derecha |
| Fila 7 | **dormido / atrapado** | festejo | especial 1 | especial 2 |

Filas 1 y 3: quieto. Filas 2 y 4: paso. Los pies van apoyados en el borde de abajo del cuadro. El cuadro puede ser más alto que ancho: en Princesa mide 16×21 para que entre la corona.

| Archivo | Modo Comando | Tamaño | Cuadro | Modo Princesa | Tamaño | Cuadro |
|---|---|---|---|---|---|---|
| `boina.png` | Boina Verde | 64×112 | 16×16 | Princesa Valiente | 64×147 | 16×21 |
| `buzo.png` | Buzo | 64×112 | 16×16 | Princesa del Mar | 64×147 | 16×21 |
| `artificiero.png` | Artificiero | 64×112 | 16×16 | Maga Real | 64×112 | 16×16 |
| `conductor.png` | Conductor | 64×112 | 16×16 | Amazona Real | 64×147 | 16×21 |
| `boina_x.png` | Premio: traje ninja | 64×112 | 16×16 | Premio: vestido del bosque | 64×147 | 16×21 |
| `buzo_x.png` | Premio: escafandra dorada | 64×112 | 16×16 | Premio: capa violeta | 64×147 | 16×21 |
| `artificiero_x.png` | Premio: traje robot | 64×112 | 16×16 | Premio: sombrero esmeralda | 64×112 | 16×16 |
| `conductor_x.png` | Premio: traje esqueleto | 64×112 | 16×16 | Premio: túnica dorada | 64×147 | 16×21 |
| `guardia.png` | Guardia (Sombrero Negro) | 64×112 | 16×16 | Caballero hechizado | 64×112 | 16×16 |
| `jefe.png` | Jefe: ve una celda más lejos | 64×112 | 16×16 | Caballero jefe | 64×112 | 16×16 |
| `aliado1.png` | Profesor | 64×112 | 16×16 | Rey | 64×147 | 16×21 |
| `aliado2.png` | Explorador | 64×112 | 16×16 | Reina | 64×147 | 16×21 |
| `aliado3.png` | Espía | 64×112 | 16×16 | Príncipe | 64×147 | 16×21 |

`mascota.png` (Pancho): 32×16 en los dos modos, 2 cuadros en fila de 16×16, mirando a la derecha.

## Retratos: `assets/{normal,princess}/faces/`

Mismos nombres que los personajes, **38×38 px**, fondo opaco. Se usan en menús, selector de jugadores y botones.

## Terreno: `assets/{normal,princess}/tiles/`

| Archivo | Qué es | Comando | Princesa |
|---|---|---|---|
| `ground.png` | Césped. 4 variantes en fila | 64×16 | 64×16 |
| `deco.png` | Adornos del césped. 4 en fila, fondo transparente | 64×16 | 64×16 |
| `road.png` | Camino y playa. Baldosa de 9 recortes (3×3), con césped en los bordes | 48×48 | 48×48 |
| `water.png` | Agua. Baldosa de 9 recortes (3×3) | 48×48 | 48×48 |
| `water_deco.png` | Reflejos, nenúfar y piedras del vado. 4 en fila | 64×16 | 64×16 |
| `wall.png` | Muralla. 4 columnas (sola, izquierda, centro, derecha) × 3 filas (arriba, centro, abajo) | 64×48 | 64×48 |
| `floor.png` | Piso de fortaleza. 4 variantes en fila | 64×16 | 64×16 |
| `lowwall.png` | Muro bajo. 8 piezas: horizontal, vertical, 4 esquinas (↘ ↙ ↗ ↖), cruce, poste | 128×16 | 128×16 |
| `trees.png` | Árboles. 2 en fila; cada uno ocupa 1,7 celdas | 64×32 | 64×32 |

## Objetos: `assets/{normal,princess}/props/`

| Archivo | Qué es | Comando | Princesa |
|---|---|---|---|
| `hide.png` | Pasto alto / plantas para esconderse | 16×16 | 16×16 |
| `barrel.png` | Barril | 16×16 | 16×16 |
| `rock.png` | Roca / cristales | 16×16 | 16×16 |
| `pot.png` | Vasija / flor (reserva) | 16×16 | 16×16 |
| `door.png` | Puerta con cerradura | 16×16 | 16×16 |
| `barricade.png` | Caja que rompe el vehículo | 16×16 | 16×16 |
| `lever.png` | Compuerta / esfera. 2 cuadros: apagada, encendida | 32×16 | 32×16 |
| `bars.png` | Reja, va encima del prisionero | 16×16 | 16×16 |
| `house.png` | Casa, ocupa 4×3 celdas | 64×48 | 64×48 |
| `flag.png` | Bandera. 4 cuadros de animación | 64×16 | 64×16 |
| `gem.png` | Gema | 6×8 | 6×8 |
| `chest.png` | Cofre. 2 cuadros (reserva) | 32×16 | 32×14 |
| `artifact.png` | Planos / corona | 16×16 | 14×8 |
| `decoy.png` | Señuelo / cajita musical | 16×16 | 16×16 |
| `net.png` | Red | 16×16 | 16×16 |
| `smokebomb.png` | Bomba de humo | 10×11 | 10×11 |
| `vehicle.png` | Auto / carroza visto de arriba, mirando hacia ABAJO. El juego lo gira | 40×64 | 40×64 |
| `boat.png` | Bote, ocupa 2×1 celdas | 32×16 | 32×16 |
| `castle.png` | Castillo (reserva) | 30×29 | 30×39 |
| `plaza.png` | Plaza, ocupa 2×2 celdas (reserva) | 32×32 | 32×32 |

`tiles/sand.png` (16×16) queda de reserva.

## Efectos (compartidos): `assets/fx/`

| Archivo | Qué es | Tamaño |
|---|---|---|
| `smoke.png` | Humo. 6 cuadros | 192×32 |
| `ring.png` | Aro. 5 cuadros | 160×32 |
| `spark.png` | Brillo. 6 cuadros | 192×32 |
| `splash.png` | Salpicadura. 6 cuadros | 192×32 |
| `shadow.png` | Sombra bajo los personajes | 12×8 |
| `emotes.png` | Globitos. 10 en fila: ?, !, zZ, corazón, nota, triste, estrella, mareo, feliz, idea | 160×16 |
| `cell_green.png` | Cono de visión: tranquilo | 14×14 |
| `cell_yellow.png` | Cono: sospecha | 14×14 |
| `cell_red.png` | Cono: alerta | 14×14 |
| `cell_blue.png` | Dónde se puede tirar algo | 14×14 |
| `cell_white.png` | Salida | 14×14 |
| `select.png` | Marco del personaje elegido | 18×18 |
| `arrow.png` | Flecha sobre los objetivos | 13×13 |

## Interfaz: `assets/ui/`

`medal1.png` a `medal9.png` (41×74), `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` (180×180).

## Audio: `assets/audio/` (MP3, mono)

- `music/menu.mp3`, `music/normal.mp3`, `music/princess.mp3`: temas que se repiten.
- `sfx/*.mp3`: efectos. La lista está en `src/audio.ts`.
- `voice/m_*.mp3` y `voice/f_*.mp3`: voces **humanas grabadas** (locutor y locutora). Están en inglés, así que solo suenan con el juego en EN o en los dos idiomas.

## Origen y licencias

| Qué | Autor | Licencia | Fuente |
|---|---|---|---|
| Personajes, retratos, terreno, objetos, efectos, música y parte de los sonidos | Pixel-boy / Sparklin Labs (Ninja Adventure, Medieval Fantasy, Top-Down Shooter) | CC0 1.0 | [superpowers-asset-packs](https://github.com/sparklinlabs/superpowers-asset-packs) `e8674a0`, también en OpenGameArt |
| Sombra | Pixel-boy (Ninja Adventure) | CC0 1.0 | [NinjaAdventure](https://github.com/pixel-boy/NinjaAdventure) `6ac7823` |
| Globitos, medallas, corona, red, baldosas de luz, sonidos y voces | Kenney ([kenney.nl](https://kenney.nl)) | CC0 1.0 | [espejo en GitHub](https://github.com/ETdoFresh/kenney.nl) `45df48c` |
| Tipografía Fredoka (`assets/fonts/`) | The Fredoka Project Authors | SIL OFL 1.1 | paquete npm `@fontsource/fredoka` |

La versión Princesa son los mismos sprites recoloreados, con la corona del 1-Bit Pack de Kenney. `tools/build_assets.py` rehace todo desde los packs originales; **no hace falta para compilar ni jugar, y pisa los PNG**, así que no lo corras si ya pusiste arte propio.
