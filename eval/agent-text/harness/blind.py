import random, re, pathlib, json
E = pathlib.Path("/tmp/claude-0/s/037556607628/scratchpad/eval")
ids = [l.split("\t")[0] for l in (E/"assignment.tsv").read_text().splitlines()]
rng = random.Random(4242); labels = [f"S{i}" for i in range(1, 10)]; rng.shuffle(labels)
mapping = dict(zip(ids, labels)); (E/"blind-map.json").write_text(json.dumps(mapping))
out = E/"blind"; out.mkdir(exist_ok=True)
for wid, lab in mapping.items():
    d = (E/"grade"/f"{wid}.diff").read_text()
    d = "\n".join(l for l in d.splitlines() if not l.startswith("index "))
    d = re.sub(r"\b[0-9a-f]{7,40}\b", "<sha>", d)
    (out/f"{lab}.diff").write_text(d)
print(sorted(mapping.values()))
