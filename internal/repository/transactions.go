package repository

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/shopspring/decimal"
)

// RawTransaction — одна операция для ленты «Последние операции».
type RawTransaction struct {
	PaidAt time.Time       `json:"paid_at"`
	Amount decimal.Decimal `json:"amount"`
	Type   string          `json:"type"` // income | return
}

// BulkInsertTransactions — быстрая вставка сырых операций (CopyFrom).
func (r *Repository) BulkInsertTransactions(ctx context.Context, pid uuid.UUID, txs []RawTransaction) error {
	if len(txs) == 0 {
		return nil
	}
	rows := make([][]any, len(txs))
	for i, t := range txs {
		rows[i] = []any{pid, t.PaidAt, t.Amount, t.Type}
	}
	_, err := r.pool.CopyFrom(ctx,
		pgx.Identifier{"transactions"},
		[]string{"participant_id", "paid_at", "amount", "type"},
		pgx.CopyFromRows(rows))
	return err
}

// TxFilter — фильтр страницы «Операции». Пустые поля не ограничивают выборку.
type TxFilter struct {
	From, To      *time.Time // [From, To), UTC
	Type          string     // "" | income | return
	Min, Max      *decimal.Decimal
	Limit, Offset int
}

// DayTotal — итоги дня по всему фильтру (не только по текущей странице).
type DayTotal struct {
	Date    string          `json:"date"`
	Income  decimal.Decimal `json:"income"`
	Returns decimal.Decimal `json:"returns"`
	Count   int             `json:"count"`
}

// TxPage — страница операций и итоги по фильтру.
type TxPage struct {
	Items     []RawTransaction
	Days      []DayTotal
	Total     int
	IncomeSum decimal.Decimal
	ReturnSum decimal.Decimal
}

// ListTransactions — операции по фильтру с итогами по дням и по всей выборке.
// Оконные функции считаются до LIMIT, поэтому итоги дня верны, даже если день
// разрезан между страницами. ponytail: если offset за пределами выборки, total = 0;
// клиент такую страницу не запрашивает.
func (r *Repository) ListTransactions(ctx context.Context, pid uuid.UUID, f TxFilter) (TxPage, error) {
	var minArg, maxArg any
	if f.Min != nil {
		minArg = *f.Min
	}
	if f.Max != nil {
		maxArg = *f.Max
	}
	rows, err := r.pool.Query(ctx, `
		SELECT paid_at, amount, type,
		       to_char(paid_at AT TIME ZONE 'UTC', 'YYYY-MM-DD'),
		       COALESCE(SUM(amount) FILTER (WHERE type = 'income') OVER d, 0),
		       COALESCE(SUM(amount) FILTER (WHERE type = 'return') OVER d, 0),
		       COUNT(*) OVER d,
		       COUNT(*) OVER (),
		       COALESCE(SUM(amount) FILTER (WHERE type = 'income') OVER (), 0),
		       COALESCE(SUM(amount) FILTER (WHERE type = 'return') OVER (), 0)
		FROM transactions
		WHERE participant_id = $1
		  AND ($2::timestamptz IS NULL OR paid_at >= $2)
		  AND ($3::timestamptz IS NULL OR paid_at < $3)
		  AND ($4::text = '' OR type = $4)
		  AND ($5::numeric IS NULL OR amount >= $5)
		  AND ($6::numeric IS NULL OR amount <= $6)
		WINDOW d AS (PARTITION BY (paid_at AT TIME ZONE 'UTC')::date)
		ORDER BY paid_at DESC, id DESC
		LIMIT $7 OFFSET $8`,
		pid, f.From, f.To, f.Type, minArg, maxArg, f.Limit, f.Offset)
	if err != nil {
		return TxPage{}, err
	}
	defer rows.Close()

	page := TxPage{Items: []RawTransaction{}, Days: []DayTotal{}}
	for rows.Next() {
		var t RawTransaction
		var day DayTotal
		if err := rows.Scan(&t.PaidAt, &t.Amount, &t.Type, &day.Date, &day.Income, &day.Returns, &day.Count,
			&page.Total, &page.IncomeSum, &page.ReturnSum); err != nil {
			return TxPage{}, err
		}
		page.Items = append(page.Items, t)
		if n := len(page.Days); n == 0 || page.Days[n-1].Date != day.Date {
			page.Days = append(page.Days, day)
		}
	}
	return page, rows.Err()
}

// ListRecentTransactions — последние операции участника (новые первыми).
func (r *Repository) ListRecentTransactions(ctx context.Context, pid uuid.UUID, limit int) ([]RawTransaction, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT paid_at, amount, type FROM transactions
		WHERE participant_id = $1
		ORDER BY paid_at DESC
		LIMIT $2`, pid, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []RawTransaction
	for rows.Next() {
		var t RawTransaction
		if err := rows.Scan(&t.PaidAt, &t.Amount, &t.Type); err != nil {
			return nil, err
		}
		out = append(out, t)
	}
	return out, rows.Err()
}
