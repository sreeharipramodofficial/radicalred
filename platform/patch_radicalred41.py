import json
import struct
import sys
from pathlib import Path

ROM_IN = Path(r"d:\Pokemon FireRed  Origins (1)\rr41\radicalred 4.1.gba")
ROM_OUT = Path(r"d:\Pokemon FireRed  Origins (1)\RadicalRed41_Custom.gba")
CONFIG_PATH = Path(r"d:\Pokemon FireRed  Origins (1)\firered_origins_config (2).json")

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
    "viridian-forest": [(1, 0), (1, 127)],
    "mt-moon": [(1, 1), (1, 2), (1, 3)],
    "digletts-cave": [(1, 36), (1, 37)],
    "rock-tunnel": [(1, 81), (1, 82)],
    "pokemon-tower": [(1, 90), (1, 91), (1, 92), (1, 93), (1, 94)],
    "safari-zone": [(1, 63), (1, 64), (1, 65), (1, 66)],
    "seafoam-islands": [(1, 83), (1, 84), (1, 85), (1, 86)],
    "pokemon-mansion": [(1, 59), (1, 60), (1, 61), (1, 62)],
    "power-plant": [(1, 95)],
    "victory-road": [(1, 39), (1, 40), (1, 41)],
    "cerulean-cave": [(1, 72), (1, 73), (1, 74)],
    "sevii-islands": [(1, 97), (1, 98), (1, 99), (1, 100), (1, 109), (1, 123), (1, 125)],
}

ALIASES = {
    "centiskorch": "centskorch",
    "squawkabilly": "squawkbily",
    "flutterm ane": "fluttrmane",
    "fluttermane": "fluttrmane",
    "ironvaliant": "ironvalian",
    "roaringmoon": "roarinmoon",
    "ironboulder": "ironbouldr",
    "brambleghast": "bramblgast",
    "walkingwake": "walkinwake",
    "ironjugulis": "ironjuglis",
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
        elif x == 0xAD:
            res.append(".")
        elif x == 0xB4:
            res.append("'")
        elif x == 0xB5:
            res.append("M")
        elif x == 0xB6:
            res.append("F")
        else:
            res.append("?")
    return "".join(res)


TYPES = {
    0: "Normal", 1: "Fighting", 2: "Flying", 3: "Poison", 4: "Ground",
    5: "Rock", 6: "Bug", 7: "Ghost", 8: "Steel", 10: "Fire", 11: "Water",
    12: "Grass", 13: "Electric", 14: "Psychic", 15: "Ice", 16: "Dragon",
    17: "Dark", 23: "Fairy"
}


def load_expected_regional_types() -> dict[str, set[str]]:
    p = Path(__file__).resolve().parent / "data" / "pokemon_1025.js"
    if not p.exists():
        return {}
    txt = p.read_text(encoding="utf-8")
    mons = json.loads(txt[txt.find("[") : txt.rfind("]") + 1])
    out = {}
    for m in mons:
        k = "".join(c.lower() for c in m["name"].replace("’", "'") if c.isalnum())
        out[k] = set(m.get("types", []))
    return out


def load_rr41_species_map(data: bytes) -> tuple[dict[str, list[int]], dict[int, set[str]]]:
    base = 0x14042CC
    bs_base = 0x17B98EC
    name_to_ids: dict[str, list[int]] = {}
    sp_types: dict[int, set[str]] = {}
    for i in range(1, 1500):
        off = base + i * 11
        if off + 11 > len(data):
            break
        name = gen3_dec(data[off : off + 11]).strip()
        if not name or name.startswith("TEMP") or name.startswith("M ") or "?" in name or "Egg" in name:
            continue
        key = "".join(c.lower() for c in name if c.isalnum())
        name_to_ids.setdefault(key, []).append(i)
        t1 = TYPES.get(data[bs_base + i * 28 + 6], "")
        t2 = TYPES.get(data[bs_base + i * 28 + 7], "")
        sp_types[i] = {t1, t2} - {""}
    return name_to_ids, sp_types


def load_rr41_move_map(data: bytes) -> dict[str, int]:
    base = 0x10F3188
    mv_to_id = {}
    for i in range(1, 1000):
        off = base + i * 13
        if off + 13 > len(data):
            break
        name = gen3_dec(data[off : off + 13]).strip()
        if not name or "?" in name or name.startswith("-"):
            continue
        key = "".join(c.lower() for c in name if c.isalnum())
        mv_to_id.setdefault(key, i)
    return mv_to_id


def load_rr41_item_map(data: bytes) -> dict[str, int]:
    base = 0x3DB028
    it_to_id = {}
    for i in range(1, 800):
        off = base + i * 44
        if off + 44 > len(data):
            break
        name = gen3_dec(data[off : off + 14]).strip()
        if not name or "?" in name:
            continue
        key = "".join(c.lower() for c in name if c.isalnum())
        it_to_id.setdefault(key, i)
    return it_to_id


def load_rr41_ability_map(data: bytes) -> dict[str, int]:
    base = 0x10E32C0
    ab_to_id = {}
    for i in range(1, 320):
        off = base + i * 17
        if off + 17 > len(data):
            break
        name = gen3_dec(data[off : off + 17]).strip()
        if not name or "?" in name:
            continue
        key = "".join(c.lower() for c in name if c.isalnum())
        ab_to_id.setdefault(key, i)
    return ab_to_id


def resolve_species(
    name_to_ids: dict[str, list[int]],
    sp_types: dict[int, set[str]],
    expected_types: dict[str, set[str]],
    name: str,
) -> int | None:
    if not name:
        return None
    clean = name.replace("’", "'")
    key = "".join(c.lower() for c in clean if c.isalnum())

    # 1. Regional form handling (e.g. "Voltorb-Hisui", "Farfetch'd-Galar", "Raichu-Alola", "Wooper-Paldea")
    if "-" in clean:
        parts = ["".join(c.lower() for c in p if c.isalnum()) for p in clean.split("-")]
        is_regional = any(r in parts[1:] for r in ("hisui", "alola", "galar", "paldea"))
        if is_regional:
            base_key = ALIASES.get(parts[0], parts[0])
            cands = [i for i in name_to_ids.get(base_key, []) if i >= 900]
            exp = expected_types.get(key, set())
            if exp and cands:
                for c in cands:
                    if sp_types.get(c) == exp:
                        return c
            if cands:
                return cands[0]

    # 2. Exact match (pick first/base ID)
    if key in name_to_ids:
        return name_to_ids[key][0]
    if key in ALIASES and ALIASES[key] in name_to_ids:
        return name_to_ids[ALIASES[key]][0]

    # 3. Other hyphenated forms
    if "-" in clean:
        parts = ["".join(c.lower() for c in p if c.isalnum()) for p in clean.split("-")]
        if len(parts) == 2:
            for alt in (parts[1] + parts[0], parts[0] + parts[1][0]):
                if alt in name_to_ids:
                    return name_to_ids[alt][0]
        if parts[0] in name_to_ids:
            return name_to_ids[parts[0]][0]
    return None


def build_12_slots(encounters: list[dict], resolver):
    targets = []
    skipped = []
    for e in encounters:
        sp = resolver(e["name"])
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
    name_to_ids, sp_types = load_rr41_species_map(data)
    expected_types = load_expected_regional_types()
    ab_to_id = load_rr41_ability_map(data)
    mv_to_id = load_rr41_move_map(data)
    it_to_id = load_rr41_item_map(data)
    resolver = lambda nm: resolve_species(name_to_ids, sp_types, expected_types, nm)
    print(f"Loaded {len(name_to_ids)} species, {len(ab_to_id)} abilities, {len(mv_to_id)} moves, {len(it_to_id)} items.")

    # 1. Patch Oak's Lab Starters across ALL 9 Regions + their primary abilities in gBaseStats (0x17B98EC)
    reg_starters = cfg.get("regionalStarters") or {}
    kanto_list = reg_starters.get("kanto") or cfg.get("starters", [])
    if len(kanto_list) >= 3:
        s0 = resolver(kanto_list[0]["name"]) or 1
        s1 = resolver(kanto_list[1]["name"]) or 4
        s2 = resolver(kanto_list[2]["name"]) or 7
        for ball_off, sp in [(0x104FA29, s0), (0x104FA6D, s2), (0x104FAB1, s1)]:
            struct.pack_into("<H", data, ball_off + 0x0F, sp)
            struct.pack_into("<H", data, ball_off + 0x13, sp)
        print(f"Patched Kanto Starters -> {kanto_list[0]['name']} ({s0}), {kanto_list[1]['name']} ({s1}), {kanto_list[2]['name']} ({s2})")

    other_regions = ["johto", "hoenn", "sinnoh", "unova", "kalos", "alola", "galar", "paldea"]
    for r_idx, r_name in enumerate(other_regions):
        r_list = reg_starters.get(r_name)
        if not r_list or len(r_list) < 3:
            continue
        rs0 = resolver(r_list[0]["name"])
        rs1 = resolver(r_list[1]["name"])
        rs2 = resolver(r_list[2]["name"])
        for b_idx, sp in enumerate([rs0, rs2, rs1]):
            if sp is None:
                continue
            blk_off = 0x104FCAA + (r_idx * 3 + b_idx) * 14
            struct.pack_into("<H", data, blk_off + 3, sp)
            struct.pack_into("<H", data, blk_off + 7, sp)
        print(f"Patched {r_name.capitalize()} Starters -> {r_list[0]['name']} ({rs0}), {r_list[1]['name']} ({rs1}), {r_list[2]['name']} ({rs2})")

    # Patch configured starter abilities into gBaseStats (0x17B98EC + sp * 28, +22 = ability1)
    ab_patched = 0
    for r_list in [kanto_list, *[reg_starters.get(r, []) for r in other_regions]]:
        for st in r_list or []:
            sp = resolver(st.get("name", ""))
            ab_name = st.get("ability", "")
            if sp and ab_name:
                ab_key = "".join(c.lower() for c in ab_name if c.isalnum())
                ab_id = ab_to_id.get(ab_key)
                if ab_id and ab_id <= 255:
                    data[0x17B98EC + sp * 28 + 22] = ab_id
                    ab_patched += 1
    print(f"Patched {ab_patched} starter abilities in gBaseStats.")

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
        slots, skipped = build_12_slots(encs, resolver)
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

    # 3. Patch Gym Leaders, Elite Four, Rivals & Bosses in BOTH:
    #    a) RR 4.1 Custom Boss Trainer Table (0x1126330..0x1127c80, 60-byte entries, 28-byte mon structs)
    #    b) gTrainers (0x23EAC8, 40-byte entries) for non-boss route trainers
    trainer_ids_map = {
        "brock": [414, 56],
        "misty": [415, 48, 32],
        "lt-surge": [416, 51],
        "erika": [417, 65],
        "koga": [418],
        "blaine": [419],
        "sabrina": [420],
        "giovanni-gym": [349, 69],
        "giovanni-hideout": [348],
        "giovanni-silph": [349],
        "e4-lorelei": [77, 78, 410],
        "e4-bruno": [80, 81, 411],
        "e4-agatha": [83, 84, 412],
        "e4-lance": [86, 87, 413],
        "champion-blue": [438, 439, 440],
        "rival-oaks-lab": [326, 327, 328],
        "rival-route22": [329, 330, 331],
        "rival-cerulean": [332, 333, 334],
        "rival-ss-anne": [426, 427, 428],
        "rival-lavender": [429, 430, 431],
        "rival-silph": [432, 433, 434],
        "rival-route22-late": [435, 436, 437],
        "bug-catcher-forest": [103],
        "lass-route3": [115],
        "brendan-viridian": [43, 54],
        "falkner-pewter": [45, 43],
        "archer-mtmoon": [46, 53],
        "bugsy-cerulean": [47, 8, 75],
        "whitney-route11": [49, 76],
        "morty-lavender": [52, 28],
        "dojo-master-saffron": [317],
        "ariana-cerulean-cave": [40, 67],
        "clair-route23": [74],
    }

    # Index RR 4.1 Custom Trainer Table (0x1126330..0x1127c80) by tid
    rr_boss_entries: dict[int, list[int]] = {}
    for off in range(0x1126330, 0x1127C80, 60):
        tid_val = struct.unpack_from("<I", data, off + 0x18)[0]
        rr_boss_entries.setdefault(tid_val, []).append(off)

    learnsets = cfg.get("learnsets") or {}

    def get_mon_moves(mon: dict) -> tuple[int, int, int, int]:
        mv_names = mon.get("moves") or []
        if not mv_names:
            ls = learnsets.get(str(mon.get("num", "")), [])
            lv = int(mon.get("level", 10))
            eligible = [x["move"] for x in ls if x.get("level", 1) <= lv]
            mv_names = eligible[-4:] if eligible else ["Tackle"]
        ids = []
        for mn in mv_names[:4]:
            mk = "".join(c.lower() for c in str(mn) if c.isalnum())
            ids.append(mv_to_id.get(mk, 0))
        while len(ids) < 4:
            ids.append(0)
        return tuple(ids)

    free_cursor = 0x1FC6550
    patched_boss = 0
    patched_std = 0
    for tr in cfg.get("trainers", []):
        tids = trainer_ids_map.get(tr.get("id"))
        if not tids:
            continue
        valid_party = []
        for mon in tr.get("party", []):
            sp = resolver(mon.get("name", ""))
            if sp is not None:
                lv = max(1, min(100, int(mon.get("level", 10))))
                it_name = mon.get("heldItem", "None")
                it_id = 0 if not it_name or it_name == "None" else it_to_id.get("".join(c.lower() for c in it_name if c.isalnum()), 0)
                is_shiny = bool(mon.get("shiny"))
                moves4 = get_mon_moves(mon)
                valid_party.append((lv, sp, it_id, is_shiny, moves4))
        if not valid_party:
            continue

        for tid in tids:
            # 1) Patch RR 4.1 Custom Boss Table if tid exists there (28-byte mon struct)
            if tid in rr_boss_entries:
                party_off = free_cursor
                for lv, sp, it_id, is_shiny, (m1, m2, m3, m4) in valid_party:
                    shiny_flag = 0x2000 if is_shiny else 0x1000
                    # 28 bytes: sp(H), ab/nat(H), ivs(I), evs(6B), m1..m4(4H), item(H), flag(H), lv(H)
                    struct.pack_into(
                        "<HHI6BHHHHHHH",
                        data,
                        free_cursor,
                        sp, 0x0200, 0x3E0FFFFF,
                        0, 0, 0, 0, 0, 0,
                        m1, m2, m3, m4, it_id, shiny_flag, lv
                    )
                    free_cursor += 28
                for boff in rr_boss_entries[tid]:
                    struct.pack_into("<I", data, boff, len(valid_party))
                    struct.pack_into("<I", data, boff + 0x20, 0x08000000 + party_off)
                patched_boss += 1

            # 2) Also patch gTrainers (0x23EAC8 + tid * 40)
            party_off2 = free_cursor
            for lv, sp, it_id, _, _ in valid_party:
                struct.pack_into("<HHHH", data, free_cursor, 50, lv, sp, 0)
                free_cursor += 8
            t_off = 0x23EAC8 + tid * 40
            data[t_off] = 0x00
            data[t_off + 32] = len(valid_party)
            struct.pack_into("<I", data, t_off + 36, 0x08000000 + party_off2)
            patched_std += 1

    print(f"Patched {patched_boss} RR4.1 Boss Table entries & {patched_std} gTrainers entries.")
    ROM_OUT.write_bytes(data)
    print(f"Saved Radical Red 4.1 Custom ROM: {ROM_OUT}")


if __name__ == "__main__":
    main()
