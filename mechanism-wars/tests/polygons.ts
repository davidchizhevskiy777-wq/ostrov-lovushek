import type { Defense, MapDef } from '../src/data/types';
import { def } from './lab';
const mk = (id: string, rows: string[], start: [number, number], goal: [number, number]): MapDef => ({ id, name: id, feature: '', icon: '', theme: 'meadow', w: rows[0].length, h: rows.length, rows, start, goal, flows: [] });
const S = ['.000.', '00000', '00000', '00000'], E = ['00000', '00000', '00000'];
/** Учебные полигоны: узкие дорожки, где нужный приём нельзя обойти. */
export const POLY: { id: string; name: string; map: MapDef; def: Defense; uses?: string }[] = [
  { id: 'gate', name: 'проход с ожиданием ворот', map: mk('p1', [...S, '..0..', '..0..', '..0..', ...E, '.000.'], [2, 9], [2, 2]), def: def([['gate', 2, 5]]) },
  { id: 'piston', name: 'безопасная остановка перед поршнем', map: mk('p2', [...S, '.00..', '000..', '.00..', ...E, '.000.'], [2, 9], [2, 2]), def: def([['piston', 0, 5, 1]]) },
  { id: 'spring', name: 'путь через пружину', map: mk('p3', [...S, '..0..', '.....', '..0..', ...E, '.000.'], [2, 9], [2, 2]), def: def([['spring', 2, 6, 0]]), uses: 'launch' },
  { id: 'lift', name: 'подъём на лифте', map: mk('p4', ['.111.', '11111', '11111', '11111', '.111.', '.000.', '.000.', ...E, '.000.'], [2, 9], [2, 2]), def: def([['lift', 2, 5]]) },
  { id: 'ice', name: 'скольжение по льду', map: mk('p5', [...S, 'iiiii', 'iiiii', 'iiiii', 'iiiii', ...E, '.000.'], [2, 10], [2, 2]), def: def([['saw', 2, 5]]) },
  { id: 'belt', name: 'пересечение ленты', map: mk('p6', [...S, '00000', '00000', '00000', ...E, '.000.'], [2, 9], [2, 2]), def: def([0, 1, 2, 3, 4].map(x => ['belt', x, 5, 1])) },
  { id: 'fall', name: 'возврат после падения', map: mk('p7', [...S, '..0..', '..0..', '..0..', '..0..', ...E, '.000.'], [2, 10], [2, 2]), def: def([['fan', 0, 9, 1], ['hatch', 2, 5]]) },
  { id: 'sensor', name: 'перемена пути после датчика', map: mk('p8', ['..000..', '.00000.', '.00000.', '.00000.', '00...00', '00...00', '00...00', '0000000', '.00000.', '.00000.', '..000..'], [3, 9], [3, 2]), def: def([['proximity', 1, 7, 0, { radius: 1 }], ['saw', 0, 5], ['saw', 1, 5]], [[1, 2], [1, 3]]) },
];
