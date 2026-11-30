#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""아침 브리핑에서 대시보드 데이터를 갱신하는 도구.

사용 예:
    python3 update_data.py --input new_data.json
    python3 update_data.py --input new_data.json --dashboard /path/to/dashboard

하는 일:
  1) 입력 JSON을 검사합니다. (version, schedule, weather, places, parcels, jobs, interests)
  2) dashboard/data.json 을 새 내용으로 씁니다.
  3) dashboard/index.html 안의 <script id="dashboard-data"> 블록도 같은 내용으로 바꿉니다.
     → 파일로 열어도, GitHub Pages로 열어도 같은 데이터가 보입니다.

입력 JSON은 기존 data.json과 같은 모양이면 됩니다.
generated_at / generated_label 이 없으면 지금 시각으로 채웁니다.
"""
import argparse
import json
import os
import re
import sys
from datetime import datetime, timedelta, timezone

REQUIRED = ["version", "schedule", "weather", "places", "parcels", "jobs", "interests"]
KST = timezone(timedelta(hours=9))
WEEKDAYS = ["월요일", "화요일", "수요일", "목요일", "금요일", "토요일", "일요일"]


def fail(msg):
    print("✗ " + msg, file=sys.stderr)
    sys.exit(1)


def validate(data):
    if not isinstance(data, dict):
        fail("최상위가 JSON 객체가 아닙니다.")
    missing = [k for k in REQUIRED if k not in data]
    if missing:
        fail("빠진 키: " + ", ".join(missing))
    if not isinstance(data["schedule"], list):
        fail("schedule은 배열이어야 합니다.")
    ids = set()
    for ev in data["schedule"]:
        for key in ("id", "date", "start", "title"):
            if key not in ev:
                fail("일정에 '%s'가 없습니다: %s" % (key, ev))
        if ev["id"] in ids:
            fail("일정 id가 중복됩니다: " + ev["id"])
        ids.add(ev["id"])
        if len(ev["date"]) != 10 or len(ev["start"]) != 5:
            fail("날짜/시간 형식이 올바르지 않습니다: " + ev["id"])


def stamp(data):
    if not data.get("generated_at"):
        now = datetime.now(KST)
        data["generated_at"] = now.isoformat(timespec="minutes")
        if not data.get("generated_label"):
            data["generated_label"] = "%d월 %d일 (%s) %s 기준" % (
                now.month, now.day, WEEKDAYS[now.weekday()],
                now.strftime("%H:%M").replace("AM", "오전").replace("PM", "오후"))


def write_json(path, data):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")
    os.replace(tmp, path)


def embed(html_path, data):
    html = open(html_path, encoding="utf-8").read()
    payload = json.dumps(data, ensure_ascii=False, indent=1).replace("</", "<\\/")
    new, n = re.subn(
        r'(<script id="dashboard-data" type="application/json">).*?(</script>)',
        lambda m: m.group(1) + payload + m.group(2),
        html, count=1, flags=re.S)
    if n != 1:
        fail("index.html에서 dashboard-data 블록을 찾지 못했습니다.")
    open(html_path, "w", encoding="utf-8").write(new)


def main():
    ap = argparse.ArgumentParser(description="도토리 대시보드 데이터 갱신")
    ap.add_argument("--input", required=False, help="새 data JSON 경로")
    ap.add_argument("--dashboard", default=os.path.dirname(os.path.abspath(__file__)),
                    help="dashboard 폴더 (기본: 이 스크립트 위치)")
    ap.add_argument("--check", action="store_true", help="검사만 하고 쓰지 않음")
    args = ap.parse_args()

    data_path = os.path.join(args.dashboard, "data.json")
    html_path = os.path.join(args.dashboard, "index.html")

    source = args.input or data_path
    try:
        data = json.load(open(source, encoding="utf-8"))
    except Exception as e:
        fail("JSON을 읽지 못했습니다: %s" % e)

    validate(data)
    stamp(data)
    print("· 일정 %d개 · 장소 %d곳 · 관심사 %d개" % (
        len(data["schedule"]), len(data["places"]), len(data["interests"])))
    if args.check:
        print("✓ 검사 통과")
        return

    write_json(data_path, data)
    embed(html_path, data)
    print("✓ data.json + index.html 갱신 완료:", data["generated_label"])


if __name__ == "__main__":
    main()
