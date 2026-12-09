// 원본 화면이 CDN 에서 불러오던 엑셀 라이브러리를 같은 주소(public/vendor/)에 두어 CSP 를 지킨다.
// npm 의 xlsx 패키지에서 복사하므로 저장소에는 올리지 않는다(.gitignore).
import { copyFileSync, mkdirSync } from 'node:fs';
mkdirSync('public/vendor', { recursive: true });
copyFileSync('node_modules/xlsx/dist/xlsx.full.min.js', 'public/vendor/xlsx.full.min.js');
