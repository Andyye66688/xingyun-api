package middleware

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"regexp"
	"strconv"
	"strings"
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestBuiltinCaptchaLifecycleAndTurnstileMiddleware(t *testing.T) {
	prevTurnstile := common.TurnstileCheckEnabled
	prevBuiltin := common.BuiltinCaptchaEnabled
	t.Cleanup(func() {
		common.TurnstileCheckEnabled = prevTurnstile
		common.BuiltinCaptchaEnabled = prevBuiltin
	})

	id, svg, err := GenerateBuiltinCaptcha()
	require.NoError(t, err)
	assert.Contains(t, svg, "<svg")

	re := regexp.MustCompile(`<text[^>]*>([^<])</text>`)
	matches := re.FindAllStringSubmatch(svg, -1)
	var expr strings.Builder
	for _, m := range matches {
		expr.WriteString(m[1])
	}
	eqRe := regexp.MustCompile(`^(\d+)([+-])(\d+)=\?$`)
	parts := eqRe.FindStringSubmatch(expr.String())
	require.Len(t, parts, 4, "expected arithmetic equation in SVG: %q", expr.String())
	a, err := strconv.Atoi(parts[1])
	require.NoError(t, err)
	b, err := strconv.Atoi(parts[3])
	require.NoError(t, err)
	expected := a + b
	if parts[2] == "-" {
		expected = a - b
	}

	common.TurnstileCheckEnabled = false
	common.BuiltinCaptchaEnabled = true

	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.POST("/login", TurnstileCheck(), func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"success": true, "passed": true})
	})

	// Missing token rejected
	recMissing := httptest.NewRecorder()
	r.ServeHTTP(recMissing, httptest.NewRequest(http.MethodPost, "/login", nil))
	assert.Contains(t, recMissing.Body.String(), `"success":false`)

	// Forged signature rejected
	recForged := httptest.NewRecorder()
	r.ServeHTTP(recForged, httptest.NewRequest(http.MethodPost, "/login?turnstile=builtin:bad.9999999999.bad:1", nil))
	assert.Contains(t, recForged.Body.String(), `"success":false`)

	// Valid answer passes once
	token := fmt.Sprintf("builtin:%s:%d", id, expected)
	recOK := httptest.NewRecorder()
	r.ServeHTTP(recOK, httptest.NewRequest(http.MethodPost, "/login?turnstile="+token, nil))
	assert.Equal(t, http.StatusOK, recOK.Code)
	assert.Contains(t, recOK.Body.String(), `"passed":true`)

	// Replay with same single-use token is rejected
	recReplay := httptest.NewRecorder()
	r.ServeHTTP(recReplay, httptest.NewRequest(http.MethodPost, "/login?turnstile="+token, nil))
	assert.Contains(t, recReplay.Body.String(), `"success":false`)
}
