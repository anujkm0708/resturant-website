import { api, esc, main, $ } from "./app.js";
main.className = "admin";
function login() {
  main.innerHTML =
    '<h2>Restaurant admin</h2><form><label>Password<input type="password" required autocomplete="current-password"></label><button class="pill">Sign in</button><output></output></form>';
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api("login", { password: $("input").value });
      await load();
    } catch (err) {
      $("output").textContent = err.message;
    }
  };
}
const templates = {
  menu: {
    name: "",
    category: "",
    price: 0,
    description: "",
    image: "hero",
    vegetarian: false,
    available: true,
  },
  gallery: { name: "", image: "room" },
  slides: { title: "", accent: "", caption: "", image: "hero" },
  reviews: { name: "", quote: "" },
};
async function load() {
  let state;
  try {
    state = await api("admin");
  } catch {
    return login();
  }
  const { siteData: data, requests, traffic } = state;
  main.innerHTML = `<div class="between"><a href="/">← Website</a><button id="logout">Sign out</button></div><h2>Restaurant admin</h2>
 <div class="between tools"><div class="row"><input id="day" aria-label="Schedule date" type="date"><button id="today">Today</button><button class="pill" id="export">Export PDF ↓</button></div><button class="pill" id="notify"></button></div>
 <p>PDF includes all requests for the selected visit date, with confirmed guests first.</p><small id="sync">Live updates every 15 seconds · IST</small>
 <div id="alerts" role="log" aria-live="polite"></div><button hidden id="clear">Clear notifications</button>
 <div id="metrics"></div>
 <div class="schedule"><h3>Confirmed schedule</h3><p id="upcoming"></p><div id="timeline"></div></div>
 <p>Keep this dashboard open for incoming requests and reminders 15 minutes before and at booking time. All times are in India Standard Time.</p>
 <details open><summary>Bookings & events</summary><p>${state.mailProvider !== "Gmail" ? "Restart the server to switch to Gmail." : state.mailConfigured ? "Gmail SMTP · Confirming or declining a request emails the guest. Check Sent before retrying." : "Gmail is off. Set GMAIL_USER and GMAIL_APP_PASSWORD in .env and restart the server."}</p>
 <select id="filter" aria-label="Filter requests"><option value="">All requests</option><option value="received">Received on selected date</option><option value="scheduled">Requested for selected date</option><option value="Table">Table requests</option><option value="Event">Event enquiries</option><option>Pending</option><option>Confirmed</option><option>Declined</option><option>Cancelled</option></select><div id="inbox"></div></details>
 <p>${traffic.reduce((a, t) => a + t.views, 0)} page views over the last ${traffic.length} active days</p>
 <a href="/menu.svg" download>Download menu QR ↗</a><form id="editor"><h3>Website content</h3><p>Use international phone numbers and full HTTPS links. Leave optional contact fields empty to hide them. Upload photos before saving.</p><div id="groups"></div><div class="bar"><button class="pill">Save website</button><output></output></div></form>`;
  $("#logout").onclick = async () => {
    await api("logout", {});
    location.reload();
  };
  dashboard(state);
  let uploads = 0;
  for (const [key, rows] of Object.entries(data)) {
    const group = document.createElement("details");
    group.innerHTML =
      "<summary>" +
      {
        site: "Restaurant settings & offers",
        slides: "Homepage slides",
        menu: "Menu",
        reviews: "Reviews",
        gallery: "Gallery",
      }[key] +
      "</summary>";
    $("#groups").append(group);
    function add(row) {
      const field = document.createElement("fieldset");
      for (const [k, v] of Object.entries(row)) {
        const label = document.createElement("label");
        label.textContent = k[0].toUpperCase() + k.slice(1);
        const input = document.createElement(
          ["story", "description", "offer", "quote"].includes(k)
            ? "textarea"
            : "input",
        );
        if (k === "image") {
          const img = document.createElement("img");
          img.src = "/" + v + ".jpg";
          label.append(img);
          input.type = "file";
          input.accept = "image/*";
          input.onchange = async () => {
            if (!input.files.length) return;
            uploads++;
            try {
              const bitmap = await createImageBitmap(input.files[0]),
                scale = Math.min(
                  1,
                  1920 / Math.max(bitmap.width, bitmap.height),
                );
              const canvas = document.createElement("canvas");
              canvas.width = bitmap.width * scale;
              canvas.height = bitmap.height * scale;
              canvas
                .getContext("2d")
                .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
              const blob = await new Promise((resolve) =>
                canvas.toBlob(resolve, "image/jpeg", 0.87),
              );
              row.image = (await api("upload", blob)).id;
              img.src = "/" + row.image + ".jpg";
            } catch {
              alert("Upload failed. Choose a smaller image or sign in again.");
            } finally {
              uploads--;
            }
          };
        } else {
          if (typeof v === "boolean") {
            input.type = "checkbox";
            input.checked = v;
          } else {
            input.value = v;
            input.maxLength = 2000;
            input.required =
              key !== "site" ||
              ["name", "location", "hours", "story"].includes(k);
            if (typeof v === "number") {
              input.type = "number";
              input.min = 0;
              input.step = ".01";
            }
            if (["zomato", "swiggy", "instagram"].includes(k))
              input.type = "url";
          }
          input.oninput = () => {
            row[k] =
              typeof v === "boolean"
                ? input.checked
                : typeof v === "number"
                  ? Number(input.value)
                  : input.value;
          };
        }
        label.append(input);
        field.append(label);
      }
      if (key !== "site") {
        const remove = document.createElement("button");
        remove.type = "button";
        remove.textContent = "Remove";
        remove.onclick = () => {
          if (key === "slides" && rows.length === 1)
            return alert("Keep at least one slide.");
          rows.splice(rows.indexOf(row), 1);
          field.remove();
        };
        field.append(remove);
      }
      group.append(field);
    }
    if (key === "site") add(rows);
    else {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "+ Add new";
      button.onclick = () => {
        let item = { ...templates[key] };
        rows.push(item);
        add(item);
        group.lastChild.scrollIntoView();
      };
      group.append(button);
      rows.forEach(add);
    }
  }
  $("#editor").addEventListener(
    "invalid",
    (e) => (e.target.closest("details").open = true),
    true,
  );
  $("#editor").oninput = () => ($("output").textContent = "Unsaved changes");
  $("#editor").onsubmit = async (e) => {
    e.preventDefault();
    if (uploads) return alert("Wait for image uploads to finish.");
    try {
      await api("save", { siteData: data, version: state.version });
      state.version++;
      $("output").textContent = "Changes saved.";
    } catch (err) {
      $("output").textContent = err.message;
    }
  };
}
load();
function dashboard(state) {
  let rows = state.requests,
    busy = false;
  const ist = (ms) => new Date(ms + 19800000).toISOString().slice(0, 10);
  const stamp = (r) => Date.parse(r.date + "T" + r.time + ":00+05:30");
  const format = (ms, day = false) =>
    new Date(ms).toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      ...(day ? { day: "numeric", month: "short", year: "numeric" } : {}),
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  const describe = (r) =>
    [
      r.table
        ? "Table " + r.table
        : r.type === "Table"
          ? "Table unassigned"
          : "Event",
      r.name,
      r.guests + " guests",
    ].join(" · ");
  const day = $("#day"),
    filter = $("#filter");
  day.value = ist(Date.now());
  $("#export").onclick = () =>
    exportReport(state.siteData.site.name, day.value, rows);
  const reminded = new Set();
  function notice(title, body, key) {
    const line = document.createElement("div");
    line.textContent = title + " — " + body;
    $("#alerts").prepend(line);
    $("#clear").hidden = false;
    if ("Notification" in globalThis && Notification.permission === "granted") {
      try {
        new Notification(title, { body, tag: key });
      } catch {}
    }
  }
  $("#clear").onclick = () => {
    $("#alerts").replaceChildren();
    $("#clear").hidden = true;
  };
  const enable = $("#notify");
  function permission() {
    const p = globalThis.Notification?.permission;
    enable.disabled = p !== "default";
    enable.textContent =
      p === "granted"
        ? "Desktop alerts enabled"
        : p === "denied"
          ? "Desktop alerts blocked"
          : p
            ? "Enable desktop alerts"
            : "In-page alerts only";
  }
  permission();
  enable.onclick = async () => {
    await Notification.requestPermission();
    permission();
  };
  function summary() {
    const now = Date.now();
    const received = rows.filter(
      (r) => ist(Date.parse(r.created.replace(" ", "T") + "Z")) === day.value,
    );
    const scheduled = rows
      .filter((r) => r.status === "Confirmed" && r.date === day.value)
      .sort((a, b) => stamp(a) - stamp(b));
    const pending = rows.filter((r) => r.status === "Pending").length;
    $("#metrics").innerHTML = [
      [
        "Table requests received",
        received.filter((r) => r.type === "Table").length,
      ],
      [
        "Event enquiries received",
        received.filter((r) => r.type === "Event").length,
      ],
      [
        "Confirmed tables for date",
        scheduled.filter((r) => r.type === "Table").length,
      ],
      ["Pending across all dates", pending],
    ]
      .map(([k, v]) => `<div><strong>${v}</strong>${k}</div>`)
      .join("");
    $("#timeline").innerHTML =
      scheduled
        .map((r) => `<div><b>${format(stamp(r))}</b> ${esc(describe(r))}</div>`)
        .join("") || "<p>No confirmed bookings for this date.</p>";
    const next = rows
      .filter((r) => r.status === "Confirmed" && stamp(r) > now)
      .sort((a, b) => stamp(a) - stamp(b))[0];
    $("#upcoming").textContent = next
      ? "Next up · " + format(stamp(next), true) + " · " + describe(next)
      : "No upcoming confirmed bookings";
    for (const r of rows) {
      if (r.status !== "Confirmed") continue;
      const diff = stamp(r) - now;
      const phase = diff > 0 ? "Upcoming booking" : "Booking due";
      const key = [r.id, r.created, phase].join("/");
      if (diff <= 900000 && diff >= -60000 && !reminded.has(key)) {
        reminded.add(key);
        notice(phase + " · " + format(stamp(r)), describe(r), key);
      }
    }
  }
  function inbox() {
    const host = $("#inbox");
    host.replaceChildren();
    for (const r of rows) {
      const received = Date.parse(r.created.replace(" ", "T") + "Z");
      if (
        filter.value === "received"
          ? ist(received) !== day.value
          : filter.value === "scheduled"
            ? r.date !== day.value
            : filter.value && ![r.status, r.type].includes(filter.value)
      )
        continue;
      const div = document.createElement("div");
      div.className = "request";
      div.innerHTML = `<small>Booking #${r.id} · Received ${format(received, true)} IST</small><h3>${r.type === "Table" ? "Table request" : "Event enquiry"} · ${format(stamp(r), true)}</h3><p>${esc(r.name)} · ${r.guests} guests · <a href="tel:${esc(r.phone)}">${esc(r.phone)}</a> · ${esc(r.email || "No email on file")}</p><p>Email · ${esc(r.mail || "No decision sent")} ${esc(r.mailError?.startsWith("Resend") && state.mailProvider === "Gmail" ? "Previous provider failed. No Gmail attempt yet." : r.mailError || "")} ${state.mailProvider === "Gmail" && state.mailConfigured && ["Failed", "Not configured", "Sending"].includes(r.mail) ? '<button class="retry">Retry email</button>' : ""}</p><p>${esc(r.notes)}</p><div class="row">${!r.email && state.mailConfigured !== undefined ? '<label>Guest email<input type="email" data-saved="" maxlength="254" placeholder="Add missing address"></label>' : ""}<label>Table number<input maxlength="32" placeholder="Unassigned" value="${esc(r.table || "")}"></label><label>Status<select><option>Pending</option><option>Confirmed</option><option>Declined</option></select></label><button class="pill">Save booking</button><button>Delete</button></div>`;
      const select = div.querySelector("select"),
        input = div.querySelector("input:not([type=email])");
      if (r.status === "Cancelled") {
        div.querySelector(".row").innerHTML =
          "<b>Cancelled by guest</b><button>Delete</button>";
        div.querySelector(".retry")?.remove();
        div.querySelector(".row button").onclick = () => update("Delete");
        host.append(div);
        continue;
      }
      select.value = r.status;
      select.dataset.saved = r.status;
      input.dataset.saved = input.value;
      async function update(status, retry = false) {
        if (status === "Delete" && !confirm("Delete this request permanently?"))
          return;
        const table = retry ? r.table : input.value.trim();
        try {
          div.querySelectorAll("button").forEach((b) => (b.disabled = true));
          const address = div.querySelector("input[type=email]");
          const recipient = address?.value.trim();
          if (status !== "Delete" && recipient && !address.checkValidity())
            throw Error("Check the guest email address.");
          const { mail, email, mailError } = await api("status", {
            email: status !== "Delete" && recipient ? recipient : undefined,
            id: r.id,
            status,
            table,
            retry,
          });
          if (status === "Delete") rows = rows.filter((x) => x !== r);
          else Object.assign(r, { status, table, mail, email, mailError });
          summary();
          inbox();
          $("#sync").textContent = "Booking changes saved";
        } catch (err) {
          div.querySelectorAll("button").forEach((b) => (b.disabled = false));
          alert(err.message);
        }
      }
      const retry = div.querySelector(".retry");
      if (retry) retry.onclick = () => update(r.status, true);
      div.querySelector(".pill").onclick = () => update(select.value);
      div.querySelector(".row button:last-child").onclick = () =>
        update("Delete");
      host.append(div);
    }
    if (!host.children.length) host.textContent = "No matching requests.";
  }
  day.onchange = () => {
    if (!day.value) day.value = ist(Date.now());
    summary();
    inbox();
  };
  $("#today").onclick = () => {
    day.value = ist(Date.now());
    day.onchange();
  };
  filter.onchange = inbox;
  summary();
  inbox();
  const known = new Set(rows.map((r) => r.id + "/" + r.created));
  async function poll() {
    if (busy) return;
    busy = true;
    try {
      const result = await api("admin");

      for (const r of result.requests.slice().reverse()) {
        const key = r.id + "/" + r.created;
        if (
          r.status === "Cancelled" &&
          rows.some((old) => old.id === r.id && old.status === "Confirmed") &&
          !known.has(key + "/cancel")
        ) {
          notice(
            "Booking cancelled",
            format(stamp(r), true) + " · " + describe(r),
            key + "/cancel",
          );
          known.add(key + "/cancel");
        }
        if (!known.has(key))
          notice(
            r.type === "Table" ? "New table request" : "New event enquiry",
            format(stamp(r), true) + " · " + r.guests + " guests",
            key,
          );
        known.add(key);
      }
      if (JSON.stringify(rows) !== JSON.stringify(result.requests)) {
        const dirty = [
          ...document.querySelectorAll(".request input,.request select"),
        ].some((el) => el.value !== el.dataset.saved);
        if (!dirty) {
          rows = result.requests;
          inbox();
        } else {
          summary();
          $("#sync").textContent =
            "New activity. Save your booking edits to refresh.";
          return;
        }
      }
      summary();
      $("#sync").textContent = "Updated " + format(Date.now()) + " IST";
    } catch (err) {
      if (err.message.includes("sign in")) {
        clearInterval(timer);
        location.reload();
      } else $("#sync").textContent = "Connection lost. Retrying…";
    } finally {
      busy = false;
    }
  }
  const timer = setInterval(poll, 15000);
  timer.unref?.();
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) poll();
  });
}

// Embed one high-resolution JPEG per A4 sheet so guest names use the browser's local fonts.
export function pdf(pages) {
  const chunks = [],
    offsets = [0];
  let size = 0;
  function write(value) {
    const bytes =
      typeof value === "string" ? new TextEncoder().encode(value) : value;
    chunks.push(bytes);
    size += bytes.length;
  }
  function obj(content) {
    offsets.push(size);
    write(offsets.length - 1 + " 0 obj\n" + content + "\nendobj\n");
  }
  write("%PDF-1.4\n");
  obj("<< /Type /Catalog /Pages 2 0 R >>");
  obj(
    "<< /Type /Pages /Count " +
      pages.length +
      " /Kids [" +
      pages.map((_, i) => 3 + i * 3 + " 0 R").join(" ") +
      "] >>",
  );
  pages.forEach((bytes, i) => {
    const id = 3 + i * 3;
    obj(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Photo ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`,
    );
    const drawing = "q 595 0 0 842 0 0 cm /Photo Do Q";
    obj(`<< /Length ${drawing.length} >>\nstream\n${drawing}\nendstream`);
    offsets.push(size);
    write(
      `${id + 2} 0 obj\n<< /Type /XObject /Subtype /Image /Width 1190 /Height 1684 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`,
    );
    write(bytes);
    write("\nendstream\nendobj\n");
  });
  const start = size;
  write("xref\n0 " + offsets.length + "\n0000000000 65535 f \n");
  for (const pos of offsets.slice(1))
    write(String(pos).padStart(10, "0") + " 00000 n \n");
  write(
    `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`,
  );
  return new Blob(chunks, { type: "application/pdf" });
}
export function exportReport(name, day, rows) {
  const list = rows
    .filter((r) => r.date === day)
    .sort(
      (a, b) =>
        Number(b.status === "Confirmed") - Number(a.status === "Confirmed") ||
        a.time.localeCompare(b.time),
    );
  const pages = [],
    count = Math.max(1, Math.ceil(list.length / 11));
  const canvas = document.createElement("canvas");
  canvas.width = 1190;
  canvas.height = 1684;
  const c = canvas.getContext("2d");
  function line(text, x, y, width, font = "24px Arial", color = "#19392e") {
    c.font = font;
    c.fillStyle = color;
    c.fillText(text, x, y, width);
  }
  const confirmed = list.filter((r) => r.status === "Confirmed");
  for (let i = 0; i < count; i++) {
    c.fillStyle = "#fff";
    c.fillRect(0, 0, 1190, 1684);
    line(name + "   /   Guest list", 64, 92, 1050, "bold 46px Georgia");
    line(
      day +
        "  ·  IST     /     " +
        confirmed.length +
        " confirmed bookings     /     " +
        confirmed.reduce((n, r) => n + r.guests, 0) +
        " confirmed guests",
      64,
      152,
      1050,
      "28px Arial",
    );
    if (!list.length) line("No requests for this date.", 64, 255, 1050);
    list.slice(i * 11, i * 11 + 11).forEach((r, j) => {
      const y = 198 + j * 124;
      c.fillStyle = j % 2 ? "#faf6ed" : "#edf3ef";
      c.fillRect(60, y, 1070, 120);
      line(r.time, 80, y + 43, 125, "bold 30px Arial");
      line(r.name, 218, y + 43, 470, "bold 28px Arial");
      line(
        r.status,
        900,
        y + 43,
        210,
        "bold 24px Arial",
        r.status === "Confirmed" ? "#12623c" : "#8b482c",
      );
      line(r.guests + " guests", 700, y + 43, 180);
      line(r.table ? "Table " + r.table : r.type, 80, y + 90, 220);
      line(r.phone, 315, y + 90, 240);
      line(r.email || "No email", 565, y + 90, 545);
    });
    line("Private   /   Staff only", 64, 1620, 750);
    line(i + 1 + " / " + count, 1010, 1620, 110);
    pages.push(
      Uint8Array.from(
        atob(canvas.toDataURL("image/jpeg", 0.93).split(",")[1]),
        (v) => v.charCodeAt(0),
      ),
    );
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(pdf(pages));
  a.download = "guest-list-" + day + ".pdf";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
