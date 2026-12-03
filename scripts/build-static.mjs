/**
 * GitHub Pages 용 정적 사이트를 _site/ 에 만든다. 서버 없이 브라우저만으로 동작한다.
 *   _site/            ← public/ 전체 (index.html, analysis.html, js, css, vendor/three)
 *   _site/physics/    ← 물리 엔진 (브라우저·Node 공용)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, '_site');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(root, 'public'), out, { recursive: true });
fs.cpSync(path.join(root, 'physics'), path.join(out, 'physics'), { recursive: true });
fs.writeFileSync(path.join(out, '.nojekyll'), '');   // GitHub Pages 가 파일을 가공하지 않게
const count = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? count(path.join(d, e.name)) : 1), 0);
console.log(`_site/ 생성 완료 (${count(out)}개 파일)`);
