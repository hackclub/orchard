package solver

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"strings"
	"sync"
	"time"

	"github.com/moby/buildkit/client"
	digest "github.com/opencontainers/go-digest"
)

type Progress struct {
	W     io.Writer
	Mode  string
	Quiet bool

	origin time.Time

	mu    sync.Mutex
	held  bool
	buf   bytes.Buffer
	steps []StepReport
	seq   int
	ids   map[digest.Digest]int
}

type StepReport struct {
	Name    string `json:"name"`
	Cached  bool   `json:"cached"`
	StartMs int64  `json:"startMs"`
	Ms      int64  `json:"ms"`
	Error   string `json:"error,omitempty"`
}

type ProgressVertex struct {
	p       *Progress
	digest  digest.Digest
	name    string
	started time.Time
	cached  bool
	done    bool
}

func (p *Progress) Steps() []StepReport {
	p.mu.Lock()
	defer p.mu.Unlock()
	return append([]StepReport{}, p.steps...)
}

func (p *Progress) emit(st *client.SolveStatus) {
	if p == nil || p.W == nil {
		return
	}
	p.mu.Lock()
	defer p.mu.Unlock()
	var w io.Writer = p.W
	if p.held {
		w = &p.buf
	}
	if p.Mode == "rawjson" {
		b, _ := json.Marshal(st)
		w.Write(append(b, '\n'))
		return
	}
	for _, v := range st.Vertexes {
		id := p.id(v.Digest)
		switch {
		case v.Completed != nil && v.Error != "":
			fmt.Fprintf(w, "#%d ERROR: %s\n", id, v.Error)
		case v.Completed != nil && v.Cached:
			fmt.Fprintf(w, "#%d %s\n#%d CACHED\n", id, v.Name, id)
		case v.Completed != nil:
			fmt.Fprintf(w, "#%d DONE %.1fs\n", id, v.Completed.Sub(*v.Started).Seconds())
		case v.Started != nil:
			fmt.Fprintf(w, "#%d %s\n", id, v.Name)
		}
	}
	for _, l := range st.Logs {
		if p.Quiet {
			continue
		}
		id := p.id(l.Vertex)
		for _, line := range strings.SplitAfter(string(l.Data), "\n") {
			if line != "" {
				fmt.Fprintf(w, "#%d %s", id, strings.TrimSuffix(line, "\n")+"\n")
			}
		}
	}
}

func (p *Progress) Hold() {
	p.mu.Lock()
	p.held = true
	p.mu.Unlock()
}

func (p *Progress) Release() {
	p.mu.Lock()
	defer p.mu.Unlock()
	if p.held && p.W != nil {
		p.W.Write(p.buf.Bytes())
	}
	p.buf.Reset()
	p.held = false
}

func (p *Progress) id(d digest.Digest) int {
	if p.ids == nil {
		p.ids = map[digest.Digest]int{}
	}
	if n, ok := p.ids[d]; ok {
		return n
	}
	p.seq++
	p.ids[d] = p.seq
	return p.seq
}

func (p *Progress) Start(v *Vertex) *ProgressVertex {
	return p.StartNamed(v.Digest, v.Name())
}

func (p *Progress) StartNamed(d digest.Digest, name string) *ProgressVertex {
	pv := &ProgressVertex{p: p, digest: d, name: name, started: time.Now()}
	if p == nil {
		return pv
	}
	t := pv.started
	p.emit(&client.SolveStatus{Vertexes: []*client.Vertex{{Digest: d, Name: name, Started: &t}}})
	return pv
}

func (pv *ProgressVertex) Cached(c bool) { pv.cached = c }

func (pv *ProgressVertex) Logf(f string, a ...any) {
	if pv.p == nil {
		return
	}
	pv.p.emit(&client.SolveStatus{Logs: []*client.VertexLog{{Vertex: pv.digest, Stream: 1, Data: []byte(fmt.Sprintf(f, a...) + "\n"), Timestamp: time.Now()}}})
}

func (pv *ProgressVertex) Done(err error) {
	if pv.done {
		return
	}
	pv.done = true
	now := time.Now()
	t := pv.started
	vx := &client.Vertex{Digest: pv.digest, Name: pv.name, Started: &t, Completed: &now, Cached: pv.cached}
	if err != nil {
		vx.Error = err.Error()
	}
	if pv.p == nil {
		return
	}
	pv.p.emit(&client.SolveStatus{Vertexes: []*client.Vertex{vx}})
	pv.p.mu.Lock()
	rep := StepReport{Name: pv.name, Cached: pv.cached, StartMs: pv.started.Sub(pv.p.origin).Milliseconds(), Ms: now.Sub(pv.started).Milliseconds()}
	if err != nil {
		rep.Error = err.Error()
	}
	pv.p.steps = append(pv.p.steps, rep)
	pv.p.mu.Unlock()
}

type logWriter struct {
	pv     *ProgressVertex
	stream int
}

func (w *logWriter) Write(b []byte) (int, error) {
	if w.pv.p == nil || len(b) == 0 {
		return len(b), nil
	}
	w.pv.p.emit(&client.SolveStatus{Logs: []*client.VertexLog{{Vertex: w.pv.digest, Stream: w.stream, Data: append([]byte{}, b...), Timestamp: time.Now()}}})
	return len(b), nil
}

func (w *logWriter) Close() error { return nil }

func (pv *ProgressVertex) Writer(stream int) io.WriteCloser {
	return &logWriter{pv: pv, stream: stream}
}

func (p *Progress) Status(pv *ProgressVertex, id, name string, current, total int64, done bool) {
	if p == nil {
		return
	}
	now := time.Now()
	st := &client.VertexStatus{ID: id, Vertex: pv.digest, Name: name, Current: current, Total: total, Timestamp: now, Started: &pv.started}
	if done {
		st.Completed = &now
	}
	p.emit(&client.SolveStatus{Statuses: []*client.VertexStatus{st}})
}

func digestOf(parts ...string) digest.Digest {
	return digest.FromString(h(parts...))
}

func (p *Progress) SetOrigin(t time.Time) { p.origin = t }
