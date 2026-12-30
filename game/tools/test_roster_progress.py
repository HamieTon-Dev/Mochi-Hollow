"""No-network regression tests: python -m unittest discover -s tools -p 'test_roster_progress.py'."""
import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from PIL import Image
import roster_progress as progress

A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"


class QueueSafety(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.game = self.root / "game"
        self.raw = self.root / "work/raw/roster"
        self.biome = "tide_lagoon"
        self.base = self.raw / self.biome
        for directory in (self.game / "tools/roster", self.base / "front", self.base / "idle", self.base / "jobs_idle"):
            directory.mkdir(parents=True)
        self.write_json(self.game / "tools/roster/tide_lagoon.json", {"species": [
            ["T00-01", "one", "One", {}], ["T00-02", "two", "Two", {}],
        ]})
        self.write_json(self.game / "tools/idle_actions.json", {
            "tide_lagoon/T00-01": "Existing ears sway.",
            "tide_lagoon/T00-02": "Existing tail sways.",
        })
        self.write_json(self.raw / "jobs_idles.json", {})
        for concept in ("T00-01", "T00-02"):
            self.png(self.base / "front" / f"{concept}.png")
        self.queue = self.root / "queue.json"

    @staticmethod
    def write_json(path, value):
        path.write_text(json.dumps(value), encoding="utf-8")

    @staticmethod
    def png(path):
        im = Image.new("RGBA", (128, 128))
        im.putpixel((20, 20), (255, 0, 0, 255))
        im.save(path)

    def run_queue(self, blocked=False):
        with patch.multiple(progress, GAME=self.game, RAW=self.raw, BIOMES=(self.biome,)):
            with contextlib.redirect_stdout(io.StringIO()):
                if blocked:
                    with self.assertRaises(SystemExit) as exc:
                        progress.main(["--queue", str(self.queue)])
                    self.assertEqual(exc.exception.code, 1)
                else:
                    progress.main(["--queue", str(self.queue)])
        return json.loads(self.queue.read_text(encoding="utf-8"))

    def test_fresh_requests_use_originals_and_correct_cost(self):
        q = self.run_queue()
        self.assertEqual(q["estimated_generations"], 4)
        self.assertEqual(len(q["generate_new"]), 2)
        self.assertEqual(len(q["generate_new"][0]["front_sha256"]), 64)
        self.assertEqual(len(q["generate_new"][0]["output_files"]), 9)

    def test_local_job_journal_prevents_duplicate_spend(self):
        (self.base / "jobs_idle/T00-01.txt").write_text(f"T00-01 {A}\n")
        q = self.run_queue()
        self.assertEqual(q["estimated_generations"], 2)
        self.assertEqual(q["recover_existing"][0]["job_id"], A)
        self.assertEqual(q["generate_new"][0]["concept"], "T00-02")

    def test_conflicting_job_records_block_all_new_submissions(self):
        (self.base / "jobs_idle/T00-01.txt").write_text(f"T00-01 {A}\n")
        self.write_json(self.raw / "jobs_idles.json", {"tide_lagoon/T00-01": B})
        q = self.run_queue(blocked=True)
        self.assertFalse(q["generate_new"])
        self.assertEqual(q["estimated_generations"], 0)
        self.assertIn("conflicting", q["blocked"][0]["reason"])

    def test_missing_frames_with_partial_file_and_no_job_fail_closed(self):
        self.png(self.base / "idle/T00-01_0.png")
        q = self.run_queue(blocked=True)
        self.assertFalse(q["generate_new"])
        self.assertIn("partial", q["blocked"][0]["reason"])

    def test_invalid_non_string_job_index_blocks_all_new_submissions(self):
        self.write_json(self.raw / "jobs_idles.json", {"tide_lagoon/T00-01": None})
        self.assertEqual(self.run_queue(blocked=True)["estimated_generations"], 0)

    def test_completed_clip_is_not_generated_again(self):
        for i in range(1, 8):
            self.png(self.base / "idle" / f"T00-01_{i}.png")
        q = self.run_queue()
        self.assertEqual(q["totals"]["complete"], 1)
        self.assertEqual(q["generate_new"][0]["concept"], "T00-02")


if __name__ == "__main__":
    unittest.main()
