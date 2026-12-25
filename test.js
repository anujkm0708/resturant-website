import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import { Readable } from "node:stream";
process.env.NODE_ENV = "test";
process.env.DATA_DIR = fs.mkdtempSync(os.tmpdir() + "/tavola-");
process.env.ADMIN_PASSWORD = "test-password-for-suite";
process.env.ORIGIN = "http://localhost";
const { server } = await import("./server.js");
const handle = server.listeners("request")[0];
let cookie = "";
async function call(url, data, status = 200) {
  const req = Readable.from(data ? [Buffer.from(JSON.stringify(data))] : []);
  Object.assign(req, {
    method: data ? "POST" : "GET",
    url,
    headers: { cookie, origin: process.env.ORIGIN },
    socket: { remoteAddress: "test" },
  });
  let body;
  const res = {
    statusCode: 200,
    setHeader(k, v) {
      if (k === "Set-Cookie") cookie = v.split(";")[0];
    },
    end(v) {
      body = v;
    },
  };
  await handle(req, res);
  assert.equal(res.statusCode, status, url);
  return url.startsWith("/api/") ? JSON.parse(body) : body;
}
await call("/api/admin", null, 401);
await call("/api/login", { password: "wrong" }, 401);
const booking = {
  type: "Table",
  date: "2099-01-01",
  time: "12:00",
  name: "Test",
  phone: "9999999999",
  email: "guest@example.com",
  guests: 3,
  notes: "",
};
await call("/api/request", { ...booking, guests: 0 }, 400);
await call("/api/request", { ...booking, email: "invalid" }, 400);
await call("/api/request", booking);
await call("/api/request", { ...booking, type: "Event" });
await call("/api/login", { password: process.env.ADMIN_PASSWORD });
await call("/api/view", {});
const admin = await call("/api/admin");
assert.equal(admin.requests.length, 2);
assert.equal(admin.traffic[0].views, 1);
delete process.env.GMAIL_APP_PASSWORD;
assert.equal(
  (await call("/api/status", { id: 1, status: "Confirmed" })).mail,
  "Not configured",
);
process.env.GMAIL_USER = "restaurant@example.com";
process.env.GMAIL_APP_PASSWORD = "abcd efgh ijkl mnop";
const calls = [];
const { default: nodemailer } = await import("nodemailer");
const createTransport = nodemailer.createTransport;
nodemailer.createTransport = (options) => {
  assert.equal(options.host, "smtp.gmail.com");
  assert.equal(options.secure, true);
  assert.equal(options.auth.pass, "abcdefghijklmnop");
  return {
    async sendMail(message) {
      calls.push(message);
      if (calls.length === 1)
        throw Object.assign(new Error("test"), { code: "EAUTH" });
      const rendered = await createTransport({
        streamTransport: true,
        buffer: true,
      }).sendMail(message);
      assert.match(rendered.message.toString(), /To: guest@example.com/);
      return { accepted: message.to };
    },
  };
};
const retry = { id: 1, status: "Confirmed", retry: true };
const failure = await call("/api/status", retry);
assert.equal(failure.mail, "Failed");
assert.match(failure.mailError, /Gmail rejected sign-in/);
assert.equal((await call("/api/status", retry)).mail, "Accepted by Gmail");
assert.match(calls[1].text, /is confirmed/);
assert.match(calls[1].text, /2099/);
assert.match(calls[1].html, /Google Maps directions/);
assert.match(calls[1].html, /cid:sunrise/);
assert.match(calls[1].html, /Booking ID/);
assert.ok(calls[1].attachments[0].content.length > 0);
assert.doesNotMatch(
  (await call("/api/admin")).requests.map((x) => JSON.stringify(x)).join(""),
  /cancelToken/,
);

assert.deepEqual(calls[1].to, [booking.email]);
await call("/api/status", retry, 400);

assert.equal((await call("/api/admin")).requests[1].status, "Confirmed");
await call("/api/status", { id: 1, status: "Confirmed", table: "A1" });
await call("/api/status", { id: 2, status: "Confirmed", table: "a1" }, 409);
assert.equal((await call("/api/admin")).requests[1].table, "A1");
assert.equal(calls.length, 2);
await call("/api/status", { id: 2, status: "Declined" });
assert.match(calls[2].text, /not confirmed/);
assert.doesNotMatch(calls[2].html, /#cancel/);

const { DatabaseSync } = await import("node:sqlite");
const legacy = new DatabaseSync(process.env.DATA_DIR + "/restaurant.db");
legacy
  .prepare("INSERT INTO requests(body,status) VALUES(?, 'Confirmed')")
  .run(JSON.stringify({ ...booking, email: undefined }));
legacy.close();
const repair = { id: 3, status: "Confirmed", email: booking.email };
await call("/api/status", { ...repair, email: "bad" }, 400);
assert.equal((await call("/api/status", repair)).mail, "Accepted by Gmail");
await call("/api/status", repair);
assert.equal(calls.length, 4);
const cancel = {
  id: 3,
  token: calls[3].text.match(/#cancel\/3\/([0-9a-f]+)/)[1],
};
const adminCookie = cookie;
cookie = "";
await call("/api/cancel", { ...cancel, token: "0".repeat(48) }, 410);
await call("/api/cancel", cancel);
await call("/api/cancel", cancel, 410);
cookie = adminCookie;
assert.equal((await call("/api/admin")).requests[0].status, "Cancelled");
await call("/api/status", { id: 3, status: "Confirmed" }, 410);
await call("/api/status", { id: 3, status: "Delete" });
await call("/api/save", admin);
await call("/api/save", admin, 409);
assert.match(await call("/menu.svg"), /<path/);
await call("/api/logout", {});
await call("/api/admin", null, 401);
console.log("API tests passed");
if (process.env.DOM) {
  const { JSDOM } = await import(process.env.DOM + "/lib/api.js");
  const { window: w } = new JSDOM(await call("/"), { url: process.env.ORIGIN });
  Object.assign(globalThis, {
    document: w.document,
    location: w.location,
    FormData: w.FormData,
    fetch: async (url, opts) => ({
      ok: true,
      json: () => call(url, opts?.body && JSON.parse(opts.body)),
    }),
  });
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  const tick = () => new Promise((r) => setTimeout(r, 60));
  const { $ } = await import("./public/app.js");
  await tick();
  console.log($("main").textContent.slice(0, 65));
  assert.equal($("#order").hash, "#delivery");
  assert.equal(document.querySelectorAll("#delivery a").length, 2);
  $("#ask").click();
  async function question(q) {
    $("#question").value = q;
    $("#sendChat").click();
    await tick();
    return $("#thread").lastChild.textContent;
  }
  assert.match(await question("veg under ₹500"), /Burrata/);
  assert.match(await question("piza"), /Margherita/);
  assert.match(await question("कब खुलते हैं"), /Noon/);
  assert.match(await question("veg 500 tak"), /Burrata/);
  assert.match(await question("spicy under 700"), /उपलब्ध/);
  await question("book a table for 4 tomorrow at 8pm");
  $("#thread").lastChild.querySelector("button").click();
  assert.equal($("form").elements.guests.value, "4");
  assert.equal($("form").elements.time.value, "20:00");
  $("#next").click();
  assert.equal($("#count").textContent, "02");
  $(".search input").value = "burrata";
  $(".search input").oninput();
  assert.equal(document.querySelectorAll(".dish").length, 1);
  $("[data-book]").click();
  for (let k of ["date", "time", "phone", "email", "name"])
    $("form").elements[k].value = booking[k];
  $("form button").click();
  await tick();
  assert.match($("form").textContent, /Request received/);
  await call("/api/login", { password: process.env.ADMIN_PASSWORD });
  let poll;
  const original = setInterval;
  globalThis.setInterval = (fn) => {
    poll = fn;
    return {};
  };
  const now = Date.now;
  const due = Date.parse("2099-01-01T12:00:00+05:30");
  Date.now = () => due - 900000;
  await call("/api/login", { password: process.env.ADMIN_PASSWORD });
  await import("./public/admin.js");
  await tick();
  assert.match($("#timeline").textContent, /A1/);
  assert.match($("#alerts").textContent, /Upcoming booking/);
  Date.now = () => due;
  await poll();
  assert.match($("#alerts").textContent, /Booking due/);
  Date.now = now;
  await call("/api/request", { ...booking, type: "Event" });
  await poll();
  await poll();
  assert.equal($("#alerts").children.length, 3);
  assert.match($("#alerts").textContent, /New event enquiry/);
  globalThis.setInterval = original;
  $("#editor .pill").click();
  await tick();
  assert.match($("output").textContent, /saved/);
  console.log("DOM tests passed");
}
fs.rmSync(process.env.DATA_DIR, { recursive: true });
