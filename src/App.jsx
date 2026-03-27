import { useState, useCallback, useRef, useEffect } from "react";

// ─── FIELD DEFINITIONS ─────────────────────────────────────────────────────────
const FIELD_DEFS = [
  { key: "order_number", label: "Order #", required: true, group: "order" },
  { key: "order_date", label: "Order Date", required: false, group: "order" },
  { key: "parent_name", label: "Parent / Customer", required: true, group: "contact" },
  { key: "email", label: "Email", required: false, group: "contact" },
  { key: "phone", label: "Phone", required: false, group: "contact" },
  { key: "party_theme", label: "Party Theme", required: true, group: "party" },
  { key: "party_package", label: "Package", required: false, group: "party" },
  { key: "event_date", label: "Event Date", required: true, group: "party" },
  { key: "start_time", label: "Start Time", required: true, group: "party" },
  { key: "end_time", label: "End Time", required: false, group: "party" },
  { key: "duration_min", label: "Duration (min)", required: false, group: "party" },
  { key: "event_address", label: "Event Address", required: true, group: "party" },
  { key: "venue_type", label: "Venue Type", required: false, group: "party" },
  { key: "child_name", label: "Birthday Child", required: true, group: "child" },
  { key: "child_age", label: "Child Age", required: true, group: "child" },
  { key: "num_children", label: "# of Children", required: true, group: "child" },
  { key: "loot_bags", label: "Loot Bags", required: false, group: "extras" },
  { key: "travel_fee", label: "Travel Fee", required: false, group: "financial" },
  { key: "subtotal", label: "Subtotal", required: false, group: "financial" },
  { key: "discount_code", label: "Discount Code", required: false, group: "financial" },
  { key: "discount_amount", label: "Discount Amount", required: false, group: "financial" },
  { key: "taxes", label: "Taxes", required: false, group: "financial" },
  { key: "total_paid", label: "Total Paid", required: false, group: "financial" },
  { key: "specifications", label: "Specifications", required: false, group: "notes" },
  { key: "billing_address", label: "Billing Address", required: false, group: "contact" },
];

const GROUPS = {
  order: { label: "Order Info", icon: "📋" },
  contact: { label: "Customer Contact", icon: "👤" },
  party: { label: "Party Details", icon: "🎉" },
  child: { label: "Birthday Child", icon: "🎂" },
  extras: { label: "Add-ons", icon: "🎁" },
  financial: { label: "Financial", icon: "💳" },
  notes: { label: "Notes", icon: "📝" },
};

// ─── NORMALIZERS ───────────────────────────────────────────────────────────────
const MONTHS = {
  january:1,february:2,march:3,april:4,may:5,june:6,july:7,august:8,september:9,october:10,november:11,december:12,
  jan:1,feb:2,mar:3,apr:4,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12,
  janvier:1,fevrier:2,mars:3,avril:4,mai:5,juin:6,juillet:7,aout:8,septembre:9,octobre:10,novembre:11,decembre:12,
};

function normDate(raw) {
  if (!raw) return null;
  const s = raw.trim();
  let m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return { v: `${m[2].padStart(2,"0")}/${m[3].padStart(2,"0")}/${m[1]}`, c: 1 };
  m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (m) { let y = m[3]; if (y.length === 2) y = "20" + y; return { v: `${m[1].padStart(2,"0")}/${m[2].padStart(2,"0")}/${y}`, c: 1 }; }
  m = s.match(/(\w+)\s+(\d{1,2})(?:st|nd|rd|th)?(?:[,\s]+(\d{4}))?/i);
  if (m && MONTHS[m[1].toLowerCase()]) {
    const mo = MONTHS[m[1].toLowerCase()];
    const yr = m[3] || "2026";
    return { v: `${String(mo).padStart(2,"0")}/${m[2].padStart(2,"0")}/${yr}`, c: m[3] ? 1 : 0.8 };
  }
  m = s.match(/(\d{1,2})\s+(\w+)\s+(\d{4})/i);
  if (m && MONTHS[m[2].toLowerCase()]) {
    const mo = MONTHS[m[2].toLowerCase()];
    return { v: `${String(mo).padStart(2,"0")}/${m[1].padStart(2,"0")}/${m[3]}`, c: 1 };
  }
  return { v: s, c: 0.4 };
}

function normTime(raw) {
  if (!raw) return null;
  const s = raw.trim().toLowerCase();
  let m = s.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i);
  if (m) {
    let h = parseInt(m[1]);
    const min = m[2] || "00";
    if (m[3] === "pm" && h !== 12) h += 12;
    if (m[3] === "am" && h === 12) h = 0;
    return { v: `${String(h).padStart(2,"0")}:${min}`, c: 1 };
  }
  m = s.match(/(\d{1,2})[:h](\d{2})/);
  if (m) return { v: `${m[1].padStart(2,"0")}:${m[2]}`, c: 1 };
  m = s.match(/^(\d{1,2})$/);
  if (m) return { v: `${m[1].padStart(2,"0")}:00`, c: 0.7 };
  return { v: s, c: 0.4 };
}

function normPhone(raw) {
  if (!raw) return null;
  const d = raw.replace(/\D/g, "");
  if (d.length === 10) return { v: `(${d.slice(0,3)}) ${d.slice(3,6)}-${d.slice(6)}`, c: 1 };
  if (d.length === 11 && d[0] === "1") return { v: `(${d.slice(1,4)}) ${d.slice(4,7)}-${d.slice(7)}`, c: 1 };
  return { v: raw.trim(), c: 0.6 };
}

function normAge(raw) {
  if (!raw) return null;
  const m = raw.match(/(\d+)/);
  if (m) { const a = parseInt(m[1]); if (a >= 1 && a <= 18) return { v: `${a} years old`, c: 1 }; }
  return { v: raw.trim(), c: 0.5 };
}

function normKids(raw) {
  if (!raw) return null;
  let m = raw.match(/up\s*to\s*(\d+)/i) || raw.match(/(\d+)\s*kids?/i) || raw.match(/(\d+)\s*enfants?/i);
  if (m) return { v: `Up to ${m[1]} kids`, c: 1 };
  m = raw.match(/(\d+)/);
  if (m) return { v: `Up to ${m[1]} kids`, c: 0.7 };
  return { v: raw.trim(), c: 0.5 };
}

// ─── PDF TEXT EXTRACTION (pdf.js CDN) ──────────────────────────────────────────
let pdfJsLoaded = false;

async function loadPdfJs() {
  if (pdfJsLoaded && window.pdfjsLib) return window.pdfjsLib;
  return new Promise((resolve, reject) => {
    if (window.pdfjsLib) {
      pdfJsLoaded = true;
      resolve(window.pdfjsLib);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
    script.onload = () => {
      const lib = window.pdfjsLib;
      lib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
      pdfJsLoaded = true;
      resolve(lib);
    };
    script.onerror = () => reject(new Error("Failed to load pdf.js from CDN"));
    document.head.appendChild(script);
  });
}

async function extractPdfText(arrayBuffer) {
  const pdfjsLib = await loadPdfJs();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const pages = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    // Reconstruct text with proper spacing
    let lastY = null;
    let pageText = "";
    for (const item of content.items) {
      if (lastY !== null && Math.abs(item.transform[5] - lastY) > 5) {
        pageText += "\n";
      } else if (pageText.length > 0 && !pageText.endsWith(" ") && !pageText.endsWith("\n")) {
        pageText += " ";
      }
      pageText += item.str;
      lastY = item.transform[5];
    }
    pages.push(pageText);
  }
  return pages.join("\n\n--- PAGE BREAK ---\n\n");
}

// ─── RULE ENGINE ───────────────────────────────────────────────────────────────
function ruleExtract(text) {
  const r = {};
  const f = (patterns, norm) => {
    for (const p of patterns) {
      const m = text.match(p);
      if (m && m[1]?.trim()) {
        const raw = m[1].trim();
        if (norm) { const n = norm(raw); if (n) return { value: n.v, confidence: n.c, source: "rule" }; }
        return { value: raw, confidence: 1, source: "rule" };
      }
    }
    return null;
  };

  // Order #
  const orderM = text.match(/#(E\d{4,6})/);
  if (orderM) r.order_number = { value: orderM[1], confidence: 1, source: "rule" };

  // Order date
  const odM = text.match(/((?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4})/i);
  if (odM) { const nd = normDate(odM[1]); r.order_date = { value: nd.v, confidence: nd.c, source: "rule" }; }

  // Customer — handle pdf.js spacing
  const custPatterns = [
    /Customer\s+([A-Z][a-zA-ZÀ-ÿ\s'-]+?)\s+\d+\s*order/,
    /Customer\s*\n\s*([A-Z][a-zA-ZÀ-ÿ\s'-]+?)\s*\n/,
    /Customer\s+([A-Z][a-zA-ZÀ-ÿ'-]+\s+[A-Z][a-zA-ZÀ-ÿ'-]+)/,
  ];
  for (const cp of custPatterns) {
    const cm = text.match(cp);
    if (cm) { r.parent_name = { value: cm[1].trim(), confidence: 1, source: "rule" }; break; }
  }

  // Email
  const emM = text.match(/([\w.+-]+@[\w.-]+\.\w{2,})/);
  if (emM) r.email = { value: emM[1], confidence: 1, source: "rule" };

  // Phone
  let phoneR = f([
    /PHONE\s*(?:NUMBER)?[\s:]+([+\d\s()-]{7,})/i,
    /(?:Téléphone|TÉLÉPHONE)[\s:]+([+\d\s()-]{7,})/i,
  ], normPhone);
  if (!phoneR) {
    const phM = text.match(/\+1[\s-]*([\d\s-]{9,})/);
    if (phM) { const np = normPhone("+1" + phM[1]); phoneR = { value: np.v, confidence: np.c, source: "rule" }; }
  }
  if (phoneR) r.phone = phoneR;

  // Party Theme
  const themes = ["Batman","Barbie","Spider-?Man","Princess","Princesse","Superhero","Slime",
    "Science","Tie[- ]?Dye","Frozen","Paw Patrol","Unicorn","Licorne","Dance","Danse",
    "Minecraft","Mario","Pokemon","Pokémon","Encanto","Moana","Avengers","Star Wars",
    "Harry Potter","Dinosaur","Dinosaure","Safari","Pirate","Mermaid","Sirène","Bluey",
    "Cocomelon","Roblox","Fortnite","Disco","Neon","Glow","Bubble","Foam","Magic","Magie",
    "Balloon","Nerf","Laser","Gaming","Karaoke","Makeup","Maquillage","Spa","Chef","Cooking",
    "Cuisine","Painting","Peinture","LOL","Arts?\\s*&\\s*Crafts","Fairy"];
  for (const t of themes) {
    const m = text.match(new RegExp(`\\b(${t})\\b`, "i"));
    if (m) { r.party_theme = { value: m[1], confidence: 0.9, source: "rule" }; break; }
  }
  // Fallback: "Slime Party" etc.
  if (!r.party_theme) {
    const pm = text.match(/([\w]+\s*Party)\s/i);
    if (pm && pm[1].length < 25 && pm[1].toLowerCase() !== "party") {
      r.party_theme = { value: pm[1].trim(), confidence: 0.7, source: "rule" };
    }
  }

  // Package
  const pkgR = f([/CHOOSE YOUR PACKAGE[\s:]+([^\n]+)/i, /CHOISIR VOTRE FORFAIT[\s:]+([^\n]+)/i]);
  if (pkgR) r.party_package = pkgR;

  // Event Date — structured field
  const edR = f([
    /EVENT DATE[\s:]+([^\n]+)/i,
    /DATE DE L[''\u2019]?[ÉE]V[ÉE]NEMENT[\s:]+([^\n]+)/i,
    /DATE DE LA F[ÊE]TE[\s:]+([^\n]+)/i,
  ], normDate);
  if (edR) r.event_date = edR;
  // Free text: "The party is on April 15th"
  if (!r.event_date) {
    const fdM = text.match(/(?:party|fête|event)\s+(?:is\s+)?on\s+(\w+\s+\d{1,2}(?:st|nd|rd|th)?(?:[,\s]+\d{4})?)/i);
    if (fdM) { const nd = normDate(fdM[1]); r.event_date = { value: nd.v, confidence: nd.c, source: "rule" }; }
  }

  // Time
  const tR = f([/\bTIME\s*[\s:]+([^\n]+)/im, /\bHEURE\s*[\s:]+([^\n]+)/im], normTime);
  if (tR) r.start_time = tR;
  if (!r.start_time) {
    const ftM = text.match(/(?:at|à)\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm))/i);
    if (ftM) { const nt = normTime(ftM[1]); r.start_time = { value: nt.v, confidence: nt.c, source: "rule" }; }
  }

  // Duration
  const durM = text.match(/(\d+)\s*minutes?\b/i);
  if (durM) {
    const mins = parseInt(durM[1]);
    if (mins >= 30 && mins <= 300) {
      r.duration_min = { value: String(mins), confidence: 1, source: "rule" };
      if (r.start_time?.value) {
        const tm = r.start_time.value.match(/(\d+):(\d+)/);
        if (tm) {
          const totalMin = parseInt(tm[1]) * 60 + parseInt(tm[2]) + mins;
          const eh = Math.floor(totalMin / 60) % 24;
          const em = totalMin % 60;
          r.end_time = { value: `${String(eh).padStart(2,"0")}:${String(em).padStart(2,"0")}`, confidence: 0.9, source: "calculated" };
        }
      }
    }
  }

  // Event Address
  const adR = f([
    /EVENT ADDRESS[\s:]+([^\n]+(?:,\s*[^\n]+)?)/i,
    /ADRESSE[\s:]+([^\n]+(?:,\s*[^\n]+)?)/i,
  ]);
  if (adR) r.event_address = adR;
  if (!r.event_address) {
    const paM = text.match(/Party at\s*[:\s]\s*([\s\S]*?)(?:\+1|\$|Paid|\n\s*\n)/i);
    if (paM) {
      const addr = paM[1].replace(/\n/g, ", ").replace(/,\s*,/g, ",").replace(/,\s*$/, "").trim();
      if (addr.length > 5) r.event_address = { value: addr, confidence: 0.85, source: "rule" };
    }
  }

  // Venue Type
  const vtR = f([/TYPE OF VENUE[\s:]+([^\n]+)/i, /TYPE DE LIEU[\s:]+([^\n]+)/i]);
  if (vtR) r.venue_type = vtR;

  // Child Name
  const cnR = f([
    /NAME OF (?:THE )?BIRTHDAY CHILD[\s:]+([^\n]+)/i,
    /NOM DE L[''\u2019]?ENFANT[\s:]+([^\n]+)/i,
  ]);
  if (cnR) r.child_name = cnR;

  // Child Age
  const caR = f([
    /AGE OF (?:THE )?BIRTHDAY CHILD[\s:]+([^\n]+)/i,
    /[ÂA]GE DE L[''\u2019]?ENFANT[\s:]+([^\n]+)/i,
  ], normAge);
  if (caR) r.child_age = caR;

  // Number of Children
  const ncR = f([
    /NUMBER OF KIDS[\s:]*(?:\w+)?[\s:]+([^\n]+)/i,
    /NOMBRE D[''\u2019]?ENFANTS[\s:]+([^\n]+)/i,
  ], normKids);
  if (ncR) r.num_children = ncR;
  if (!r.num_children) {
    const km = text.match(/Up to (\d+)\s*kids/i);
    if (km) r.num_children = { value: `Up to ${km[1]} kids`, confidence: 1, source: "rule" };
  }

  // Loot Bags
  const lbM = text.match(/(?:LOOT BAGS|SACS SURPRISES?)[^:]*?:\s*(?:[^:]*?:\s*)?(.*?(?:wish|want|oui|non|yes|no|souhaite|do not)[^\n]*)/is);
  if (lbM) {
    const v = lbM[1].toLowerCase();
    const no = v.includes("not wish") || v.includes("do not") || v.includes("non") || v.includes("ne souhaite pas");
    r.loot_bags = { value: no ? "No" : "Yes", confidence: 1, source: "rule" };
  }

  // Travel fee
  const tfM = text.match(/Travel fee\s+\$?([\d.]+)/i);
  if (tfM) r.travel_fee = { value: `$${tfM[1]}`, confidence: 1, source: "rule" };

  // Financial
  const stM = text.match(/Subtotal[^\n]*?\$([\d,.]+)/);
  if (stM) r.subtotal = { value: `$${stM[1]}`, confidence: 1, source: "rule" };
  const dcM = text.match(/Discount\s+(\w+)\s+-?\$?([\d,.]+)/);
  if (dcM) {
    r.discount_code = { value: dcM[1], confidence: 1, source: "rule" };
    r.discount_amount = { value: `-$${dcM[2]}`, confidence: 1, source: "rule" };
  }
  const txM = text.match(/Tax(?:es)?\s+(?:HST \d+%\s+)?\$?([\d,.]+)/);
  if (txM) r.taxes = { value: `$${txM[1]}`, confidence: 1, source: "rule" };
  const ttM = text.match(/\bTotal\s+\$?([\d,.]+)/);
  if (ttM) r.total_paid = { value: `$${ttM[1]}`, confidence: 1, source: "rule" };

  // Billing Address
  const baM = text.match(/Billing address\s+([\s\S]*?)(?=#|Timeline|Tax\s|$)/i);
  if (baM) {
    const lines = baM[1].split(/\n/).map(l => l.trim()).filter(l => l && l.length > 1 && l !== "Canada" && !l.startsWith("+"));
    if (lines.length > 0) r.billing_address = { value: lines.join(", "), confidence: 0.9, source: "rule" };
  }

  // JSON property extraction
  const jsonM = text.match(/_scAllPropertyValues:\s*(\[[\s\S]*?\])/);
  if (jsonM) {
    try {
      const props = JSON.parse(jsonM[1]);
      const pm = {};
      props.forEach(p => { pm[p.name.toUpperCase().trim()] = p.value; });
      if (pm["EVENT DATE"] && !r.event_date) { const n = normDate(pm["EVENT DATE"]); r.event_date = { value: n.v, confidence: n.c, source: "json" }; }
      if ((pm["TIME"] || pm["TIME "]) && !r.start_time) { const n = normTime(pm["TIME"] || pm["TIME "]); r.start_time = { value: n.v, confidence: n.c, source: "json" }; }
      if (pm["EVENT ADDRESS"] && !r.event_address) r.event_address = { value: pm["EVENT ADDRESS"], confidence: 1, source: "json" };
      if (pm["PHONE NUMBER"] && !r.phone) { const n = normPhone(pm["PHONE NUMBER"]); r.phone = { value: n.v, confidence: n.c, source: "json" }; }
      if (pm["NAME OF THE BIRTHDAY CHILD"] && !r.child_name) r.child_name = { value: pm["NAME OF THE BIRTHDAY CHILD"], confidence: 1, source: "json" };
      if (pm["AGE OF THE BIRTHDAY CHILD"] && !r.child_age) { const n = normAge(pm["AGE OF THE BIRTHDAY CHILD"]); r.child_age = { value: n.v, confidence: n.c, source: "json" }; }
      if (pm["TYPE OF VENUE"] && !r.venue_type) r.venue_type = { value: pm["TYPE OF VENUE"], confidence: 1, source: "json" };
      if (pm["CHOOSE YOUR PACKAGE"] && !r.party_package) r.party_package = { value: pm["CHOOSE YOUR PACKAGE"], confidence: 1, source: "json" };
      const kidsKey = Object.keys(pm).find(k => k.includes("NUMBER OF KIDS"));
      if (kidsKey && !r.num_children) { const n = normKids(pm[kidsKey]); r.num_children = { value: n.v, confidence: n.c, source: "json" }; }
    } catch (e) {}
  }

  return r;
}

// ─── AI EXTRACTION ─────────────────────────────────────────────────────────────
async function aiExtract(text, existing) {
  const missing = FIELD_DEFS.filter(f => !existing[f.key] || existing[f.key].confidence < 0.7).map(f => f.key);
  if (missing.length === 0) return {};

  const prompt = `You extract structured data from Shopify order PDFs for Zoum Zoum Party (children's party company). Content may be EN or FR.

Extract ONLY these missing fields: ${missing.join(", ")}

Fields:
- order_number: e.g. E10077
- order_date: order placement date (NOT party date) → MM/DD/YYYY
- parent_name: customer name
- email, phone → (XXX) XXX-XXXX
- party_theme: Batman, Slime, Princess, etc.
- party_package: WOW Party, Basic, etc.
- event_date: PARTY date (NOT order date) → MM/DD/YYYY
- start_time → HH:MM 24h, end_time → HH:MM 24h
- duration_min: minutes
- event_address: party location (NOT billing)
- venue_type: house/park/school/hall
- child_name, child_age → "X years old"
- num_children → "Up to X kids"
- loot_bags: "Yes"/"No"
- travel_fee/subtotal/discount_code/discount_amount/taxes/total_paid: $ amounts
- specifications: special notes
- billing_address

CRITICAL: event_date = PARTY date. Look for "party is on", "EVENT DATE:", dates near party details.

Return ONLY a JSON object. No markdown. No explanation.
Each field: { "value": "...", "confidence": 0.0-1.0 }
Omit fields you cannot find.

TEXT:
${text.substring(0, 6000)}`;

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 1000,
        messages: [{ role: "user", content: prompt }],
      }),
    });
    const data = await res.json();
    const txt = data.content?.map(b => b.text || "").join("") || "";
    const cleaned = txt.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(cleaned);
    const out = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v?.value) out[k] = { ...v, source: "ai" };
    }
    return out;
  } catch (e) {
    console.error("AI extraction error:", e);
    return {};
  }
}

// ─── VALIDATE ──────────────────────────────────────────────────────────────────
function validate(data) {
  const issues = [];
  for (const f of FIELD_DEFS) {
    const v = data[f.key];
    if (!v?.value) {
      if (f.required) issues.push({ field: f.key, severity: "error", msg: `${f.label} is missing` });
    } else if (v.confidence < 0.7) {
      issues.push({ field: f.key, severity: "warning", msg: `${f.label} — low confidence (${Math.round(v.confidence * 100)}%)` });
    }
  }
  if (data.start_time?.value && data.end_time?.value) {
    const [sh, sm] = data.start_time.value.split(":").map(Number);
    const [eh, em] = data.end_time.value.split(":").map(Number);
    if (eh * 60 + em <= sh * 60 + sm) {
      issues.push({ field: "end_time", severity: "warning", msg: "End time is before start time" });
    }
  }
  return issues;
}

// ─── CSV ───────────────────────────────────────────────────────────────────────
function toCSV(records) {
  const hdr = FIELD_DEFS.map(f => `"${f.label}"`).join(",");
  const rows = records.map(rec =>
    FIELD_DEFS.map(f => `"${(rec[f.key]?.value || "").replace(/"/g, '""')}"`).join(",")
  );
  return [hdr, ...rows].join("\n");
}

function contractName(d) {
  return `${d.parent_name?.value || "?"} - ${d.party_theme?.value || "?"} - ${d.event_date?.value || "?"}`;
}

// ─── COLORS ────────────────────────────────────────────────────────────────────
const C = {
  bg: "#0B0D11", sf: "#13161E", sf2: "#1A1E2A", sf3: "#222737",
  bd: "#272C3D", bdA: "#6366F1", tx: "#E4E6F0", txM: "#8A8FAA", txD: "#555B75",
  pri: "#6366F1", priB: "rgba(99,102,241,0.1)",
  ok: "#10B981", okB: "rgba(16,185,129,0.1)",
  warn: "#F59E0B", warnB: "rgba(245,158,11,0.1)",
  err: "#EF4444", errB: "rgba(239,68,68,0.1)",
  info: "#3B82F6", infoB: "rgba(59,130,246,0.1)",
  acc: "#EC4899",
};

const SRC_C = { rule: C.ok, json: C.info, ai: C.pri, calculated: C.warn, manual: C.acc };
const SRC_L = { rule: "RULE", json: "JSON", ai: "AI", calculated: "CALC", manual: "EDIT" };

// ─── APP ───────────────────────────────────────────────────────────────────────
export default function App() {
  const [step, setStep] = useState("upload");
  const [pdfText, setPdfText] = useState("");
  const [fileName, setFileName] = useState("");
  const [data, setData] = useState({});
  const [issues, setIssues] = useState([]);
  const [busy, setBusy] = useState(false);
  const [busyMsg, setBusyMsg] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [editing, setEditing] = useState(null);
  const [history, setHistory] = useState([]);
  const [showRaw, setShowRaw] = useState(false);
  const [useAI, setUseAI] = useState(false);
  const [log, setLog] = useState([]);
  const [activeGroup, setActiveGroup] = useState(null);
  const fileRef = useRef(null);
  const [pasteMode, setPasteMode] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [pdfErr, setPdfErr] = useState("");

  const addLog = useCallback((t, m) => setLog(p => [...p, { t, m, ts: new Date().toLocaleTimeString() }]), []);

  // Core processing pipeline
  const processText = useCallback(async (inputText, name) => {
    setFileName(name);
    setBusy(true);
    setStep("processing");
    setLog([]);
    setPdfErr("");

    try {
      setBusyMsg("Analyzing text...");
      addLog("info", `Processing: ${name}`);
      setPdfText(inputText);

      const readableLen = (inputText.match(/[a-zA-Z0-9@#$]/g) || []).length;
      addLog("ok", `Readable text: ${readableLen} chars`);

      if (readableLen < 100) {
        addLog("err", "Very little readable text found — extraction may fail");
        setPdfErr("The extracted text appears garbled. Try pasting the order text directly instead.");
      }

      // Rule extraction
      setBusyMsg("Running rule-based extraction...");
      await new Promise(r => setTimeout(r, 200));
      const rules = ruleExtract(inputText);
      const rc = Object.keys(rules).length;
      addLog("ok", `Rules extracted ${rc} fields`);

      // Log what rules found
      if (rc > 0) {
        const found = Object.entries(rules).map(([k,v]) => `${k}=${v.confidence >= 0.9 ? '✓' : '~'}`).join(", ");
        addLog("info", `Found: ${found}`);
      }

      // AI extraction
      let aiRes = {};
      if (useAI) {
        const missingCount = FIELD_DEFS.filter(f => !rules[f.key] || rules[f.key].confidence < 0.7).length;
        if (missingCount > 0 && readableLen > 100) {
          setBusyMsg(`AI analyzing ${missingCount} fields...`);
          addLog("info", `AI analyzing ${missingCount} uncertain fields...`);
          try {
            aiRes = await aiExtract(inputText, rules);
            const ac = Object.keys(aiRes).length;
            addLog("ok", `AI found ${ac} additional field${ac !== 1 ? 's' : ''}`);
          } catch (e) {
            addLog("warn", `AI unavailable: ${e.message}`);
          }
        } else if (missingCount === 0) {
          addLog("ok", "All fields found by rules — AI skipped");
        }
      }

      // Merge
      setBusyMsg("Merging & validating...");
      await new Promise(r => setTimeout(r, 150));
      const merged = { ...rules };
      for (const [k, v] of Object.entries(aiRes)) {
        if (!merged[k] || merged[k].confidence < v.confidence) merged[k] = v;
      }

      const iss = validate(merged);
      const errs = iss.filter(i => i.severity === "error").length;
      addLog(errs > 0 ? "warn" : "ok", `Done: ${Object.keys(merged).length} fields, ${errs} errors, ${iss.length - errs} warnings`);

      if (rc === 0 && Object.keys(aiRes).length === 0) {
        setPdfErr("No data extracted. The PDF text extraction may have failed. Use the paste option: open the Shopify order in your browser, Ctrl+A to select all, Ctrl+C to copy, then paste here.");
      }

      setData(merged);
      setIssues(iss);
      setStep("review");
    } catch (e) {
      addLog("err", `Failed: ${e.message}`);
      setPdfErr(`Error: ${e.message}`);
      setStep("upload");
    } finally {
      setBusy(false);
    }
  }, [useAI, addLog]);

  // PDF file handler with pdf.js
  const handleFile = useCallback(async (file) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".pdf") && !file.name.toLowerCase().endsWith(".txt")) {
      alert("Please upload a PDF or TXT file");
      return;
    }

    if (file.name.toLowerCase().endsWith(".txt")) {
      const text = await file.text();
      processText(text, file.name);
      return;
    }

    // PDF handling with pdf.js
    setFileName(file.name);
    setBusy(true);
    setStep("processing");
    setLog([]);
    setPdfErr("");
    setBusyMsg("Loading PDF.js library...");
    addLog("info", `Loading: ${file.name} (${(file.size / 1024).toFixed(0)} KB)`);

    try {
      addLog("info", "Loading PDF.js from CDN...");
      const arrayBuffer = await file.arrayBuffer();

      setBusyMsg("Extracting text from PDF...");
      addLog("info", "Decompressing & extracting text layers...");
      const text = await extractPdfText(arrayBuffer);
      addLog("ok", `PDF.js extracted ${text.length} chars across all pages`);

      // Hand off to processing pipeline
      setBusy(false);
      setStep("upload");
      setLog([]);
      await processText(text, file.name);
    } catch (err) {
      console.error("PDF extraction error:", err);
      addLog("err", `PDF.js failed: ${err.message}`);
      setBusy(false);
      setStep("upload");
      setPdfErr(
        `PDF text extraction failed (${err.message}). This can happen with scanned PDFs or unusual formats. ` +
        `Please use the paste option instead: open the Shopify order page in your browser, press Ctrl+A → Ctrl+C, then paste the text here.`
      );
    }
  }, [processText, addLog]);

  const handleDrop = useCallback(e => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files[0]); }, [handleFile]);

  const handlePaste = useCallback(() => {
    if (pasteText.trim().length < 50) return;
    processText(pasteText, "Pasted Order Text");
    setPasteMode(false);
    setPasteText("");
  }, [pasteText, processText]);

  const updateField = (key, val) => {
    const upd = { ...data, [key]: { value: val, confidence: 1, source: "manual" } };
    setData(upd);
    setEditing(null);
    setIssues(validate(upd));
  };

  const exportCSV = () => {
    const all = [...history, data];
    setHistory(all);
    const csv = toCSV(all);
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `zoum_zoum_bookings_${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const reset = () => {
    setStep("upload"); setPdfText(""); setFileName(""); setData({});
    setIssues([]); setLog([]); setEditing(null); setShowRaw(false);
    setActiveGroup(null); setPasteMode(false); setPasteText(""); setPdfErr("");
  };

  const filled = FIELD_DEFS.filter(f => data[f.key]?.value).length;
  const hiConf = FIELD_DEFS.filter(f => data[f.key]?.confidence >= 0.9).length;
  const errs = issues.filter(i => i.severity === "error").length;
  const warns = issues.filter(i => i.severity === "warning").length;
  const fieldSt = k => {
    const i = issues.find(x => x.field === k);
    if (i) return i.severity;
    const v = data[k];
    if (!v?.value) return "empty";
    return v.confidence >= 0.9 ? "good" : v.confidence >= 0.7 ? "ok" : "warning";
  };
  const dotColor = st => ({ good: C.ok, ok: C.info, warning: C.warn, error: C.err, empty: C.txD }[st] || C.txD);

  return (
    <div style={{ minHeight: "100vh", background: C.bg, color: C.tx, fontFamily: "'SF Mono','Fira Code','JetBrains Mono',ui-monospace,monospace", fontSize: 13 }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&display=swap');
        *{box-sizing:border-box;margin:0}
        ::-webkit-scrollbar{width:6px}::-webkit-scrollbar-track{background:${C.bg}}::-webkit-scrollbar-thumb{background:${C.bd};border-radius:3px}
        @keyframes spin{to{transform:rotate(360deg)}}
        @keyframes fadeIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
        @keyframes pulse{0%,100%{opacity:.3}50%{opacity:1}}
        input:focus,textarea:focus{outline:none;border-color:${C.bdA}!important;box-shadow:0 0 0 2px ${C.priB}}
        .hr:hover{background:${C.sf3}}
      `}</style>

      {/* Header */}
      <header style={{ borderBottom: `1px solid ${C.bd}`, padding: "12px 28px", display: "flex", alignItems: "center", justifyContent: "space-between", background: C.sf }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 36, height: 36, borderRadius: 9, background: `linear-gradient(135deg,${C.pri},${C.acc})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17, fontWeight: 800, color: "#fff" }}>Z</div>
          <div>
            <h1 style={{ fontSize: 16, fontWeight: 700, letterSpacing: "-.02em", fontFamily: "'Space Grotesk',sans-serif" }}>Zoum Zoum <span style={{ color: C.pri }}>Extractor</span></h1>
            <p style={{ fontSize: 10, color: C.txD, letterSpacing: ".06em", textTransform: "uppercase" }}>PDF Order → Structured Booking Data</p>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          {step !== "upload" && <button onClick={reset} style={{ padding: "7px 14px", borderRadius: 7, border: `1px solid ${C.bd}`, background: "transparent", color: C.txM, fontSize: 11, cursor: "pointer", fontFamily: "inherit" }}>← New</button>}
          <div onClick={() => setUseAI(!useAI)} style={{ display: "flex", alignItems: "center", gap: 7, padding: "5px 10px", borderRadius: 7, background: useAI ? C.priB : "transparent", border: `1px solid ${useAI ? C.bdA : C.bd}`, cursor: "pointer", fontSize: 11 }}>
            <div style={{ width: 28, height: 16, borderRadius: 8, background: useAI ? C.pri : C.bd, position: "relative", transition: ".2s" }}>
              <div style={{ width: 12, height: 12, borderRadius: 6, background: "#fff", position: "absolute", top: 2, left: useAI ? 14 : 2, transition: ".2s" }}/>
            </div>
            <span style={{ color: useAI ? C.tx : C.txM }}>AI</span>
          </div>
        </div>
      </header>

      {/* Steps */}
      <div style={{ padding: "10px 28px", borderBottom: `1px solid ${C.bd}`, background: C.sf, display: "flex", gap: 24 }}>
        {[["upload","Upload","📄"],["processing","Process","⚙️"],["review","Review","✏️"]].map(([s,l,ic],i) => {
          const active = step === s, past = ["upload","processing","review"].indexOf(step) > i;
          return (
            <div key={s} style={{ display: "flex", alignItems: "center", gap: 7, opacity: active ? 1 : past ? .7 : .3 }}>
              <div style={{ width: 24, height: 24, borderRadius: 12, background: active ? C.pri : past ? C.ok : C.bd, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11 }}>{past ? "✓" : ic}</div>
              <span style={{ fontSize: 11, fontWeight: active ? 700 : 400, fontFamily: "'Space Grotesk',sans-serif" }}>{l}</span>
              {i < 2 && <div style={{ width: 28, height: 1, background: past ? C.ok : C.bd, marginLeft: 4 }}/>}
            </div>
          );
        })}
      </div>

      <main style={{ maxWidth: 1180, margin: "0 auto", padding: "20px 28px" }}>

        {/* ═══ UPLOAD ═══ */}
        {step === "upload" && (
          <div style={{ maxWidth: 680, margin: "48px auto", animation: "fadeIn .4s" }}>
            <div style={{ textAlign: "center", marginBottom: 36 }}>
              <h2 style={{ fontSize: 26, fontWeight: 700, marginBottom: 8, fontFamily: "'Space Grotesk',sans-serif" }}>Upload Shopify Order</h2>
              <p style={{ fontSize: 13, color: C.txM, maxWidth: 480, margin: "0 auto", lineHeight: 1.6 }}>Extract booking data using rules + AI. Handles EN & FR, draft and online orders.</p>
            </div>

            {pdfErr && (
              <div style={{ background: C.errB, border: `1px solid ${C.err}44`, borderRadius: 10, padding: "14px 18px", marginBottom: 20 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: C.err, marginBottom: 6 }}>⚠️ Extraction Issue</div>
                <div style={{ fontSize: 12, color: C.tx, lineHeight: 1.6 }}>{pdfErr}</div>
              </div>
            )}

            {!pasteMode ? (
              <>
                <div onDrop={handleDrop} onDragOver={e => { e.preventDefault(); setDragOver(true); }} onDragLeave={() => setDragOver(false)} onClick={() => fileRef.current?.click()}
                  style={{ border: `2px dashed ${dragOver ? C.pri : C.bd}`, borderRadius: 14, padding: "64px 32px", textAlign: "center", cursor: "pointer", background: dragOver ? C.priB : C.sf, transition: ".25s" }}>
                  <div style={{ fontSize: 42, marginBottom: 14, opacity: .8 }}>{dragOver ? "📥" : "📄"}</div>
                  <p style={{ fontSize: 15, fontWeight: 600, marginBottom: 6, fontFamily: "'Space Grotesk',sans-serif" }}>{dragOver ? "Drop it here!" : "Drop PDF here or click to browse"}</p>
                  <p style={{ fontSize: 11, color: C.txD }}>Uses PDF.js to extract text from compressed PDFs</p>
                  <input ref={fileRef} type="file" accept=".pdf,.txt" style={{ display: "none" }} onChange={e => e.target.files[0] && handleFile(e.target.files[0])} />
                </div>
                <div style={{ textAlign: "center", margin: "20px 0" }}><span style={{ fontSize: 11, color: C.txD }}>— or —</span></div>
                <button onClick={() => setPasteMode(true)} style={{ width: "100%", padding: "14px", borderRadius: 10, border: `1px solid ${C.bd}`, background: C.sf, color: C.txM, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}
                  onMouseOver={e => e.target.style.borderColor = C.pri} onMouseOut={e => e.target.style.borderColor = C.bd}>
                  📋 Paste order text directly (most reliable)
                </button>
                <p style={{ fontSize: 10, color: C.txD, textAlign: "center", marginTop: 8, lineHeight: 1.5 }}>Open Shopify order → Ctrl+A (Select All) → Ctrl+C (Copy) → Paste here</p>
              </>
            ) : (
              <div style={{ animation: "fadeIn .3s" }}>
                <div style={{ background: C.infoB, border: `1px solid ${C.info}33`, borderRadius: 8, padding: "10px 14px", marginBottom: 14 }}>
                  <p style={{ fontSize: 11, color: C.info, lineHeight: 1.5 }}>💡 Open the Shopify order page → Ctrl+A (Select All) → Ctrl+C (Copy) → Paste below</p>
                </div>
                <textarea value={pasteText} onChange={e => setPasteText(e.target.value)} placeholder={"Paste the Shopify order page text here...\n\nYou should see content like:\n#E10077  Paid  Fulfilled\nCustomer: Marina Crystal\nBATMAN 60 minutes $354.00\nThe party is on April 15th at 10am\n..."}
                  style={{ width: "100%", minHeight: 280, padding: 16, borderRadius: 12, border: `1px solid ${C.bd}`, background: C.sf, color: C.tx, fontSize: 12, fontFamily: "inherit", resize: "vertical", lineHeight: 1.5 }} />
                <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
                  <button onClick={handlePaste} disabled={pasteText.trim().length < 50} style={{
                    flex: 1, padding: "12px", borderRadius: 8, border: "none",
                    background: pasteText.trim().length < 50 ? C.bd : `linear-gradient(135deg,${C.pri},${C.acc})`,
                    color: "#fff", fontWeight: 700, fontSize: 13, cursor: pasteText.trim().length < 50 ? "not-allowed" : "pointer",
                    fontFamily: "inherit", opacity: pasteText.trim().length < 50 ? .5 : 1,
                  }}>
                    Extract Data → {pasteText.length > 0 && `(${pasteText.length} chars)`}
                  </button>
                  <button onClick={() => { setPasteMode(false); setPasteText(""); }} style={{ padding: "12px 20px", borderRadius: 8, border: `1px solid ${C.bd}`, background: "transparent", color: C.txM, fontSize: 12, cursor: "pointer", fontFamily: "inherit" }}>Cancel</button>
                </div>
              </div>
            )}

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginTop: 28 }}>
              {[
                { i: "🔍", t: "Rules + AI", d: "40+ regex patterns first, Claude AI for gaps" },
                { i: "🌐", t: "EN + FR", d: "Bilingual field extraction" },
                { i: "✏️", t: "Human Review", d: "Edit every field before export" },
              ].map((c, idx) => (
                <div key={idx} style={{ background: C.sf2, borderRadius: 10, padding: "16px 14px", border: `1px solid ${C.bd}` }}>
                  <div style={{ fontSize: 20, marginBottom: 6 }}>{c.i}</div>
                  <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 3, fontFamily: "'Space Grotesk',sans-serif" }}>{c.t}</div>
                  <div style={{ fontSize: 10, color: C.txD }}>{c.d}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ═══ PROCESSING ═══ */}
        {step === "processing" && (
          <div style={{ maxWidth: 560, margin: "56px auto", textAlign: "center", animation: "fadeIn .3s" }}>
            <div style={{ width: 52, height: 52, borderRadius: 26, margin: "0 auto 20px", border: `3px solid ${C.bd}`, borderTopColor: C.pri, animation: "spin .8s linear infinite" }}/>
            <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 6, fontFamily: "'Space Grotesk',sans-serif" }}>{busyMsg}</h2>
            <p style={{ fontSize: 12, color: C.txM, marginBottom: 24 }}>{fileName}</p>
            <div style={{ background: C.sf, borderRadius: 10, border: `1px solid ${C.bd}`, padding: 16, textAlign: "left" }}>
              {log.map((l, i) => (
                <div key={i} style={{ display: "flex", gap: 8, padding: "4px 0", fontSize: 11, color: l.t === "err" ? C.err : l.t === "warn" ? C.warn : C.txM }}>
                  <span>{l.t === "ok" ? "✅" : l.t === "warn" ? "⚠️" : l.t === "err" ? "❌" : "ℹ️"}</span>
                  <span style={{ color: C.txD, minWidth: 52 }}>{l.ts}</span>
                  <span>{l.m}</span>
                </div>
              ))}
              {busy && <div style={{ display: "flex", gap: 4, padding: "6px 0" }}>{[0,1,2].map(i => <div key={i} style={{ width: 5, height: 5, borderRadius: 3, background: C.pri, animation: `pulse 1s ease ${i*.15}s infinite` }}/>)}</div>}
            </div>
          </div>
        )}

        {/* ═══ REVIEW ═══ */}
        {step === "review" && (
          <div style={{ animation: "fadeIn .4s" }}>
            {pdfErr && (
              <div style={{ background: C.warnB, border: `1px solid ${C.warn}44`, borderRadius: 10, padding: "14px 18px", marginBottom: 16 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: C.warn, marginBottom: 4 }}>⚠️ Notice</div>
                <div style={{ fontSize: 11, color: C.tx, lineHeight: 1.5, marginBottom: 8 }}>{pdfErr}</div>
                <button onClick={() => { reset(); setPasteMode(true); }} style={{ padding: "6px 14px", borderRadius: 6, border: `1px solid ${C.warn}`, background: `${C.warn}20`, color: C.warn, fontSize: 11, cursor: "pointer", fontWeight: 600, fontFamily: "inherit" }}>
                  📋 Try Paste Mode
                </button>
              </div>
            )}

            {/* Stats */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(5,1fr)", gap: 10, marginBottom: 18 }}>
              {[
                { l: "Fields", v: `${filled}/${FIELD_DEFS.length}`, c: C.pri, b: C.priB },
                { l: "High Conf.", v: hiConf, c: C.ok, b: C.okB },
                { l: "Errors", v: errs, c: errs ? C.err : C.ok, b: errs ? C.errB : C.okB },
                { l: "Warnings", v: warns, c: warns ? C.warn : C.ok, b: warns ? C.warnB : C.okB },
                { l: "Contract Name", v: contractName(data), c: C.tx, b: C.infoB, sm: true },
              ].map((s, i) => (
                <div key={i} style={{ background: s.b, borderRadius: 9, padding: "12px 14px", border: `1px solid ${s.c}22` }}>
                  <div style={{ fontSize: 9, color: C.txD, textTransform: "uppercase", letterSpacing: ".08em", marginBottom: 3 }}>{s.l}</div>
                  <div style={{ fontSize: s.sm ? 11 : 20, fontWeight: 700, color: s.c, fontFamily: s.sm ? "inherit" : "'Space Grotesk',sans-serif" }}>{s.v}</div>
                </div>
              ))}
            </div>

            {/* Issues */}
            {issues.length > 0 && (
              <div style={{ background: errs ? C.errB : C.warnB, borderRadius: 9, padding: "12px 16px", marginBottom: 16, border: `1px solid ${errs ? C.err : C.warn}33` }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: errs ? C.err : C.warn, marginBottom: 6 }}>
                  {errs > 0 ? `⚠️ ${errs} required field(s) missing — click to fill` : `${warns} field(s) need review`}
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                  {issues.map((iss, i) => (
                    <span key={i} onClick={() => setEditing(iss.field)} style={{ fontSize: 10, padding: "2px 7px", borderRadius: 4, cursor: "pointer", background: `${iss.severity === "error" ? C.err : C.warn}20`, color: iss.severity === "error" ? C.err : C.warn, border: `1px solid ${iss.severity === "error" ? C.err : C.warn}33` }}>
                      {iss.msg}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: "grid", gridTemplateColumns: "1fr 300px", gap: 16 }}>
              {/* Fields */}
              <div>
                {Object.entries(GROUPS).map(([gk, gv]) => {
                  const gf = FIELD_DEFS.filter(f => f.group === gk);
                  const gFilled = gf.filter(f => data[f.key]?.value).length;
                  const isOpen = activeGroup === gk || activeGroup === null;
                  return (
                    <div key={gk} style={{ background: C.sf, borderRadius: 10, border: `1px solid ${C.bd}`, marginBottom: 12, overflow: "hidden" }}>
                      <div onClick={() => setActiveGroup(activeGroup === gk ? null : gk)} style={{ padding: "10px 16px", borderBottom: isOpen ? `1px solid ${C.bd}` : "none", display: "flex", alignItems: "center", gap: 7, background: C.sf2, cursor: "pointer", userSelect: "none" }}>
                        <span style={{ fontSize: 14 }}>{gv.icon}</span>
                        <span style={{ fontSize: 12, fontWeight: 700, fontFamily: "'Space Grotesk',sans-serif" }}>{gv.label}</span>
                        <span style={{ fontSize: 10, color: C.txD, marginLeft: "auto" }}>{gFilled}/{gf.length}</span>
                        <span style={{ fontSize: 10, color: C.txD, transform: isOpen ? "rotate(180deg)" : "none", transition: ".2s" }}>▼</span>
                      </div>
                      {isOpen && <div style={{ padding: "2px 0" }}>
                        {gf.map(field => {
                          const d = data[field.key];
                          const st = fieldSt(field.key);
                          const isEd = editing === field.key;
                          return (
                            <div key={field.key} className="hr" style={{ display: "grid", gridTemplateColumns: "160px 1fr auto", alignItems: "center", padding: "8px 16px", background: isEd ? C.priB : "transparent", transition: "background .15s" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                                <span style={{ width: 6, height: 6, borderRadius: 3, flexShrink: 0, background: dotColor(st) }}/>
                                <span style={{ fontSize: 11, color: C.txM, fontWeight: field.required ? 600 : 400 }}>{field.label}{field.required && <span style={{ color: C.err }}>*</span>}</span>
                              </div>
                              <div style={{ padding: "0 10px" }}>
                                {isEd ? (
                                  <input autoFocus defaultValue={d?.value || ""} onKeyDown={e => { if (e.key === "Enter") updateField(field.key, e.target.value); if (e.key === "Escape") setEditing(null); }} onBlur={e => updateField(field.key, e.target.value)}
                                    style={{ width: "100%", padding: "5px 8px", background: C.bg, border: `1px solid ${C.bdA}`, borderRadius: 5, color: C.tx, fontSize: 12, fontFamily: "inherit" }} />
                                ) : (
                                  <div onClick={() => setEditing(field.key)} style={{ fontSize: 12, color: d?.value ? C.tx : C.txD, cursor: "pointer", padding: "3px 0", fontStyle: d?.value ? "normal" : "italic", minHeight: 22 }}>
                                    {d?.value || "Click to add..."}
                                  </div>
                                )}
                              </div>
                              <div style={{ display: "flex", alignItems: "center", gap: 5, minWidth: 90, justifyContent: "flex-end" }}>
                                {d?.source && <span style={{ fontSize: 8, padding: "1px 5px", borderRadius: 3, background: `${SRC_C[d.source]}18`, color: SRC_C[d.source], fontWeight: 700, letterSpacing: ".05em" }}>{SRC_L[d.source]}</span>}
                                {d?.confidence != null && <span style={{ fontSize: 9, color: d.confidence >= .9 ? C.ok : d.confidence >= .7 ? C.warn : C.err, fontWeight: 600 }}>{Math.round(d.confidence * 100)}%</span>}
                                <span onClick={() => setEditing(field.key)} style={{ cursor: "pointer", fontSize: 12, color: C.txD, padding: "2px 4px" }} onMouseEnter={e => e.target.style.color = C.pri} onMouseLeave={e => e.target.style.color = C.txD}>✎</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>}
                    </div>
                  );
                })}
              </div>

              {/* Sidebar */}
              <div>
                <div style={{ background: C.sf, borderRadius: 10, border: `1px solid ${C.bd}`, padding: 16, marginBottom: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 14, fontFamily: "'Space Grotesk',sans-serif" }}>Export</div>
                  <button onClick={exportCSV} style={{ width: "100%", padding: "11px", borderRadius: 7, border: "none", background: errs ? `linear-gradient(135deg,${C.warn},${C.err})` : `linear-gradient(135deg,${C.pri},${C.acc})`, color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", transition: "transform .15s" }}
                    onMouseOver={e => e.target.style.transform = "translateY(-1px)"} onMouseOut={e => e.target.style.transform = "none"}>
                    📥 Download CSV
                  </button>
                  {errs > 0 && <p style={{ fontSize: 10, color: C.warn, marginTop: 6, textAlign: "center" }}>⚠️ {errs} required field(s) missing</p>}
                  {history.length > 0 && <p style={{ fontSize: 10, color: C.txD, marginTop: 6, textAlign: "center" }}>{history.length} prior record(s)</p>}
                </div>

                <div style={{ background: C.sf, borderRadius: 10, border: `1px solid ${C.bd}`, padding: 16, marginBottom: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 10, fontFamily: "'Space Grotesk',sans-serif" }}>Extraction Log</div>
                  <div style={{ maxHeight: 180, overflow: "auto" }}>
                    {log.map((l, i) => (
                      <div key={i} style={{ fontSize: 10, padding: "3px 0", color: l.t === "err" ? C.err : l.t === "warn" ? C.warn : C.txM, display: "flex", gap: 5 }}>
                        <span>{l.t === "ok" ? "✅" : l.t === "warn" ? "⚠️" : l.t === "err" ? "❌" : "ℹ️"}</span>
                        <span>{l.m}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div style={{ background: C.sf, borderRadius: 10, border: `1px solid ${C.bd}`, overflow: "hidden" }}>
                  <button onClick={() => setShowRaw(!showRaw)} style={{ width: "100%", padding: "12px 16px", background: "transparent", border: "none", color: C.txM, fontSize: 11, cursor: "pointer", fontFamily: "inherit", textAlign: "left", display: "flex", justifyContent: "space-between" }}>
                    <span>📝 Raw Text ({pdfText.length} chars)</span><span>{showRaw ? "▼" : "▶"}</span>
                  </button>
                  {showRaw && (
                    <div style={{ padding: "0 16px 16px", maxHeight: 260, overflow: "auto" }}>
                      <pre style={{ fontSize: 9, color: C.txD, whiteSpace: "pre-wrap", wordBreak: "break-word", margin: 0, lineHeight: 1.4 }}>{pdfText || "—"}</pre>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
