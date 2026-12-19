import { t } from './ui.js';
import { clock } from './race.ts';
import { splitTime, gap } from './timing.ts';

export const studio = `
 <section id="academy" class="pitwall" hidden aria-labelledby="practiceTitle">
   <div class="topline"><small>${t('Tréning', 'Practice')} / ${t('bez rekordu', 'unranked')}</small>
   <button id="back" aria-label="${t('Späť na štart', 'Back to grid')}">×</button></div>
   <h2 id="practiceTitle">${t('Vyber úsek', 'Choose a sector')}</h2>
   <p>${t('Začni v rýchlosti trénera. Skús jeho čas prekonať a úsek si ľubovoľne zopakuj.', 'Start at the coach’s entry speed. Try to beat the target and repeat any section.')}</p>
   <div id="sectors"></div>
   <div class="keyline">${lineLegend()}</div>
 </section>
 <section id="report" class="pitwall" hidden aria-labelledby="runTime">
   <small id="runLabel"></small>
   <h2 id="runTime"></h2>
   <p id="sectorStat"></p>
   <div id="splitSheet"></div>
   <div class="laps"><button id="redo" class="primary">${t('Zopakovať', 'Retry')}</button><button id="nextSector">${t('Ďalší úsek', 'Next sector')}</button><button id="change">${t('Úseky', 'Sectors')}</button><button id="out">${t('Trate', 'Tracks')}</button></div>
 </section>
`;

function lineLegend() {
  return `<span><i class="fast"></i>${t('Plyn', 'Gas')}</span><span><i class="coast"></i>${t('Ubrať', 'Lift')}</span><span><i class="slow"></i>${t('Brzda', 'Brake')}</span>`;
}

export const splitLabel = (i) =>
  t('Kolo ', 'Lap ') + (1 + Math.floor(i / 3)) + ' / S' + ((i % 3) + 1);
export function color(n) {
  return n < 0 ? 'gain' : n > 0 ? 'loss' : 'even';
}

export function sectorList(reference, results) {
  return [0, 1]
    .map(
      (lap) =>
        `<div class="sectorRow"><small>${t('Kolo', 'Lap')} ${lap + 1}</small>${[0, 1, 2]
          .map((n) => {
            const i = lap * 3 + n,
              ticks = splitTime(reference.finish, i),
              pb = results[i];
            return `<button data-section="${i}" aria-label="${splitLabel(i)} · ${clock(ticks)}"><b>S${n + 1}</b>${clock(ticks)}${pb ? `<i class="${color(pb - ticks)}">${gap(pb - ticks)}</i>` : ''}</button>`;
          })
          .join('')}</div>`
    )
    .join('');
}

export function raceSheet(driver, ref) {
  const best = [];
  for (let i = 0; i < 3; i++) {
    const a = driver.splits[i] === undefined ? Infinity : splitTime(driver, i),
      b = driver.splits[i + 3] === undefined ? Infinity : splitTime(driver, i + 3);
    best.push(Math.min(a, b));
  }
  return [0, 1]
    .filter((l) => driver.splits.length > l * 3)
    .map((lap) => {
      const last = lap * 3 + 2;
      const total =
        driver.splits[last] === undefined
          ? '—'
          : clock(driver.splits[last] - (driver.splits[last - 3] || 0));
      return `<div class="lapline"><span>${t('Kolo', 'Lap')} ${lap + 1}<b>${total}</b></span>${[
        0, 1, 2,
      ]
        .map((s) => {
          const i = lap * 3 + s;
          if (driver.splits[i] === undefined) return '<span>—</span>';
          const duration = splitTime(driver, i),
            amount = ref ? duration - splitTime(ref.finish, i) : 0;
          return `<span>S${s + 1}<b class="${best[s] === duration ? 'quick' : ''}">${clock(duration)}</b>${ref ? `<i class="${color(amount)}">${gap(amount)}</i>` : ''}</span>`;
        })
        .join('')}</div>`;
    })
    .join('');
}
