package middleware

import (
	"encoding/json"
	"io"
	"mime"
	"mime/multipart"
	"net/http"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/logger"
	"github.com/QuantumNous/new-api/setting/system_setting"
	"github.com/gin-gonic/gin"
)

const (
	contentSafetyRejectMessage = "请求包含违反平台合规规范的敏感或违禁内容，已被系统安全策略拦截（严禁生成涉黄、暴恐、制爆制毒、诈骗或侵害未成年人内容）。"
	maxContentSafetyFieldBytes = 64 << 10
)

// ContentSafetyCheck inspects text/prompt payloads before dispatching to upstream channels.
func ContentSafetyCheck() gin.HandlerFunc {
	return func(c *gin.Context) {
		cfg := system_setting.GetContentSafetySettings()
		if !cfg.Enabled {
			c.Next()
			return
		}
		method := c.Request.Method
		if method != http.MethodPost && method != http.MethodPut && method != http.MethodPatch {
			c.Next()
			return
		}

		storage, err := common.GetBodyStorage(c)
		if err != nil {
			c.Next()
			return
		}

		var reader io.Reader
		if storage.IsDisk() {
			diskReader, readErr := storage.NewReader()
			if readErr != nil {
				c.Next()
				return
			}
			defer diskReader.Close()
			reader = diskReader
		} else {
			rawBytes, readErr := storage.Bytes()
			if readErr != nil {
				c.Next()
				return
			}
			reader = strings.NewReader(string(rawBytes))
		}

		contentType := c.Request.Header.Get("Content-Type")
		matched, rule := false, ""
		switch {
		case strings.Contains(contentType, "multipart/form-data"):
			matched, rule = checkMultipartSafety(reader, contentType)
		default:
			matched, rule = checkJSONSafety(reader)
		}

		if matched {
			logger.LogWarn(c, common.LogText("content safety blocked request on %s (rule=%q)", c.Request.URL.Path, rule))
			c.JSON(http.StatusBadRequest, gin.H{
				"success": false,
				"message": contentSafetyRejectMessage,
				"error": gin.H{
					"message": contentSafetyRejectMessage,
					"type":    "content_policy_violation",
					"code":    "content_safety_blocked",
				},
			})
			c.Abort()
			return
		}
		c.Next()
	}
}

func checkJSONSafety(reader io.Reader) (bool, string) {
	limited := io.LimitReader(reader, 2<<20)
	raw, err := io.ReadAll(limited)
	if err != nil || len(raw) == 0 {
		return false, ""
	}
	var payload any
	if err := json.Unmarshal(raw, &payload); err != nil {
		// Fall back to raw text scan if short non-JSON payload
		if len(raw) <= maxContentSafetyFieldBytes {
			return system_setting.MatchProhibitedContent(string(raw))
		}
		return false, ""
	}
	return scanJSONValueForSafety(payload)
}

func scanJSONValueForSafety(val any) (bool, string) {
	switch v := val.(type) {
	case string:
		if len(v) > maxContentSafetyFieldBytes || strings.HasPrefix(v, "data:") {
			return false, ""
		}
		return system_setting.MatchProhibitedContent(v)
	case []any:
		for _, item := range v {
			if matched, rule := scanJSONValueForSafety(item); matched {
				return true, rule
			}
		}
	case map[string]any:
		for key, item := range v {
			if key == "image" || key == "b64_json" || key == "mask" {
				continue
			}
			if matched, rule := scanJSONValueForSafety(item); matched {
				return true, rule
			}
		}
	}
	return false, ""
}

func checkMultipartSafety(reader io.Reader, contentType string) (bool, string) {
	_, params, err := mime.ParseMediaType(contentType)
	if err != nil {
		return false, ""
	}
	boundary := params["boundary"]
	if boundary == "" {
		return false, ""
	}
	mr := multipart.NewReader(reader, boundary)
	for {
		part, err := mr.NextPart()
		if err != nil {
			break
		}
		isFile := part.FileName() != ""
		if isFile {
			_ = part.Close()
			continue
		}
		buf, readErr := io.ReadAll(io.LimitReader(part, maxContentSafetyFieldBytes))
		_ = part.Close()
		if readErr != nil || len(buf) == 0 {
			continue
		}
		if matched, rule := system_setting.MatchProhibitedContent(string(buf)); matched {
			return true, rule
		}
	}
	return false, ""
}
