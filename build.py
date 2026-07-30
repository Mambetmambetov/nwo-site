#!/usr/bin/env python3
"""Веб-сборка сайта-КП NWO из self-contained HTML.

Локальный файл остаётся «всё-в-одном» (для отправки вложением).
Для хостинга тяжёлые data-URI выносятся в отдельные файлы:
  видео кейса  -> assets/case-reel.mp4  (preload=none + play при скролле)
  музыка интро -> assets/intro-music.mp3
  фото команды -> assets/team-1..3.jpg  (loading=lazy)
Шрифты остаются инлайн — нужны первому кадру.

Запуск:  python3 wiki/scripts/2026-07-06-nwo-site-webbuild.py <src.html> <outdir> [--no-intro]
Выход:   <outdir>/index.html + <outdir>/assets/*

--no-intro (решение Ади 23.07: интро отбивает желание у холодных клиентов):
  гейт «жми — интро со звуком» не взводится (сайт открывается сразу с hero),
  кнопка «Прыгай в кроличью нору» убрана (реплей титров с «ПРОШМАНДОВКИ»
  холодному B2B-клиенту не нужен), музыка не грузится (−470 КБ на мобиле).
  Исходный HTML не трогается — интро возвращается пересборкой без флага.
"""
import base64
import pathlib
import re
import sys


def main() -> None:
    src, outdir = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
    assets = outdir / "assets"
    assets.mkdir(parents=True, exist_ok=True)
    html = src.read_text(encoding="utf-8")

    def extract(pattern: str, filename: str) -> tuple[str, str]:
        m = re.search(pattern, html)
        assert m, f"не найден блок: {filename}"
        (assets / filename).write_bytes(base64.b64decode(m.group(1)))
        return m.group(0), f"assets/{filename}"

    # 1. Видео кейса: качается только при подходе к кейсу
    full, path = extract(r'data:video/mp4;base64,([A-Za-z0-9+/=]+)', "case-reel.mp4")
    html = html.replace(full, path)
    html = html.replace(
        f'<video src="{path}" autoplay muted loop playsinline',
        f'<video src="{path}" muted loop playsinline preload="none" data-lazyplay',
    )

    # 2. Музыка интро: параллельная догрузка, к тапу обычно готова
    full, path = extract(r'data:audio/mpeg;base64,([A-Za-z0-9+/=]+)', "intro-music.mp3")
    html = html.replace(f"'{full}'", f"'{path}'")

    # 3. Фото команды: лениво
    for i in range(1, 4):
        m = re.search(r'<img src="data:image/jpeg;base64,([A-Za-z0-9+/=]+)"', html)
        assert m, "фото не найдено"
        (assets / f"team-{i}.jpg").write_bytes(base64.b64decode(m.group(1)))
        html = html.replace(m.group(0), f'<img src="assets/team-{i}.jpg" loading="lazy"', 1)

    # 4. Ленивый запуск видео (autoplay заменён)
    lazyplay = (
        "<script>document.querySelectorAll('video[data-lazyplay]').forEach(function(v){"
        "new IntersectionObserver(function(es,io){es.forEach(function(e){"
        "if(e.isIntersecting){v.play().catch(function(){});io.disconnect();}});},"
        "{rootMargin:'300px'}).observe(v);});</script>"
    )
    html = html.replace("</body>", lazyplay + "\n</body>")

    # 5. --no-intro: гейт не взводится, кролик убран, музыка не качается
    if "--no-intro" in sys.argv[3:]:
        surgery = [
            ("if (!matchMedia('(prefers-reduced-motion: reduce)').matches) arm();",
             "/* no-intro build */"),
            ('<button class="rabbit" id="rabbit" type="button">'
             '<span class="hole"></span>Прыгай в кроличью нору</button>', ""),
            ("new Audio('assets/intro-music.mp3')", "new Audio()"),
        ]
        for old, new in surgery:
            assert old in html, f"no-intro: не найден блок: {old[:60]}"
            html = html.replace(old, new)
        (assets / "intro-music.mp3").unlink()
        print("no-intro: гейт отключён, кролик убран, музыка не грузится")

    (outdir / "index.html").write_text(html, encoding="utf-8")
    total = sum(f.stat().st_size for f in assets.iterdir())
    print(f"index.html: {len(html.encode('utf-8')):,} байт; assets: {total:,} байт")


if __name__ == "__main__":
    main()
