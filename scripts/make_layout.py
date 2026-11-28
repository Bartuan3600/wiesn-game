#!/usr/bin/env python3
"""Emit js/layout.js from the georeferenced 2026 Wiesn plan.

Page space of the official München Tourismus plan (not shipped):
  +x right = north, +y down = east, up = west.
Anchors: Bavaria label → statue, Esperantoplatz → east gate.
Meadow ring: OSM way 23655360. Metres, origin at the ring centroid.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
meadow = json.loads(Path("/tmp/wiesn-ref/meadow.json").read_text())
raw = [(round(e, 1), round(n, 1)) for e, n in meadow["pts"]]
# drop the duplicate closing point; ensure CCW in (E, N)
if raw[0] == raw[-1]:
    raw = raw[:-1]
area = 0.0
for i in range(len(raw)):
    a, b = raw[i], raw[(i + 1) % len(raw)]
    area += a[0] * b[1] - b[0] * a[1]
if area < 0:
    raw = list(reversed(raw))
MEADOW = raw


def inside(e, n, ring=MEADOW):
    hit = False
    j = len(ring) - 1
    for i in range(len(ring)):
        ae, an = ring[i]
        be, bn = ring[j]
        if (an > n) != (bn > n) and e < (be - ae) * (n - an) / (bn - an + 1e-12) + ae:
            hit = not hit
        j = i
    return hit


def corners(e, n, ew, ns, pad=0.0):
    hw, hd = ew / 2 + pad, ns / 2 + pad
    return [(e - hw, n - hd), (e + hw, n - hd), (e + hw, n + hd), (e - hw, n + hd)]


def box_inside(e, n, ew, ns, pad=0.0):
    return all(inside(x, y) for x, y in corners(e, n, ew, ns, pad))


def overlap(a, b, gap=2.0):
    return abs(a["e"] - b["e"]) < (a["ew"] + b["ew"]) / 2 + gap and abs(a["n"] - b["n"]) < (
        a["ns"] + b["ns"]
    ) / 2 + gap


# Straight Wirtsbudenstraße: west-row east face at E=-8, east-row west face at E=22.
# Centres follow the 2026 plan order, northward from Matthias-Pschorr-Straße.
tents = [
    # West row, door toward the street (east). Depth is east-west.
    dict(id="paulaner", name="Paulaner Festzelt", short="Paulaner", e=-43, n=-70, ew=70, ns=64,
         wall="#f6f1e4", roof="#1c3f73", trim="#d7c39a", door="east", wallH=6.6, ridge=11.5, cupola=True, wood=False, kind="big"),
    dict(id="schottenhamel", name="Schottenhamel", short="Schottenhamel", e=-46, n=50, ew=76, ns=66,
         wall="#f7f2e6", roof="#9d1c28", trim="#f0d48a", door="east", wallH=6.8, ridge=12.2, cupola=True, wood=False, kind="big"),
    dict(id="hacker", name="Hacker-Festzelt", short="Hacker", e=-52, n=156, ew=84, ns=50,
         wall="#f4efe2", roof="#2c6b3a", trim="#e6c56a", door="east", wallH=6.4, ridge=11.2, cupola=False, wood=False, kind="big"),
    dict(id="hofbraeu", name="Hofbräu-Festzelt", short="Hofbräu", e=-47, n=252, ew=80, ns=62,
         wall="#f7f3e8", roof="#3c86c8", trim="#f2f6fb", door="east", wallH=7.0, ridge=13.0, cupola=True, wood=False, kind="big"),
    dict(id="armbrust", name="Armbrustschützenzelt", short="Armbrust", e=-32, n=328, ew=52, ns=46,
         wall="#f3eee4", roof="#7a3428", trim="#e7d7bf", door="east", wallH=6.4, ridge=11.0, cupola=False, wood=False, kind="big"),
    dict(id="marstall", name="Marstall", short="Marstall", e=-16, n=386, ew=36, ns=28,
         wall="#f3ecdf", roof="#b08948", trim="#6e2430", door="east", wallH=6.0, ridge=9.6, cupola=False, wood=False, kind="big"),
    # Set back west of Paulaner, toward the slope.
    dict(id="schuetzen", name="Schützen-Festzelt", short="Schützenzelt", e=-128, n=-68, ew=46, ns=62,
         wall="#f7f3ea", roof="#f3efe4", trim="#2f5d3a", door="east", wallH=6.2, ridge=10.4, cupola=False, wood=False, kind="big"),
    # East row, door toward the street (west).
    dict(id="loewen", name="Löwenbräu-Festzelt", short="Löwenbräu", e=60, n=-70, ew=76, ns=58,
         wall="#f6f1e4", roof="#e0b03a", trim="#8a2e22", door="west", wallH=6.6, ridge=11.6, cupola=True, wood=False, kind="big"),
    dict(id="braeurosl", name="Pschorr-Bräurosl", short="Bräurosl", e=60, n=44, ew=76, ns=58,
         wall="#f7f2e6", roof="#c45b78", trim="#f0d5c8", door="west", wallH=6.6, ridge=11.4, cupola=False, wood=False, kind="big"),
    dict(id="augustiner", name="Augustiner-Festhalle", short="Augustiner", e=62, n=158, ew=78, ns=60,
         wall="#c9a36a", roof="#1e4d32", trim="#5c3b22", door="west", wallH=6.8, ridge=12.0, cupola=True, wood=True, kind="big"),
    dict(id="ochsen", name="Ochsenbraterei", short="Ochsenbraterei", e=56, n=286, ew=70, ns=52,
         wall="#f4ece2", roof="#7c2f24", trim="#e6c9a2", door="west", wallH=6.4, ridge=11.0, cupola=False, wood=False, kind="big"),
    dict(id="vroni", name="Fischer-Vroni", short="Fischer-Vroni", e=48, n=378, ew=52, ns=40,
         wall="#f5f2ea", roof="#1f6f78", trim="#d5ecee", door="west", wallH=6.0, ridge=9.8, cupola=False, wood=False, kind="big"),
    # Off the main row.
    dict(id="kaefer", name="Käfer Wiesn-Schänke", short="Käfer", e=-96, n=-168, ew=44, ns=34,
         wall="#f6f3ec", roof="#1c3a32", trim="#d4b15a", door="north", wallH=5.6, ridge=9.2, cupola=False, wood=False, kind="big"),
    dict(id="weinzelt", name="Kufflers Weinzelt", short="Weinzelt", e=112, n=-162, ew=52, ns=38,
         wall="#f6f1e8", roof="#6e2a4a", trim="#e7d0c4", door="west", wallH=5.8, ridge=9.4, cupola=False, wood=False, kind="big"),
    # Oide Wiesn.
    dict(id="tradition", name="Festzelt Tradition", short="Tradition", e=-58, n=-352, ew=64, ns=72,
         wall="#f3e6cc", roof="#c4893a", trim="#6b4226", door="north", wallH=6.2, ridge=10.6, cupola=True, wood=True, kind="oide"),
    dict(id="museum", name="Museumszelt", short="Museumszelt", e=-46, n=-448, ew=40, ns=34,
         wall="#f7f1e2", roof="#e6d7b0", trim="#6b5344", door="north", wallH=5.4, ridge=8.6, cupola=False, wood=True, kind="oide"),
    dict(id="liesl", name="Schützenliesl", short="Schützenliesl", e=-132, n=-408, ew=38, ns=34,
         wall="#f6efe4", roof="#a8525a", trim="#f0d8c8", door="east", wallH=5.4, ridge=8.6, cupola=False, wood=True, kind="oide"),
    dict(id="boandl", name="Boandlkramerei", short="Boandlkramerei", e=-136, n=-356, ew=40, ns=36,
         wall="#efe4d4", roof="#6b4226", trim="#e6d2b0", door="east", wallH=5.4, ridge=8.8, cupola=False, wood=True, kind="oide"),
    # Service centre west of Schottenhamel.
    dict(id="service", name="Servicezentrum", short="Service", e=-112, n=36, ew=28, ns=44,
         wall="#ece7df", roof="#d7d3cc", trim="#2f6b4f", door="east", wallH=5.2, ridge=6.4, cupola=False, wood=False, kind="service"),
]

rides = [
    dict(id="riesenrad", name="Riesenrad", e=34, n=-268, ew=50, ns=14, kind="wheel"),
    dict(id="looping", name="Olympia Looping", e=214, n=-300, ew=86, ns=34, kind="loop"),
    dict(id="teufelsrad", name="Teufelsrad", e=186, n=-58, ew=26, ns=26, kind="disc"),
    dict(id="alpina", name="Alpinabahn", e=292, n=-6, ew=26, ns=78, kind="coaster"),
    dict(id="bayern", name="Bayern Tower", e=98, n=-214, ew=16, ns=16, kind="tower"),
    dict(id="skyfall", name="Skyfall", e=248, n=-148, ew=16, ns=16, kind="tower"),
    dict(id="wildwasser", name="Wildwasserbahn", e=252, n=206, ew=34, ns=46, kind="flume"),
    dict(id="maus", name="Wilde Maus", e=270, n=258, ew=40, ns=36, kind="coaster"),
    dict(id="verne", name="Jules-Verne-Tower", e=176, n=372, ew=16, ns=16, kind="tower"),
    dict(id="archibald", name="Dr. Archibald", e=150, n=-206, ew=28, ns=28, kind="ghost"),
    # The 2026 sheet shows many unnamed red rides; this pendulum stands in that row.
    dict(id="pendel", name="Chaos Pendel", e=196, n=168, ew=30, ns=22, kind="pendulum"),
    dict(id="karussell", name="Karussell", e=40, n=-188, ew=22, ns=22, kind="spinner"),
    dict(id="spinner2", name="Wellenflug", e=232, n=78, ew=24, ns=24, kind="spinner"),
    dict(id="spinner3", name="Kettenkarussell", e=188, n=300, ew=22, ns=22, kind="spinner"),
    dict(id="spinner4", name="Autodrom", e=210, n=-28, ew=28, ns=20, kind="spinner"),
]

small_names = [
    ("feisinger", "Feisingers Kas- und Weinstubn", "Feisinger"),
    ("gloeckle", "Glöckle Wirt", "Glöckle"),
    ("heinz", "Heinz Wurstbraterei", "Heinz"),
    ("poschner", "Hühnerbraterei Poschner", "Poschner"),
    ("hahn", "Goldener Hahn", "Goldener Hahn"),
    ("haxn", "Hochreiters Haxenbraterei", "Haxenbraterei"),
    ("schiebl", "Schiebl’s Kaffeehaferl", "Kaffeehaferl"),
    ("murr", "Vinzenzmurr Metzger Stubn", "Vinzenzmurr"),
    ("floesser", "Bartls Flößerstadl", "Flößerstadl"),
    ("kalbs", "Kalbsbraterei", "Kalbsbraterei"),
    ("ammer", "Ammer Hühnerbraterei", "Ammer"),
    ("bodo", "Bodo’s Cafézelt", "Bodo"),
    ("knoedel", "Münchner Knödelei", "Knödelei"),
    ("rischart", "Rischart’s Café", "Rischart"),
    ("theres", "Café Theres", "Café Theres"),
    ("heimer", "Heimer Entenbraterei", "Heimer"),
    ("wildstubn", "Wildstuben", "Wildstuben"),
    ("bratwurst", "Zur Bratwurst", "Bratwurst"),
    ("fischbada", "Fisch-Bäda", "Fisch-Bäda"),
    ("schichtl", "Wirtshaus im Schichtl", "Schichtl"),
    ("guglhupf", "Wiesn Guglhupf", "Guglhupf"),
]
stall_slots = []
for n in range(-250, 340, 30):
    stall_slots.append((156, n, "east"))
for n in range(-230, 320, 34):
    stall_slots.append((202, n, "west"))
# a few along the south side of Wirtsbudenstraße's cross streets, west of the ride strip
for n in (-120, -20, 96, 220, 330):
    stall_slots.append((40, n, "north"))

blocks = tents + rides
placed = []
for (sid, name, short), (e, n, door) in zip(small_names, stall_slots):
    stall = dict(id=sid, name=name, short=short, e=e, n=n, ew=16, ns=12,
                 wall="#f4efe4", roof="#8c3a32", trim="#f0d9a0", door=door,
                 wallH=3.4, ridge=4.6, cupola=False, wood=False, kind="stall")
    # nudge north until it fits
    for shift in range(0, 12):
        stall["n"] = n + shift * 3
        if any(overlap(stall, b, 3.5) for b in blocks + placed):
            continue
        if not box_inside(stall["e"], stall["n"], stall["ew"], stall["ns"], 1):
            continue
        placed.append(stall)
        break
    else:
        found = False
        for ee in range(80, 240, 8):
            for nn in range(-260, 360, 8):
                stall["e"], stall["n"] = ee, nn
                if any(overlap(stall, b, 3.5) for b in blocks + placed):
                    continue
                if not box_inside(ee, nn, stall["ew"], stall["ns"], 1):
                    continue
                placed.append(stall)
                found = True
                break
            if found:
                break
        if not found:
            print("UNPLACED", name)

tents = tents + placed

print("--- containment ---")
bad = 0
for b in tents + rides:
    ok = box_inside(b["e"], b["n"], b["ew"], b["ns"], 0.5)
    flag = "OK" if ok else "OUT"
    if not ok:
        bad += 1
        # which corners
        miss = [c for c in corners(b["e"], b["n"], b["ew"], b["ns"]) if not inside(*c)]
        print(f"  {flag} {b['name']:28} E={b['e']} N={b['n']} miss={miss}")
    else:
        print(f"  {flag} {b['id']}")
print("outside", bad, "stalls", len(placed))

print("--- overlaps ---")
bodies = [b for b in tents + rides if b.get("kind") != "stall"]
for i, a in enumerate(bodies):
    for b in bodies[i + 1 :]:
        if overlap(a, b, 1.0):
            print(f"  OVERLAP {a['id']} / {b['id']}")

# Spawn: north end of the avenue, inside, clear of tents.
spawn = dict(e=8, n=408, yaw=0)
print("spawn inside", inside(spawn["e"], spawn["n"]), "clear", not any(overlap(dict(e=7, n=400, ew=2, ns=2), t, 0.4) for t in tents))

# Gates: step inside from the boundary.
def max_inside_north(e, n0=200, n1=520):
    best = None
    n = n0
    while n < n1:
        if inside(e, n):
            best = n
        n += 2
    return best

def max_inside_east(n, e0=200, e1=420):
    best = None
    e = e0
    while e < e1:
        if inside(e, n):
            best = e
        e += 2
    return best

def min_inside_east(n, e0=-320, e1=0):
    best = None
    e = e1
    while e > e0:
        if inside(e, n):
            best = e
            break
        e -= 2
    # walk to the westernmost inside
    if best is None:
        return None
    while inside(best - 2, n):
        best -= 2
    return best

hn = max_inside_north(7)
print("avenue north edge", hn)
he = max_inside_east(-120)
print("east edge at n=-120", he)
hw = min_inside_east(-140)
print("west edge at n=-140", hw)
hw2 = min_inside_east(180)
print("west edge at n=180", hw2)

bavaria = dict(e=-214, n=-138)
ruhmes = dict(e=-242, n=-138, ew=22, ns=52)
print("bavaria", inside(bavaria["e"], bavaria["n"]), "hall", box_inside(ruhmes["e"], ruhmes["n"], ruhmes["ew"], ruhmes["ns"]))

# Streets as paved rectangles (centre, size).
streets = [
    dict(name="Wirtsbudenstraße", e=7, n=170, ew=30, ns=500),
    dict(name="Schaustellerstraße", e=178, n=40, ew=22, ns=560),
    dict(name="Matthias-Pschorr-Straße", e=20, n=-128, ew=280, ns=16),
    dict(name="Straße 1", e=100, n=332, ew=150, ns=14),
    dict(name="Straße 2", e=100, n=222, ew=150, ns=14),
    dict(name="Straße 3", e=100, n=100, ew=150, ns=14),
    dict(name="Straße 4", e=90, n=-12, ew=140, ns=14),
    dict(name="Straße 5", e=110, n=-230, ew=150, ns=14),
    dict(name="Straße C", e=-20, n=-200, ew=18, ns=70),
    dict(name="Straße E", e=210, n=-176, ew=140, ns=14),
    dict(name="Hans-Fischer-Straße", e=-170, n=-400, ew=16, ns=160),
]

places = [
    dict(name="Haupteingang", e=7, n=(hn - 14) if hn else 400, kind="gate"),
    dict(name="Esperantoplatz", e=(he - 16) if he else 320, n=-120, kind="gate"),
    dict(name="Zugang Oide Wiesn", e=8, n=-330, kind="gate"),
    dict(name="Zugang Oide Wiesn", e=-70, n=-300, kind="gate"),
    dict(name="Oide Wiesn", e=-90, n=-400, kind="area"),
    dict(name="Bavaria", e=bavaria["e"], n=bavaria["n"], kind="landmark"),
    dict(name="U-Bahn Theresienwiese", e=250, n=360, kind="ubahn", lines="U4 · U5"),
    dict(name="U-Bahn Schwanthalerhöhe", e=(hw2 + 18) if hw2 else -200, n=190, kind="ubahn", lines="U4 · U5"),
]
# Push subway entrances inside if needed.
for p in places:
    if not inside(p["e"], p["n"]):
        print("PLACE OUT", p["name"], p["e"], p["n"])

# Nudge ubahn Theresienwiese to the inside northeast edge.
def pull_inside(e, n):
    if inside(e, n):
        return e, n
    # step toward meadow centroid (0,0-ish, actually around 0,0 is centroid)
    for t in [i / 40 for i in range(41)]:
        ee = e * (1 - t)
        nn = n * (1 - t)
        if inside(ee, nn):
            return round(ee, 1), round(nn, 1)
    return e, n

for p in places:
    if p["kind"] in ("gate", "ubahn", "landmark", "area"):
        e, n = pull_inside(p["e"], p["n"])
        # landmarks we placed by hand should already be inside; only fix outs
        if not inside(p["e"], p["n"]):
            p["e"], p["n"] = e, n
            print("pulled", p["name"], e, n)

print("places:")
for p in places:
    print(f"  {p['name']:28} {p['e']:7} {p['n']:7} {'IN' if inside(p['e'], p['n']) else 'OUT'}")

def js(obj):
    return json.dumps(obj, ensure_ascii=False, indent=2)

funcs = r'''
/** West slope up to the Bavaria. Flat festival floor elsewhere. */
export function groundY(e) {
  const edge = -150;
  const far = -300;
  if (e >= edge) return 0;
  const t = Math.min(1, (edge - e) / (edge - far));
  return t * t * 16;
}

export function insideMeadow(e, n) {
  let hit = false;
  for (let i = 0, j = meadow.length - 1; i < meadow.length; j = i++) {
    const [ae, an] = meadow[i];
    const [be, bn] = meadow[j];
    if ((an > n) !== (bn > n) && e < ((be - ae) * (n - an)) / (bn - an) + ae) hit = !hit;
  }
  return hit;
}

/** Street or place name under a point, for the location plate. */
export function placeName(e, n) {
  let near = null;
  let nearD = 16;
  for (const p of places) {
    if (p.kind === "area") continue;
    const d = Math.hypot(e - p.e, n - p.n);
    if (d < nearD) { nearD = d; near = p.name; }
  }
  if (near) return near;
  if (e < -165 && Math.abs(n + 140) < 80) return "Bavaria";
  if (e < -20 && n < -280) return "Oide Wiesn";
  const order = streets.filter((s) => s.name !== "Wirtsbudenstraße" && s.name !== "Schaustellerstraße");
  const hit = (s) => Math.abs(e - s.e) <= s.ew / 2 + 4 && Math.abs(n - s.n) <= s.ns / 2 + 4;
  for (const s of order) if (hit(s)) return s.name;
  for (const s of streets) if (hit(s)) return s.name;
  if (e > 130) return "Schaustellerstraße";
  return "Theresienwiese";
}
'''

meadow_js = "export const meadow = [\n" + ",\n".join(f"  [{e}, {n}]" for e, n in MEADOW) + "\n];\n"
header = """// Metres. +X east, +Z south in the world (Three.js -Z is north).
// Positions from the Oktoberfest 2026 site plan, compass-aligned
// (north is to the right on that sheet) and fitted to the OSM meadow.
// Footprints follow published tent sizes where those are public,
// straightened so Wirtsbudenstraße stays a clear avenue.
// Brewery marks are not reproduced — roof colours are navigation only.

"""
body = "\n".join([
    meadow_js,
    f"export const spawn = {js(spawn)};\n",
    f"export const bavaria = {js(bavaria)};\n",
    f"export const ruhmeshalle = {js(ruhmes)};\n",
    f"export const tents = {js(tents)};\n",
    f"export const rides = {js(rides)};\n",
    f"export const streets = {js(streets)};\n",
    f"export const places = {js(places)};\n",
    funcs,
])
out = ROOT / "js" / "layout.js"
out.write_text(header + body)
print("wrote", out, "bytes", out.stat().st_size)
