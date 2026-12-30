import json
import os
import shutil
import subprocess
import sys
import time

REG = os.environ.get("REG", "localhost:5000")
STATE = os.environ.get("STATE", "/perfstate")
OUT = os.environ.get("OUT", "/lab/perf")
ROOT = os.environ.get("PERFROOT", "/lab/perfrepo")

EDIT_DIRS = ("src/", "app/", "lib/", "pages/", "components/", "routes/", "cmd/", "internal/", "server/", "web/")
EDIT_EXTS = (".ts", ".tsx", ".js", ".jsx", ".mjs", ".svelte", ".vue", ".rb", ".py", ".go", ".erb", ".css", ".html", ".rs", ".java", ".kt")
LOCKFILES = ("package-lock.json", "pnpm-lock.yaml", "yarn.lock", "bun.lock", "Gemfile.lock", "go.sum", "poetry.lock", "uv.lock", "requirements.txt", "Cargo.lock", "composer.lock")


def sh(cmd, cwd=None):
    p = subprocess.run(cmd, cwd=cwd, shell=True, capture_output=True, text=True)
    if p.returncode != 0:
        raise RuntimeError(f"{cmd}: {p.stderr[-500:]}")
    return p.stdout


def checkout(name):
    work = os.path.join(ROOT, "work", name)
    shutil.rmtree(work, ignore_errors=True)
    t0 = time.time()
    sh(f"git clone -q --local --single-branch {ROOT}/{name}.git {work}")
    return work, int((time.time() - t0) * 1000)


def sprout(name, tag, df):
    work, clone_ms = checkout(name)
    rep = os.path.join(OUT, name, f"{tag}.json")
    t0 = time.time()
    p = subprocess.run(
        ["sprout", "build", "--context", work, "--file", df, "--state", STATE, "--trusted", "--quota", "40G",
         "--push", f"{REG}/perf/{name.lower()}:{tag}", "--insecure", "--progress", "rawjson", "--json", rep],
        capture_output=True, text=True)
    wall = int((time.time() - t0) * 1000)
    try:
        r = json.load(open(rep))
    except Exception:
        r = {"outcome": "noreport"}
    spans = sorted((s["startMs"], s["startMs"] + s["ms"]) for s in r.get("steps") or [] if " RUN " in s["name"] and not s["cached"])
    run_ms, end = 0, -1
    for a, b in spans:
        if b <= end:
            continue
        run_ms += b - max(a, end)
        end = b
    out = {"code": p.returncode, "wall": wall, "cloneMs": clone_ms, "runMs": run_ms, "overhead": wall - run_ms,
           "timingsMs": r.get("timingsMs"), "frontendMemo": r.get("frontendMemo"), "packedBytes": r.get("packedBytes"),
           "uploadedBytes": r.get("uploadedBytes"), "outcome": r.get("outcome")}
    if p.returncode != 0:
        open(os.path.join(OUT, name, f"{tag}.log"), "w").write(p.stdout[-20000:] + p.stderr[-20000:])
    return out


def buildkit(name, tag, df):
    work, clone_ms = checkout(name)
    t0 = time.time()
    p = subprocess.run(
        ["buildctl", "build", "--progress=plain", "--frontend", "dockerfile.v0", "--local", f"context={work}",
         "--local", f"dockerfile={work}", "--opt", f"filename={df}", "--opt", "platform=linux/amd64",
         "--output", f"type=image,name={REG}/perf/{name.lower()}:{tag},push=true,registry.insecure=true,compression=zstd,oci-mediatypes=true"],
        capture_output=True, text=True)
    return {"code": p.returncode, "wall": int((time.time() - t0) * 1000), "cloneMs": clone_ms}


def pick(edit, exts):
    files = sh("git ls-files", cwd=edit).split("\n")
    files = [f for f in files if f and "node_modules/" not in f and "/test" not in f and "spec" not in f and not f.startswith(".")]
    for f in files:
        if f.startswith(EDIT_DIRS) and f.endswith(exts):
            return f
    for f in files:
        if f.endswith(exts):
            return f
    return None


def commit(edit, path, msg):
    with open(os.path.join(edit, path), "ab") as f:
        f.write(b"\n")
    sh(f"git add -A && git -c user.email=lab@sprout.invalid -c user.name=lab commit -q -m '{msg}' && git push -q origin HEAD", cwd=edit)


def prepare(name):
    src = os.path.join("/lab/corpus", name)
    sh("git add -A && git -c user.email=lab@sprout.invalid -c user.name=lab commit -q -m lab --allow-empty", cwd=src)
    bare = os.path.join(ROOT, f"{name}.git")
    shutil.rmtree(bare, ignore_errors=True)
    sh(f"git clone -q --bare {src} {bare}")
    edit = os.path.join(ROOT, "edit", name)
    shutil.rmtree(edit, ignore_errors=True)
    sh(f"git clone -q {bare} {edit}")
    return edit


def main():
    os.makedirs(OUT, exist_ok=True)
    for name in sys.argv[1:]:
        cleanup()
        os.makedirs(os.path.join(OUT, name), exist_ok=True)
        df = "Dockerfile"
        res = {"name": name}
        try:
            edit = prepare(name)
        except Exception as e:
            res["skip"] = str(e)[:300]
            print(json.dumps(res), flush=True)
            continue
        res["warm"] = sprout(name, "warm", df)
        if res["warm"]["code"] != 0:
            res["skip"] = f"warm build exited {res['warm']['code']}"
            print(json.dumps(res), flush=True)
            continue
        res["noop"] = sprout(name, "noop", df)
        f = pick(edit, EDIT_EXTS)
        if f:
            commit(edit, f, "edit")
            res["editFile"] = f
            res["edit"] = sprout(name, "edit", df)
            if res["edit"]["code"] == 0 and os.environ.get("EDITCHECK", "1") == "1":
                bk = buildkit(name, "bkedit", df)
                if bk["code"] == 0:
                    p = subprocess.run(["sprout", "compare", "--a", f"{REG}/perf/{name.lower()}:bkedit", "--b", f"{REG}/perf/{name.lower()}:edit",
                                        "--volatile", "/lab/volatile.json", "--trust-volatile", "--json", os.path.join(OUT, name, "editcmp.json")],
                                       capture_output=True, text=True)
                    res["editParity"] = {"code": p.returncode, "summary": p.stdout.split("\n")[0]}
        lock = next((l for l in LOCKFILES if os.path.exists(os.path.join(edit, l))), None)
        if lock and os.environ.get("DEPS", "1") == "1":
            res["lockfile"] = lock
            res["bkwarm"] = buildkit(name, "bkwarm", df)
            commit(edit, lock, "deps")
            res["bkdeps"] = buildkit(name, "bkdeps", df)
            res["deps"] = sprout(name, "deps", df)
            commit(edit, lock, "deps2")
            res["deps2"] = sprout(name, "deps2", df)
            res["bkdeps2"] = buildkit(name, "bkdeps2", df)
        print(json.dumps(res), flush=True)
        cleanup()


def cleanup():
    subprocess.run("pkill -x registry; sleep 1; rm -rf /var/lib/registry/*; (nohup registry serve /etc/sprout-registry.yml > /var/log/reg.log 2>&1 &); buildctl prune --all >/dev/null 2>&1; sleep 1",
                   shell=True)


main()
