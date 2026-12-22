package dnshint

import "testing"

func TestProblem(t *testing.T) {
	cname := Record{Type: "CNAME", Name: "app", Value: "ingress.example.net"}
	txt := Record{Type: "TXT", Name: "_orchard-challenge.app", Value: "orchard-domain=abc"}
	cases := []struct {
		name     string
		override string
		verdict  Verdict
		want     string
	}{
		{"cname from the server", "", Verdict{Message: "Not ready.", Records: []Record{cname}},
			"Not ready: point a CNAME at ingress.example.net"},
		{"override wins", "edge.example.org", Verdict{Message: "Not ready.", Records: []Record{cname}},
			"Not ready: point a CNAME at edge.example.org"},
		{"apex domain", "", Verdict{Message: "Not ready.", Records: []Record{{Type: "A", Name: "@", Value: "203.0.113.10"}, {Type: "A", Name: "@", Value: "203.0.113.11"}}},
			"Not ready: point an A record at 203.0.113.10 and 203.0.113.11"},
		{"ownership proof", "", Verdict{Message: "Not ready.", Records: []Record{cname, txt}},
			"Not ready: point a CNAME at ingress.example.net, and add a TXT record named _orchard-challenge.app with the value orchard-domain=abc"},
		{"no records", "", Verdict{Message: "No target configured."}, "No target configured"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			t.Setenv("ORCHARD_INGRESS_CNAME", tc.override)
			if got := tc.verdict.Problem(); got != tc.want {
				t.Errorf("Problem() = %q, want %q", got, tc.want)
			}
		})
	}
}
