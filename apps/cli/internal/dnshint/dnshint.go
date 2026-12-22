package dnshint

import (
	"os"
	"strings"
)

type Record struct {
	Type  string `json:"type"`
	Name  string `json:"name"`
	Value string `json:"value"`
}

type Verdict struct {
	Valid   bool     `json:"valid"`
	Message string   `json:"message"`
	Records []Record `json:"records"`
}

func (v Verdict) CNAME() string {
	if override := os.Getenv("ORCHARD_INGRESS_CNAME"); override != "" {
		return override
	}
	for _, r := range v.Records {
		if r.Type == "CNAME" {
			return r.Value
		}
	}
	return ""
}

func (v Verdict) Fix() string {
	steps := []string{}
	if target := v.CNAME(); target != "" {
		steps = append(steps, "point a CNAME at "+target)
	} else if ips := v.values("A"); len(ips) > 0 {
		steps = append(steps, "point an A record at "+strings.Join(ips, " and "))
	}
	for _, r := range v.Records {
		if r.Type == "TXT" {
			steps = append(steps, "add a TXT record named "+r.Name+" with the value "+r.Value)
		}
	}
	return strings.Join(steps, ", and ")
}

func (v Verdict) Problem() string {
	message := strings.TrimSuffix(strings.TrimSpace(v.Message), ".")
	if message == "" {
		message = "DNS isn't ready"
	}
	if fix := v.Fix(); fix != "" {
		return message + ": " + fix
	}
	return message
}

func (v Verdict) values(kind string) []string {
	out := []string{}
	for _, r := range v.Records {
		if r.Type == kind {
			out = append(out, r.Value)
		}
	}
	return out
}
