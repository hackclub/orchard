package gw

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"sort"
	"strings"
	"sync"

	"github.com/moby/buildkit/frontend/gateway/client"
	"github.com/moby/buildkit/solver/pb"
	digest "github.com/opencontainers/go-digest"
	fstypes "github.com/tonistiigi/fsutil/types"
)

const MemoVersion = "frontend-memo-1"

type MemoStore interface {
	Get(key string) ([]byte, bool)
	Put(key string, b []byte)
}

type Record struct {
	Kind   string `json:"kind"`
	Local  string `json:"local,omitempty"`
	Path   string `json:"path,omitempty"`
	Offset int    `json:"offset,omitempty"`
	Length int    `json:"length,omitempty"`
	Ranged bool   `json:"ranged,omitempty"`
	Ref    string `json:"ref,omitempty"`
	Answer string `json:"answer"`
}

type memo struct {
	Records []Record `json:"records"`
	Def     []byte   `json:"def"`
	Config  []byte   `json:"config"`
}

func sum(parts ...string) string {
	h := sha256.New()
	for _, p := range parts {
		h.Write([]byte(p))
		h.Write([]byte{0})
	}
	return hex.EncodeToString(h.Sum(nil))
}

func errAnswer(err error) string {
	return "err:" + err.Error()
}

func (c *Client) memoKey() string {
	keys := make([]string, 0, len(c.Opts))
	for k := range c.Opts {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	parts := []string{MemoVersion}
	for _, k := range keys {
		parts = append(parts, k, c.Opts[k])
	}
	locals := make([]string, 0, len(c.Locals))
	for k := range c.Locals {
		locals = append(locals, k)
	}
	sort.Strings(locals)
	parts = append(parts, strings.Join(locals, ","))
	return sum(parts...)
}

func (c *Client) taint() {
	c.mu.Lock()
	c.tainted = true
	c.mu.Unlock()
}

func (c *Client) add(r Record) {
	c.mu.Lock()
	c.rec = append(c.rec, r)
	c.mu.Unlock()
}

func readAnswer(b []byte, err error) string {
	if err != nil {
		return errAnswer(err)
	}
	return sum("data", string(b))
}

func statAnswer(st *fstypes.Stat, err error) string {
	if err != nil {
		return errAnswer(err)
	}
	return sum("stat", st.Path, fmt.Sprint(st.Mode), fmt.Sprint(st.Uid), fmt.Sprint(st.Gid), fmt.Sprint(st.Size), st.Linkname)
}

func resolveAnswer(name string, dgst digest.Digest, cfg []byte, err error) string {
	if err != nil {
		return errAnswer(err)
	}
	return sum("image", name, dgst.String(), string(cfg))
}

func (c *Client) recordRead(local string, req client.ReadRequest, b []byte, err error) {
	r := Record{Kind: "read", Local: local, Path: req.Filename, Answer: readAnswer(b, err)}
	if req.Range != nil {
		r.Ranged, r.Offset, r.Length = true, req.Range.Offset, req.Range.Length
	}
	c.add(r)
}

func (c *Client) recordStat(local, p string, st *fstypes.Stat, err error) {
	c.add(Record{Kind: "stat", Local: local, Path: p, Answer: statAnswer(st, err)})
}

func (c *Client) recordResolve(ref, name string, dgst digest.Digest, cfg []byte, err error) {
	c.add(Record{Kind: "resolve", Ref: ref, Answer: resolveAnswer(name, dgst, cfg, err)})
}

func (c *Client) localRef(name string) *Ref {
	return &Ref{c: c, def: localDef(name)}
}

func localDef(name string) *pb.Definition {
	op := &pb.Op{Op: &pb.Op_Source{Source: &pb.SourceOp{Identifier: "local://" + name}}}
	dt, _ := op.MarshalVT()
	term := &pb.Op{Inputs: []*pb.Input{{Digest: string(digest.FromBytes(dt)), Index: 0}}}
	tdt, _ := term.MarshalVT()
	return &pb.Definition{Def: [][]byte{dt, tdt}}
}

func (c *Client) answer(ctx context.Context, r Record) string {
	switch r.Kind {
	case "resolve":
		c.mu.Lock()
		res, ok := c.resolved[r.Ref]
		c.mu.Unlock()
		if ok {
			return resolveAnswer(res.ref, res.dgst, res.config, nil)
		}
		name, dgst, cfg, err := c.Resolver.ResolveConfig(ctx, r.Ref)
		if err == nil {
			c.mu.Lock()
			c.resolved[r.Ref] = resolution{name, dgst, cfg}
			c.mu.Unlock()
		}
		return resolveAnswer(name, dgst, cfg, err)
	case "read":
		if _, ok := c.Locals[r.Local]; !ok {
			return "missing local"
		}
		req := client.ReadRequest{Filename: r.Path}
		if r.Ranged {
			req.Range = &client.FileRange{Offset: r.Offset, Length: r.Length}
		}
		b, err := c.localRef(r.Local).readFile(ctx, req)
		return readAnswer(b, err)
	case "stat":
		if _, ok := c.Locals[r.Local]; !ok {
			return "missing local"
		}
		st, err := c.localRef(r.Local).statFile(ctx, client.StatRequest{Path: r.Path})
		return statAnswer(st, err)
	}
	return "unknown record " + r.Kind
}

func (c *Client) replay(ctx context.Context, key string) (*Ref, []byte, bool) {
	b, ok := c.Memo.Get(key)
	if !ok {
		return nil, nil, false
	}
	var m memo
	if err := json.Unmarshal(b, &m); err != nil || len(m.Def) == 0 {
		return nil, nil, false
	}
	c.mu.Lock()
	if c.resolved == nil {
		c.resolved = map[string]resolution{}
	}
	c.mu.Unlock()
	var wg sync.WaitGroup
	seen := map[string]bool{}
	for _, r := range m.Records {
		if r.Kind != "resolve" || seen[r.Ref] {
			continue
		}
		seen[r.Ref] = true
		wg.Add(1)
		go func(r Record) {
			defer wg.Done()
			c.answer(ctx, r)
		}(r)
	}
	wg.Wait()
	for _, r := range m.Records {
		if c.answer(ctx, r) != r.Answer {
			return nil, nil, false
		}
	}
	var def pb.Definition
	if err := def.UnmarshalVT(m.Def); err != nil {
		return nil, nil, false
	}
	return &Ref{c: c, def: &def}, m.Config, true
}

func (c *Client) save(key string, ref *Ref, cfg []byte) {
	c.mu.Lock()
	tainted := c.tainted
	recs := append([]Record{}, c.rec...)
	c.mu.Unlock()
	if tainted || ref == nil || ref.def == nil {
		return
	}
	dt, err := ref.def.MarshalVT()
	if err != nil {
		return
	}
	b, err := json.Marshal(memo{Records: recs, Def: dt, Config: cfg})
	if err != nil {
		return
	}
	c.Memo.Put(key, b)
}
