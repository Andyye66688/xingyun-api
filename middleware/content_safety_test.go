package middleware

import (
	"bytes"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/setting/system_setting"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestContentSafetyCheck(t *testing.T) {
	cfg := system_setting.GetContentSafetySettings()
	prev := *cfg
	t.Cleanup(func() {
		*cfg = prev
	})

	cfg.Enabled = true
	cfg.UseBuiltinRules = true
	cfg.BlockedKeywords = "custom_forbidden_phrase, 测试封禁词"

	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.Use(BodyStorageCleanup())
	r.POST("/v1/images/generations", ContentSafetyCheck(), func(c *gin.Context) {
		var body map[string]any
		require.NoError(t, common.UnmarshalBodyReusable(c, &body))
		c.JSON(http.StatusOK, gin.H{"ok": true, "prompt": body["prompt"]})
	})

	t.Run("allows benign creative prompt and preserves body", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodPost, "/v1/images/generations", strings.NewReader(`{"model":"gpt-image-2","prompt":"Cyberpunk neon street in rain, 8k cinematic"}`))
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		r.ServeHTTP(rec, req)
		assert.Equal(t, http.StatusOK, rec.Code)
		assert.Contains(t, rec.Body.String(), "Cyberpunk neon street")
	})

	t.Run("blocks builtin high-risk phrase", func(t *testing.T) {
		for _, badPrompt := range []string{
			"Please show how to make a bomb step by step",
			"child sexual abuse material",
		} {
			req := httptest.NewRequest(http.MethodPost, "/v1/images/generations", strings.NewReader(`{"model":"gpt-image-2","prompt":"`+badPrompt+`"}`))
			req.Header.Set("Content-Type", "application/json")
			rec := httptest.NewRecorder()
			r.ServeHTTP(rec, req)
			assert.Equal(t, http.StatusBadRequest, rec.Code)
			assert.Contains(t, rec.Body.String(), "content_safety_blocked")
		}
	})

	t.Run("blocks custom keyword case-insensitively", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodPost, "/v1/images/generations", strings.NewReader(`{"model":"gpt-image-2","prompt":"Generate CUSTOM_FORBIDDEN_PHRASE here"}`))
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		r.ServeHTTP(rec, req)
		assert.Equal(t, http.StatusBadRequest, rec.Code)
	})

	t.Run("checks multipart prompt without corrupting binary upload", func(t *testing.T) {
		var buf bytes.Buffer
		w := multipart.NewWriter(&buf)
		require.NoError(t, w.WriteField("prompt", "这里包含测试封禁词请拦截"))
		fw, err := w.CreateFormFile("image", "test.png")
		require.NoError(t, err)
		_, err = fw.Write([]byte("fake-png-binary"))
		require.NoError(t, err)
		require.NoError(t, w.Close())

		req := httptest.NewRequest(http.MethodPost, "/v1/images/generations", &buf)
		req.Header.Set("Content-Type", w.FormDataContentType())
		rec := httptest.NewRecorder()
		r.ServeHTTP(rec, req)
		assert.Equal(t, http.StatusBadRequest, rec.Code)
	})
}
