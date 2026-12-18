package handler

import (
	"errors"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/shopspring/decimal"

	"business-pulse/internal/auth"
	"business-pulse/internal/repository"
)

// GET /api/my/operations — операции с фильтрами: from, to (включительно), type,
// min, max, limit, offset. Без параметров отдаёт 30 последних, как раньше.
func (d Deps) operations(w http.ResponseWriter, r *http.Request) {
	f, err := parseOpsQuery(r.URL.Query())
	if err != nil {
		writeErr(w, http.StatusBadRequest, err.Error())
		return
	}
	page, err := d.Repo.ListTransactions(r.Context(), auth.ParticipantID(r.Context()), f)
	if err != nil {
		d.Log.Error("операции", "err", err)
		writeErr(w, http.StatusInternalServerError, "внутренняя ошибка")
		return
	}
	items := make([]map[string]any, len(page.Items))
	for i, t := range page.Items {
		items[i] = map[string]any{
			"paid_at": t.PaidAt.UTC().Format(time.RFC3339),
			"amount":  t.Amount,
			"type":    t.Type,
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"items": items, "days": page.Days, "total": page.Total,
		"income_sum": page.IncomeSum, "return_sum": page.ReturnSum,
		"limit": f.Limit, "offset": f.Offset,
	})
}

// parseOpsQuery проверяет параметры страницы «Операции». Неверный limit,
// как и раньше, тихо становится 30; остальные ошибки возвращаются пользователю.
func parseOpsQuery(q url.Values) (repository.TxFilter, error) {
	f := repository.TxFilter{Limit: 30}
	if n, err := strconv.Atoi(q.Get("limit")); err == nil && n > 0 && n <= 100 {
		f.Limit = n
	}
	if s := q.Get("offset"); s != "" {
		n, err := strconv.Atoi(s)
		if err != nil || n < 0 || n > 100000 {
			return f, errors.New("offset: целое число от 0")
		}
		f.Offset = n
	}
	for _, p := range []struct {
		key string
		dst **time.Time
	}{{"from", &f.From}, {"to", &f.To}} {
		if s := q.Get(p.key); s != "" {
			t, err := time.Parse("2006-01-02", s)
			if err != nil {
				return f, errors.New(p.key + ": дата в формате ГГГГ-ММ-ДД")
			}
			*p.dst = &t
		}
	}
	if f.From != nil && f.To != nil && f.From.After(*f.To) {
		return f, errors.New("начало периода позже конца")
	}
	if f.To != nil {
		next := f.To.AddDate(0, 0, 1) // to включительно → граница не включается
		f.To = &next
	}
	switch t := q.Get("type"); t {
	case "", "income", "return":
		f.Type = t
	default:
		return f, errors.New("type: income или return")
	}
	for _, p := range []struct {
		key string
		dst **decimal.Decimal
	}{{"min", &f.Min}, {"max", &f.Max}} {
		if s := strings.TrimSpace(q.Get(p.key)); s != "" {
			v, err := decimal.NewFromString(strings.ReplaceAll(s, ",", "."))
			if err != nil || v.IsNegative() {
				return f, errors.New(p.key + ": неотрицательное число")
			}
			*p.dst = &v
		}
	}
	if f.Min != nil && f.Max != nil && f.Min.GreaterThan(*f.Max) {
		return f, errors.New("сумма «от» больше суммы «до»")
	}
	return f, nil
}
