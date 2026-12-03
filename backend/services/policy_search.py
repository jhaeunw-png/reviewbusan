import logging
from urllib.parse import urlparse

logger = logging.getLogger(__name__)
DOMAINS = ['go.kr', 'knto.or.kr', 'visitkorea.or.kr', 'bto.or.kr', 'korea.kr']


def make_policy_tool(model, sources):
    from langchain.tools import tool
    calls = 0

    @tool
    def policy_search(query: str) -> str:
        """Search official Korean government/tourism sites for policies and cases. Returns verified citations. Supply a focused district and policy-topic query."""
        from openai import OpenAI
        import json
        nonlocal calls
        if calls >= 2:
            return '이번 답변의 공식 자료 검색은 최대 두 번입니다. 확보한 출처만 사용하세요.'
        calls += 1
        if not isinstance(query, str) or not query.strip() or len(query) > 1000:
            return '검색어는 1,000자 이내로 입력하세요.'
        try:
            with OpenAI(timeout=35, max_retries=0) as client:
                result = client.responses.create(model=model, tools=[{'type': 'web_search_preview',
                    'search_context_size': 'low'}], tool_choice='required',
                    input='정부·공공 관광기관 공식 원문만 검색하세요. 검색식에 (site:busan.go.kr OR site:mcst.go.kr OR site:knto.or.kr OR site:bto.or.kr OR site:bizinfo.go.kr)를 사용하세요. 사업의 원문 제목, 기관, 게시일, 적용대상과 URL을 근거가 있는 범위에서 제시하세요. 신청 가능 여부를 추측하지 마세요. 검색어: ' + query,
                    max_output_tokens=1400)
            found = []
            for item in result.output:
                for block in getattr(item, 'content', []):
                    for citation in getattr(block, 'annotations', []):
                        url = getattr(citation, 'url', '')
                        host = (urlparse(url).hostname or '').lower()
                        if urlparse(url).scheme == 'https' and any(host == domain or host.endswith('.' + domain) for domain in DOMAINS):
                            source = {'title': getattr(citation, 'title', '') or host, 'url': url}
                            if source not in found:
                                found.append(source)
                            if source not in sources:
                                sources.append(source)
            if not found:
                return json.dumps({'status': 'no_sources', 'message': '인용 가능한 공식 원문을 확보하지 못했습니다. 확인된 지원사업처럼 답하지 마세요.'}, ensure_ascii=False)
            return json.dumps({'status': 'available', 'text': result.output_text, 'sources': found}, ensure_ascii=False)
        except Exception as error:
            logger.warning('Policy search failed: %s', type(error).__name__)
            return '공식 정책 검색에 실패했습니다. 실제 사업·출처·지원금은 확인되지 않았다고 알리고 지어내지 마세요.'
    return policy_search
