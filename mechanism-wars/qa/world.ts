// Стенд для снимков мира: ?map=cloud&az=0&tilt=57
import { Stage } from '../src/view/stage';
import { getMap } from '../src/data/maps';
const q = new URLSearchParams(location.search), s = new Stage(document.getElementById('c') as HTMLCanvasElement); s.setting = 'high'; s.quality = 'high'; s.resize(); s.setMap(getMap(q.get('map') ?? 'cloud')); s.rig.inset = { top: +(q.get('top') ?? 80), bottom: +(q.get('bottom') ?? 260), left: 0, right: 0 };
const D = Math.PI / 180, p = s.rig.fit(+(q.get('az') ?? 0) * D, +(q.get('tilt') ?? 57) * D); if (q.get('size')) p.size = +q.get('size')!; if (q.get('x')) { p.x = +q.get('x')!; p.z = +q.get('z')!; } s.rig.snap(p); s.time = 5; s.render(.016); s.render(.016); (window as any).ready = true; (window as any).stage = s;
