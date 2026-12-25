import { configured, notifyGuest } from "./mail.js";
import http from "node:http";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import seed from "./seed.js";
import QR from "./qr.js";
process.chdir(import.meta.dirname);
if (process.env.NODE_ENV !== "test" && fs.existsSync(".env"))
  process.loadEnvFile(".env");
const validEmail = (value) =>
  typeof value === "string" &&
  value.length <= 254 &&
  /^[a-zA-Z0-9_+.'%-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/.test(value);
const sending = new Set();

const dir = process.env.DATA_DIR || "data",
  prod = process.env.NODE_ENV === "production";
fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
const token = () => randomBytes(24).toString("hex");
if (
  prod &&
  (!process.env.ORIGIN?.startsWith("https://") || !process.env.ADMIN_PASSWORD)
)
  throw Error("Configure HTTPS ORIGIN and ADMIN_PASSWORD");
if (!process.env.ADMIN_PASSWORD && !fs.existsSync(dir + "/password"))
  fs.writeFileSync(dir + "/password", token(), { mode: 0o600 });
const password =
  process.env.ADMIN_PASSWORD ||
  fs.readFileSync(dir + "/password", "utf8").trim();
if (password.length < 14) throw Error("Use 14+ characters");
const db = new DatabaseSync(dir + "/restaurant.db");
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS content(id INTEGER PRIMARY KEY,body TEXT,version INTEGER);
CREATE TABLE IF NOT EXISTS requests(id INTEGER PRIMARY KEY,body TEXT,status TEXT DEFAULT 'Pending',created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS traffic(day TEXT PRIMARY KEY,views INTEGER);`);
const sql = (s) => db.prepare(s);
sql("INSERT OR IGNORE INTO content VALUES(1,?,1)").run(JSON.stringify(seed));
const read = () => {
  let { body, version } = sql("SELECT * FROM content").get();
  return { siteData: JSON.parse(body), version };
};
const sessions = new Map(),
  limits = new Map();
setInterval(() => {
  limits.clear();
  for (let [id, t] of sessions) if (t < Date.now()) sessions.delete(id);
}, 600000).unref();
const check = (ok, status = 400) => {
  if (!ok) throw status;
};
const image = /^(hero|pizza|room|burrata|sweet|fish|rice|[a-f0-9]{48})$/;
function validate(data) {
  for (const k in seed) {
    const list = k === "site" ? [data[k]] : data[k],
      model = k === "site" ? seed.site : seed[k][0];
    check(
      Array.isArray(list) &&
        list.length <= 200 &&
        (k !== "slides" || list.length),
    );
    for (const row of list) {
      check(row && Object.keys(row).length === Object.keys(model).length);
      for (const [key, value] of Object.entries(model)) {
        const v = row[key];
        check(typeof v === typeof value);
        if (typeof v === "string")
          check(
            v.length <= 2000 &&
              ((k === "site" &&
                !["name", "location", "hours", "story"].includes(key)) ||
                v.trim()),
          );
        if (key === "image") check(image.test(v));
        if (key === "price") check(Number.isFinite(v) && v >= 0);
        if (["instagram", "zomato", "swiggy"].includes(key) && v)
          check(/^https:\/\/[^\s]+$/.test(v));
        if (["phone", "whatsapp"].includes(key) && v)
          check(/^\+?\d{8,15}$/.test(v));
      }
    }
  }
}
const server = http.createServer(async (req, res) => {
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; img-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  );
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");
  function send(data, type = "application/json") {
    res.setHeader("Content-Type", type);
    res.end(type === "application/json" ? JSON.stringify(data) : data);
  }
  try {
    const path = req.url.split("?")[0],
      origin = process.env.ORIGIN || "http://" + req.headers.host;
    const session = req.headers.cookie?.match(/(?:^|; )sid=(\w+)/)?.[1],
      admin = sessions.get(session) > Date.now();
    if (req.method === "GET") {
      if (path === "/api/site") return send(read());
      if (path === "/api/admin") {
        check(admin, 401);
        return send({
          ...read(),
          mailConfigured: configured(),
          mailProvider: "Gmail",
          requests: sql("SELECT * FROM requests ORDER BY id DESC")
            .all()
            .map((r) => ({
              ...r,
              ...JSON.parse(r.body),
              body: undefined,
              cancelToken: undefined,
              mailKey: undefined,
            })),
          traffic: sql(
            "SELECT * FROM traffic ORDER BY day DESC LIMIT 30",
          ).all(),
        });
      }
      if (path === "/menu.svg") {
        const q = QR.encodeText(origin + "/#menu", QR.Ecc.MEDIUM);
        let d = "";
        for (let y = 0; y < q.size; y++)
          for (let x = 0; x < q.size; x++)
            if (q.getModule(x, y)) d += "M" + x + " " + y + "h1v1h-1z";
        return send(
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 ${q.size + 8} ${q.size + 8}"><rect x="-4" y="-4" width="100%" height="100%" fill="white"/><path d="${d}"/></svg>`,
          "image/svg+xml",
        );
      }
      if (["/", "/admin"].includes(path))
        return send(
          fs
            .readFileSync("public/index.html", "utf8")
            .replaceAll("BRAND", () =>
              read().siteData.site.name.replace(/[<>&"]/g, ""),
            ),
          "text/html; charset=utf-8",
        );
      if (["/style.css", "/app.js", "/admin.js"].includes(path))
        return send(
          fs.readFileSync("public" + path),
          path.endsWith("css") ? "text/css" : "text/javascript",
        );
      const id = path.slice(1, -4);
      check(path.endsWith(".jpg") && image.test(id), 404);
      const file = (id.length === 48 ? dir : "public") + path;
      check(fs.existsSync(file), 404);
      res.setHeader("Cache-Control", "public,max-age=86400");
      return send(fs.readFileSync(file), "image/jpeg");
    }
    check(req.method === "POST" && req.headers.origin === origin, 403);
    const key = req.socket.remoteAddress + path;
    check(
      [
        "/api/login",
        "/api/cancel",
        "/api/request",
        "/api/view",
        "/api/save",
        "/api/upload",
        "/api/status",
        "/api/logout",
      ].includes(path),
      404,
    );
    if (!admin) {
      limits.set(key, (limits.get(key) || 0) + 1);
      check(limits.get(key) < (path === "/api/view" ? 500 : 20), 429);
    }
    let chunks = [],
      size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      check(size <= (admin ? 5000000 : 8000), 413);
      chunks.push(chunk);
    }
    const buf = Buffer.concat(chunks);
    if (path === "/api/upload") {
      check(admin, 401);
      check(buf.readUIntBE(0, 3) === 0xffd8ff);
      const id = token();
      fs.writeFileSync(dir + "/" + id + ".jpg", buf);
      return send({ id });
    }
    let b;
    try {
      b = JSON.parse(buf);
    } catch {
      throw 400;
    }
    check(b && typeof b === "object");
    if (path === "/api/cancel") {
      check(
        Number.isSafeInteger(b.id) &&
          typeof b.token === "string" &&
          /^[a-f0-9]{48}$/.test(b.token),
      );
      const result =
        sql(`UPDATE requests SET status='Cancelled',body=json_remove(body,'$.cancelToken')
        WHERE id=? AND status='Confirmed' AND json_extract(body,'$.cancelToken')=?
        AND datetime(json_extract(body,'$.date')||'T'||json_extract(body,'$.time')||':00+05:30')>datetime('now')`).run(
          b.id,
          b.token,
        );
      check(result.changes, 410);
      return send({ ok: true });
    }
    if (path === "/api/login") {
      const p = Buffer.from(String(b.password)),
        real = Buffer.from(password);
      check(p.length === real.length && timingSafeEqual(p, real), 401);
      const id = token();
      sessions.set(id, Date.now() + 28800000);
      res.setHeader(
        "Set-Cookie",
        "sid=" +
          id +
          "; HttpOnly; Path=/; SameSite=Strict" +
          (prod ? "; Secure" : ""),
      );
    } else if (path === "/api/view") {
      sql(
        "INSERT INTO traffic VALUES(date('now'),1) ON CONFLICT(day) DO UPDATE SET views=views+1",
      ).run();
    } else if (path === "/api/request") {
      check(
        ["Table", "Event"].includes(b.type) &&
          typeof b.name === "string" &&
          b.name.trim() &&
          b.name.length <= 90 &&
          validEmail(b.email) &&
          typeof b.phone === "string" &&
          /^\+?[0-9]{8,15}$/.test(b.phone) &&
          Number.isInteger(b.guests) &&
          b.guests >= 1 &&
          b.guests <= 500 &&
          typeof b.notes === "string" &&
          b.notes.length <= 600,
      );
      const dt = b.date + "T" + b.time;
      check(
        /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(dt) &&
          Date.parse(dt + "+05:30") > Date.now() &&
          new Date(dt + "Z").toISOString().startsWith(dt),
      );
      sql("INSERT INTO requests(body) VALUES(?)").run(
        JSON.stringify({
          type: b.type,
          name: b.name,
          phone: b.phone,
          email: b.email,
          date: b.date,
          time: b.time,
          guests: b.guests,
          notes: b.notes,
        }),
      );
    } else {
      check(admin, 401);
      if (path === "/api/save") {
        validate(b.siteData);
        check(
          sql(
            "UPDATE content SET body=?,version=version+1 WHERE version=?",
          ).run(JSON.stringify(b.siteData), b.version).changes,
          409,
        );
      } else if (path === "/api/status") {
        check(
          ["Confirmed", "Declined", "Pending", "Delete"].includes(b.status),
        );
        check(
          b.table === undefined ||
            (typeof b.table === "string" && b.table.length <= 32),
        );
        check(Number.isSafeInteger(b.id), 400);
        const saved = sql("SELECT body,status FROM requests WHERE id=?").get(
          b.id,
        );
        check(saved, 404);
        check(saved.status !== "Cancelled" || b.status === "Delete", 410);
        check(!sending.has(b.id), 423);
        const booking = JSON.parse(saved.body);
        booking.table = b.table?.trim() ?? booking.table ?? "";
        if (b.status === "Confirmed" && booking.table) {
          const conflict =
            sql(`SELECT 1 FROM requests a JOIN requests b ON a.id<>b.id
          WHERE a.id=? AND b.status='Confirmed'
          AND lower(json_extract(b.body,'$.table'))=lower(?)
          AND json_extract(a.body,'$.date')=json_extract(b.body,'$.date')
          AND json_extract(a.body,'$.time')=json_extract(b.body,'$.time')`).get(
              b.id,
              booking.table,
            );
          check(!conflict, 409);
        }
        if (b.status === "Delete") {
          sql("DELETE FROM requests WHERE id=?").run(b.id);
          return send({ ok: true });
        }
        const addingEmail = !booking.email && b.email !== undefined;
        if (addingEmail) {
          check(validEmail(b.email), 400);
          booking.email = b.email;
        } else if (b.email !== undefined) check(b.email === booking.email, 409);
        const changed = saved.status !== b.status;
        if (b.retry)
          check(
            !changed &&
              ["Not configured", "Failed", "Sending"].includes(booking.mail),
            400,
          );
        const shouldSend =
          b.status !== "Pending" && (changed || addingEmail || b.retry);
        if (changed || addingEmail) {
          delete booking.mail;
          delete booking.mailError;
          delete booking.mailKey;
          delete booking.cancelToken;
        }
        if (shouldSend) {
          booking.mail = booking.email ? "Sending" : "No email on file";
          booking.mailKey ??= token();
          if (b.status === "Confirmed") booking.cancelToken ??= token();
        }
        const persist = () =>
          sql("UPDATE requests SET status=?,body=? WHERE id=?").run(
            b.status,
            JSON.stringify(booking),
            b.id,
          );
        persist();
        if (shouldSend && booking.email) {
          sending.add(b.id);
          try {
            booking.mail = await notifyGuest(
              booking,
              b.status,
              read().siteData.site,
              booking.mailKey,
              b.id,
            );
            if (
              sql("SELECT status FROM requests WHERE id=?").get(b.id)
                ?.status === "Cancelled"
            )
              throw 410;
            persist();
          } finally {
            sending.delete(b.id);
          }
        }
        return send({
          ok: true,
          mail: booking.mail,
          mailError: booking.mailError,
          email: booking.email,
        });
      } else sessions.delete(session);
    }
    send({ ok: true });
  } catch (e) {
    res.statusCode = typeof e === "number" ? e : 500;
    if (res.statusCode === 500) console.error(e);
    send({ error: res.statusCode });
  }
});
export { server };
if (process.env.NODE_ENV !== "test")
  server.listen(process.env.PORT || 3210, process.env.HOST || "127.0.0.1", () =>
    console.log("Listening on", server.address()),
  );
