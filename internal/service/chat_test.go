package service

import (
	"context"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/stretchr/testify/require"

	"business-pulse/internal/models"
	"business-pulse/internal/repository"
)

func TestChatUnavailableProvider(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.Error(w, `{"error":{"code":"expired_api_key"}}`, http.StatusUnauthorized)
	}))
	defer srv.Close()
	svc := New(nil, nil, slog.New(slog.DiscardHandler))
	for _, client := range []*LLMClient{NewLLMClient(srv.URL, "expired", "test"), nil} {
		svc.WithLLM(client)
		answer, err := svc.answerChat(context.Background(), chatFacts{sales: "Средний чек 437 ₽."}, []ChatTurn{{Role: "user", Content: "Как поднять средний чек?"}})
		require.NoError(t, err)
		require.Equal(t, "rules", answer.Source)
		require.Contains(t, answer.Reply, "437 ₽")
		require.NotContains(t, answer.Reply, "expired_api_key")
	}
}

func TestAdvisorUsesOnlyPaymentsDueOnRiskDate(t *testing.T) {
	before := time.Date(2026, 12, 19, 0, 0, 0, 0, time.UTC)
	due := DuePayments([]models.FixedExpense{
		{Amount: d(170000), DueDayOfMonth: 20, Description: "Аренда"},
		{Amount: d(60000), DueDayOfMonth: 15, Description: "Закупка"},
		{Amount: d(115000), DueDayOfMonth: 20, Description: "Аванс"},
	}, before, 1)
	svc := New(nil, nil, nil).WithLLM(NewLLMClient("http://unused.invalid", "", ""))
	f := chatFacts{index: "60 из 100", gap: "Риск 20 декабря." + dueSummary(due)}
	res, err := svc.answerChat(context.Background(), f, []ChatTurn{{Role: "user", Content: "А на какую дату приходится риск и какие платежи тогда запланированы?"}})
	require.NoError(t, err)
	require.Equal(t, "rules", res.Source)
	require.Contains(t, res.Reply, "285 000 ₽")
	require.NotContains(t, res.Reply, "Закупка")
}

func TestStatementBalanceIncludesPaidExpenses(t *testing.T) {
	for _, v := range []float64{0, -12.84, 9100000.54} {
		x := d(v)
		date := time.Now()
		result, err := new(Service).closingBalance(context.Background(), uuid.Nil, repository.MetricTotals{NetTotal: d(500), FirstDate: &date, LastDate: &date, StatementBalance: &x}, d(4900))
		require.NoError(t, err)
		require.True(t, result.Equal(x))
	}
}
