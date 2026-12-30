// Кто встречается вдоль старой дороги: мостовые рыцари, возчик, полурослик на стенке, гном с фонарём.
import * as W from './world.js';
import { Crowd } from './crowd.js';

const PI = Math.PI;
export function roadFolk(scene) {
  const c = new Crowd(scene), G = W.groundAt, add = (who, x, z, yaw, o = {}) => { const N = c.add(who, x, G(x, z) + (o.up || 0), z, yaw, o); if (!o.walk && !o.nosol) W.solid({ x, z, r: .32 }); return N; };
  add('peasant', 8.5, -25.4, -1.9, { n: 'Возчик Гнат', do: 'hips', voice: .95, col: { cape: '#5a4a2c', tunic: '#5e4a34' }, say: ['Колесо крепкое. Это я медленный.', 'Бочки в таверну везу. Пустые. Полные меня бы не дождались.', 'За мостом лес. Там всегда дождь, хоть плащ не снимай.'] });
  add('halfling', 10.25, -9.6, -PI / 2, { n: 'Пимен Лапоть', sit: .84, nosol: 1, do: 'pipe', prop: 'pipe', voice: 1.35, col: { vest: '#7a4a28', hair: '#4a3018' }, say: ['Доброе утро! Или уже обед? Обед тоже доброе.', 'Сижу и смотрю, как растёт трава. Сегодня быстро.', 'Если идёшь в «Сонного филина», передай Прову привет.'] });
  for (const [e, n, say] of [[-1, 'Рыцарь Эймар', ['Мост держим со времён прадеда короля.', 'Проходи, малый. Полуросликам всегда можно.']], [1, 'Рыцарь Годрик', ['Стой! Шучу. Иди.', 'Видишь замок на холме? Там сейчас обедают. А мы тут.']]]) { const k = W.P.reduce((b, p) => Math.abs(p.z + 117.6) < Math.abs(b.z + 117.6) ? p : b); add(e < 0 ? 'knight' : 'royal', k.x + e * 2.75, k.z, e * .35, { n, do: 'guard', prop: 'halberd', h: .98, voice: .8, say }); }
  const at = z => W.P.reduce((b, p) => Math.abs(p.z - z) < Math.abs(b.z - z) ? p : b), wk = []; for (const z of [-58, -66, -74, -82, -90, -98, -90, -82, -74, -66]) { const p = at(z); wk.push([p.x + .7, p.z]); } add('guard', wk[0][0], wk[0][1], PI, { n: 'Дозорный Лют', walk: wk, v: 1.15, do: 'carry', prop: 'spear', h: .95, voice: .9, say: ['Обхожу дорогу. Туда, потом обратно. Служба.', 'Тише в ложбине. Там олени пасутся.'] });
  { const p = at(-208.5); add('dwarf2', p.x - 2.1, p.z, 1.4, { n: 'Дварин Кремень', do: 'carry', prop: 'lamp', voice: .6, col: { beard: '#3a2a20', hair: '#3a2a20', cape: '#33402c' }, say: ['Я не заблудился. Это лес заблудился.', 'Таверна дальше по дороге. Иди на свет.'] }); }
  add('guard', W.INN.x + 2.9, W.INN.z + 7.3, .3, { n: 'Сторож Тит', do: 'guard', prop: 'spear', h: .95, voice: .9, col: { tabard: '#3a4a2c', tabard2: '#6b5f3a' }, say: ['Внутри теплее. Поверь мне, я проверял.', 'Ночь тёмная, зато пиво светлое.'] });
  return c;
}
