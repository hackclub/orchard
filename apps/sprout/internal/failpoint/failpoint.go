package failpoint

import (
	"os"
	"strconv"
	"strings"
	"sync/atomic"
	"syscall"
)

var (
	name  = os.Getenv("SPROUT_FAILPOINT")
	after int64
	hits  atomic.Int64
)

func init() {
	if n, rest, ok := strings.Cut(name, "@"); ok {
		name = n
		after, _ = strconv.ParseInt(rest, 10, 64)
	}
}

func Hit(point string) {
	if name == "" || point != name {
		return
	}
	if hits.Add(1) <= after {
		return
	}
	syscall.Kill(0, syscall.SIGKILL)
	syscall.Kill(os.Getpid(), syscall.SIGKILL)
	select {}
}
