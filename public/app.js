export const $ = (s) => document.querySelector(s),
  main = $("main"),
  esc = (v) =>
    String(v)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
export async function api(path, data) {
  const r = await fetch(
    "/api/" + path,
    data === undefined
      ? {}
      : {
          method: "POST",
          body: data instanceof Blob ? data : JSON.stringify(data),
        },
  );
  if (!r.ok)
    throw Error(
      {
        410: "This booking has already been cancelled, the link expired or the reservation changed.",
        401: "Please sign in with your admin password.",
        409:
          path === "status"
            ? "This table is already reserved at that time. Choose another table."
            : "Content changed elsewhere. Reload before editing.",
        429: "Too many attempts. Try again in ten minutes.",
        423: "Email is being sent. Try again shortly.",
        400: "Check the fields, email, phone number and date. Use a future time (IST).",
      }[r.status] || "Request failed. Please try again.",
    );
  return r.json();
}
const icon = (path) =>
  `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
const arrow = icon('<path d="M3 12h18m-7-7 7 7-7 7"/>'),
  search = icon('<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>');
const dialog = $("dialog");
function open(html) {
  dialog.innerHTML =
    '<button class="close" aria-label="Close">×</button>' + html;
  $(".close").onclick = () => dialog.close();
  dialog.showModal();
}
function restaurant({ siteData: { site: s, slides, menu, gallery, reviews } }) {
  api("view", {}).catch(() => {});
  const links = ["Home", "Menu", "Our Story", "Gallery", "Events", "Contact"]
    .map(
      (v, i) =>
        `<a href="#${v.toLowerCase().replace(" ", "-")}" class="${i ? "" : "current"}">${v}</a>`,
    )
    .join("");
  const reserve =
    '<button class="pill gold" data-book="Table">Reserve a Table ' +
    icon(
      '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v5m10-5v5M3 11h18"/>',
    ) +
    "</button>";
  const external = (url, name) =>
    url
      ? `<a class="pill" target="_blank" rel="noopener" href="${esc(url)}">${name} ↗</a>`
      : "";
  const img = (d) =>
    `<img loading="lazy" src="/${d.image}.jpg" alt="${esc(d.name)}">`;
  main.innerHTML = `<header id="home"><div class="photos">${slides.map((d, i) => `<img class="${i ? "" : "active"}" src="/${d.image}.jpg" alt="${esc(d.caption)}">`).join("")}</div>
 <nav><a class="brand" href="#home"><svg viewBox="0 0 54 34" width="48" stroke="currentColor" fill="none" stroke-width="1.5"><path d="M1 29H53M9 33H45M14 26a13 13 0 0 1 26 0"/>${Array.from({ length: 13 }, (_, i) => `<path transform="rotate(${i * 15 - 90} 27 26)" d="M27 9V${i % 2 ? 4 : 1}"/>`).join("")}</svg>${esc(s.name)}</a><div class="links">${links}</div>${reserve}<button id="hamb" aria-label="Toggle navigation">☰</button></nav>
 <div class="lead"><div class="eyebrow">Restaurant & Bar</div><div id="headline"></div><div class="row"><a href="#menu" class="pill gold">Explore Menu ${arrow}</a><a href="#delivery" id="order" class="pill outline">${icon('<path d="M4 7h16l1 14H3L4 7Zm4 2V6a4 4 0 0 1 8 0v3"/>')} Order Online</a></div></div>
 <div class="controls"><button class="circle" id="prev" aria-label="Previous slide">${arrow}</button><button class="circle" id="next" aria-label="Next slide">${arrow}</button><span id="count"></span><progress max="${slides.length}"></progress> ${String(slides.length).padStart(2, "0")}<i id="caption"></i></div></header>
 <section id="menu"><div class="eyebrow">From the kitchen</div><div class="between"><h2>Our Menu</h2><label class="search">${search}<input type="search" placeholder="Search dishes…" aria-label="Search dishes"></label></div>
 <div class="filters"></div><div class="grid"></div></section>
 <section id="delivery">
 <div class="eyebrow">Delivery & takeaway</div><h2>Order online</h2>
 <p>Choose where to order. Prices and delivery times may vary by partner.</p>
 <div class="partners">
 ${[
   [
     "Zomato",
     s.zomato || "https://www.zomato.com/",
     s.zomato ? "Order on Zomato" : "Browse Zomato",
   ],
   [
     "Swiggy",
     s.swiggy || "https://www.swiggy.com/",
     s.swiggy ? "Order on Swiggy" : "Browse Swiggy",
   ],
   [
     "WhatsApp",
     s.whatsapp && "https://wa.me/" + s.whatsapp.replace("+", ""),
     "Message the restaurant",
   ],
   ["Call us", s.phone && "tel:" + s.phone, "Order by phone"],
 ]
   .map(([name, url, label]) =>
     url
       ? `<a href="${esc(url)}" target="_blank" rel="noopener"><strong>${name}</strong><span>${label} ↗</span></a>`
       : "",
   )
   .join("")}
 </div>
 ${!s.zomato || !s.swiggy ? "<p>Browse links open the platform homepage. Search for " + esc(s.name) + " in " + esc(s.location) + ".</p>" : ""}
 </section>
 <section class="split" id="our-story">${img({ image: gallery[0]?.image || "room", name: s.name })}<div><div class="eyebrow">Our story</div><h2>${esc(s.name)}</h2><p>${esc(s.story)}</p>${reserve}</div></section>
 ${s.offer ? `<aside><b>Special offer</b> ${esc(s.offer)}</aside>` : ""}
 ${gallery.length ? `<section id="gallery"><h2>Gallery</h2><div class="grid">${gallery.map((g, i) => `<button data-image="${i}">${img(g)}</button>`).join("")}</div></section>` : '<div id="gallery"></div>'}
 ${reviews.length ? `<article><div class="eyebrow">Guest reviews</div><blockquote></blockquote><button id="review">Next review ${arrow}</button></article>` : ""}
 <section id="events"><div class="eyebrow">Events & private dining</div><h2>Gather around our table</h2><p>Plan a birthday, anniversary or private dinner with us.</p><button class="pill" data-book="Event">Enquire about an event ${arrow}</button></section>
 <footer id="contact"><h2>Visit ${esc(s.name)}</h2><p>${esc(s.location)} · ${esc(s.hours)}</p><div class="row">${external("https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(s.location), "Google Maps")}${external(s.phone && "tel:" + s.phone, s.phone)}${external(s.whatsapp && "https://wa.me/" + s.whatsapp.replace("+", ""), "WhatsApp")}${external(s.instagram, "Instagram")}<a href="/menu.svg" download>Menu QR ↓</a></div></footer>`;
  $("#hamb").onclick = () => $(".links").classList.toggle("show");
  $(".links").onclick = () => $(".links").classList.remove("show");
  let index = 0;
  function slide(step) {
    index = (index + step + slides.length) % slides.length;
    const d = slides[index];
    document
      .querySelectorAll(".photos img")
      .forEach((el, i) => el.classList.toggle("active", index === i));
    $("#headline").innerHTML =
      `<h1>${esc(d.title)}<br><em>${esc(d.accent)}</em></h1>`;
    $("#count").textContent = String(index + 1).padStart(2, "0");
    $("progress").value = index + 1;
    $("#caption").textContent = d.caption;
  }
  slide(0);
  $("#prev").onclick = () => slide(-1);
  $("#next").onclick = () => slide(1);
  let x;
  $("header").ontouchstart = (e) => (x = e.touches[0].clientX);
  $("header").ontouchend = (e) => {
    let diff = x - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 70) slide(Math.sign(diff));
  };
  let category = "",
    veg = false;
  const cats = ["", ...new Set(menu.map((d) => d.category))];
  function render() {
    $(".filters").innerHTML =
      cats
        .map(
          (c, i) =>
            `<button aria-pressed="${category === c}" data-cat="${i}">${esc(c || "All")}</button>`,
        )
        .join("") +
      `<button aria-pressed="${veg}" id="veg">● Veg only</button>`;
    const q = $(".search input").value.trim().toLowerCase();
    $(".grid").innerHTML =
      menu
        .filter(
          (d) =>
            (!category || category === d.category) &&
            (!veg || d.vegetarian) &&
            [d.name, d.description, d.category]
              .join(" ")
              .toLowerCase()
              .includes(q),
        )
        .map(
          (d) =>
            `<div class="dish">${img(d)}<div class="between"><h3>${esc(d.name)}</h3><b>₹${d.price}</b></div><small>${d.vegetarian ? "Veg" : "Non-veg"}${d.available ? "" : " · Sold out"}</small><p>${esc(d.description)}</p></div>`,
        )
        .join("") ||
      '<p>No matching dishes. <button id="reset">Clear filters</button></p>';
    if ($("#reset"))
      $("#reset").onclick = () => {
        category = "";
        veg = false;
        $(".search input").value = "";
        render();
      };
  }
  $(".filters").onclick = (e) => {
    if (e.target.id === "veg") veg = !veg;
    else if (e.target.dataset.cat) category = cats[e.target.dataset.cat];
    else return;
    render();
  };
  $(".search input").oninput = render;
  render();
  if (reviews.length) {
    let r = 0;
    const review = () => {
      let d = reviews[r++ % reviews.length];
      $("blockquote").innerHTML =
        "“" + esc(d.quote) + "”<p>" + esc(d.name) + "</p>";
    };
    $("#review").onclick = review;
    review();
  }
  document
    .querySelectorAll("[data-image]")
    .forEach((b) => (b.onclick = () => open(img(gallery[b.dataset.image]))));
  document.querySelectorAll("[data-book]").forEach(
    (b) =>
      (b.onclick = () => {
        const type = b.dataset.book;
        open(
          `<h2>${type === "Table" ? "Reserve a table" : "Event enquiry"}</h2><p>${esc(s.hours)} · IST</p><form><label>Your name<input required maxlength="90" name="name"></label><label>Email<input required type="email" name="email" autocomplete="email" maxlength="254"></label><label>Phone<input required type="tel" pattern="[+]?[0-9]{8,15}" name="phone"></label><div class="row"><label>Date<input type="date" name="date" required></label><label>Time<input type="time" name="time" required></label><label>Guests<input name="guests" type="number" value="2" min="1" max="500" required></label></div><label>Special requests<textarea name="notes" maxlength="600"></textarea></label><p>We’ll use your email and phone for booking updates. Your request requires confirmation.</p><button class="pill">Send request</button><output></output></form>`,
        );
        $("form").onsubmit = async (e) => {
          e.preventDefault();
          const form = e.target,
            values = Object.fromEntries(new FormData(form));
          form.querySelector("button").disabled = true;
          try {
            await api("request", {
              ...values,
              type,
              guests: Number(values.guests),
            });
            form.innerHTML =
              "<h3>Request received</h3><p>We’ll contact you to confirm availability.</p>";
          } catch (err) {
            form.querySelector("output").textContent = err.message;
            form.querySelector("button").disabled = false;
          }
        };
      }),
  );
  assistant(s);
  const cancellation = location.hash.match(/^#cancel\/(\d+)\/([a-f0-9]{48})$/);
  if (cancellation) {
    const [, id, token] = cancellation;
    open(
      `<h2>Cancel booking #${id}?</h2><p>This releases your reservation at ${esc(s.name)}. You cannot undo this action.</p><div class="row"><button class="pill" id="keep">Keep booking</button><button id="release">Cancel booking</button></div><output></output>`,
    );
    $("#keep").onclick = () => dialog.close();
    dialog.onclose = () => {
      history.replaceState(null, "", location.pathname);
      dialog.onclose = null;
    };
    $("#release").onclick = async () => {
      $("#release").disabled = true;
      try {
        await api("cancel", { id: Number(id), token });
        dialog.innerHTML =
          '<h2>Booking cancelled</h2><p>Your reservation has been released.</p><button class="pill">Close</button>';
        dialog.querySelector("button").onclick = () => dialog.close();
      } catch (error) {
        dialog.querySelector("output").textContent = error.message;
        $("#release").disabled = false;
      }
    };
  }
  if (location.hash)
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
if (location.pathname === "/admin")
  import("./admin.js").catch(() => {
    main.textContent =
      "Admin tools failed to load. Restart the server and refresh this page.";
  });
else
  api("site")
    .then(restaurant)
    .catch((err) => (main.textContent = err.message));
function assistant(site) {
  const widget = document.createElement("div");
  widget.id = "concierge";
  widget.innerHTML = `<button id="ask" aria-label="Restaurant assistant" aria-expanded="false" aria-controls="conversation">${icon('<path d="M21 11a9 9 0 0 1-12 8l-6 2 2-6A9 9 0 1 1 21 11Z"/><path d="M8 10h8M8 14h5"/>')}<span>Ask ${esc(site.name)}</span></button>
 <section hidden id="conversation" aria-label="Restaurant assistant">
 <div class="chatTop"><strong>${esc(site.name)} · Assistant</strong><button id="language">हिंदी</button><button aria-label="Close assistant" id="hideChat">×</button></div>
 <div id="thread" role="log" aria-live="polite"></div>
 <div id="topics"></div>
 <div class="compose"><input aria-label="Ask a question" maxlength="220" id="question"><button id="sendChat" aria-label="Send question">${arrow}</button></div></section>`;
  document.body.append(widget);
  const launch = $("#ask"),
    panel = $("#conversation"),
    input = $("#question"),
    thread = $("#thread");
  let hi = false,
    waiting = false;
  const words = (en, hindi) => (hi ? hindi : en);
  const choices = () => ({
    menu: words("Menu", "मेन्यू"),
    Table: words("Reserve a table", "टेबल बुक करें"),
    delivery: words("Order online", "ऑर्डर करें"),
    Event: words("Plan an event", "पार्टी"),
    hours: words("Hours", "समय"),
    contact: words("Talk to staff", "संपर्क"),
    offers: words("Offers", "ऑफ़र"),
    map: words("Directions", "रास्ता"),
  });
  function toggle(show) {
    panel.hidden = !show;
    launch.hidden = show;
    launch.setAttribute("aria-expanded", String(show));
    if (show) input.focus();
    else launch.focus();
  }
  launch.onclick = () => toggle(true);
  $("#hideChat").onclick = () => toggle(false);
  widget.onkeydown = (e) => {
    if (e.key === "Escape") toggle(false);
  };
  function bubble(text, mine = false) {
    const line = document.createElement("div");
    line.className = mine ? "mine" : "answer";
    line.textContent = text;
    thread.append(line);
    thread.scrollTop = thread.scrollHeight;
    return line;
  }
  function topics() {
    $("#language").textContent = words("हिंदी", "English");
    input.placeholder = words("Try “veg under ₹600”", "जैसे “₹600 तक शाकाहारी”");
    $("#topics").replaceChildren();
    for (const [key, title] of Object.entries(choices())) {
      const b = document.createElement("button");
      b.textContent = title;
      b.onclick = () => ask(title, key);
      $("#topics").append(b);
    }
  }
  function welcome() {
    topics();
    bubble(
      words(
        "Welcome! Ask about the menu, timings or booking a table.",
        "नमस्ते! मेन्यू, समय या टेबल बुकिंग के बारे में पूछें।",
      ),
    );
  }
  welcome();
  $("#language").onclick = () => {
    hi = !hi;
    welcome();
  };
  function action(line, title, fn) {
    const b = document.createElement("button");
    b.textContent = title;
    b.onclick = () => {
      toggle(false);
      fn();
    };
    line.append(b);
    thread.scrollTop = thread.scrollHeight;
  }
  function link(line, title, url) {
    const a = document.createElement("a");
    a.textContent = title + " ↗";
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener";
    line.append(a);
    thread.scrollTop = thread.scrollHeight;
  }
  function near(a, b) {
    if (a === b) return true;
    if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false;
    for (let i = 0; i < a.length; i++)
      if (a[i] !== b[i]) {
        return (
          a.slice(i + 1) === b.slice(i + 1) ||
          a.slice(i) === b.slice(i + 1) ||
          a.slice(i + 1) === b.slice(i) ||
          (a[i] === b[i + 1] &&
            a[i + 1] === b[i] &&
            a.slice(i + 2) === b.slice(i + 2))
        );
      }
    return true;
  }
  async function ask(raw, topic) {
    if (waiting || !raw.trim()) return;
    waiting = true;
    const q = raw
      .toLowerCase()
      .replace(/[०-९]/g, (n) => String(n.charCodeAt(0) - 2406));
    if (
      /[\u0900-\u097f]|\b(kya|hai|kitne|baje|chahiye|dikhao|batao|kahan|kab|mein|tak|kuch)\b/.test(
        q,
      )
    ) {
      hi = true;
      topics();
    }
    bubble(raw, true);
    input.value = "";
    const line = bubble("…");
    const say = (en, hindi) => (line.textContent = words(en, hindi));
    try {
      const {
        siteData: { menu, site: s },
      } = await api("site");
      const intents = [
        ["cancel", /cancel|रद्द/],
        [
          "contact",
          /allerg|एलर्जी|whatsapp|phone|call|contact|staff|manager|बात|संपर्क|फोन/,
        ],
        ["map", /location|address|direction|where|maps|kaha|पता|कहाँ|रास्ता/],
        ["hours", /open|clos|hours|timing|baje|khul|bandh|समय|खुल|बंद/],
        ["offers", /offer|discount|deal|coupon|ऑफर|ऑफ़र|छूट/],
        ["delivery", /order|delivery|swiggy|zomato|takeaway|ऑर्डर|डिलीवरी/],
        [
          "Event",
          /event|party|birthday|anniversary|private dining|पार्टी|जन्मदिन/,
        ],
        ["Table", /reserv|book|table|seat|टेबल|बुक/],
      ];
      topic ??= intents.find(([, re]) => re.test(q))?.[0];
      const labels = choices();
      if (topic === "hours") line.textContent = s.hours + " (IST)";
      else if (topic === "offers")
        line.textContent =
          s.offer || words("No current offers listed.", "अभी कोई ऑफ़र नहीं है।");
      else if (topic === "map") {
        line.textContent = s.location;
        link(
          line,
          "Google Maps",
          "https://www.google.com/maps/search/?api=1&query=" +
            encodeURIComponent(s.location),
        );
      } else if (topic === "contact" || topic === "cancel") {
        if (topic === "cancel")
          say(
            "Use the private cancellation link in your confirmation email or contact the restaurant.",
            "पुष्टि वाले ईमेल में दिए लिंक से बुकिंग रद्द करें या रेस्तराँ से संपर्क करें।",
          );
        else
          say(
            "Please check directly with our team, especially for allergies.",
            "खासकर एलर्जी के लिए हमारी टीम से सीधे पूछें।",
          );
        if (s.whatsapp)
          link(
            line,
            "WhatsApp",
            "https://wa.me/" + s.whatsapp.replace("+", ""),
          );
        if (s.phone) link(line, s.phone, "tel:" + s.phone);
        if (!s.whatsapp && !s.phone)
          action(
            line,
            words("Contact details", "संपर्क विवरण"),
            () => (location.hash = "contact"),
          );
      } else if (topic === "Table" || topic === "Event") {
        say(
          "Send a request below. Our team will confirm availability.",
          "नीचे अनुरोध भेजें। हमारी टीम उपलब्धता की पुष्टि करेगी।",
        );
        action(line, labels[topic], () => {
          $('[data-book="' + topic + '"]').click();
          const form = $("dialog form");
          const guests =
            q.match(
              /(?:for\s+)?(\d{1,3})\s*(?:people|guests|persons|log|लोग)/,
            ) || q.match(/for (\d{1,2})\b(?!\s*(?:pm|am))/);
          const countWord = q.match(
            /for (one|two|three|four|five|six|seven|eight|nine|ten)\b/,
          );
          if (countWord)
            form.elements.guests.value =
              "one two three four five six seven eight nine ten"
                .split(" ")
                .indexOf(countWord[1]) + 1;
          if (guests && +guests[1] > 0 && +guests[1] <= 500)
            form.elements.guests.value = guests[1];
          if (/tomorrow|आज|today|कल|\bkal\b/.test(q))
            form.elements.date.value = new Date(
              Date.now() +
                19800000 +
                (/tomorrow|कल|\bkal\b/.test(q) ? 86400000 : 0),
            )
              .toISOString()
              .slice(0, 10);
          const time = q.match(/\b(1[0-2]|[1-9])(?::([0-5]\d))?\s*(am|pm)\b/);
          if (time)
            form.elements.time.value =
              String((+time[1] % 12) + (time[3] === "pm" ? 12 : 0)).padStart(
                2,
                "0",
              ) +
              ":" +
              (time[2] || "00");
        });
      } else if (topic === "delivery") {
        say("Choose a delivery partner below.", "डिलीवरी के लिए विकल्प चुनें।");
        action(line, labels.delivery, () => (location.hash = "delivery"));
      } else {
        const budget =
          q.match(
            /(?:₹|rs\.?|under|below|budget|upto|up to|within|less than)\s*(\d+)/,
          )?.[1] ??
          q.match(/(\d+)\s*(?:tak|तक|रुपये|rs|rupees|ke andar|से कम)/)?.[1];
        const non = /non[ -]?veg|मांसाहारी|नॉन/.test(q),
          veg = !non && /\bveg(etarian)?\b|शाकाहारी/.test(q);
        const terms = q.match(/[a-z]{3,}/g) || [];
        const tokens = terms.filter(
          (t) =>
            ![
              "the",
              "and",
              "for",
              "veg",
              "non",
              "under",
              "with",
              "can",
              "some",
              "show",
              "have",
              "you",
              "are",
              "less",
              "than",
            ].includes(t),
        );
        if (/vegan|gluten|jain|halal|वीगन|फीका/.test(q)) {
          say(
            "Please verify dietary requirements with staff.",
            "खाने की विशेष ज़रूरतों के लिए स्टाफ से पूछें।",
          );
          action(line, labels.contact, () => (location.hash = "contact"));
          return;
        }
        for (const [re, term] of [
          [/पिज़?्ज़?ा|पिज्जा/, "pizza"],
          [/पास्ता/, "pasta"],
          [/मीठा/, "dessert"],
          [/तीखा|teekha|tikha/, "spicy"],
        ])
          if (re.test(q)) tokens.push(term);
        const wantsSpice = /spicy|teekha|tikha|तीखा/.test(q);
        const matches = menu.filter(
          (d) =>
            (!wantsSpice || /spicy|तीखा/i.test(d.name + " " + d.description)) &&
            tokens.some((t) =>
              (d.name + " " + d.category + " " + d.description)
                .toLowerCase()
                .split(/[^a-z]+/)
                .some((w) => near(t, w)),
            ),
        );
        const specific = /spicy|teekha|tikha|तीखा|पास्ता|पिज्जा|मीठा/.test(q);
        const general =
          budget ||
          non ||
          veg ||
          topic === "menu" ||
          /menu|recommend|suggest|food|dish|मेन्यू|खाना|khaana/.test(q);
        const list = (
          matches.length || specific ? matches : general ? menu : []
        )
          .filter(
            (d) =>
              d.available &&
              (!non || !d.vegetarian) &&
              (!veg || d.vegetarian) &&
              (!budget || d.price <= Number(budget)),
          )
          .sort((a, b) => a.price - b.price);
        if (list.length)
          line.textContent =
            words("From our menu", "हमारे मेन्यू से") +
            "\n" +
            list
              .slice(0, 5)
              .map((d) => d.name + " · ₹" + d.price)
              .join("\n");
        else if (matches.length || specific || general)
          say(
            "No available matches in the current menu.",
            "मौजूदा मेन्यू में ऐसा विकल्प उपलब्ध नहीं है।",
          );
        else
          say(
            "Try a dish name, a budget, or one of the options below.",
            "किसी डिश का नाम, बजट या नीचे का विकल्प चुनें।",
          );
        action(line, labels.menu, () => (location.hash = "menu"));
      }
    } catch {
      say(
        "I couldn’t load the restaurant details. Please try again.",
        "जानकारी नहीं मिली। फिर से कोशिश करें।",
      );
    } finally {
      waiting = false;
      thread.scrollTop = thread.scrollHeight;
    }
  }
  $("#sendChat").onclick = () => ask(input.value);
  input.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing) ask(input.value);
  };
}
