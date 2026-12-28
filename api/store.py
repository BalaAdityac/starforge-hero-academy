from __future__ import annotations

import json
import logging
import os
import pathlib
from datetime import datetime, timezone
from typing import Any

logger = logging.getLogger(__name__)

DATA_FILE = pathlib.Path(os.environ.get("STARFORGE_LOCAL_STORE", "./data/starforge_store.json"))


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class StarForgeStore:
    """Cloud Firestore (Native mode) repository with seamless local JSON fallback."""

    def __init__(self) -> None:
        self._db: Any | None = None
        self._use_firestore = False
        self._try_init_firestore()

    def _try_init_firestore(self) -> None:
        if os.environ.get("STARFORGE_LOCAL_ONLY", "").lower() in {"1", "true", "yes"}:
            return
        project_id = (
            os.environ.get("GOOGLE_CLOUD_PROJECT")
            or os.environ.get("GCP_PROJECT")
            or os.environ.get("FIRESTORE_PROJECT_ID")
        )
        if not project_id:
            logger.info("No GCP project env configured; using local JSON store at %s", DATA_FILE)
            return
        try:
            from google.cloud import firestore  # type: ignore[import-not-found]

            database = os.environ.get("FIRESTORE_DATABASE_ID", "(default)")
            self._db = firestore.Client(project=project_id, database=database)
            self._use_firestore = True
            logger.info("Connected to Cloud Firestore (project=%s, db=%s)", project_id, database)
        except Exception as exc:
            logger.warning("Firestore unavailable (%s); using local JSON store.", exc)
            self._db = None
            self._use_firestore = False

    def _read_local(self) -> dict[str, Any]:
        if not DATA_FILE.exists():
            return {"explorers": {}, "missions": {}}
        try:
            return json.loads(DATA_FILE.read_text(encoding="utf-8"))
        except Exception:
            return {"explorers": {}, "missions": {}}

    def _write_local(self, data: dict[str, Any]) -> None:
        DATA_FILE.parent.mkdir(parents=True, exist_ok=True)
        DATA_FILE.write_text(json.dumps(data, indent=2), encoding="utf-8")

    def save_mission(self, mission: dict[str, Any]) -> None:
        mid = mission["mission_id"]
        if self._use_firestore and self._db is not None:
            self._db.collection("missions").document(mid).set(mission)
            return
        data = self._read_local()
        data.setdefault("missions", {})[mid] = mission
        self._write_local(data)

    def get_mission(self, mission_id: str) -> dict[str, Any] | None:
        if self._use_firestore and self._db is not None:
            snap = self._db.collection("missions").document(mission_id).get()
            return snap.to_dict() if snap.exists else None
        data = self._read_local()
        return data.get("missions", {}).get(mission_id)

    def get_explorer(self, explorer_id: str) -> dict[str, Any]:
        default_doc = {
            "explorer_id": explorer_id,
            "callsign": "Comet-47",
            "age_band": "9-12",
            "total_xp": 0,
            "badges": [],
            "missions_completed": 0,
            "updated_at": _now_iso(),
        }
        if self._use_firestore and self._db is not None:
            snap = self._db.collection("explorers").document(explorer_id).get()
            return snap.to_dict() if snap.exists else default_doc
        data = self._read_local()
        return data.get("explorers", {}).get(explorer_id, default_doc)

    def upsert_explorer(
        self,
        explorer_id: str,
        callsign: str,
        age_band: str,
        xp_delta: int,
        completed_delta: int,
        badge_ids: list[str],
    ) -> dict[str, Any]:
        current = self.get_explorer(explorer_id)
        updated = {
            "explorer_id": explorer_id,
            "callsign": callsign or current.get("callsign", "Comet-47"),
            "age_band": age_band or current.get("age_band", "9-12"),
            "total_xp": int(current.get("total_xp", 0)) + max(0, xp_delta),
            "missions_completed": int(current.get("missions_completed", 0)) + max(0, completed_delta),
            "badges": sorted(set(current.get("badges", [])).union(badge_ids)),
            "updated_at": _now_iso(),
        }
        if self._use_firestore and self._db is not None:
            self._db.collection("explorers").document(explorer_id).set(updated, merge=True)
            return updated
        data = self._read_local()
        data.setdefault("explorers", {})[explorer_id] = updated
        self._write_local(data)
        return updated

    def list_recent_missions(self, explorer_id: str, limit: int = 20) -> list[dict[str, Any]]:
        if self._use_firestore and self._db is not None:
            from google.cloud import firestore  # type: ignore[import-not-found]

            docs = (
                self._db.collection("missions")
                .where("explorer_id", "==", explorer_id)
                .order_by("created_at", direction=firestore.Query.DESCENDING)
                .limit(limit)
                .stream()
            )
            return [d.to_dict() for d in docs if d.exists]
        data = self._read_local()
        items = [
            m
            for m in data.get("missions", {}).values()
            if m.get("explorer_id") == explorer_id
        ]
        items.sort(key=lambda m: m.get("created_at", ""), reverse=True)
        return items[:limit]

    @property
    def backend_name(self) -> str:
        return "firestore" if self._use_firestore else "local-json"


store = StarForgeStore()
