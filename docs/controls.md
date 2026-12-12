# Amber Circuit · 1.1

[Hra](https://ivan-beneda.vezen.chatgpt.site/play/amber-circuit/?lang=sk) · [Play in English](https://ivan-beneda.vezen.chatgpt.site/play/amber-circuit/?lang=en)

## Prvá jazda

Vyber trať a stlač **Štart**. Pozri si zákrutu na mape vpravo hore. Čas začne bežať, až keď pridáš plyn. Pred ostrou zákrutou plyn uvoľni. Žlté šípky ťa zrýchlia len po správnej strane cesty. Na zlepšenie rekordu dokonči obe kolá.

| Úkon | Klávesnica | Dotyk | Štandardný ovládač |
| --- | --- | --- | --- |
| Plyn | W alebo ↑ | Plyn | Pravá spúšť alebo dolné čelné tlačidlo |
| Brzda | S alebo ↓ | Brzda | Ľavá spúšť alebo pravé čelné tlačidlo |
| Riadenie | A, D alebo ←, → | Šípky | Ľavá páčka alebo smerové tlačidlá |
| Pauza | P alebo Esc | Pauza | Štart |
| Opakovať | R | V pauze vyber reštart | V pauze vyber reštart myšou |

Na dotykovej obrazovke drž plyn pravým palcom a zatáčaj ľavým. V nastaveniach si môžeš prehodiť klávesy. Ak stlačíš obsadený kláves, jeho dve funkcie si vymenia miesta. Šípky fungujú stále. **Stabilná kamera** vypína otrasy, náklon a zmenu záberu pri zrýchľovaní. Zvuk motora sa dá zapnúť a vypnúť samostatne.

## Driving and replay

Select **Race** and press the throttle when ready. A lap has three timed sectors. Follow the line of arrows to engage a boost strip. Let off the throttle before entering tight corners. On touchscreens, hold gas with one finger while steering with another.

The default keys are WASD or arrows. In **Controls and settings**, pick any control and press a letter or digit to remap it. An occupied key swaps bindings. Escape cancels the change. P and R remain reserved for pause and restart. The camera button stops roll, shake and speed zoom. On a standard controller use the left stick or D-pad, right and left triggers for gas and brake, and Start to pause. Steering and pedals produce the same digital inputs as a keyboard.

Finish both laps, save your JSON and load it to compete against the ghost. The file records a track identifier and a stream of control states. Only import a file you intend to use. The server simulates a submitted run from its starting state. This is a consistency check. It cannot prove who drove the car.

## Verification

The browser suite in [tests/browser.mjs](../tests/browser.mjs) drives all three circuits in demo mode and checks that the personal record stays unchanged. It imports a replay, also drives a timed run through the player input path, checks a rejected file, swaps keys and checks the initial clock. For long races only, the harness advances the animation clock and skips some draws. Touch is exercised with simultaneous synthetic contacts. Controller input and disconnection are simulated through the browser Gamepad API. No physical gamepad certification is implied.

![Night pass](night.webp)

[Portrait view with two-handed driving controls](phone.webp)
