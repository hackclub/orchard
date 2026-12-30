package oci

import (
	"bytes"
	"compress/gzip"
	"crypto/sha256"
	"encoding/hex"
	"io"
	"math/rand"
	"os"
	"path/filepath"
	"testing"

	"github.com/klauspost/compress/zstd"
)

func TestPackDirFramesRoundTrip(t *testing.T) {
	dir := t.TempDir()
	r := rand.New(rand.NewSource(7))
	for i := range 40 {
		b := make([]byte, r.Intn(3<<20))
		if i%2 == 0 {
			r.Read(b)
		}
		sub := filepath.Join(dir, "d", string(rune('a'+i%5)))
		os.MkdirAll(sub, 0o755)
		if err := os.WriteFile(filepath.Join(sub, "f"+string(rune('a'+i))), b, 0o644); err != nil {
			t.Fatal(err)
		}
	}
	for _, kind := range []string{"zstd", "gzip"} {
		t.Run(kind, func(t *testing.T) {
			out := filepath.Join(t.TempDir(), "blob")
			l, err := PackDir(dir, out, kind, 0)
			if err != nil {
				t.Fatal(err)
			}
			blob, err := os.ReadFile(out)
			if err != nil {
				t.Fatal(err)
			}
			if sum := sha256.Sum256(blob); hex.EncodeToString(sum[:]) != l.Digest.Hex || int64(len(blob)) != l.SizeV {
				t.Fatal("blob digest or size does not match the descriptor")
			}
			var rd io.Reader
			if kind == "gzip" {
				g, err := gzip.NewReader(bytes.NewReader(blob))
				if err != nil {
					t.Fatal(err)
				}
				rd = g
			} else {
				z, err := zstd.NewReader(bytes.NewReader(blob))
				if err != nil {
					t.Fatal(err)
				}
				defer z.Close()
				rd = z
			}
			raw, err := io.ReadAll(rd)
			if err != nil {
				t.Fatal(err)
			}
			if sum := sha256.Sum256(raw); hex.EncodeToString(sum[:]) != l.DiffIDv.Hex {
				t.Fatal("decompressed stream does not match the diffID")
			}
			if len(raw) < 20<<20 {
				t.Fatalf("expected several frames, got %d bytes", len(raw))
			}
		})
	}
}
