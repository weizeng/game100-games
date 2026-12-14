#!/usr/bin/env python3
"""输出 {gameId: featuredRank} JSON。供 build-publish-assets / zipBundledGames 共用。

排序优先级：
  1. scripts/pinned-games.json 中登记的置顶推荐游戏（按配置顺序排在最前，不会被后续提交挤掉）
  2. 其余游戏按 games/<id>/index.html 的最近提交时间倒序填充剩余推荐位，最新一批更新不截断
"""
from __future__ import annotations

import json
import os
import subprocess
import sys

FEATURED_LIMIT = int(os.environ.get("FEATURED_LIMIT", "12"))


def load_pinned(root: str = ".") -> list[str]:
    path = os.path.join(root, "scripts", "pinned-games.json")
    if not os.path.isfile(path):
        return []
    try:
        data = json.load(open(path, encoding="utf-8"))
        raw = data.get("pinned", []) if isinstance(data, dict) else data
        if not isinstance(raw, list):
            return []
        seen: set[str] = set()
        out: list[str] = []
        for item in raw:
            gid = str(item).strip()
            if gid and gid not in seen:
                seen.add(gid)
                out.append(gid)
        return out
    except (OSError, ValueError):
        return []


def last_touch_unix(gid: str) -> int:
    try:
        out = subprocess.check_output(
            ["git", "log", "-1", "--format=%ct", "--", f"games/{gid}/index.html"],
            text=True,
            stderr=subprocess.DEVNULL,
        ).strip()
        return int(out) if out else 0
    except (subprocess.CalledProcessError, ValueError):
        return 0


def ranks(games_dir: str = "games", limit: int = FEATURED_LIMIT, root: str = ".") -> dict[str, int]:
    gids = []
    for gid in sorted(os.listdir(games_dir)):
        gdir = os.path.join(games_dir, gid)
        if os.path.isdir(gdir) and os.path.isfile(os.path.join(gdir, "meta.json")) and os.path.isfile(
            os.path.join(gdir, "index.html")
        ):
            gids.append(gid)
    valid = set(gids)
    pinned = [gid for gid in load_pinned(root) if gid in valid]
    pinned_set = set(pinned)
    rest = [gid for gid in gids if gid not in pinned_set]
    ranked_rest = sorted(((last_touch_unix(gid), gid) for gid in rest), key=lambda t: (-t[0], t[1]))
    # Keep the entire newest release together, without pinning it permanently.
    newest = max((ts for ts, _ in ranked_rest), default=0)
    batch = sum(1 for ts, _ in ranked_rest if ts == newest) if newest and limit > 0 else 0
    cap = max(limit, len(pinned) + batch)
    ordered = pinned + [gid for (_ts, gid) in ranked_rest]
    return {gid: i + 1 for i, gid in enumerate(ordered[:cap])}


if __name__ == "__main__":
    root = sys.argv[1] if len(sys.argv) > 1 else "."
    os.chdir(root)
    json.dump(ranks(root="."), sys.stdout, ensure_ascii=False)
    sys.stdout.write("\n")
