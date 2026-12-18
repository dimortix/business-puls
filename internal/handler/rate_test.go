package handler

import (
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/require"
)

func TestWebAndAPIHaveSeparateLimits(t *testing.T) {
	router := NewRouter(Deps{Log: slog.New(slog.DiscardHandler)})
	get := func(path string) int {
		w := httptest.NewRecorder()
		router.ServeHTTP(w, httptest.NewRequest(http.MethodGet, path, nil))
		return w.Code
	}
	for i := 0; i < 240; i++ {
		require.Equal(t, 200, get("/api/public-config"))
	}
	require.Equal(t, 429, get("/api/public-config"))
	require.Equal(t, 200, get("/healthz"))
}
