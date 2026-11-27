# -*- coding: utf-8 -*-
"""生成「玄衡界」App 图标：墨绿底 + 米色「衡」字。

用法：py tools/icon_gen.py
产出：icons/icon-192.png、icons/icon-512.png、icons/maskable-512.png

为什么用 PIL 现画而不是找素材：图标只有「一个字 + 一个底色」，
现画可以保证任意尺寸都清晰，也不用把二进制素材塞进仓库。
"""
import os

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, "icons")

墨绿 = (31, 78, 61)
米色 = (245, 241, 232)
深米 = (226, 214, 190)

FONTS = [
    r"C:\Windows\Fonts\msyhbd.ttc",
    r"C:\Windows\Fonts\msyh.ttc",
    r"C:\Windows\Fonts\simhei.ttf",
    r"C:\Windows\Fonts\simsun.ttc",
]


def load_font(size):
    for path in FONTS:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                continue
    return ImageFont.load_default()


def rounded(size, radius_ratio=0.22):
    """圆角矩形底：安卓自适应图标会被系统裁切，圆角不要太大。"""
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    r = int(size * radius_ratio)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=r, fill=墨绿 + (255,))
    return img, d


def draw_glyph(img, d, size, scale=0.56, dy=0.0):
    """把「衡」字居中画上去，并加一条淡淡的底线当「衡器」意象。"""
    font = load_font(int(size * scale))
    text = "衡"
    box = d.textbbox((0, 0), text, font=font)
    w, h = box[2] - box[0], box[3] - box[1]
    x = (size - w) / 2 - box[0]
    y = (size - h) / 2 - box[1] + size * dy
    d.text((x, y), text, font=font, fill=米色 + (255,))
    # 一道细横线：像秤杆（离字底留一点空，不要贴着笔画）
    lw = int(size * 0.30)
    ly = int(size * (0.875 if scale > 0.5 else 0.90))
    d.rounded_rectangle(
        [(size - lw) // 2, ly, (size + lw) // 2, ly + max(2, int(size * 0.012))],
        radius=2, fill=深米 + (200,)
    )
    return img


def main():
    os.makedirs(OUT, exist_ok=True)

    # 普通图标（任意背景上都好看）
    for size in (192, 512):
        img, d = rounded(size)
        draw_glyph(img, d, size, dy=-0.03)
        path = os.path.join(OUT, "icon-%d.png" % size)
        img.save(path)
        print("wrote", path, size)

    # maskable：四周留 20% 安全区，字更小、底铺满（不透明，不要圆角透明）
    size = 512
    img = Image.new("RGBA", (size, size), 墨绿 + (255,))
    d = ImageDraw.Draw(img)
    draw_glyph(img, d, size, scale=0.42, dy=-0.02)
    path = os.path.join(OUT, "maskable-512.png")
    img.save(path)
    print("wrote", path, size)


if __name__ == "__main__":
    main()
