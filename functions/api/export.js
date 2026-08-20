/* Выгрузка всех ответов в CSV. Разделитель — точка с запятой, кодировка с BOM:
 * без этих двух вещей Excel на Windows открывает русский текст кракозябрами
 * и валит все колонки в одну. */
function guard(request, env) {
  const h = request.headers.get("authorization") || "";
  if (!env.PANEL_PASS) return false;
  if (!h.startsWith("Basic ")) return false;
  try { return atob(h.slice(6)).split(":")[1] === env.PANEL_PASS; } catch (e) { return false; }
}
const COLS = ["first_ts","owner","started","max_step","completed","clicked","branch","role","size",
  "turnover","pains","without_you","spent","budget","segment","verdict",
  "utm_source","utm_medium","utm_campaign","utm_content","device","country","sid"];
const HEAD = ["Когда","Кому ушёл","Начал","Дошёл до вопроса","Завершил","Нажал WhatsApp","Отрасль",
  "Роль","Людей","Оборот","Болит","Без владельца","Тратили на","Бюджет","Сегмент","Вердикт",
  "utm_source","utm_medium","utm_campaign","Креатив","Устройство","Страна","id визита"];
const NAMES = { adi: "Ади", anuar: "Ануар", rauan: "Рауан" };

export async function onRequestGet({ request, env }) {
  if (!guard(request, env))
    return new Response("Нужен пароль", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="NWO panel"', "content-type": "text/plain; charset=utf-8" },
    });

  const rows = (await env.DB.prepare(`SELECT * FROM visits ORDER BY first_ts DESC`).all()).results || [];
  const cell = (v) => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
  const dt = (ms) => {
    const d = new Date(ms + 5 * 3600e3), p = (n) => String(n).padStart(2, "0");
    return `${p(d.getUTCDate())}.${p(d.getUTCMonth() + 1)}.${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
  };
  const lines = [HEAD.map(cell).join(";")];
  for (const r of rows) {
    lines.push(COLS.map((c) => {
      if (c === "first_ts") return cell(dt(r.first_ts));
      if (c === "owner") return cell(NAMES[r.owner] || r.owner || "");
      if (["started","completed","clicked"].includes(c)) return cell(r[c] ? "да" : "нет");
      return cell(r[c]);
    }).join(";"));
  }
  return new Response("﻿" + lines.join("\r\n"), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="nwo-razbor.csv"`,
      "cache-control": "no-store",
    },
  });
}
