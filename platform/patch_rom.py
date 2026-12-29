import json
import struct
import sys
from pathlib import Path

ROM_IN = Path(r"d:\Pokemon FireRed  Origins (1)\Pokemon_FireRed_Origins_eng.gba")
ROM_OUT = Path(r"d:\Pokemon FireRed  Origins (1)\Pokemon_FireRed_Origins_Custom.gba")
CONFIG_PATH = Path(r"d:\Pokemon FireRed  Origins (1)\firered_origins_config.json")

# BPRE WildPokemon slot weights (12 slots summing to 100)
SLOT_WEIGHTS = [20, 20, 10, 10, 10, 10, 5, 5, 4, 4, 1, 1]

# Map platform zone IDs -> BPRE (mapGroup, mapNum) list in gWildMonHeaders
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


def gen3_enc_text(s: str) -> bytes:
    tbl = {
        " ": 0x00, "!": 0xAB, "?": 0xAC, ".": 0xAD, "-": 0xAE,
        "'": 0xB4, ",": 0xB8, "\n": 0xFE, "\l": 0xFA, "\p": 0xFB,
    }
    out = []
    for c in s:
        if "A" <= c <= "Z":
            out.append(0xBB + ord(c) - ord("A"))
        elif "a" <= c <= "z":
            out.append(0xD5 + ord(c) - ord("a"))
        elif c in tbl:
            out.append(tbl[c])
        else:
            out.append(0x00)
    return bytes(out)


def replace_fixed_len_gen3(data: bytearray, start: int, end: int, old_str: str, new_str: str) -> int:
    old_b = gen3_enc_text(old_str)
    new_b = gen3_enc_text(new_str)
    if len(new_b) > len(old_b):
        new_b = new_b[:len(old_b)]
    elif len(new_b) < len(old_b):
        # Pad with 0x00 (space) or keep clean
        new_b = new_b + bytes([0x00] * (len(old_b) - len(new_b)))
    count = 0
    pos = start
    while True:
        idx = data.find(old_b, pos, end)
        if idx == -1:
            break
        data[idx : idx + len(old_b)] = new_b
        count += 1
        pos = idx + len(old_b)
    return count


def load_rom_species_map(data: bytes) -> dict[str, int]:
    base = 0x7238B4
    name_to_id = {}
    for i in range(1, 940):
        name = gen3_dec(data[base + i * 11 : base + (i + 1) * 11]).strip()
        if name and not all(c == "?" for c in name):
            key = "".join(c.lower() for c in name if c.isalnum())
            name_to_id.setdefault(key, i)
    return name_to_id


def resolve_species(name_to_id: dict[str, int], name: str, fallback_num: int) -> int:
    key = "".join(c.lower() for c in name if c.isalnum())
    if key in name_to_id:
        return name_to_id[key]
    return fallback_num


def build_12_slots(encounters: list[dict], name_to_id: dict[str, int]):
    total_w = sum(max(1, e.get("weight", 1)) for e in encounters)
    # Assign each of the 12 slots to encounters proportionally by weight
    targets = []
    for e in encounters:
        sp = resolve_species(name_to_id, e["name"], e["num"])
        share = (max(1, e.get("weight", 1)) / total_w) * 100.0
        targets.append({
            "sp": sp,
            "minLv": max(1, min(100, int(e.get("minLv", 5)))),
            "maxLv": max(1, min(100, int(e.get("maxLv", 10)))),
            "rem": share,
        })

    slots = []
    for sw in SLOT_WEIGHTS:
        best = max(targets, key=lambda t: t["rem"])
        best["rem"] -= sw
        slots.append((best["minLv"], best["maxLv"], best["sp"]))
    return slots


def main():
    cfg_path = Path(sys.argv[1]) if len(sys.argv) > 1 else CONFIG_PATH
    cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
    data = bytearray(ROM_IN.read_bytes())
    name_to_id = load_rom_species_map(data)

    # 1. Patch Starters:
    #    a) sStarterMon[3] at 0x3f5d2c: [starter0, starter2, starter1]
    #    b) Oak's Lab 3 Pokeball scripts (VAR_TEMP_2 = chosen mon, VAR_TEMP_3 = rival's mon)
    starters = cfg.get("starters", [])
    if len(starters) >= 3:
        s0 = resolve_species(name_to_id, starters[0]["name"], starters[0]["num"]) # replaces Bulbasaur
        s1 = resolve_species(name_to_id, starters[1]["name"], starters[1]["num"]) # replaces Charmander
        s2 = resolve_species(name_to_id, starters[2]["name"], starters[2]["num"]) # replaces Squirtle
        struct.pack_into("<HHH", data, 0x3F5D2C, s0, s2, s1)
        # Ball 1 (Bulbasaur slot): VAR_TEMP_2 = s0, VAR_TEMP_3 (rival) = s1
        struct.pack_into("<H", data, 0x169BB5, s0)
        struct.pack_into("<H", data, 0x169BBA, s1)
        # Ball 2 (Squirtle slot): VAR_TEMP_2 = s2, VAR_TEMP_3 (rival) = s0
        struct.pack_into("<H", data, 0x169D82, s2)
        struct.pack_into("<H", data, 0x169D87, s0)
        # Ball 3 (Charmander slot): VAR_TEMP_2 = s1, VAR_TEMP_3 (rival) = s2
        struct.pack_into("<H", data, 0x169DB8, s1)
        struct.pack_into("<H", data, 0x169DBD, s2)
        # Patch Oak's Lab Rival Trainer parties (Trainer 326=Bulba slot, 327=Charm slot, 325=Squirtle slot)
        struct.pack_into("<H", data, 0x23B7FC, s0)  # 0x23B7F8 + 4
        struct.pack_into("<H", data, 0x23B804, s1)  # 0x23B800 + 4
        struct.pack_into("<H", data, 0x23B7F4, s2)  # 0x23B7F0 + 4
        # Patch Oak's Lab dialogue names ("Bulbasaur", "Charmander", "Squirtle")
        replace_fixed_len_gen3(data, 0x18E100, 0x18E380, "Bulbasaur", starters[0]["name"])
        replace_fixed_len_gen3(data, 0x18E100, 0x18E380, "Charmander", starters[1]["name"])
        replace_fixed_len_gen3(data, 0x18E100, 0x18E380, "Squirtle", starters[2]["name"])
        print(f"Patched Starters (ROM + Oak's Lab + Rival + Dialogue) -> {starters[0]['name']} ({s0}), {starters[1]['name']} ({s1}), {starters[2]['name']} ({s2})")

    # 2. Index gWildMonHeaders (0x3c9cb8 .. 0x3ca708)
    headers = {}
    for off in range(0x3C9CB8, 0x3CA708, 20):
        mg, mn, _, land, water, rock, fish = struct.unpack_from("<BBHIIII", data, off)
        headers[(mg, mn)] = land

    patched_zones = 0
    for zone in cfg.get("zones", []):
        zid = zone.get("id")
        encs = zone.get("encounters", [])
        if zid not in ZONE_TO_MAPS or not encs:
            continue
        slots = build_12_slots(encs, name_to_id)
        for map_key in ZONE_TO_MAPS[zid]:
            land_ptr = headers.get(map_key, 0)
            if 0x08000000 <= land_ptr < 0x09000000:
                info_off = land_ptr - 0x08000000
                tab_ptr = struct.unpack_from("<I", data, info_off + 4)[0]
                if 0x08000000 <= tab_ptr < 0x09000000:
                    tab_off = tab_ptr - 0x08000000
                    for i, (min_lv, max_lv, sp) in enumerate(slots):
                        struct.pack_into("<BBH", data, tab_off + i * 4, min_lv, max_lv, sp)
                    patched_zones += 1

    print(f"Patched {patched_zones} wild grass/cave map tables.")
    ROM_OUT.write_bytes(data)
    print(f"Saved playable ROM: {ROM_OUT}")


if __name__ == "__main__":
    main()
