package handler

import (
	"net/http"
	"regexp"
	"time"

	"github.com/shopspring/decimal"

	"business-pulse/internal/auth"
)

var balanceInput = regexp.MustCompile(`^-?[0-9]{1,12}([.][0-9]{1,2})?$`)

// Сумма передаётся строкой, чтобы не терять копейки. Удаление возвращает оценку.
func (d Deps) statementBalance(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Date   string `json:"date"`
		Amount string `json:"amount"`
	}
	if !decodeBody(w, r, &req) {
		return
	}
	day, err := time.Parse("2006-01-02", req.Date)
	if err != nil {
		writeErr(w, 400, "нужна дата последнего дня выписки")
		return
	}
	var amount *decimal.Decimal
	if r.Method == http.MethodPut {
		if !balanceInput.MatchString(req.Amount) {
			writeErr(w, 400, "укажите сумму в рублях с точностью до копеек")
			return
		}
		v, err := decimal.NewFromString(req.Amount)
		if err != nil {
			writeErr(w, 400, "некорректная сумма")
			return
		}
		amount = &v
	}
	ctx := r.Context()
	pid := auth.ParticipantID(ctx)
	p, err := d.Repo.GetParticipantByID(ctx, pid)
	if err != nil {
		writeErr(w, 500, "не удалось прочитать профиль")
		return
	}
	if p.GroupType != "B" {
		writeErr(w, 403, "остаток для прогноза доступен группе B")
		return
	}
	ok, err := d.Repo.SetStatementBalance(ctx, pid, day, amount)
	if err != nil {
		writeErr(w, 500, "не удалось обновить остаток")
		return
	}
	if !ok {
		writeErr(w, 409, "данные изменились, обновите страницу и проверьте дату")
		return
	}
	if _, err = d.Svc.Recalculate(ctx, pid); err != nil {
		d.Log.Warn("пересчёт после изменения остатка", "err", err)
		writeErr(w, 500, "остаток сохранён, но прогноз пока не обновился. Обновите страницу")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
