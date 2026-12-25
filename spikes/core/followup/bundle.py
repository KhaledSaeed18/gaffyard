"""First-load JS of a route by npm package, from `next analyze --output` data (argv: route dir, html file prerendered by `next build`)."""
import collections, json, re, struct, sys
route, html = sys.argv[1], open(sys.argv[2]).read()
b = open(f".next/diagnostics/analyze/data/{route}/analyze.data", "rb").read()
j = json.loads(b[4:4 + struct.unpack(">I", b[:4])[0]])
src = j["sources"]
def path(i):
    out = []
    while i is not None:
        out.append(src[i]["path"]); i = src[i].get("parent_source_index")
    return "".join(reversed(out))
loaded = {m.split("/")[-1].split("?")[0] for m in re.findall(r'<script[^>]*src="([^"]+)"', html)}
names = [f["filename"].split("/")[-1] for f in j["output_files"]]
hit = {n for n in names if n in loaded}
tot, comp = collections.Counter(), collections.Counter()
for p in j["chunk_parts"]:
    if names[p["output_file_index"]] in hit:
        s = path(p["source_index"]); m = re.findall(r"node_modules/((?:@[^/]+/)?[^/]+)/", s)
        k = m[-1] if m and m[-1] != ".pnpm" else ("app: " + s.split("/src/")[-1] if "/src/" in s else s[:40])
        if k == "@astryxdesign/core":
            d = re.search(r"@astryxdesign/core/(?:dist/)?([^/]+)", s); k += "/" + (d.group(1) if d else "?")
        tot[k] += p["size"]; comp[k] += p["compressed_size"]
print(route, "scripts matched", len(hit), "of", len(loaded), "raw kB", round(sum(tot.values()) / 1024), "per-module gzip kB", round(sum(comp.values()) / 1024))
json.dump({"raw": tot, "gz": comp}, open(sys.argv[3], "w"))
