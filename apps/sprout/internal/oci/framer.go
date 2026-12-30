package oci

import (
	"io"
	"runtime"
	"sync"
)

const frameSize = 2 << 20

type frameResult struct {
	out []byte
	err error
}

type framer struct {
	buf      []byte
	compress func(dst, src []byte) ([]byte, error)
	order    chan chan frameResult
	sem      chan struct{}
	done     chan error
	pool     sync.Pool
	closed   bool
}

func newFramer(w io.Writer, compress func(dst, src []byte) ([]byte, error)) *framer {
	n := runtime.NumCPU()
	f := &framer{
		compress: compress,
		order:    make(chan chan frameResult, n*2),
		sem:      make(chan struct{}, n),
		done:     make(chan error, 1),
	}
	go func() {
		var err error
		for r := range f.order {
			res := <-r
			if err == nil {
				err = res.err
			}
			if err == nil {
				_, err = w.Write(res.out)
			}
			if res.out != nil {
				f.pool.Put(res.out[:0])
			}
		}
		f.done <- err
	}()
	return f
}

func (f *framer) Write(p []byte) (int, error) {
	n := len(p)
	for len(p) > 0 {
		if f.buf == nil {
			f.buf = make([]byte, 0, frameSize)
		}
		k := min(frameSize-len(f.buf), len(p))
		f.buf = append(f.buf, p[:k]...)
		p = p[k:]
		if len(f.buf) == frameSize {
			f.flush()
		}
	}
	return n, nil
}

func (f *framer) flush() {
	src := f.buf
	f.buf = nil
	r := make(chan frameResult, 1)
	f.order <- r
	f.sem <- struct{}{}
	go func() {
		defer func() { <-f.sem }()
		var dst []byte
		if v := f.pool.Get(); v != nil {
			dst = v.([]byte)
		}
		out, err := f.compress(dst, src)
		r <- frameResult{out: out, err: err}
	}()
}

func (f *framer) Close() error {
	if f.closed {
		return nil
	}
	f.closed = true
	if len(f.buf) > 0 {
		f.flush()
	}
	close(f.order)
	return <-f.done
}
