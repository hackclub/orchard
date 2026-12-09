package commands

import (
	"bytes"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"runtime"
	"slices"
	"strconv"
	"strings"

	"github.com/hackclub/orchard/orchardctl/internal/cli"
	"gopkg.in/yaml.v3"
)

const (
	fcNamespace       = "orchard-fc-builders"
	fcNodeLabel       = "orchard-fc-builder"
	fcVMOverheadMiB   = 1536
	fcHostReserveMiB  = 2048
	fcRequestCPU      = "250m"
	fcRequestMemory   = "256Mi"
	fcDefaultRouting  = "all"
	fcServerFallback  = "flag"
	fcRoutingKey      = "fast_builder_routing"
	fcIdleSeconds     = 300
	fcMemFree         = "MemFree"
	fcMemAvailable    = "MemAvailable"
	fcStorageSizePath = "fcBuilder.storage.size"
	fcStorageClass    = "fcBuilder.storage.storageClass"
)

var fcRoutingModes = []string{"all", "per_app", "off", "flag"}

var fcEnableFlags = []string{
	"--vcpus", "--memory", "--max-vms", "--min-free", "--cache-size", "--storage-size",
	"--storage-class", "--cpu-limit", "--memory-limit", "--routing", "--node",
}

type fcFacts struct {
	MemoryMiB    int
	AvailableMiB int
	FreeSource   string
	HeldVMs      int
	HeldMiB      int
	Cores        int
	FreeDiskGiB  int
}

type fcSizing struct {
	VCPUs      int
	MemoryMiB  int
	MaxVMs     int
	MinFreeMiB int
	StorageGiB int
	CacheGiB   int
}

type fcOptions struct {
	Overrides      fcSizing
	StorageClass   *string
	CPULimit       *string
	MemoryLimitMiB *int
	Routing        string
	Node           string
}

type fcHost struct {
	KVM               string
	CgroupControllers string
	Meminfo           string
	Proc              string
	StorageDirs       []string
	Cores             func() int
	FreeDisk          func(string) (uint64, bool)
	Hostname          func() (string, error)
	Capture           func(string, ...string) (string, error)
	Run               func(string, ...string) error
}

func realFCHost(c *cli.Context) fcHost {
	return fcHost{
		KVM:               "/dev/kvm",
		CgroupControllers: "/sys/fs/cgroup/cgroup.controllers",
		Meminfo:           "/proc/meminfo",
		Proc:              "/proc",
		StorageDirs:       []string{"/var/lib/rancher/k3s/storage", "/var/lib/rancher", "/"},
		Cores:             runtime.NumCPU,
		FreeDisk: func(path string) (uint64, bool) {
			d, ok := statDisk(path)
			return d.free, ok
		},
		Hostname: os.Hostname,
		Capture:  c.Capture,
		Run:      c.Run,
	}
}

func orDefault(override, computed int) int {
	if override > 0 {
		return override
	}
	return computed
}

func sizeFastBuilder(f fcFacts, o fcSizing) (fcSizing, error) {
	available := max(f.AvailableMiB, 0) + max(f.HeldMiB, 0)
	if available > f.MemoryMiB {
		available = f.MemoryMiB
	}
	s := fcSizing{
		VCPUs:      orDefault(o.VCPUs, clamp(f.Cores/2, 1, 8)),
		MinFreeMiB: orDefault(o.MinFreeMiB, clamp(f.MemoryMiB*15/100, 1024, 32768)),
		StorageGiB: orDefault(o.StorageGiB, clamp(f.FreeDiskGiB*40/100, 20, 1024)),
	}
	budget := available - s.MinFreeMiB
	s.MemoryMiB = orDefault(o.MemoryMiB, clamp(min(f.MemoryMiB/4, budget-fcVMOverheadMiB)/256*256, 2048, 16384))
	s.CacheGiB = orDefault(o.CacheGiB, clamp(s.StorageGiB/4, 10, 50))
	perVM := s.MemoryMiB + fcVMOverheadMiB
	if need := s.MinFreeMiB + perVM; available < need {
		counted := ""
		if f.HeldMiB > 0 {
			counted = fmt.Sprintf(", counting the %d MiB the fast builder's own VMs hold", f.HeldMiB)
		}
		if f.FreeSource == fcMemFree {
			counted += ", read from MemFree because this kernel doesn't report MemAvailable"
		}
		return s, fmt.Errorf("this machine has %d MiB of memory free right now (%d MiB in total%s), and the fast builder needs %d MiB free to start one VM: "+
			"%d MiB kept free for apps, %d MiB for the VM and %d MiB for Firecracker and its cache disk. "+
			"Free some memory or add more, or pass a smaller --memory and --min-free if your apps can spare it",
			available, f.MemoryMiB, counted, need, s.MinFreeMiB, s.MemoryMiB, fcVMOverheadMiB)
	}
	s.MaxVMs = orDefault(o.MaxVMs, clamp(budget/perVM, 1, 6))
	return s, nil
}

func parseSize(raw string, units map[string]int, bare int) (int, error) {
	s := strings.TrimSpace(raw)
	scale := bare
	for _, suffix := range []string{"Ti", "Gi", "Mi", "T", "G", "M"} {
		if trimmed, ok := strings.CutSuffix(s, suffix); ok {
			mult, known := units[suffix]
			if !known {
				return 0, fmt.Errorf("takes a plain number or one of %s, not %q", unitList(units), raw)
			}
			s, scale = trimmed, mult
			break
		}
	}
	n, err := strconv.Atoi(s)
	if err != nil || n <= 0 {
		return 0, fmt.Errorf("takes a plain number or one of %s, not %q", unitList(units), raw)
	}
	return n * scale, nil
}

func unitList(units map[string]int) string {
	var names []string
	for _, suffix := range []string{"Mi", "M", "Gi", "G", "Ti", "T"} {
		if _, ok := units[suffix]; ok {
			names = append(names, suffix)
		}
	}
	return strings.Join(names, ", ")
}

func parseMiB(raw string) (int, error) {
	return parseSize(raw, map[string]int{"Mi": 1, "M": 1, "Gi": 1024, "G": 1024}, 1)
}

func parseGiB(raw string) (int, error) {
	return parseSize(raw, map[string]int{"Gi": 1, "G": 1, "Ti": 1024, "T": 1024}, 1)
}

func formatMiB(n int) string {
	if n%1024 == 0 {
		return fmt.Sprintf("%dGi", n/1024)
	}
	return fmt.Sprintf("%dMi", n)
}

func positiveInt(raw string) (int, error) {
	n, err := strconv.Atoi(strings.TrimSpace(raw))
	if err != nil || n <= 0 {
		return 0, fmt.Errorf("takes a whole number above 0, not %q", raw)
	}
	return n, nil
}

func parseFastBuilderFlags(args []string) (fcOptions, error) {
	o := fcOptions{}
	for i := 0; i < len(args); i += 2 {
		flag := args[i]
		if !slices.Contains(fcEnableFlags, flag) {
			return o, fmt.Errorf("unknown option %s; see orchardctl fast-builder --help", flag)
		}
		if i+1 >= len(args) {
			return o, fmt.Errorf("%s needs a value", flag)
		}
		value := args[i+1]
		var err error
		switch flag {
		case "--vcpus":
			o.Overrides.VCPUs, err = positiveInt(value)
		case "--max-vms":
			o.Overrides.MaxVMs, err = positiveInt(value)
		case "--memory":
			o.Overrides.MemoryMiB, err = parseMiB(value)
		case "--min-free":
			o.Overrides.MinFreeMiB, err = parseMiB(value)
		case "--memory-limit":
			var mib int
			if strings.TrimSpace(value) != "none" {
				mib, err = parseMiB(value)
			}
			o.MemoryLimitMiB = &mib
		case "--cache-size":
			o.Overrides.CacheGiB, err = parseGiB(value)
		case "--storage-size":
			o.Overrides.StorageGiB, err = parseGiB(value)
		case "--storage-class":
			class := strings.TrimSpace(value)
			o.StorageClass = &class
		case "--cpu-limit":
			cpu := strings.TrimSpace(value)
			if cpu == "none" {
				cpu = ""
			} else if cpu == "" {
				err = fmt.Errorf("takes a CPU amount such as 8 or 500m, or none")
			}
			o.CPULimit = &cpu
		case "--routing":
			if !slices.Contains(fcRoutingModes, value) {
				err = fmt.Errorf("takes one of %s, not %q", strings.Join(fcRoutingModes, ", "), value)
			}
			o.Routing = value
		case "--node":
			o.Node = strings.TrimSpace(value)
		}
		if err != nil {
			return o, fmt.Errorf("%s %w", flag, err)
		}
	}
	return o, nil
}

func checkKVM(path string) error {
	f, err := os.OpenFile(path, os.O_RDWR, 0)
	if err == nil {
		f.Close()
		return nil
	}
	if errors.Is(err, fs.ErrNotExist) {
		return fmt.Errorf("%s doesn't exist, so this machine can't run Firecracker VMs. "+
			"Turn on virtualization (VT-x or AMD-V) in the firmware settings, or on a cloud VM choose a type with nested virtualization, "+
			"then load the kvm_intel or kvm_amd module", path)
	}
	return fmt.Errorf("%s exists but can't be opened for reading and writing (%v). Run this with sudo", path, err)
}

func fastBuilderPreflight(h fcHost) error {
	if err := checkKVM(h.KVM); err != nil {
		return err
	}
	if _, err := os.Stat(h.CgroupControllers); err != nil {
		return fmt.Errorf("this machine doesn't use cgroup v2 (%s is missing), and the fast builder needs it to cap each VM's memory. "+
			"Current distributions use it by default; on an older one, boot with systemd.unified_cgroup_hierarchy=1", h.CgroupControllers)
	}
	return nil
}

func meminfoMiB(path, key string) (int, bool) {
	raw, err := os.ReadFile(path)
	if err != nil {
		return 0, false
	}
	for _, line := range strings.Split(string(raw), "\n") {
		fields := strings.Fields(line)
		if len(fields) >= 2 && fields[0] == key {
			kb, err := strconv.Atoi(fields[1])
			if err != nil {
				return 0, false
			}
			return kb / 1024, true
		}
	}
	return 0, false
}

func freeMemory(path string) (int, string) {
	if mib, ok := meminfoMiB(path, fcMemAvailable+":"); ok {
		return mib, fcMemAvailable
	}
	if mib, ok := meminfoMiB(path, fcMemFree+":"); ok {
		return mib, fcMemFree
	}
	return 0, ""
}

func fastBuilderVMMemory(proc string) (vms, mib int) {
	if proc == "" {
		return 0, 0
	}
	entries, err := os.ReadDir(proc)
	if err != nil {
		return 0, 0
	}
	for _, e := range entries {
		if _, err := strconv.Atoi(e.Name()); err != nil {
			continue
		}
		comm, err := os.ReadFile(filepath.Join(proc, e.Name(), "comm"))
		if err != nil || strings.TrimSpace(string(comm)) != "firecracker" {
			continue
		}
		rss, ok := meminfoMiB(filepath.Join(proc, e.Name(), "status"), "VmRSS:")
		if !ok {
			continue
		}
		vms++
		mib += rss
	}
	return vms, mib
}

type fcMemNow struct {
	AvailableMiB int
	Source       string
	HeldVMs      int
	HeldMiB      int
	IdleSeconds  int
}

func readMemNow(h fcHost, values *cli.Values) fcMemNow {
	m := fcMemNow{IdleSeconds: fcIdleSeconds}
	m.AvailableMiB, m.Source = freeMemory(h.Meminfo)
	m.HeldVMs, m.HeldMiB = fastBuilderVMMemory(h.Proc)
	if idle := valueInt(values.Get("fcBuilder.vm.idleSeconds")); idle > 0 {
		m.IdleSeconds = idle
	}
	return m
}

func idleText(seconds int) string {
	if seconds%60 == 0 {
		if seconds == 60 {
			return "1 minute"
		}
		return fmt.Sprintf("%d minutes", seconds/60)
	}
	return fmt.Sprintf("%d seconds", seconds)
}

func valueInt(v any) int {
	switch n := v.(type) {
	case int:
		return n
	case int64:
		return int(n)
	case float64:
		return int(n)
	case string:
		i, _ := strconv.Atoi(n)
		return i
	}
	return 0
}

func vmRoomLine(m fcMemNow, memoryMiB, minFreeMiB int) string {
	if m.Source == fcMemFree {
		return "new VM right now: unknown. this kernel doesn't report MemAvailable, so the fast builder can't tell how much memory is free " +
			"and never holds back a VM for low memory. Keep fcBuilder.vm.maxVms to what fits next to your apps"
	}
	if m.Source == "" || memoryMiB <= 0 {
		return "new VM right now: unknown"
	}
	need := memoryMiB + fcVMOverheadMiB + minFreeMiB
	if m.AvailableMiB >= need {
		return fmt.Sprintf("new VM right now: yes (%d MiB free, a VM needs %d MiB)", m.AvailableMiB, need)
	}
	line := fmt.Sprintf("new VM right now: no (%d MiB free, a VM needs %d MiB), so builds that can't use a running VM go to the standard builder", m.AvailableMiB, need)
	if m.HeldVMs > 0 {
		vms := "VMs hold"
		if m.HeldVMs == 1 {
			vms = "VM holds"
		}
		line += fmt.Sprintf(". %d fast builder %s %d MiB; builds reuse them, and each stops after %s without a build", m.HeldVMs, vms, m.HeldMiB, idleText(m.IdleSeconds))
		if m.AvailableMiB+m.HeldMiB >= need {
			return line + ", so this clears on its own and there is nothing to change"
		}
		return line + ". Even with them stopped a new VM wouldn't fit: run enable again to size it to the memory free now, lower --memory or --min-free, or free some memory"
	}
	return line + ". Run enable again to size it to the memory free now, lower --memory or --min-free, or free some memory"
}

func readFastBuilderFacts(h fcHost) (fcFacts, string) {
	facts := fcFacts{
		MemoryMiB: memTotalMiB(h.Meminfo),
		Cores:     h.Cores(),
	}
	facts.AvailableMiB, facts.FreeSource = freeMemory(h.Meminfo)
	facts.HeldVMs, facts.HeldMiB = fastBuilderVMMemory(h.Proc)
	for _, dir := range h.StorageDirs {
		if _, err := os.Stat(dir); err != nil {
			continue
		}
		if free, ok := h.FreeDisk(dir); ok {
			facts.FreeDiskGiB = int(free >> 30)
			return facts, dir
		}
	}
	return facts, ""
}

func pickNode(listing, hostname string) (string, error) {
	var names []string
	for _, line := range strings.Fields(listing) {
		names = append(names, strings.TrimPrefix(line, "node/"))
	}
	if len(names) == 1 {
		return names[0], nil
	}
	host := strings.ToLower(strings.TrimSpace(hostname))
	short, _, _ := strings.Cut(host, ".")
	for _, name := range names {
		if name == host || name == short {
			return name, nil
		}
	}
	if len(names) == 0 {
		return "", fmt.Errorf("kubectl listed no nodes, so there is nothing to run the fast builder on")
	}
	return "", fmt.Errorf("couldn't tell which of %s is this machine; pass --node <name>", strings.Join(names, ", "))
}

func fastBuilderNode(h fcHost, explicit string) (string, error) {
	if explicit != "" {
		return explicit, nil
	}
	listing, err := h.Capture("kubectl", "get", "nodes", "-o", "name")
	if err != nil {
		return "", fmt.Errorf("couldn't list the cluster's nodes: %w", err)
	}
	hostname, _ := h.Hostname()
	return pickNode(listing, hostname)
}

func fastBuilderUpstream(values *cli.Values) string {
	hosts := values.List("builders.harbor.hosts")
	if len(hosts) == 0 {
		return ""
	}
	host, _ := hosts[0].(string)
	host = strings.TrimSpace(host)
	if host == "" {
		return ""
	}
	for _, item := range values.List("builders.httpRegistries") {
		if s, _ := item.(string); strings.TrimSpace(s) == host {
			return "http://" + host
		}
	}
	return "https://" + host
}

func fastBuilderResources(p fcPlan) map[string]any {
	resources := map[string]any{
		"requests": map[string]any{"cpu": fcRequestCPU, "memory": fcRequestMemory},
		"limits":   nil,
	}
	if p.CPULimit != nil || p.MemoryLimit != nil {
		resources["limits"] = map[string]any{"cpu": p.CPULimit, "memory": p.MemoryLimit}
	}
	return resources
}

func emptyLimit(v any) bool {
	if v == nil {
		return true
	}
	s, ok := v.(string)
	return ok && strings.TrimSpace(s) == ""
}

func quantityMiB(raw string) (int, bool) {
	s := strings.TrimSpace(raw)
	units := []struct {
		suffix string
		bytes  float64
	}{
		{"Ki", 1 << 10}, {"Mi", 1 << 20}, {"Gi", 1 << 30}, {"Ti", 1 << 40},
		{"k", 1e3}, {"M", 1e6}, {"G", 1e9}, {"T", 1e12}, {"", 1},
	}
	for _, u := range units {
		n, ok := strings.CutSuffix(s, u.suffix)
		if !ok {
			continue
		}
		f, err := strconv.ParseFloat(n, 64)
		if err != nil || f <= 0 {
			return 0, false
		}
		return int(f * u.bytes / (1 << 20)), true
	}
	return 0, false
}

func storedRouting(raw string) string {
	v := strings.ReplaceAll(strings.ToLower(strings.TrimSpace(raw)), "-", "_")
	if slices.Contains(fcRoutingModes, v) {
		return v
	}
	return ""
}

type valuePut struct {
	path  string
	value any
}

type fcPlan struct {
	Sizing       fcSizing
	Options      fcOptions
	Routing      string
	CPULimit     any
	MemoryLimit  any
	StorageClass string
	KeepSize     bool
	KeepClass    bool
	Upstream     string
}

func planFastBuilder(values *cli.Values, facts fcFacts, o fcOptions) (fcPlan, error) {
	p := fcPlan{Options: o}
	overrides := o.Overrides
	if overrides.StorageGiB == 0 {
		if existing := stringAt(values, fcStorageSizePath); existing != "" {
			if n, err := parseGiB(existing); err == nil {
				overrides.StorageGiB = n
				p.KeepSize = true
			}
		}
	}
	sizing, err := sizeFastBuilder(facts, overrides)
	if err != nil {
		return p, err
	}
	p.Sizing = sizing
	p.Routing = o.Routing
	if p.Routing == "" {
		p.Routing = storedRouting(stringAt(values, "fcBuilder.routing"))
	}
	if p.Routing == "" {
		p.Routing = fcDefaultRouting
	}
	if limits, ok := values.Get("fcBuilder.resources.limits").(map[string]any); ok {
		if !emptyLimit(limits["cpu"]) {
			p.CPULimit = limits["cpu"]
		}
		if !emptyLimit(limits["memory"]) {
			p.MemoryLimit = limits["memory"]
		}
	}
	if o.CPULimit != nil {
		p.CPULimit = nil
		if *o.CPULimit != "" {
			p.CPULimit = *o.CPULimit
		}
	}
	if o.MemoryLimitMiB != nil {
		p.MemoryLimit = nil
		if *o.MemoryLimitMiB > 0 {
			p.MemoryLimit = formatMiB(*o.MemoryLimitMiB)
		}
	}
	if p.MemoryLimit != nil {
		if limitMiB, ok := quantityMiB(cli.Render(p.MemoryLimit)); ok {
			if need := sizing.MemoryMiB + fcVMOverheadMiB + fcHostReserveMiB; limitMiB < need {
				return p, fmt.Errorf("--memory-limit %s can't hold one %d MiB VM; the fast builder needs at least %s with that VM size",
					cli.Render(p.MemoryLimit), sizing.MemoryMiB, formatMiB(need))
			}
		}
	}
	switch {
	case o.StorageClass != nil:
		p.StorageClass = *o.StorageClass
	case values.Get(fcStorageClass) != nil:
		p.StorageClass = stringAt(values, fcStorageClass)
		p.KeepClass = true
	default:
		p.StorageClass = stringAt(values, "builders.localCache.storageClass")
	}
	p.Upstream = fastBuilderUpstream(values)
	return p, nil
}

func writeFastBuilder(values *cli.Values, p fcPlan) error {
	s := p.Sizing
	puts := []valuePut{
		{"fcBuilder.enabled", true},
		{"fcBuilder.serverEnabled", true},
		{"fcBuilder.replicas", 1},
		{"fcBuilder.routing", p.Routing},
		{"fcBuilder.resources", fastBuilderResources(p)},
		{"fcBuilder.vm.vcpus", s.VCPUs},
		{"fcBuilder.vm.memoryMiB", s.MemoryMiB},
		{"fcBuilder.vm.maxVms", s.MaxVMs},
		{"fcBuilder.vm.minNodeFreeMiB", s.MinFreeMiB},
		{"fcBuilder.vm.cacheSize", fmt.Sprintf("%dG", s.CacheGiB)},
	}
	if !p.KeepClass {
		puts = append(puts, valuePut{fcStorageClass, p.StorageClass})
	}
	if !p.KeepSize {
		puts = append(puts, valuePut{fcStorageSizePath, fmt.Sprintf("%dGi", s.StorageGiB)})
	}
	if p.Upstream != "" {
		puts = append(puts, valuePut{"fcBuilder.registry.upstream", p.Upstream})
	}
	for _, put := range puts {
		if err := values.Put(put.path, put.value); err != nil {
			return err
		}
	}
	if egress := values.List("builders.registryEgress"); len(egress) > 0 {
		values.SetList("fcBuilder.registryEgress", append([]any(nil), egress...))
	}
	return nil
}

func valuesSnapshot(values *cli.Values) []byte {
	out, err := yaml.Marshal(values.Root())
	if err != nil {
		return nil
	}
	return out
}

func enableFastBuilder(c *cli.Context, h fcHost, args []string) (bool, error) {
	o, err := parseFastBuilderFlags(args)
	if err != nil {
		return false, err
	}
	if err := fastBuilderPreflight(h); err != nil {
		return false, err
	}
	facts, diskDir := readFastBuilderFacts(h)
	if facts.MemoryMiB == 0 {
		return false, fmt.Errorf("couldn't read this machine's memory from %s", h.Meminfo)
	}
	if facts.FreeSource == "" {
		return false, fmt.Errorf("couldn't read free memory from %s: it has neither MemAvailable nor MemFree", h.Meminfo)
	}
	if facts.FreeSource == fcMemFree {
		c.Warnf("this kernel doesn't report MemAvailable, so enable counts only MemFree (%d MiB), which leaves out cache the kernel could free. "+
			"The fast builder also can't check free memory before it starts a VM, so VMs start up to --max-vms whatever your apps use\n", facts.AvailableMiB)
	}

	values, err := cli.LoadValues(c.Env.Values)
	if err != nil {
		return false, err
	}
	wasOn := values.Get("fcBuilder.enabled") == true
	plan, err := planFastBuilder(values, facts, o)
	if err != nil {
		return false, err
	}

	node, err := fastBuilderNode(h, o.Node)
	if err != nil {
		return false, err
	}
	if err := h.Run("kubectl", "label", "node", node, fcNodeLabel+"=true", "--overwrite"); err != nil {
		return false, fmt.Errorf("couldn't label node %s, so nothing was changed: %w", node, err)
	}

	before := valuesSnapshot(values)
	if err := writeFastBuilder(values, plan); err != nil {
		return false, err
	}
	changed := before == nil || !bytes.Equal(before, valuesSnapshot(values))
	if changed {
		if err := values.Save(); err != nil {
			return false, err
		}
	}

	printFastBuilderPlan(c, plan, facts, diskDir)
	if !changed {
		c.Printf("\nnothing changed: the values file already has all of this, so there is nothing to deploy\n")
	} else if wasOn {
		c.Printf("\ndeploying this restarts the fast builder pod, which stops any build running on it\n")
	}
	return changed, nil
}

func printFastBuilderPlan(c *cli.Context, p fcPlan, facts fcFacts, diskDir string) {
	s := p.Sizing
	class := p.StorageClass
	if class == "" {
		class = "the cluster's default StorageClass"
	}
	size := fmt.Sprintf("%dGi", s.StorageGiB)
	free := fmt.Sprintf("%d MiB of it free now", facts.AvailableMiB)
	if facts.FreeSource == fcMemFree {
		free = fmt.Sprintf("%d MiB of it in MemFree now", facts.AvailableMiB)
	}
	if facts.HeldVMs > 0 {
		free += fmt.Sprintf(" plus %d MiB held by %d running fast builder VMs", facts.HeldMiB, facts.HeldVMs)
	}
	c.Printf("fast builder on, sized for %d CPUs and %d MiB of memory, %s:\n", facts.Cores, facts.MemoryMiB, free)
	c.Printf("  up to %d VMs at once, each %d vCPUs and %d MiB\n", s.MaxVMs, s.VCPUs, s.MemoryMiB)
	c.Printf("  %d MiB kept free for apps; no new VM starts below that\n", s.MinFreeMiB)
	c.Printf("  %s for build caches on %s, up to %dG per app\n", size, class, s.CacheGiB)
	if p.CPULimit != nil || p.MemoryLimit != nil {
		c.Printf("  limits: cpu %s, memory %s\n", limitText(p.CPULimit), limitText(p.MemoryLimit))
	}
	if p.Upstream != "" {
		c.Printf("  pushes to %s\n", p.Upstream)
	}
	c.Printf("  routing: %s, unless Instance admin > Configuration > Fast builder picked another\n", p.Routing)
	if p.KeepSize || p.KeepClass {
		c.Printf("kept the cache disk's size and StorageClass from last time, because the volume can't change once it exists\n")
	}
	if diskDir == "" {
		c.Warnf("couldn't read free disk space, so the cache disk is the 20Gi minimum\n")
	} else if !p.KeepSize && s.StorageGiB > facts.FreeDiskGiB {
		c.Warnf("%s has %dGi free, less than the %s cache disk\n", diskDir, facts.FreeDiskGiB, size)
	}
	c.Printf("\nchange any of it by running enable again with flags, e.g. --memory 8Gi --max-vms 2,\n")
	c.Printf("or one value with: orchardctl config set fcBuilder.vm.maxVms 3\n")
}

func limitText(v any) string {
	if v == nil {
		return "none"
	}
	return cli.Render(v)
}

func disableFastBuilder(c *cli.Context) error {
	values, err := cli.LoadValues(c.Env.Values)
	if err != nil {
		return err
	}
	for _, path := range []string{"fcBuilder.enabled", "fcBuilder.serverEnabled"} {
		if err := values.Put(path, false); err != nil {
			return err
		}
	}
	if err := values.Save(); err != nil {
		return err
	}
	c.Printf("fast builder off. builds go back to the standard builder.\n")
	c.Printf("the sizes stay in the values file, so enable starts from them next time.\n")
	c.Printf("the next upgrade removes the %s namespace with every build cache in it,\n", fastBuilderNamespace(values))
	c.Printf("so the first build of each app after enabling again starts with an empty cache.\n")
	return nil
}

func fastBuilderNamespace(values *cli.Values) string {
	if ns := stringAt(values, "fcBuilder.namespace"); ns != "" {
		return ns
	}
	return fcNamespace
}

func fastBuilderStatus(c *cli.Context, h fcHost) error {
	values, err := cli.LoadValues(c.Env.Values)
	if err != nil {
		return err
	}
	enabled := values.Get("fcBuilder.enabled") == true
	server := values.Get("fcBuilder.serverEnabled") == true
	switch {
	case enabled && server:
		c.Printf("fast builder: on\n")
	case enabled:
		c.Printf("fast builder: hosts deployed, but the server doesn't send builds to them (fcBuilder.serverEnabled is false)\n")
	default:
		c.Printf("fast builder: off. turn it on with: orchardctl fast-builder enable --apply\n")
	}
	c.Printf("  %-20s %s\n", "routing", routingInEffect(values, storedFastBuilderRouting(h, c.Env.Namespace, values)))
	for _, row := range []struct{ label, path string }{
		{"vcpus per VM", "fcBuilder.vm.vcpus"},
		{"memory per VM (MiB)", "fcBuilder.vm.memoryMiB"},
		{"VMs at once", "fcBuilder.vm.maxVms"},
		{"kept free (MiB)", "fcBuilder.vm.minNodeFreeMiB"},
		{"cache per app", "fcBuilder.vm.cacheSize"},
		{"cache disk", fcStorageSizePath},
		{"storage class", fcStorageClass},
		{"registry", "fcBuilder.registry.upstream"},
	} {
		value := values.Get(row.path)
		if value == nil {
			continue
		}
		text := cli.Render(value)
		if text == "" && row.path == fcStorageClass {
			text = "cluster default"
		}
		c.Printf("  %-20s %s\n", row.label, text)
	}
	if limits, ok := values.Get("fcBuilder.resources.limits").(map[string]any); ok && len(limits) > 0 {
		var parts []string
		for _, key := range []string{"cpu", "memory"} {
			if v, ok := limits[key]; ok && v != nil {
				parts = append(parts, key+" "+cli.Render(v))
			}
		}
		if len(parts) > 0 {
			c.Printf("  %-20s %s\n", "limits", strings.Join(parts, ", "))
		}
	}

	if err := checkKVM(h.KVM); err != nil {
		c.Printf("\n/dev/kvm: not usable. %v\n", err)
	} else {
		c.Printf("\n/dev/kvm: usable\n")
	}
	if enabled {
		c.Printf("%s\n", vmRoomLine(readMemNow(h, values), valueInt(values.Get("fcBuilder.vm.memoryMiB")), valueInt(values.Get("fcBuilder.vm.minNodeFreeMiB"))))
	}

	if out, err := h.Capture("kubectl", "-n", fastBuilderNamespace(values), "get", "pods"); err == nil && strings.TrimSpace(out) != "" {
		c.Printf("\n%s", out)
		if !strings.HasSuffix(out, "\n") {
			c.Printf("\n")
		}
	}
	return nil
}

type routingLookup struct {
	Value string
	Known bool
}

func storedFastBuilderRouting(h fcHost, namespace string, values *cli.Values) routingLookup {
	cluster := envOr(stringAt(values, "postgres.name"), "orchard-db")
	database := envOr(stringAt(values, "postgres.database"), "orchard")
	pod := ""
	for _, selector := range []string{"cnpg.io/instanceRole=primary", "role=primary"} {
		out, err := h.Capture("kubectl", "-n", namespace, "get", "pod", "-l", "cnpg.io/cluster="+cluster+","+selector, "-o", "jsonpath={.items[0].metadata.name}")
		if err == nil && strings.TrimSpace(out) != "" {
			pod = strings.TrimSpace(out)
			break
		}
	}
	if pod == "" {
		return routingLookup{}
	}
	out, err := h.Capture("kubectl", "-n", namespace, "exec", pod, "-c", "postgres", "--", "psql", "-d", database, "-tAc",
		"select value from instance_settings where key = '"+fcRoutingKey+"'")
	if err != nil {
		return routingLookup{}
	}
	return routingLookup{Value: storedRouting(out), Known: true}
}

func routingInEffect(values *cli.Values, stored routingLookup) string {
	chart := storedRouting(stringAt(values, "fcBuilder.routing"))
	fallback := chart
	if fallback == "" {
		fallback = fcServerFallback
	}
	switch {
	case stored.Known && stored.Value != "":
		return fmt.Sprintf("%s, picked in Instance admin > Configuration > Fast builder. It overrides fcBuilder.routing (%s) until someone picks Use the default there", stored.Value, fallback)
	case stored.Known:
		return fallback
	default:
		return fmt.Sprintf("%s, unless Instance admin > Configuration > Fast builder picked another (couldn't read the database to check)", fallback)
	}
}

func FastBuilder() *cli.Command {
	return &cli.Command{
		Name:    "fast-builder",
		Args:    "...",
		Summary: "the experimental Firecracker fast builder",
		Root:    true,
		Usage: `orchardctl fast-builder - the experimental Firecracker fast builder

The fast builder runs each build in a Firecracker microVM that stays up between
builds and keeps the app's build cache warm. It needs /dev/kvm and cgroup v2.

  orchardctl fast-builder status     show what is set and whether it runs
  orchardctl fast-builder enable     size it to this machine and turn it on
  orchardctl fast-builder disable    turn it off, keeping the sizes

enable checks /dev/kvm and cgroup v2, reads this machine's memory, CPUs and
free disk, sizes the fast builder to fit, points it at the registry your builds
already push to, and labels this node orchard-fc-builder=true so it runs here.

Every size has a default from this machine and a flag to override it:

  --vcpus <n>             CPUs per VM           half the CPUs, 1 to 8
  --memory <size>         memory per VM         a quarter of memory if free, 2Gi to 16Gi
  --min-free <size>       memory kept for apps  15% of memory, 1Gi to 32Gi
  --max-vms <n>           VMs at once           as many as free memory fits, 1 to 6
  --storage-size <size>   disk for all caches   40% of free disk, 20Gi to 1Ti
  --cache-size <size>     cache per app         a quarter of that disk, 10G to 50G
  --storage-class <name>  StorageClass for it   builders.localCache.storageClass
  --cpu-limit <cpu>       pod CPU limit         none, or what is set
  --memory-limit <size>   pod memory limit      none, or what is set
  --routing <mode>        which builds use it   all, or what is set: all | per_app | off | flag
  --node <name>           node to label         this machine

Memory sizes take a number of MiB or a size such as 8Gi. Disk sizes take a
number of GiB or a size such as 100Gi. Each VM also uses about 1.5Gi on top of
its memory. Without limits the pod still can't take over the machine: each VM
has its own memory cap, and no new VM starts if it would leave less free than
--min-free.

Running enable again sizes the VM values you don't pass a flag for again from
this machine, and counts the memory the fast builder's own running VMs hold as
free. Pass the same flags again, or change single values with
  orchardctl config set fcBuilder.vm.maxVms 3
The routing and the limits keep what is set unless you pass the flag; pass
--cpu-limit none or --memory-limit none to remove a limit. The cache disk's
size and StorageClass also stay: once the volume exists they can't change, so
enable keeps them unless you pass the flag. When nothing changes, enable writes
nothing and --apply deploys nothing, so running builds keep going.

A routing picked in Instance admin > Configuration > Fast builder overrides
--routing until someone picks Use the default there.

Changes are written but not deployed. Add --apply to upgrade afterwards, or
run orchardctl update yourself.

  orchardctl fast-builder enable --memory 8Gi --max-vms 2 --apply

disable removes the orchard-fc-builders namespace at the next upgrade, with
every build cache in it. The sizes stay in the values file.
`,
		Run: func(c *cli.Context, args []string) error {
			args, apply := splitApply(args)
			action := "status"
			if len(args) > 0 {
				action, args = args[0], args[1:]
			}
			h := realFCHost(c)

			switch action {
			case "status":
				return fastBuilderStatus(c, h)
			case "enable":
				changed, err := enableFastBuilder(c, h, args)
				if err != nil {
					return err
				}
				if !changed {
					return nil
				}
			case "disable":
				if len(args) > 0 {
					return fmt.Errorf("disable takes no options besides --apply")
				}
				if err := disableFastBuilder(c); err != nil {
					return err
				}
			default:
				return fmt.Errorf("unknown fast-builder command: %s", action)
			}

			if !apply {
				c.Printf("\nnot deployed yet: run orchardctl update, or add --apply next time\n")
			}
			return maybeApply(c, apply)
		},
	}
}
