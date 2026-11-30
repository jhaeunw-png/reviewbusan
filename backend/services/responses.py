def period_response(start_ym, end_ym, sgg_cd, data, **metadata):
    return {"filters": dict(start_ym=start_ym, end_ym=end_ym, sgg_cd=sgg_cd),
            "data": data, **metadata}
