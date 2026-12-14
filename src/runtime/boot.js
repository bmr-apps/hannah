// 변환된 원래 화면 코드보다 먼저 실행된다(첫 번째 import).
// 이 모듈의 최상위 await 가 끝나야 원래 코드가 시작되므로, 관리자 여부를 미리 알아 두고
// 남아 있는 잘못된 관리자 표시를 정리한 뒤에 원래 코드가 그 값을 읽게 된다.
import './compat.js';
import { whenReady } from './rtdb.js';
import { loadAdminStatus, clearStaleAdminFlags, setupIndexAdmin, setupCleaningAdmin } from './admin.js';
import { loadStudentStatus, setupIndexStudent } from './student.js';
import { setupNotesTable } from './notes-table.js';
import { setupBibleCharles } from './bible-charles.js';
import { setupPhChromebook } from './ph-chromebook.js';

whenReady();
await Promise.all([loadAdminStatus(), loadStudentStatus()]);
clearStaleAdminFlags();

const page = document.documentElement.dataset.page;
if (page === 'index') { setupPhChromebook(); setupIndexAdmin(); setupIndexStudent(); setupNotesTable(); setupBibleCharles(); }
if (page === 'cleaning') setupCleaningAdmin();
