package handler

import (
	"net/url"
	"testing"
	"time"
)

func TestParseOpsQueryDefaults(t *testing.T) {
	for _, raw := range []string{"", "limit=500", "limit=abc"} {
		q, _ := url.ParseQuery(raw)
		f, err := parseOpsQuery(q)
		if err != nil || f.Limit != 30 || f.Offset != 0 || f.From != nil || f.To != nil || f.Type != "" || f.Min != nil {
			t.Errorf("%q: got %+v, err %v", raw, f, err)
		}
	}
}

func TestParseOpsQueryFull(t *testing.T) {
	q, _ := url.ParseQuery("from=2026-10-01&to=2026-10-31&type=return&min=100&max=1500,5&limit=50&offset=50")
	f, err := parseOpsQuery(q)
	if err != nil {
		t.Fatal(err)
	}
	if !f.From.Equal(time.Date(2026, 10, 1, 0, 0, 0, 0, time.UTC)) || !f.To.Equal(time.Date(2026, 11, 1, 0, 0, 0, 0, time.UTC)) {
		t.Errorf("период: %v – %v", f.From, f.To)
	}
	if f.Type != "return" || f.Min.String() != "100" || f.Max.String() != "1500.5" || f.Limit != 50 || f.Offset != 50 {
		t.Errorf("got %+v", f)
	}
}

func TestParseOpsQueryRejects(t *testing.T) {
	for _, raw := range []string{
		"from=01.10.2026", "from=2026-10-05&to=2026-10-01", "type=expense",
		"min=-1", "min=500&max=100", "max=много", "offset=-1", "offset=x",
	} {
		q, _ := url.ParseQuery(raw)
		if _, err := parseOpsQuery(q); err == nil {
			t.Errorf("принят неверный запрос %q", raw)
		}
	}
}
