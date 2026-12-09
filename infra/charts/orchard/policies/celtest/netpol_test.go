package celtest

import (
	"fmt"
	"strings"
	"testing"
)

func netpolPolicy(t *testing.T) map[string]any {
	for _, pol := range loadPolicies(t) {
		if str(pol["metadata"].(map[string]any)["name"]) == "orchard-tenant-networkpolicies" {
			return pol
		}
	}
	t.Fatal("orchard-tenant-networkpolicies not found")
	return nil
}

func netpol(spec string) map[string]any {
	return map[string]any{
		"apiVersion": "networking.k8s.io/v1",
		"kind":       "NetworkPolicy",
		"metadata":   map[string]any{"name": "edge", "namespace": "orchard-policy-test"},
		"spec":       spec,
	}
}

func TestNetworkPolicyEdges(t *testing.T) {
	v6Except := `["fc00::/7","fe80::/10","::ffff:0:0/96","64:ff9b::/96","64:ff9b:1::/48"]`
	cases := []struct {
		name  string
		spec  string
		allow bool
	}{
		{"ipv6 world with every except", `{"egress":[{"to":[{"ipBlock":{"cidr":"::/0","except":` + v6Except + `}}]}]}`, true},
		{"ipv6 global unicast", `{"egress":[{"to":[{"ipBlock":{"cidr":"2000::/3"}}]}]}`, true},
		{"split halves with their excepts", `{"egress":[{"to":[{"ipBlock":{"cidr":"0.0.0.0/1","except":["10.0.0.0/8","100.64.0.0/10"]}},{"ipBlock":{"cidr":"128.0.0.0/1","except":["172.16.0.0/12","192.168.0.0/16","169.254.0.0/16"]}}]}]}`, true},
		{"public /24", `{"egress":[{"to":[{"ipBlock":{"cidr":"8.8.8.0/24"}}]}]}`, true},
		{"private ipv6 host", `{"egress":[{"to":[{"ipBlock":{"cidr":"fd00::1/128"}}]}]}`, true},
		{"narrow public ingress", `{"ingress":[{"from":[{"ipBlock":{"cidr":"203.0.113.0/24"}}]}]}`, true},
		{"private host ingress", `{"ingress":[{"from":[{"ipBlock":{"cidr":"192.168.1.5/32"}}]}]}`, true},
		{"ipv6 world without nat64 except", `{"egress":[{"to":[{"ipBlock":{"cidr":"::/0","except":["fc00::/7","fe80::/10","::ffff:0:0/96","64:ff9b:1::/48"]}}]}]}`, false},
		{"ipv6 world without mapped except", `{"egress":[{"to":[{"ipBlock":{"cidr":"::/0","except":["fc00::/7","fe80::/10","64:ff9b::/96","64:ff9b:1::/48"]}}]}]}`, false},
		{"block wider than a private range", `{"egress":[{"to":[{"ipBlock":{"cidr":"10.0.0.0/7"}}]}]}`, false},
		{"private subnet egress", `{"egress":[{"to":[{"ipBlock":{"cidr":"10.42.0.0/16"}}]}]}`, false},
		{"private subnet ingress", `{"ingress":[{"from":[{"ipBlock":{"cidr":"10.42.0.0/16"}}]}]}`, false},
		{"wide public ingress", `{"ingress":[{"from":[{"ipBlock":{"cidr":"64.0.0.0/8"}}]}]}`, false},
		{"ingress port range", `{"ingress":[{"from":[{"ipBlock":{"cidr":"0.0.0.0/0"}}],"ports":[{"port":1,"endPort":65535}]}]}`, false},
		{"ingress empty from", `{"ingress":[{"from":[],"ports":[]}]}`, false},
		{"cloud metadata host", `{"egress":[{"to":[{"ipBlock":{"cidr":"169.254.169.254/32"}}]}]}`, false},
		{"link-local v6 host", `{"egress":[{"to":[{"ipBlock":{"cidr":"fe80::1/128"}}]}]}`, false},
		{"metadata through nat64", `{"egress":[{"to":[{"ipBlock":{"cidr":"64:ff9b::a9fe:a9fe/128"}}]}]}`, false},
		{"private ipv4 host", `{"egress":[{"to":[{"ipBlock":{"cidr":"10.0.0.1/32"}}]}]}`, true},
	}
	env := newEnv(t)
	pol := []map[string]any{netpolPolicy(t)}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			obj := netpol("")
			obj["spec"] = parseDoc(t, []byte(c.spec))
			denials, _ := decide(t, env, pol, obj, nil, directives{}, loadParams(t))
			if c.allow && len(denials) > 0 {
				t.Fatalf("denied: %v", denials)
			}
			if !c.allow && len(denials) == 0 {
				t.Fatal("allowed")
			}
		})
	}
}

func TestNetworkPolicyCostBounded(t *testing.T) {
	peers := func(n int, peer string) string {
		return "[" + strings.TrimSuffix(strings.Repeat(peer+",", n), ",") + "]"
	}
	rules := func(n int, rule string) string {
		return "[" + strings.TrimSuffix(strings.Repeat(rule+",", n), ",") + "]"
	}
	junk := make([]string, 27)
	for i := range junk {
		junk[i] = fmt.Sprintf(`"2001:db8:%x::/48"`, i)
	}
	tail := `"fc00::/7","fe80::/10","::ffff:0:0/96","64:ff9b::/96","64:ff9b:1::/48"`
	padded := `{"ipBlock":{"cidr":"::/0","except":[` + strings.Join(junk, ",") + "," + tail + `]}}`
	specs := map[string]string{
		"egress hosts":   `{"egress":` + rules(32, `{"to":`+peers(32, `{"ipBlock":{"cidr":"fd00::1/128"}}`)+`}`) + `}`,
		"egress world":   `{"egress":` + rules(32, `{"to":`+peers(32, `{"ipBlock":{"cidr":"::/0"}}`)+`}`) + `}`,
		"egress padded":  `{"egress":[{"to":` + peers(32, padded) + `},` + strings.TrimPrefix(rules(31, `{"to":`+peers(32, `{"ipBlock":{"cidr":"fd00::1/128"}}`)+`}`), "[") + `}`,
		"ingress public": `{"ingress":` + rules(32, `{"from":`+peers(32, `{"ipBlock":{"cidr":"2001:db8::/32"}}`)+`}`) + `}`,
		"ingress hosts":  `{"ingress":` + rules(32, `{"from":`+peers(32, `{"ipBlock":{"cidr":"fd00::1/128"}}`)+`}`) + `}`,
	}
	env := newEnv(t)
	pol := netpolPolicy(t)
	for name, spec := range specs {
		obj := netpol("")
		obj["spec"] = parseDoc(t, []byte(spec))
		act := map[string]any{"object": obj, "oldObject": nil, "request": map[string]any{}, "params": nil, "variables": map[string]any{}}
		var total uint64
		measure := func(expr string) any {
			ast, iss := env.Compile(expr)
			if iss != nil && iss.Err() != nil {
				t.Fatal(iss.Err())
			}
			prg, err := env.Program(ast)
			if err != nil {
				t.Fatal(err)
			}
			out, det, err := prg.Eval(act)
			if err != nil {
				t.Fatalf("%s: %v", name, err)
			}
			cost := *det.ActualCost()
			if cost > 1000000 {
				t.Errorf("%s: one expression costs %d, over the per-call limit", name, cost)
			}
			total += cost
			return out.Value()
		}
		for _, v := range list(pol, "spec", "variables") {
			vm := v.(map[string]any)
			act["variables"].(map[string]any)[str(vm["name"])] = measure(str(vm["expression"]))
		}
		for _, v := range list(pol, "spec", "validations") {
			measure(str(v.(map[string]any)["expression"]))
		}
		if total > 10000000 {
			t.Errorf("%s: policy costs %d, over the runtime budget", name, total)
		}
		t.Logf("%s: %d", name, total)
	}
}
