"""DB MICE 본행사를 DB 관광지명·구군명에 연결해 월별 축제 지표를 만든다."""
import html
import re

import pandas as pd


def normalized(value):
    value = html.unescape(str(value or "")).lower()
    value = re.sub(r"\([^)]*\)|\[[^]]*\]", "", value)
    value = re.sub(r"(?:19|20)\d{2}년?|제\s*\d+\s*회", "", value)
    return re.sub(r"[^가-힣a-z0-9]", "", value)


def festival_features(events, regions, places, keys):
    observed = set(pd.to_datetime(events.base_ym, format="%Y-%m"))
    region_rows = [(str(row.sgg_cd), str(row.sgg_nm)) for row in regions.itertuples()]
    poi_index = {}
    for row in places.itertuples():
        name = normalized(row.place_nm)
        if len(name) >= 3:
            poi_index.setdefault(name, set()).add(str(row.sgg_cd))

    def resolve(text, stems=False):
        value = normalized(text)
        if not value:
            return set()
        matches = [(name, codes) for name, codes in poi_index.items() if name in value]
        if matches:
            longest = max(len(name) for name, _ in matches)
            return set().union(*(codes for name, codes in matches if len(name) == longest))
        codes = {code for code, name in region_rows if normalized(name) in value}
        if not codes and stems:
            codes = {code for code, name in region_rows
                     if len(name[:-1]) >= 2 and normalized(name[:-1]) in value}
        return codes

    candidates = events[events.event_nm.fillna("").str.contains("축제")].copy()
    audit, accepted = [], []
    # 별도 행사 ID로 잡힌 대기실·만찬·조직위·상담회 등을 본행사로 세지 않는다.
    auxiliary = r"VIP|대기실|만찬|총회|조직위원|심포|세미나|상담|특강|초청|박람회|실사단|자원봉사|온라인|점등식|개막식"
    clean = []
    for row in candidates.itertuples():
        reason = None
        if re.search(auxiliary, row.event_nm, re.IGNORECASE) or row.event_type_cd in (2, 4):
            reason = "부대행사·회의·박람회 제외"
        elif re.search(r"회의실|컨퍼런스홀|컨벤션홀", str(row.place_nm or "")):
            reason = "회의 공간의 별도 행사 제외"
        if reason:
            audit.append({"event_id": int(row.event_id), "event_name": row.event_nm, "status": "excluded", "reason": reason})
        else:
            clean.append(row._asdict())
    if clean:
        clean = pd.DataFrame(clean)
        clean["name_key"] = clean.event_nm.map(normalized)
        clean["start_date"] = pd.to_datetime(clean.start_date)
        clean["end_date"] = pd.to_datetime(clean.end_date)
        # 같은 행사의 월별 반복 및 다른 ID로 등록된 동일 기간·동일명 본행사를 한 번만 센다.
        for (name, start, end), rows in clean.groupby(["name_key", "start_date", "end_date"]):
            ids = sorted(set(int(value) for value in rows.event_id))
            exact = poi_index.get(name, set())
            venue_codes = set().union(*(resolve(value) for value in rows.place_nm.dropna()))
            name_codes = resolve(rows.event_nm.iloc[0], stems=True)
            codes = exact or venue_codes or name_codes
            item = {"event_ids": ids, "event_name": rows.event_nm.iloc[0],
                    "start_date": start.strftime("%Y-%m-%d"), "end_date": end.strftime("%Y-%m-%d")}
            if len(codes) != 1 or start > end:
                audit.append({**item, "status": "excluded", "reason": "지역 미확인 또는 복수 지역·잘못된 기간"})
                continue
            code = next(iter(codes))
            method = "축제명과 DB 관광지명 일치" if exact else "DB 개최 장소명 매칭" if venue_codes else "DB 구군명 또는 관광지명 매칭"
            audit.append({**item, "status": "included", "sgg_cd": code, "mapping": method,
                          "source_rows": len(rows)})
            accepted.append({"sgg_cd": code, "start": start, "end": end})
    if not accepted:
        raise ValueError("DB에서 지역을 확인할 수 있는 축제 본행사가 없습니다.")
    values = []
    for row in keys.itertuples():
        if row.month not in observed:
            continue
        month_end = row.month + pd.offsets.MonthEnd(0)
        active = [event for event in accepted if event["sgg_cd"] == row.sgg_cd
                  and event["start"] <= month_end and event["end"] >= row.month]
        values.append({"sgg_cd": row.sgg_cd, "month": row.month, "festival_count": len(active),
            "festival_days": sum((min(event["end"], month_end) - max(event["start"], row.month)).days + 1 for event in active)})
    result = pd.DataFrame(values, columns=["sgg_cd", "month", "festival_count", "festival_days"])
    quality = {"source": "mice_events + tourism_places + sigungu", "candidate_event_ids": int(candidates.event_id.nunique()),
        "included_festivals": len(accepted), "observed_months": len(observed), "audit": audit,
        "definition": "수집된 월에 지역 확인된 본행사의 월내 중첩 수·개최일수 합(중복 개최일 합산)",
        "limitations": "MICE 수집분 일부이며 전체 축제 수가 아님. 관광지명 기반 매핑은 과거 개최지 변경을 보장하지 않음. 미수집 월은 결측"}
    return result, quality
