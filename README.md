# Сайт-КП NWO

Одностраничный сайт-коммерческое предложение компании NWO. Живая версия: https://bright-aurora-766.higgsfield.app

## Быстрый старт

```bash
git clone <URL этого репо> nwo-site
cd nwo-site
claude          # Claude Code сам прочитает CLAUDE.md и поймёт правила
```

`site.html` — мастер-исходник, self-contained (шрифты, фото, видео вшиты). Открывается двойным кликом, работает офлайн.

## Как править

1. `claude` в папке репо → скажи, что поменять (текст, цены, кейсы, порядок секций).
2. Проверь глазами: открой `site.html` в Chrome и Safari, посмотри на 1440px и 390px.
3. `git commit -am "правка: что поменял"` → `git push`.
4. Ади ревьюит, собирает `build.py` и деплоит — живая ссылка обновляется у него.

Правила и инварианты (Safari, отсутствие горизонтального скролла, квиз, какие факты нельзя выдумывать) — в [CLAUDE.md](CLAUDE.md). Читать до первой правки.

## Сборка веб-версии (делает Ади)

```bash
python3 build.py site.html dist --no-intro
```

Кладёт `dist/index.html` + `dist/assets/*` (видео, музыка, фото вынесены и грузятся лениво).

## Публикация квиза

Квиз — единственное, что уходит на публичный домен, поэтому он лежит отдельно:

```
public/index.html   ← квиз, self-contained, без сборки
```

Каталог `public/` и есть то, что публикуется. `site.html` (КП) в него не попадает
намеренно: на рекламный домен КП выкладывать не нужно.

**Хостинг: Cloudflare Pages** (бесплатно, без лимита трафика, коммерческое
использование разрешено — в отличие от Vercel Hobby и GitHub Pages).

Настройки проекта в Cloudflare Pages:

| Поле | Значение |
|---|---|
| Framework preset | None |
| Build command | *(пусто)* |
| Build output directory | `public` |
| Production branch | `main` |

**Домен:** `razbor.nwo-ai.com` — поддомен. Корень `nwo-ai.com` и запись MX
(почта Google Workspace) не трогаются: там живёт основной сайт на Squarespace
и рабочая почта. Подключение — одна запись CNAME в DNS Squarespace.

Деплой **ручной**: у проекта `nwo-razbor` нет Git-интеграции (проверено 27.08.2026:
`wrangler pages project list` → Git Provider: No), push в `main` сайт не обновляет.
Команда: `npx wrangler pages deploy public --project-name nwo-razbor --branch main`.
Проект и KV/D1 живут в Cloudflare-аккаунте `rauan@nwo-ai.com` — его нужно перенести на Ади.
