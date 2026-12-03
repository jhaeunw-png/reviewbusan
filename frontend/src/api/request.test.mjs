import test from 'node:test';
import assert from 'node:assert/strict';
import { requestJson } from './request.js';

test('API 응답과 오류 처리', async t => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  for (const [name, body, status] of [
    ['빈 성공 응답', '', 200], ['잘린 JSON', '{"metrics":', 200],
    ['빈 서버 오류', '', 500], ['HTML 프록시 오류', '<html>Bad Gateway</html>', 502],
    ['잘못된 JSON 값', 'null', 200],
  ]) {
    await t.test(name, async () => {
      globalThis.fetch = async () => new Response(body, { status });
      await assert.rejects(requestJson('/api/test'), error =>
        /다시 시도/.test(error.message) && !/JSON|html|Unexpected/.test(error.message));
    });
  }
  globalThis.fetch = async () => Response.json({ metrics: { value: 0 } });
  assert.deepEqual(await requestJson('/api/test'), { metrics: { value: 0 } });
  globalThis.fetch = async () => Response.json({ message: '데이터베이스 조회에 실패했습니다.' }, { status: 503 });
  await assert.rejects(requestJson('/api/test'), /데이터베이스 조회에 실패했습니다/);
  globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
  await assert.rejects(requestJson('/api/test'), /서버에 연결하지 못했습니다/);
  const aborted = new DOMException('Aborted', 'AbortError');
  globalThis.fetch = async () => { throw aborted; };
  await assert.rejects(requestJson('/api/test'), error => error === aborted);
});
