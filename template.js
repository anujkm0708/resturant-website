const escape = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export function emailTemplate(b, status, site, id, sender) {
  const approved = status === "Confirmed";
  const kind = b.type === "Event" ? "event booking" : "table reservation";
  const decision = approved ? "confirmed" : "not confirmed";
  const when =
    new Date(b.date + "T" + b.time + ":00+05:30").toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      dateStyle: "full",
      timeStyle: "short",
    }) + " IST";
  const ref = "#" + id;
  const intro =
    "Your " +
    kind +
    " at " +
    site.name +
    " for " +
    b.guests +
    " guest(s) on " +
    when +
    " is " +
    decision +
    ".";
  const details = [
    ["Booking ID", ref],
    ["Date & time", when],
    ["Guests", b.guests],
    ...(approved && b.table ? [["Table", b.table]] : []),
    ["Location", site.location],
  ];
  const maps =
    "https://www.google.com/maps/dir/?api=1&destination=" +
    encodeURIComponent(site.location);
  const base =
    process.env.ORIGIN || "http://127.0.0.1:" + (process.env.PORT || 3210);
  const cancel =
    approved && b.cancelToken
      ? base + "/#cancel/" + id + "/" + b.cancelToken
      : "";
  const reply =
    "mailto:" +
    sender +
    "?subject=" +
    encodeURIComponent("Cancel booking " + ref);
  const local = !process.env.ORIGIN;
  const footer =
    approved && local
      ? "This site is running locally. The booking link works on the restaurant computer only. Reply to this email to request cancellation."
      : approved
        ? "Need to change your plans? You can also reply to request cancellation."
        : "We couldn’t accommodate this request. Please reply to ask about another time.";
  const text = [
    "Hello " + b.name + ",",
    intro,
    ...details.map(([k, v]) => k + ": " + v),
    "Directions: " + maps,
    cancel && "Review cancellation: " + cancel,
    footer,
    site.phone,
    site.name,
  ]
    .filter(Boolean)
    .join("\n\n");
  const html = `<!doctype html><html><body style="margin:0;background:#f2ede3;color:#19392e;font:16px/1.6 Arial,sans-serif">
 <div style="max-width:580px;margin:24px auto;background:#fffdf7;border-radius:18px;overflow:hidden">
 <div style="background:#19392e;color:#fffaf0;text-align:center;padding:26px"><img width="54" height="34" alt="" src="cid:sunrise@tavola"><div style="font:34px Georgia,serif">${escape(site.name)}</div></div>
 <div style="padding:30px"><div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#885226">${kind} · ${ref}</div>
 <h1 style="font:34px Georgia,serif;margin:14px 0">${approved ? "Your " + kind + " is confirmed" : "Booking not confirmed"}</h1>
 <p>Hello ${escape(b.name)},</p><p>${approved ? "We look forward to welcoming you at " + escape(site.name) + "." : "Unfortunately, we can’t confirm your requested time."}</p>
 <table width="100%" cellpadding="10" style="border-collapse:collapse;background:#f5efdf;color:#19392e;font:15px/1.5 Arial,sans-serif">${details.map(([k, v]) => `<tr><th align="left" width="34%">${k}</th><td>${escape(v)}</td></tr>`).join("")}</table>
 <p style="margin:25px 0"><a style="display:inline-block;background:#19392e;color:#ffffff;text-decoration:none;border-radius:28px;padding:12px 22px" href="${escape(maps)}">Google Maps directions ↗</a></p>
 <p style="font-size:14px">${footer}</p>
 ${cancel ? `<a style="color:#8b3929" href="${escape(cancel)}">Review &amp; cancel booking</a> · <a style="color:#19392e" href="${escape(reply)}">Request by email</a>` : ""}
 ${site.phone ? `<p>${escape(site.phone)}</p>` : ""}</div></div></body></html>`;
  return {
    subject: site.name + " — " + kind + " " + decision + " · " + ref,
    text,
    html,
  };
}
