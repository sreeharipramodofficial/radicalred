import json
import struct
import sys
from pathlib import Path

ROM_IN = Path(r"d:\Pokemon FireRed  Origins (1)\rr41\radicalred 4.1.gba")
ROM_OUT = Path(r"d:\Pokemon FireRed  Origins (1)\RadicalRed41_Custom.gba")
CONFIG_PATH = Path(r"d:\Pokemon FireRed  Origins (1)\firered_origins_config (1).json")

SLOT_WEIGHTS = [20, 20, 10, 10, 10, 10, 5, 5, 4, 4, 1, 1]

ZONE_TO_MAPS = {
    "route-1": [(3, 19)],
    "route-2": [(3, 20)],
    "route-3": [(3, 21)],
    "route-4": [(3, 22)],
    "route-5": [(3, 23)],
    "route-6": [(3, 24)],
    "route-7": [(3, 25)],
    "route-8": [(3, 26)],
    "route-9": [(3, 27), (3, 28)],
    "route-11": [(3, 29)],
    "route-12-15": [(3, 30), (3, 31), (3, 32), (3, 33)],
    "route-16-18": [(3, 34), (3, 35), (3, 36)],
    "route-21": [(3, 39)],
    "route-22": [(3, 40)],
    "route-24": [(3, 42), (3, 43)],
    "viridian-forest": [(1, 0)],
    "mt-moon": [(1, 1), (1, 2), (1, 3)],
    "rock-tunnel": [(1, 37), (1, 38)],
    "pokemon-tower": [(1, 44), (1, 45), (1, 46), (1, 47), (1, 48)],
    "safari-zone": [(1, 49), (1, 50), (1, 51), (1, 52)],
    "seafoam-islands": [(1, 53), (1, 54), (1, 55), (1, 56), (1, 57)],
    "pokemon-mansion": [(1, 58), (1, 59), (1, 60), (1, 61)],
    "power-plant": [(1, 43)],
    "victory-road": [(1, 39), (1, 40), (1, 41)],
    "cerulean-cave": [(1, 62), (1, 63), (1, 64)],
}


def gen3_dec(b: bytes) -> str:
    res = []
    for x in b:
        if x == 0xFF:
            break
        elif 0xBB <= x <= 0xD4:
            res.append(chr(ord("A") + x - 0xBB))
        elif 0xD5 <= x <= 0xEE:
            res.append(chr(ord("a") + x - 0xD5))
        elif x == 0x00:
            res.append(" ")
        elif x == 0xAE:
            res.append("-")
        elif x == 0xB4:
            res.append("'")
        else:
            res.append("?")
    return "".join(res)


def load_rr41_species_map(data: bytes) -> dict[str, int]:
    base = 0x14042CC
    name_to_id = {}
    for i in range(1, 1500):
        off = base + i * 11
        if off + 11 > len(data):
            break
        name = gen3_dec(data[off : off + 11]).strip()
        if not name or name.startswith("TEMP") or name.startswith("M ") or "?" in name or "Egg" in name:
            continue
        key = "".join(c.lower() for c in name if c.isalnum())
        name_to_id.setdefault(key, i)
    return name_to_id


def resolve_species(name_to_id: dict[str, int], name: str) -> int | None:
    if not name:
        return None
    # Normalize curly apostrophes
    clean = name.replace("’", "'")
    key = "".join(c.lower() for c in clean if c.isalnum())
    if key in name_to_id:
        return name_to_id[key]
    # Try regional variants like "Voltorb-Hisui" -> "hisuivoltorb" or "voltorbh" or base "voltorb"
    if "-" in clean:
        parts = ["".join(c.lower() for c in p if c.isalnum()) for p in clean.split("-")]
        if len(parts) == 2:
            alt1 = parts[1] + parts[0]
            alt2 = parts[0] + parts[1][0]
            if alt1 in name_to_id:
                return name_to_id[alt1]
            if alt2 in name_to_id:
                return name_to_id[alt2]
        if parts[0] in name_to_id:
            return name_to_id[parts[0]]
    return None


def build_12_slots(encounters: list[dict], name_to_id: dict[str, int]):
    targets = []
    skipped = []
    for e in encounters:
        sp = resolve_species(name_to_id, e["name"])
        if sp is None:
            skipped.append(e["name"])
            continue
        targets.append({
            "sp": sp,
            "minLv": max(1, min(100, int(e.get("minLv", 5)))),
            "maxLv": max(1, min(100, int(e.get("maxLv", 10)))),
            "w": max(1, e.get("weight", 1)),
        })
    if not targets:
        return [], skipped
    total_w = sum(t["w"] for t in targets)
    for t in targets:
        t["rem"] = (t["w"] / total_w) * 100.0

    slots = []
    for sw in SLOT_WEIGHTS:
        best = max(targets, key=lambda t: t["rem"])
        best["rem"] -= sw
        slots.append((best["minLv"], best["maxLv"], best["sp"]))
    return slots, skipped


def index_wild_headers(data: bytes, start: int) -> dict[tuple[int, int], int]:
    headers = {}
    off = start
    while off + 20 <= len(data):
        mg, mn, _, land, water, rock, fish = struct.unpack_from("<BBHIIII", data, off)
        if mg == 0xFF and mn == 0xFF:
            break
        if mg > 45:
            break
        headers[(mg, mn)] = land
        off += 20
    return headers


def main():
    cfg_path = Path(sys.argv[1]) if len(sys.argv) > 1 else CONFIG_PATH
    cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
    data = bytearray(ROM_IN.read_bytes())
    name_to_id = load_rr41_species_map(data)
    print(f"Loaded {len(name_to_id)} species from Radical Red 4.1.")

    # 1. Patch Oak's Lab Starters across ALL 9 Regions (Kanto + Johto..Paldea)
    #    Kanto: Ball1=0x104fa29, Ball2=0x104fa6d, Ball3=0x104fab1 (setvar 0x5124 @ +0x0F, cry @ +0x14)
    #    Johto..Paldea: 8 regions * 3 blocks (14 bytes each) starting at 0x104fca7 (sp @ +3 and +7)
    #    Block order per region is [slot0 (Grass), slot2 (Water), slot1 (Fire)]
    reg_starters = cfg.get("regionalStarters") or {}
    kanto_list = reg_starters.get("kanto") or cfg.get("starters", [])
    if len(kanto_list) >= 3:
        s0 = resolve_species(name_to_id, kanto_list[0]["name"]) or 1
        s1 = resolve_species(name_to_id, kanto_list[1]["name"]) or 4
        s2 = resolve_species(name_to_id, kanto_list[2]["name"]) or 7
        for ball_off, sp in [(0x104FA29, s0), (0x104FA6D, s2), (0x104FAB1, s1)]:
            struct.pack_into("<H", data, ball_off + 0x0F, sp)
            struct.pack_into("<H", data, ball_off + 0x13, sp)
        print(f"Patched Kanto Starters -> {kanto_list[0]['name']} ({s0}), {kanto_list[1]['name']} ({s1}), {kanto_list[2]['name']} ({s2})")

    other_regions = ["johto", "hoenn", "sinnoh", "unova", "kalos", "alola", "galar", "paldea"]
    for r_idx, r_name in enumerate(other_regions):
        r_list = reg_starters.get(r_name)
        if not r_list or len(r_list) < 3:
            continue
        rs0 = resolve_species(name_to_id, r_list[0]["name"])
        rs1 = resolve_species(name_to_id, r_list[1]["name"])
        rs2 = resolve_species(name_to_id, r_list[2]["name"])
        for b_idx, sp in enumerate([rs0, rs2, rs1]):
            if sp is None:
                continue
            blk_off = 0x104FCA7 + (r_idx * 3 + b_idx) * 14
            struct.pack_into("<H", data, blk_off + 3, sp)
            struct.pack_into("<H", data, blk_off + 7, sp)
        print(f"Patched {r_name.capitalize()} Starters -> {r_list[0]['name']} ({rs0}), {r_list[1]['name']} ({rs1}), {r_list[2]['name']} ({rs2})")

    # 2. Patch Wild Encounters (Day=0x1166428, Night=0x1166ab8, Vanilla=0x72c984)
    day_headers = index_wild_headers(data, 0x1166428)
    night_headers = index_wild_headers(data, 0x1166AB8)
    van_headers = index_wild_headers(data, 0x72C984)

    patched_tables = 0
    all_skipped = set()
    for zone in cfg.get("zones", []):
        zid = zone.get("id")
        encs = zone.get("encounters", [])
        if zid not in ZONE_TO_MAPS or not encs:
            continue
        slots, skipped = build_12_slots(encs, name_to_id)
        all_skipped.update(skipped)
        if not slots:
            continue
        for map_key in ZONE_TO_MAPS[zid]:
            for hdrs in (day_headers, night_headers, van_headers):
                land_ptr = hdrs.get(map_key, 0)
                if 0x08000000 <= land_ptr < 0x0A000000:
                    info_off = land_ptr - 0x08000000
                    tab_ptr = struct.unpack_from("<I", data, info_off + 4)[0]
                    if 0x08000000 <= tab_ptr < 0x0A000000:
                        tab_off = tab_ptr - 0x08000000
                        for i, (min_lv, max_lv, sp) in enumerate(slots):
                            struct.pack_into("<BBH", data, tab_off + i * 4, min_lv, max_lv, sp)
                        patched_tables += 1

    print(f"Patched {patched_tables} Day/Night/Base wild grass & cave tables.")
    if all_skipped:
        print(f"Skipped unmapped species: {sorted(all_skipped)}")

    # 3. Patch Gym Leaders & Elite Four in gTrainers (0x23eaf0)
    trainer_id_map = {
        "brock": 413,
        "misty": 414,
        "lt-surge": 415,
        "erika": 416,
        "koga": 417,
        "blaine": 418,
        "sabrina": 419,
        "giovanni-gym": 349,
        "e4-lorelei": 409,
        "e4-bruno": 410,
        "e4-agatha": 411,
        "e4-lance": 412,
    }
    free_cursor = 0x1FC6550
    patched_trainers = 0
    for tr in cfg.get("trainers", []):
        tid = trainer_id_map.get(tr.get("id"))
        if not tid:
            continue
        valid_party = []
        for mon in tr.get("party", []):
            sp = resolve_species(name_to_id, mon.get("name", ""))
            if sp is not None:
                valid_party.append((max(1, min(100, int(mon.get("level", 10)))), sp))
        if not valid_party:
            continue
        party_off = free_cursor
        for lv, sp in valid_party:
            struct.pack_into("<HHHH", data, free_cursor, 50, lv, sp, 0)
            free_cursor += 8
        t_off = 0x23EAF0 + tid * 40
        data[t_off] = 0x00  # TrainerMonNoItemDefaultMoves
        data[t_off + 32] = len(valid_party)
        struct.pack_into("<I", data, t_off + 36, 0x08000000 + party_off)
        patched_trainers += 1

    print(f"Patched {patched_trainers} Gym Leader / Elite Four parties.")
    ROM_OUT.write_bytes(data)
    print(f"Saved Radical Red 4.1 Custom ROM: {ROM_OUT}")


if __name__ == "__main__":
    main()
