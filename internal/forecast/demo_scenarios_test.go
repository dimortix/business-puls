package forecast

import (
	"math"
	"testing"

	"github.com/stretchr/testify/require"
)

// Оба сценария продолжают одну историю. Последняя неделя неизвестна модели.
// Помимо проверки отдельных выписок оцениваем весь период, включая резкий спад.
func TestCoffeeScenarioBacktest(t *testing.T) {
	const base = "../../data/examples/coffee_"
	history := dailyRevenue(t, base+"decline.csv")
	require.Len(t, history, 83)
	train := history[:76]
	yhat := HoltWinters(train, 14)
	require.Len(t, yhat.YHat, 14)
	for _, name := range []string{"recent", "crisis"} {
		week := dailyRevenue(t, base+name+".csv")
		require.Len(t, week, 7)
		fact := append(append([]float64{}, history[76:]...), week...)
		sum := 0.0
		for i, v := range fact {
			require.Positive(t, v)
			require.GreaterOrEqual(t, yhat.YHat[i], 0.0)
			require.LessOrEqual(t, yhat.Lower[i], yhat.YHat[i])
			require.GreaterOrEqual(t, yhat.Upper[i], yhat.YHat[i])
			sum += math.Abs(v-yhat.YHat[i]) / v
		}
		mape := sum / float64(len(fact))
		t.Logf("83 + 7 (%s), обучение 76 дней, прогноз 14 дней, MAPE %.1f %%", name, 100*mape)
		if name == "recent" {
			require.Less(t, mape, 0.45, "обычный сценарий кофейни")
		}
	}
}
