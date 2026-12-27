import { City, DN } from '../src/city.js';
console.time('gen'); const c = new City(7); console.timeEnd('gen');
console.log({ colliders: c.n, boxes: c.boxes.length, detail: c.boxes.filter(b => b.d).length, props: c.props.length, blds: c.blds.length, rails: c.rails.length, nodes: c.nodes.length, edges: c.edges.length, lots: c.lots.length, doors: c.doors.length });
const k = {}; for (const p of c.props) k[p.t] = (k[p.t] || 0) + 1; console.log(k); const d = [0,0,0,0,0,0]; for (const b of c.blds) d[b.d]++; console.log(DN.map((n, i) => n + ' ' + d[i]).join(', '));
console.log('max h', Math.max(...c.blds.map(b => b.h)), 'relief', [[600,130],[100,60],[1075,92],[1076,350],[980,350],[1100,200]].map(a => c.ground(...a).toFixed(1)));
console.log(c.blds.slice(0, 5).map(b => b.addr));
