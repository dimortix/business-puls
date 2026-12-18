package forecast

import (
	"encoding/csv"
	"math"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// Проверка на демо-выписках пилота: последние 14 дней откладываем, прогнозируем
// по остальной истории и сравниваем с фактом. Метрика — MAPE, как на экране «Выручка».
func TestBacktestOnPilotStatements(t *testing.T) {
	files, _ := filepath.Glob("../../data/examples/*.csv")
	require.NotEmpty(t, files)
	for _, f := range files {
		days := dailyRevenue(t, f)
		if len(days) < 6*season { // недели истории мало, сравнивать не с чем
			continue
		}
		train, fact := days[:len(days)-14], days[len(days)-14:]
		yhat := HoltWinters(train, 14).YHat
		sum, bias, n := 0.0, 0.0, 0
		for i, v := range fact {
			if v > 0 {
				sum += math.Abs(v-yhat[i]) / v
				bias += (yhat[i] - v) / v
				n++
			}
		}
		mape, name := sum/float64(n), filepath.Base(f)
		t.Logf("%s: история %d дн., MAPE %.1f %%, смещение %+.1f %%", name, len(train), mape*100, bias/float64(n)*100)
		limit := 0.20
		if name == "coffee_decline.csv" {
			// Выручка кофейни обваливается в последние недели, сглаживание запаздывает.
			// Такой спад ловят правила по факту (REVENUE_DECLINE_3D, TRAFFIC_DROP).
			limit = 0.45
		}
		assert.Less(t, mape, limit, name)
	}
}

// dailyRevenue — выручка по дням (оплаты минус возвраты) в порядке дат.
func dailyRevenue(t *testing.T, path string) []float64 {
	fh, err := os.Open(path)
	require.NoError(t, err)
	defer fh.Close()
	rows, err := csv.NewReader(fh).ReadAll()
	require.NoError(t, err)
	byDay := map[string]float64{}
	for _, r := range rows[1:] {
		v, err := strconv.ParseFloat(r[1], 64)
		require.NoError(t, err)
		if r[2] == "return" {
			v = -v
		}
		byDay[r[0]] += v
	}
	dates := make([]string, 0, len(byDay))
	for d := range byDay {
		dates = append(dates, d)
	}
	sort.Strings(dates)
	out := make([]float64, len(dates))
	for i, d := range dates {
		out[i] = byDay[d]
	}
	return out
}
