// Один самодостаточный файл: стили, шрифты и код внутри index.html
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
let html = readFileSync('dist/index.html', 'utf8'); const read = f => readFileSync('dist/' + f.replace(/^\.\//, ''), 'utf8');
html = html.replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_, f) => { const css = read(f).replace(/url\(\.?\/?([^)"']+\.woff2?)\)/g, (_m, u) => `url(data:font/woff2;base64,${readFileSync('dist/assets/' + u.split('/').pop()).toString('base64')})`); return `<style>${css}</style>`; });
let js = ''; html = html.replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g, (_, f) => { js += read(f); return ''; }); html = html.replace('</body>', () => `<script type="module">${js.replace(/<\/script/g, '<\\/script')}</script></body>`);
if (/(?:src|href)="\.?\/?assets/.test(html) || /url\((?!data:)[^)]*woff/.test(html)) throw new Error('В файле остались внешние ссылки'); mkdirSync('dist-single', { recursive: true }); writeFileSync('dist-single/mechanism-wars.html', html); console.log('dist-single/mechanism-wars.html', (html.length / 1048576).toFixed(2), 'МБ'); void readdirSync;
