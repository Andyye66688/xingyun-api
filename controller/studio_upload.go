package controller

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime"
	"mime/multipart"
	"net/http"
	"net/textproto"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/logger"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
)

var studioAssetURLCache sync.Map // sha256 hex -> public HTTPS URL

func resolveStudioUploadGateway() (string, string, error) {
	if model.DB == nil {
		return "", "", errors.New("database is not initialized")
	}
	var ch model.Channel
	err := model.DB.Select("id, key, base_url, status").
		Where("status = ? AND base_url LIKE ?", common.ChannelStatusEnabled, "%fastaitoken%").
		Order("priority DESC, id ASC").
		First(&ch).Error
	if err != nil {
		return "", "", fmt.Errorf("no enabled media upload gateway channel: %w", err)
	}
	key := strings.TrimSpace(strings.Split(ch.Key, "\n")[0])
	if key == "" {
		return "", "", errors.New("media upload gateway key is empty")
	}
	baseURL := strings.TrimRight(strings.TrimSpace(ch.GetBaseURL()), "/")
	if baseURL == "" || strings.Contains(baseURL, "api.fastaitoken.com") {
		baseURL = "https://video.fastaitoken.com"
	}
	return baseURL, key, nil
}

// UploadStudioAssetBytes uploads an image/media buffer to the FastAI asset CDN and caches its public URL by SHA-256.
func UploadStudioAssetBytes(ctx context.Context, raw []byte, filename string, mimeType string) (string, error) {
	if len(raw) == 0 {
		return "", errors.New("empty asset payload")
	}
	sum := sha256.Sum256(raw)
	cacheKey := hex.EncodeToString(sum[:])
	if cached, ok := studioAssetURLCache.Load(cacheKey); ok {
		if urlStr, valid := cached.(string); valid && urlStr != "" {
			return urlStr, nil
		}
	}

	uploadOrigin, apiKey, err := resolveStudioUploadGateway()
	if err != nil {
		return "", err
	}

	if mimeType == "" {
		mimeType = http.DetectContentType(raw)
	}
	if filename == "" {
		exts, _ := mime.ExtensionsByType(mimeType)
		ext := ".png"
		if len(exts) > 0 {
			ext = exts[0]
		}
		filename = "studio_" + cacheKey[:12] + ext
	}

	var bodyBuf bytes.Buffer
	writer := multipart.NewWriter(&bodyBuf)
	partHeader := make(textproto.MIMEHeader)
	partHeader.Set("Content-Disposition", fmt.Sprintf(`form-data; name="file"; filename="%s"`, filepath.Base(filename)))
	partHeader.Set("Content-Type", mimeType)
	partWriter, err := writer.CreatePart(partHeader)
	if err != nil {
		return "", err
	}
	if _, err := partWriter.Write(raw); err != nil {
		return "", err
	}
	if err := writer.Close(); err != nil {
		return "", err
	}

	reqCtx, cancel := context.WithTimeout(ctx, 90*time.Second)
	defer cancel()

	endpoint := uploadOrigin + "/api/v1/uploads"
	req, err := http.NewRequestWithContext(reqCtx, http.MethodPost, endpoint, &bodyBuf)
	if err != nil {
		return "", err
	}
	req.Header.Set("Authorization", "Bearer "+apiKey)
	req.Header.Set("Content-Type", writer.FormDataContentType())

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	respBytes, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if err != nil {
		return "", err
	}
	if resp.StatusCode >= http.StatusBadRequest {
		return "", fmt.Errorf("asset upload failed (%d): %s", resp.StatusCode, strings.TrimSpace(string(respBytes)))
	}

	var parsed struct {
		URL     string `json:"url"`
		FileURL string `json:"file_url"`
		Data    struct {
			URL     string `json:"url"`
			FileURL string `json:"file_url"`
		} `json:"data"`
	}
	if err := json.Unmarshal(respBytes, &parsed); err != nil {
		return "", err
	}
	pubURL := strings.TrimSpace(parsed.URL)
	if pubURL == "" {
		pubURL = strings.TrimSpace(parsed.FileURL)
	}
	if pubURL == "" {
		pubURL = strings.TrimSpace(parsed.Data.URL)
	}
	if pubURL == "" {
		pubURL = strings.TrimSpace(parsed.Data.FileURL)
	}
	if pubURL == "" {
		return "", errors.New("asset upload response returned empty url")
	}

	studioAssetURLCache.Store(cacheKey, pubURL)
	return pubURL, nil
}

func decodeDataURL(dataURL string) ([]byte, string, error) {
	if !strings.HasPrefix(dataURL, "data:") {
		return nil, "", errors.New("not a data URL")
	}
	commaIdx := strings.Index(dataURL, ",")
	if commaIdx < 0 {
		return nil, "", errors.New("invalid data URL")
	}
	meta := dataURL[5:commaIdx]
	payload := dataURL[commaIdx+1:]
	if !strings.Contains(meta, ";base64") {
		return nil, "", errors.New("only base64 data URLs are supported")
	}
	mimeType := strings.TrimSuffix(meta, ";base64")
	mimeType = strings.TrimSpace(mimeType)
	raw, err := base64.StdEncoding.DecodeString(strings.TrimSpace(payload))
	if err != nil {
		raw, err = base64.RawStdEncoding.DecodeString(strings.TrimSpace(payload))
		if err != nil {
			return nil, "", err
		}
	}
	return raw, mimeType, nil
}

// StudioUploadAsset allows authenticated UI users to upload reference images to a public CDN URL before video/image generation.
func StudioUploadAsset(c *gin.Context) {
	fileHeader, err := c.FormFile("file")
	if err != nil || fileHeader == nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "请选择要上传的参考图片"})
		return
	}
	if fileHeader.Size > 25<<20 {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "单张参考图不能超过 25MB"})
		return
	}
	file, err := fileHeader.Open()
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "读取上传文件失败"})
		return
	}
	defer file.Close()

	raw, err := io.ReadAll(io.LimitReader(file, 26<<20))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "读取上传文件失败"})
		return
	}
	mimeType := fileHeader.Header.Get("Content-Type")
	pubURL, err := UploadStudioAssetBytes(c.Request.Context(), raw, fileHeader.Filename, mimeType)
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"success": false, "message": "资产图云端上传失败：" + err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": gin.H{
			"url": pubURL,
		},
	})
}

// NormalizeVideoRequestAssets resolves any base64 data URLs in a JSON video submission payload into public HTTPS CDN URLs.
func NormalizeVideoRequestAssets(c *gin.Context) {
	if c == nil || c.Request == nil || !strings.HasPrefix(c.Request.URL.Path, "/v1/video") {
		return
	}
	storage, err := common.GetBodyStorage(c)
	if err != nil {
		return
	}
	rawBody, err := io.ReadAll(storage)
	if err != nil || len(rawBody) == 0 {
		return
	}
	if !bytes.Contains(rawBody, []byte("data:image/")) && !bytes.Contains(rawBody, []byte("data:video/")) {
		return
	}
	var payload map[string]any
	if err := json.Unmarshal(rawBody, &payload); err != nil || payload == nil {
		return
	}

	resolvedCache := make(map[string]string)
	resolveMaybeDataURL := func(v string) (string, bool) {
		if c.Request.Context().Err() != nil {
			return v, false
		}
		trimmed := strings.TrimSpace(v)
		if !strings.HasPrefix(trimmed, "data:") {
			return v, false
		}
		if hit, ok := resolvedCache[trimmed]; ok {
			return hit, true
		}
		rawBytes, mimeType, decErr := decodeDataURL(trimmed)
		if decErr != nil {
			return v, false
		}
		pubURL, upErr := UploadStudioAssetBytes(c.Request.Context(), rawBytes, "", mimeType)
		if upErr != nil {
			if c.Request.Context().Err() == nil {
				logger.LogWarn(c.Request.Context(), common.LogText("failed to pre-upload studio data url: %v", upErr))
			}
			return v, false
		}
		resolvedCache[trimmed] = pubURL
		return pubURL, true
	}

	changed := false
	for _, key := range []string{"image", "image_url", "first_frame", "tail_image", "last_frame_image", "last_frame", "input_reference"} {
		if strVal, ok := payload[key].(string); ok {
			if nextVal, updated := resolveMaybeDataURL(strVal); updated {
				payload[key] = nextVal
				changed = true
			}
		}
	}
	for _, arrKey := range []string{"images", "reference_images", "image_urls"} {
		if rawArr, ok := payload[arrKey].([]any); ok {
			nextArr := make([]any, 0, len(rawArr))
			arrChanged := false
			for _, item := range rawArr {
				if strItem, isStr := item.(string); isStr {
					if nextVal, updated := resolveMaybeDataURL(strItem); updated {
						nextArr = append(nextArr, nextVal)
						arrChanged = true
						continue
					}
				}
				nextArr = append(nextArr, item)
			}
			if arrChanged {
				payload[arrKey] = nextArr
				changed = true
			}
		}
	}
	if !changed {
		return
	}
	updatedBytes, err := json.Marshal(payload)
	if err != nil {
		return
	}
	common.CleanupBodyStorage(c)
	c.Set(common.KeyRequestBody, updatedBytes)
	c.Request.Body = io.NopCloser(bytes.NewReader(updatedBytes))
	c.Request.ContentLength = int64(len(updatedBytes))
	if _, exists := c.Get("task_request"); exists {
		c.Set("task_request", payload)
	}
}
