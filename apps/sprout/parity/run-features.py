import json, os, shutil, subprocess, sys, time

src = sys.argv[1]
dst = sys.argv[2]
only = sys.argv[3:]
os.makedirs(dst, exist_ok=True)
for name in sorted(os.listdir(src)):
    if only and name not in only:
        continue
    case = os.path.join(src, name)
    cj = os.path.join(case, "case.json")
    if not os.path.isfile(cj):
        continue
    c = json.load(open(cj))
    work = os.path.join(dst, name)
    shutil.rmtree(work, ignore_errors=True)
    shutil.copytree(case, work, symlinks=True, ignore=shutil.ignore_patterns("case.json"))
    for rel, mode in (c.get("modes") or {}).items():
        p = os.path.join(work, rel)
        if os.path.lexists(p) and not os.path.islink(p):
            os.chmod(p, int(str(mode), 8))
    now = time.time()
    for dp, dns, fns in os.walk(work):
        for x in dns + fns:
            os.utime(os.path.join(dp, x), (now, now), follow_symlinks=False)
    ctx = os.path.join(work, c["context"]) if c.get("context") else work
    def lines(path, kv):
        if kv:
            with open(path, "w") as f:
                for k, v in kv.items():
                    f.write(f"{k}={v}\n")
    lines(os.path.join(ctx, ".parity-args"), c.get("buildArgs"))
    lines(os.path.join(ctx, ".parity-secrets"), c.get("secrets"))
    lines(os.path.join(ctx, ".parity-opts"), c.get("frontendAttrs"))
    env = dict(os.environ, DFDIR=work, BK2=os.environ.get("BK2", "1"))
    if c.get("freshCache") or "cache mount" in c.get("notes", "").lower() or "type=cache" in open(os.path.join(work, c.get("file") or "Dockerfile")).read():
        env["FRESH"] = "1"
    out = subprocess.run(["run-case", "f-" + name, ctx, c.get("file") or "Dockerfile", c.get("target") or ""], env=env, capture_output=True, text=True)
    line = out.stdout.strip().splitlines()[-1] if out.stdout.strip() else "{}"
    try:
        r = json.loads(line)
    except Exception:
        r = {"name": "f-" + name, "error": out.stdout[-300:] + out.stderr[-300:]}
    r["expect"] = c.get("expect")
    r["notes"] = c.get("notes", "")[:160]
    print(json.dumps(r), flush=True)
