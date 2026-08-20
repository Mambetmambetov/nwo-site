/* Закрытая страница со сводкой. Пароль лежит в секрете Pages (PANEL_PASS),
 * в репозиторий не попадает. Basic Auth выбран сознательно: это внутренняя
 * страница на троих, форма логина и сессии тут были бы лишней машинерией. */
const esc = (s) => String(s == null ? "" : s)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function guard(request, env) {
  const h = request.headers.get("authorization") || "";
  if (!env.PANEL_PASS) return false;
  if (!h.startsWith("Basic ")) return false;
  try { return atob(h.slice(6)).split(":")[1] === env.PANEL_PASS; } catch (e) { return false; }
}

const NAMES = { adi: "Ади", anuar: "Ануар", rauan: "Рауан" };
const dt = (ms) => {
  const d = new Date(ms + 5 * 3600e3);            // Алматы, UTC+5
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getUTCDate())}.${p(d.getUTCMonth() + 1)} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
};

export async function onRequestGet({ request, env }) {
  if (!guard(request, env))
    return new Response("Нужен пароль", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="NWO panel"', "content-type": "text/plain; charset=utf-8" },
    });

  const sum = await env.DB.prepare(
    `SELECT COUNT(*) total, COALESCE(SUM(started),0) started,
            COALESCE(SUM(completed),0) completed, COALESCE(SUM(clicked),0) clicked FROM visits`
  ).first();
  const byOwner = (await env.DB.prepare(
    `SELECT owner, COUNT(*) n, COALESCE(SUM(clicked),0) c FROM visits
     WHERE owner IS NOT NULL GROUP BY owner ORDER BY n DESC`
  ).all()).results || [];
  const rows = (await env.DB.prepare(
    `SELECT * FROM visits ORDER BY first_ts DESC LIMIT 100`
  ).all()).results || [];

  const pct = (a, b) => (b ? Math.round((a / b) * 100) + "%" : "—");
  const step = (label, val, base) =>
    `<div class="s"><b>${val}</b><span>${esc(label)}</span><i>${pct(val, base)}</i></div>`;

  const html = `<!doctype html><html lang="ru"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Разбор · сводка</title><style>
*{box-sizing:border-box;margin:0;padding:0}
body{font:15px/1.5 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;
     font-variant-numeric:tabular-nums;background:#EFEFED;color:#1A1A18;padding:28px 20px 60px}
.w{max-width:1180px;margin:0 auto}
h1{font-size:26px;letter-spacing:-.03em;margin-bottom:4px}
.sub{color:#6E6E68;font-size:14px;margin-bottom:26px}
.funnel{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px}
.s{flex:1 1 190px;background:#fff;border:1px solid #E4E4E0;border-radius:3px;padding:16px 18px}
.s b{display:block;font-size:30px;letter-spacing:-.03em;line-height:1.1}
.s span{display:block;color:#6E6E68;font-size:13px;margin-top:3px}
.s i{display:block;font-style:normal;color:#25D366;font-weight:800;font-size:13px;margin-top:6px}
h2{font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#6E6E68;margin:28px 0 10px}
table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #E4E4E0;font-size:13px}
th,td{text-align:left;padding:8px 10px;border-bottom:1px solid #EFEFED;vertical-align:top;
      white-space:nowrap;max-width:230px;overflow:hidden;text-overflow:ellipsis}
th{font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#6E6E68;background:#F7F7F5}
tr:last-child td{border-bottom:none}
.yes{color:#25D366;font-weight:800}.no{color:#C6C6C0}
.wrap{overflow-x:auto;border-radius:3px}
a.dl{display:inline-block;background:#1A1A18;color:#fff;text-decoration:none;padding:11px 18px;
     border-radius:3px;font-weight:700;font-size:14px;margin-top:6px}
.empty{background:#fff;border:1px solid #E4E4E0;padding:26px;color:#6E6E68;border-radius:3px}
</style></head><body><div class="w">
<h1>Разбор компании · сводка</h1>
<div class="sub">Время алматинское. Обновляется при перезагрузке страницы.</div>

<h2>Воронка</h2>
<div class="funnel">
  ${step("открыли страницу", sum.total, sum.total)}
  ${step("начали разбор", sum.started, sum.total)}
  ${step("дошли до разбора", sum.completed, sum.total)}
  ${step("нажали WhatsApp", sum.clicked, sum.total)}
</div>

<h2>Кому ушли лиды</h2>
${byOwner.length ? `<div class="wrap"><table><tr><th>Фаундер</th><th>Разборов</th><th>Нажали WhatsApp</th></tr>
${byOwner.map((o) => `<tr><td>${esc(NAMES[o.owner] || o.owner)}</td><td>${o.n}</td><td>${o.c}</td></tr>`).join("")}
</table></div>` : `<div class="empty">Пока никто не дошёл до разбора.</div>`}

<h2>Последние ответы</h2>
${rows.length ? `<div class="wrap"><table>
<tr><th>Когда</th><th>Кому</th><th>Отрасль</th><th>Роль</th><th>Людей</th><th>Оборот</th>
<th>Болит</th><th>Без владельца</th><th>Тратили</th><th>Бюджет</th><th>Вердикт</th>
<th>WA</th><th>Креатив</th><th>Устр.</th></tr>
${rows.map((r) => `<tr>
<td>${dt(r.first_ts)}</td><td>${esc(NAMES[r.owner] || r.owner || "—")}</td>
<td title="${esc(r.branch)}">${esc(r.branch) || "—"}</td><td>${esc(r.role) || "—"}</td>
<td>${esc(r.size) || "—"}</td><td>${esc(r.turnover) || "—"}</td>
<td title="${esc(r.pains)}">${esc(r.pains) || "—"}</td>
<td title="${esc(r.without_you)}">${esc(r.without_you) || "—"}</td>
<td title="${esc(r.spent)}">${esc(r.spent) || "—"}</td><td>${esc(r.budget) || "—"}</td>
<td>${esc(r.verdict) || "—"}</td>
<td class="${r.clicked ? "yes" : "no"}">${r.clicked ? "да" : "нет"}</td>
<td>${esc(r.utm_content) || "—"}</td><td>${esc(r.device)}</td></tr>`).join("")}
</table></div>` : `<div class="empty">Ответов пока нет. Как только кто-то пройдёт квиз, строки появятся здесь.</div>`}

<h2>Выгрузка</h2>
<a class="dl" href="/api/export">Скачать всё в Excel (CSV)</a>
</div></body></html>`;

  return new Response(html, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}
