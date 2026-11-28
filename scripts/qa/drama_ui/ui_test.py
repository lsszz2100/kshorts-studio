"""숏드라마 화면 기능 시험 (가짜 API): 대본 만들기 → 편집 → 영상 만들기 → 다음 화."""
import http.server, threading, functools, sys, json
from pathlib import Path
D = Path(__file__).resolve().parent
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(D)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
port = srv.server_address[1]
fails = []
def check(n, ok, info=""):
    print(("  ✅ " if ok else "  ❌ ") + n + (f"  ({info})" if info else "")); ok or fails.append(n)
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    br = p.chromium.launch(channel="msedge"); pg = br.new_page(viewport={"width": 1500, "height": 1000})
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("dialog", lambda d: d.accept())
    pg.goto(f"http://127.0.0.1:{port}/index.html"); pg.wait_for_timeout(800)
    pg.click("text=1화 대본 만들기"); pg.wait_for_timeout(300)
    check("빈 줄거리는 안내", pg.locator("text=줄거리나 아이디어를 입력해 주세요").count() == 1)
    pg.click("text=예시 1"); pg.click("text=재벌·계약 로맨스"); pg.click("text=약 90초")
    pg.click("text=1화 대본 만들기"); pg.wait_for_timeout(900)
    calls = pg.evaluate("window.__calls")
    check("요청에 장르·길이·줄거리", calls and calls[0][1]["genre"] == "chaebol" and calls[0][1]["targetSeconds"] == 90 and "부케" in calls[0][1]["idea"])
    check("대본 화면 표시", pg.locator("input[value='회장님의 매운맛 결혼식']").count() == 1)
    check("등장인물 4명", pg.locator("text=등장인물").count() == 1 and pg.locator("input[value='강은채']").count() == 1)
    n_shots = pg.locator("text=장면 설정").count()
    check("장면 13개", n_shots == 13, str(n_shots))
    pg.screenshot(path=str(D / "ui_1_script.png"), full_page=False)
    # 대사 고치기 + 장면 설정 열기
    first = pg.locator("input[value^='어디서 근본도']").first
    first.fill("어디서 감히 내 아들 결혼식에!")
    pg.locator("text=장면 설정").first.click(); pg.wait_for_timeout(200)
    check("장면 설정 열림", pg.locator("text=그림 설명 (영어").count() == 1)
    check("저장 버튼 켜짐", pg.locator("button:has-text('고친 내용 저장')").is_enabled())
    pg.click("button:has-text('1화 영상 만들기')"); pg.wait_for_timeout(1500)
    calls = pg.evaluate("window.__calls")
    kinds = [c[0] for c in calls]
    check("영상 전 자동 저장", kinds[-2:] == ["save", "render"], ",".join(kinds))
    check("고친 대사 저장됨", calls[-2][1]["shots"][0]["lines"][0]["text"] == "어디서 감히 내 아들 결혼식에!")
    check("완성 표시", pg.locator("text=1화 완성 · 72초").count() == 1)
    pg.screenshot(path=str(D / "ui_2_done.png"))
    pg.click("button:has-text('2화 이어서 만들기')"); pg.wait_for_timeout(900)
    calls = pg.evaluate("window.__calls")
    check("다음 화 요청", calls[-1][0] == "gen" and calls[-1][1]["continueFrom"] == 1 and calls[-1][1]["seriesId"] == "drama_test")
    check("2화 표시", pg.locator("text=EP.2").count() >= 1)
    check("화면 오류 없음", not errs, "; ".join(errs[:2]))
    br.close()
srv.shutdown()
print("결과:", "모두 통과" if not fails else f"실패 {fails}")
