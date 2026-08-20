/* Приём ответов квиза. Одна строка на человека, дописывается по мере прохождения.
 *
 * Почему upsert в одну строку, а не журнал событий: таблицу должны читать глазами
 * трое фаундеров, а не аналитик. Журнал пришлось бы собирать в строку запросом,
 * здесь же выгрузка в Excel — это дословно содержимое таблицы.
 *
 * Эндпоинт открытый: подписать его нечем, страница статическая и любой ключ в ней
 * был бы виден. Поэтому здесь только защита от мусора — белый список событий,
 * жёсткий формат sid и обрезка длин. Накрутить счётчик снаружи можно, но смысла
 * в этом нет: денег с этой таблицы никто не получает, а реальную воронку
 * перепроверяем пикселем.
 */
const KINDS = ["view", "start", "step", "complete", "click"];
const cut = (v, n) => (typeof v === "string" ? v.slice(0, n) : null);

export async function onRequestPost({ request, env }) {
  let b;
  try {
    b = await request.json();
  } catch (e) {
    return new Response("bad json", { status: 400 });
  }

  const sid = typeof b.sid === "string" && /^[a-z0-9]{8,40}$/.test(b.sid) ? b.sid : null;
  if (!sid || !KINDS.includes(b.kind)) return new Response("bad request", { status: 400 });

  const now = Date.now();
  const cf = request.cf || {};
  const ua = request.headers.get("user-agent") || "";
  const device = /Mobi|Android|iPhone|iPad/i.test(ua) ? "mobile" : "desktop";

  try {
    // Строка заводится на первом же событии, каким бы оно ни было: человек мог
    // прийти с восстановленным прогрессом, и события view для него уже не будет.
    await env.DB.prepare(
      `INSERT INTO visits (sid, first_ts, last_ts, utm_source, utm_medium, utm_campaign,
                           utm_content, device, country)
       VALUES (?,?,?,?,?,?,?,?,?)
       ON CONFLICT(sid) DO NOTHING`
    ).bind(sid, now, now, cut(b.utm_source, 80), cut(b.utm_medium, 80),
           cut(b.utm_campaign, 80), cut(b.utm_content, 80), device,
           cut(cf.country, 4)).run();

    if (b.kind === "start") {
      await env.DB.prepare(`UPDATE visits SET started=1, last_ts=? WHERE sid=?`)
        .bind(now, sid).run();
    } else if (b.kind === "step") {
      const n = Number.isInteger(b.step) ? Math.max(0, Math.min(8, b.step)) : 0;
      await env.DB.prepare(
        `UPDATE visits SET max_step=MAX(max_step,?), last_ts=? WHERE sid=?`
      ).bind(n, now, sid).run();
    } else if (b.kind === "complete") {
      await env.DB.prepare(
        `UPDATE visits SET completed=1, max_step=8, last_ts=?, owner=?, segment=?, verdict=?,
                branch=?, role=?, size=?, turnover=?, pains=?, without_you=?, spent=?, budget=?
         WHERE sid=?`
      ).bind(now, cut(b.owner, 16), cut(b.segment, 32), cut(b.verdict, 32),
             cut(b.branch, 120), cut(b.role, 60), cut(b.size, 60), cut(b.turnover, 60),
             cut(b.pains, 400), cut(b.without_you, 200), cut(b.spent, 300),
             cut(b.budget, 60), sid).run();
    } else if (b.kind === "click") {
      await env.DB.prepare(`UPDATE visits SET clicked=1, last_ts=?, owner=COALESCE(?,owner) WHERE sid=?`)
        .bind(now, cut(b.owner, 16), sid).run();
    }
  } catch (e) {
    // Сбор статистики не имеет права ломать квиз: молча проглатываем.
    return new Response("", { status: 204 });
  }
  return new Response("", { status: 204 });
}
