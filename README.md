# Comando Sigilo 🥷👑

Juego táctico de sigilo para jugar en familia, homenaje a los clásicos de los 90. Se juega en el celu, la compu o la tele, **sin internet** y en español o inglés.

- **4 especialistas:** Boina Verde (rápido, trepa muros bajos, señuelo, duerme guardias por atrás), Buzo (nada sin que lo vean, compuertas), Artificiero (puertas, redes, humo) y Conductor (maneja el auto y lleva a todos).
- **5 misiones** con dificultad creciente; la primera es un tutorial guiado.
- **Sin violencia:** los guardias se distraen, se enredan o se duermen. Si te ven, te persiguen y volvés al punto de control.
- **Conos de visión** por celda: verde tranquilo, amarillo sospecha, rojo te vio. El pasto alto, el agua (para el Buzo) y el humo esconden.
- **👑 Modo Princesa:** otros personajes, paleta, mapas, música y textos. Se cambia en cualquier momento, igual que el idioma, sin perder la partida.
- **1 a 8 jugadores por turnos:** una misión cada uno (con podio) o un especialista cada uno (en equipo).
- **Premios:** 3 estrellas por misión (cumplir, cero alertas, tiempo) + medallas 👻 (nadie sospechó) y 💎 (todas las gemas), que abren trajes y a Pancho.
- **3 dificultades:** 🐣 Fácil (vidas sin límite, para chicos), ⭐ Normal, 🔥 Experto.

## Controles

| | Celular / tablet | Teclado | Tele |
|---|---|---|---|
| Moverse | tocar el mapa | flechas o WASD | flechas |
| Acción (dormir, abrir, rescatar, subir) | tocar la cosa o el botón | Enter / espacio | OK |
| Elegir personaje | tocar su cara | 1 a 4, Tab | 1 a 4 |
| Habilidades | botones | 5 y 6 (o Q y E) | 5 y 6 |
| Ver el mapa | 🔍 o pellizcar | 7 o rueda | 7 |
| Pausa | ⏸ | P o Esc | Volver o 0 |
| Pantalla completa / idioma | ⛶ · ES/EN | F | rojo ES, verde EN, amarillo los dos |

También anda con joystick.

## Desarrollo

```
npm install
npm run dev      # probar
npm test         # un bot gana las 5 misiones en sigilo perfecto en las 3 dificultades
npm run build    # compila, arma el modo sin internet y verifica los assets
```

- `src/sim/`: reglas del juego, sin nada de pantalla (`missions.ts` tiene los mapas en texto; `types.ts` explica cada letra).
- `src/render.ts`: dibuja con sprites. `src/game.ts`: partida y controles. `src/main.ts`: pantallas. `src/i18n.ts`: textos ES/EN y Princesa.
- Sprites y cómo reemplazarlos: [ASSETS.md](ASSETS.md).

Para sumar una misión: agregá el mapa en `missions.ts`, los textos `m6` y `m6d` en `i18n.ts`, y un recorrido en `tests/missions.test.ts`.

## PF Juegos

`pf-juego.json` lo registra solo en [pf-juegos.vercel.app](https://pf-juegos.vercel.app). Con `?hub=CODE` muestra el botón 🏠 para volver al índice; `?lang=es|en|both` fija el idioma.

## Arte 3D (en curso)

La misión 1 en modo Comando usa vista en diagonal (`src/renderIso.ts`) con arte generado con IA. Las demás misiones y el Modo Princesa siguen con el arte pixelado.
