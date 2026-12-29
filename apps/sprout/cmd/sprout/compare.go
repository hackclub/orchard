package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"sort"

	"github.com/hackclub/orchard/sprout/internal/parity"
)

func compare(args []string) int {
	fs := flag.NewFlagSet("compare", flag.ExitOnError)
	a := fs.String("a", "", "reference image (BuildKit)")
	b := fs.String("b", "", "candidate image (sprout)")
	insecure := fs.Bool("insecure", true, "plain http registry")
	volatile := fs.String("volatile", "", "JSON list of {pattern, reason}")
	out := fs.String("json", "", "write the result here")
	noiseFile := fs.String("noise", "", "compare result of two BuildKit builds of the same input; only paths that differ there may be ignored")
	max := fs.Int("max", 40, "diffs to print")
	fs.Parse(args)
	_, pm, err := parity.LoadVolatile(*volatile)
	if err != nil {
		fmt.Fprintln(os.Stderr, "volatile:", err)
		return exitUsage
	}
	ia, err := parity.FetchImage(*a, *insecure)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		return exitInternal
	}
	ib, err := parity.FetchImage(*b, *insecure)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		return exitInternal
	}
	noise := map[string]bool{}
	if *noiseFile != "" {
		b, err := os.ReadFile(*noiseFile)
		if err != nil {
			fmt.Fprintln(os.Stderr, "noise:", err)
			return exitUsage
		}
		var nr parity.CompareResult
		if err := json.Unmarshal(b, &nr); err != nil {
			fmt.Fprintln(os.Stderr, "noise:", err)
			return exitUsage
		}
		for _, d := range nr.FileDiffs {
			noise[d.Path] = true
		}
	}
	res, err := parity.CompareImages(ia, ib, pm, noise)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		return exitInternal
	}
	res.A, res.B = *a, *b
	for p := range noise {
		if pm == nil {
			res.Unexplained = append(res.Unexplained, parity.Diff{Path: p, What: "buildkit differs from itself"})
			continue
		}
		if m, _ := pm.MatchesOrParentMatches(p); !m {
			res.Unexplained = append(res.Unexplained, parity.Diff{Path: p, What: "buildkit differs from itself"})
		}
	}
	sort.Slice(res.Unexplained, func(i, j int) bool { return res.Unexplained[i].Path < res.Unexplained[j].Path })
	if *out != "" {
		bb, _ := json.MarshalIndent(res, "", "  ")
		os.WriteFile(*out, bb, 0o644)
	}
	fmt.Printf("%d paths, %d file diffs, %d config diffs, %d ignored as volatile, %d noisy paths without a documented reason\n", res.Files, len(res.FileDiffs), len(res.ConfigDiffs), len(res.Ignored), len(res.Unexplained))
	n := 0
	for _, d := range append(res.ConfigDiffs, res.FileDiffs...) {
		if n >= *max {
			break
		}
		fmt.Printf("  %s %s\n    a: %s\n    b: %s\n", d.What, d.Path, d.A, d.B)
		n++
	}
	if res.Identical {
		return exitOK
	}
	return exitFailed
}
