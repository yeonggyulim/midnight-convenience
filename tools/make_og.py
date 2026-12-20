#!/usr/bin/env python3
"""새벽 3시의 편의점 — OG 이미지(1200×630) 생성 스크립트.
실행: python3 tools/make_og.py  → public/og-image.png
"""
import os, random, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "og-image.png")
W, H = 1200, 630
FONT_KR = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf"
FONT_MONO = "/usr/share/fonts/pickle-hwp/NotoSansMonoCJKkr-Regular.ttf"


def F(path, size):
    return ImageFont.truetype(path, size)


def main():
    random.seed(20261221)
    img = Image.new("RGB", (W, H), "#05080d")
    px = img.load()
    # 배경 그라디언트
    for y in range(H):
        for x in range(0, W, 1):
            t = y / H
            r = int(5 + 10 * t)
            g = int(8 + 16 * t)
            b = int(13 + 24 * t)
            px[x, y] = (r, g, b)
    d = ImageDraw.Draw(img, "RGBA")
    # 왼쪽 청록 빛무리
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((-260, -220, 620, 420), fill=(40, 140, 120, 56))
    gd.ellipse((480, 100, 1350, 780), fill=(40, 110, 150, 46))
    glow = glow.filter(ImageFilter.GaussianBlur(120))
    img.paste(glow, (0, 0), glow)

    # ---- 오른쪽: 매장 일러스트 ----
    d = ImageDraw.Draw(img, "RGBA")
    # 별
    for _ in range(70):
        sx = random.randint(560, 1180); sy = random.randint(20, 250)
        a = random.randint(60, 160)
        d.point((sx, sy), fill=(210, 230, 255, a))
    # 가로등
    d.rectangle((1092, 150, 1098, 470), fill=(12, 18, 26, 255))
    d.rectangle((1050, 148, 1100, 154), fill=(12, 18, 26, 255))
    lg = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    lgd = ImageDraw.Draw(lg)
    lgd.ellipse((990, 70, 1130, 210), fill=(255, 210, 130, 110))
    lgd.polygon([(1058, 160), (960, 500), (1190, 500)], fill=(255, 210, 130, 36))
    lg = lg.filter(ImageFilter.GaussianBlur(26))
    img.paste(lg, (0, 0), lg)
    d = ImageDraw.Draw(img, "RGBA")
    d.rounded_rectangle((1048, 152, 1074, 162), 4, fill=(255, 226, 168, 255))

    # 건물
    d.rounded_rectangle((620, 196, 1130, 500), 6, fill=(18, 27, 37, 255))
    d.rounded_rectangle((632, 206, 1118, 234), 4, fill=(26, 37, 49, 255))
    # 간판
    d.rounded_rectangle((654, 212, 1096, 276), 8, fill=(8, 34, 47, 255), outline=(95, 220, 255, 150), width=2)
    # 간판 빛
    sg = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sgd = ImageDraw.Draw(sg)
    sgd.rounded_rectangle((664, 222, 1086, 266), 6, fill=(80, 210, 255, 60))
    sg = sg.filter(ImageFilter.GaussianBlur(14))
    img.paste(sg, (0, 0), sg)
    d = ImageDraw.Draw(img, "RGBA")
    f_sign = F(FONT_KR, 40)
    # 가짜 볼드: 여러 번 겹쳐 그리기
    for ox, oy in [(0, 0), (1, 0), (0, 1), (1, 1)]:
        d.text((turn_x := 875 + ox, 244 + oy), "24시 편의점", font=f_sign, fill=(191, 247, 255, 255), anchor="mm")
    # 어닝
    d.rectangle((650, 280, 1100, 292), fill=(28, 46, 62, 255))
    # 유리 전면 (내부 불빛)
    d.rectangle((654, 292, 1096, 492), fill=(168, 190, 204, 255))
    # 내부 진열대
    cols = ["#e86a6a", "#f0b24a", "#6fd3a0", "#6aa8e8", "#c792ea", "#e9dfc8", "#e88a4a", "#7dd3fc", "#f472b6", "#a3e635", "#93c5fd"]
    for i in range(4):
        x0 = 668 + i * 106
        if i == 1:
            continue  # 문 자리
        d.rectangle((x0, 348, x0 + 82, 492), fill=(86, 110, 130, 190))
        for r in range(3):
            for c in range(4):
                col = cols[(i * 7 + r * 5 + c * 3) % len(cols)]
                d.rounded_rectangle((x0 + 6 + c * 19, 360 + r * 42, x0 + 21 + c * 19, 360 + r * 42 + 24), 2,
                                    fill=tuple(int(col[j:j + 2], 16) for j in (1, 3, 5)) + (150,))
    # 문
    d.rectangle((778, 292, 880, 492), fill=(26, 40, 54, 210), outline=(16, 24, 34, 255), width=5)
    d.rectangle((788, 366, 793, 420), fill=(216, 228, 236, 255))
    d.rectangle((866, 366, 871, 420), fill=(216, 228, 236, 255))
    # 문 앞 검은 인영 (CCTV와 다른 모습)
    fig = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    fd = ImageDraw.Draw(fig)
    cx = 829
    fd.polygon([(cx - 22, 384), (cx + 22, 384), (cx + 34, 492), (cx, 470), (cx - 34, 492)], fill=(4, 7, 10, 255))
    fd.polygon([(cx - 20, 388), (cx - 44, 452), (cx - 34, 456), (cx - 10, 400)], fill=(4, 7, 10, 255))
    fd.polygon([(cx + 20, 388), (cx + 44, 452), (cx + 34, 456), (cx + 10, 400)], fill=(4, 7, 10, 255))
    fd.ellipse((cx - 16, 318, cx + 16, 358), fill=(4, 7, 10, 255))
    fd.ellipse((cx - 8, 332, cx - 3, 337), fill=(214, 226, 228, 220))
    fd.ellipse((cx + 3, 332, cx + 8, 337), fill=(214, 226, 228, 220))
    img.paste(fig, (0, 0), fig)
    d = ImageDraw.Draw(img, "RGBA")
    # 유리 반사
    d.polygon([(654, 292), (730, 292), (682, 492), (654, 492)], fill=(200, 232, 255, 22))
    # 포스터
    d.rounded_rectangle((676, 306, 720, 330), 4, fill=(255, 120, 130, 190))
    d.rounded_rectangle((1020, 306, 1080, 330), 4, fill=(95, 242, 200, 190))
    # 지면 (도로)
    d.rectangle((540, 500, 1200, 630), fill=(9, 14, 21, 255))
    d.line((540, 500, 1200, 500), fill=(140, 170, 200, 70), width=2)
    for i in range(3):
        d.line((640 + i * 190, 610, 690 + i * 190, 540), fill=(210, 220, 230, 55), width=4)
    d.ellipse((720, 560, 900, 586), fill=(90, 130, 160, 40))
    # CCTV 프레임 모서리
    d.line([(560, 40), (600, 40)], fill=(95, 242, 200, 190), width=4)
    d.line([(560, 40), (560, 80)], fill=(95, 242, 200, 190), width=4)
    d.line([(1180, 40), (1140, 40)], fill=(95, 242, 200, 190), width=4)
    d.line([(1180, 40), (1180, 80)], fill=(95, 242, 200, 190), width=4)
    d.line([(560, 600), (600, 600)], fill=(95, 242, 200, 150), width=4)
    d.line([(560, 600), (560, 560)], fill=(95, 242, 200, 150), width=4)
    # REC 표시
    f_mono = F(FONT_MONO, 18)
    d.ellipse((580, 56, 592, 68), fill=(255, 77, 92, 255))
    d.text((602, 62), "REC 03:00:00", font=f_mono, fill=(255, 200, 204, 220), anchor="lm")

    # ---- 왼쪽: 텍스트 ----
    f_eye = F(FONT_MONO, 17)
    d.text((62, 78), "MIDNIGHT CONVENIENCE  ·  SURVIVAL HORROR", font=f_eye, fill=(95, 242, 200, 235))

    f_mid = F(FONT_KR, 54)
    d.text((60, 108), "새벽 3시의", font=f_mid, fill=(212, 233, 255, 255))

    # 큰 제목 "편의점" — 민트 그라디언트
    f_big = F(FONT_KR, 165)
    title_w = int(d.textlength("편의점", font=f_big))
    mask = Image.new("L", (title_w + 30, 210), 0)
    md = ImageDraw.Draw(mask)
    for ox, oy in [(0, 0), (3, 0), (0, 3), (3, 3), (1, 1), (2, 2)]:
        md.text((14 + ox, 2 + oy), "편의점", font=f_big, fill=255)
    grad = Image.new("RGB", mask.size, "#5ff2c8")
    gp = grad.load()
    for y in range(mask.size[1]):
        for x in range(mask.size[0]):
            t = y / mask.size[1]
            r = int(255 - 170 * t); g = int(255 - 13 * t); b = int(246 - 70 * t)
            gp[x, y] = (r, g, b)
    glow2 = Image.new("RGBA", mask.size, (95, 242, 200, 0))
    glow2.putalpha(mask.point(lambda v: int(v * 0.55)))
    glow2 = glow2.filter(ImageFilter.GaussianBlur(18))
    img.paste(glow2, (46, 150), glow2)
    img.paste(grad, (46, 150), mask)
    d = ImageDraw.Draw(img, "RGBA")

    f_tag = F(FONT_KR, 23)
    d.text((62, 422), "자정부터 06:00까지 — 혼자 버텨야 하는 여섯 시간.", font=f_tag, fill=(255, 224, 168, 255))

    # 태그 pill 3개
    tags = ["CCTV 4채널 관찰", "이상 현상 도감 14종", "멀티 엔딩 3종"]
    f_pill = F(FONT_KR, 19)
    x = 62
    for tg in tags:
        wd = int(d.textlength(tg, font=f_pill)) + 34
        d.rounded_rectangle((x, 478, x + wd, 518), 20, fill=(12, 22, 34, 235), outline=(130, 180, 220, 120), width=2)
        d.text((x + wd // 2, 498), tg, font=f_pill, fill=(207, 230, 245, 255), anchor="mm")
        x += wd + 10

    f_url = F(FONT_MONO, 16)
    d.text((62, 574), "무료 HTML5 웹게임 · 설치 없이 브라우저에서 바로 플레이", font=f_url, fill=(143, 168, 192, 255))

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    img.save(OUT, "PNG", optimize=True)
    print("wrote", OUT, img.size, os.path.getsize(OUT) // 1024, "KB")


if __name__ == "__main__":
    main()
