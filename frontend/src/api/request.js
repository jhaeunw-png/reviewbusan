export async function requestJson(url, options) {
  let response;
  let body;
  try {
    response = await fetch(url, options);
    body = await response.text();
  } catch (error) {
    if (error.name === 'AbortError' || options?.signal?.aborted) throw error;
    throw new Error('서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.', { cause: error });
  }

  let data;
  try {
    data = JSON.parse(body);
  } catch {
    // 프록시의 HTML 오류 페이지나 빈 응답도 동일한 오류 UI로 처리합니다.
  }
  if (!response.ok) {
    const message = data?.message;
    throw new Error(typeof message === 'string' && /[가-힣]/.test(message) && !/[<>]/.test(message)
      ? message
      : '데이터를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('서버 응답을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.');
  }
  return data;
}
