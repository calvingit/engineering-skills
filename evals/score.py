"""Score verdicts without treating an abstention as an approval."""
import csv
from pathlib import Path

def read(name):
    path = Path(__file__).with_name(name + ".tsv")
    with path.open(encoding="utf8") as f:
        rows = list(csv.reader(f, delimiter="\t"))
    out = {}
    for i, verdict, reason in rows:
        if i in out or not reason.strip() or verdict not in (
            "APPROVE", "REQUEST CHANGES", "INCONCLUSIVE"
        ):
            raise ValueError((name, i, verdict))
        out[i] = verdict
    if set(out) != {f"{i:02}" for i in range(1, 17)}:
        raise ValueError("Missing or extra case in " + name)
    return out

key = read("key")
for arm in ["default", "checklist", "skill"]:
    got = read(arm)
    wrong = [i for i in key if key[i] != got[i]]
    print(arm, "correct", len(key)-len(wrong), "mismatches", wrong)
    for label in ("APPROVE", "REQUEST CHANGES", "INCONCLUSIVE"):
        print(label, [sum(got[i] == v and key[i] == label for i in key)
                      for v in ("APPROVE", "REQUEST CHANGES", "INCONCLUSIVE")])
