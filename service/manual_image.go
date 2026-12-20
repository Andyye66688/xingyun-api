package service

import (
	"encoding/json"
	"fmt"
	"io"
	"mime"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
)

const (
	manualAssetURLPrefix  = "/api/task/manual_asset/"
	maxManualUploadBytes  = 25 << 20 // 25MB
	ManualStagePending    = "人工精制队列中 · 待出图"
	ManualStageFulfilled  = "人工精制交付完成"
	ManualStageRefunded   = "已退单退款"
)

var (
	safeManualFilenameRegex = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9._-]{0,160}$`)
	allowedManualImageExts  = map[string]string{
		".png":  "image/png",
		".jpg":  "image/jpeg",
		".jpeg": "image/jpeg",
		".webp": "image/webp",
		".gif":  "image/gif",
	}
)

// ManualImageTaskData stores customer prompt parameters, reference images,
// fulfilled image assets, and operator notes for a manual delivery image order.
type ManualImageTaskData struct {
	Prompt         string   `json:"prompt"`
	Model          string   `json:"model,omitempty"`
	Size           string   `json:"size,omitempty"`
	Quality        string   `json:"quality,omitempty"`
	N              int      `json:"n"`
	RefURLs        []string `json:"ref_urls,omitempty"`
	ResultURLs     []string `json:"result_urls,omitempty"`
	Note           string   `json:"note,omitempty"`
	StageLabel     string   `json:"stage_label,omitempty"`
	ResponseFormat string   `json:"response_format,omitempty"`
}

func ManualUploadDir() string {
	dir := filepath.Join("data", "manual_uploads")
	_ = os.MkdirAll(dir, 0o755)
	return dir
}

func normalizeManualImageExt(origName string, contentType string) (string, string, error) {
	ext := strings.ToLower(filepath.Ext(strings.TrimSpace(origName)))
	if mimeType, ok := allowedManualImageExts[ext]; ok {
		return ext, mimeType, nil
	}
	if contentType != "" {
		mediaType, _, _ := mime.ParseMediaType(contentType)
		switch strings.ToLower(strings.TrimSpace(mediaType)) {
		case "image/png":
			return ".png", "image/png", nil
		case "image/jpeg", "image/jpg":
			return ".jpg", "image/jpeg", nil
		case "image/webp":
			return ".webp", "image/webp", nil
		case "image/gif":
			return ".gif", "image/gif", nil
		}
	}
	return "", "", fmt.Errorf("unsupported image format; only PNG, JPG, WEBP, GIF are allowed")
}

// SaveManualImageAsset validates and writes an uploaded image file into the local
// manual upload store and returns (filename, publicAssetURL, error).
func SaveManualImageAsset(prefix string, origName string, contentType string, r io.Reader) (string, string, error) {
	ext, _, err := normalizeManualImageExt(origName, contentType)
	if err != nil {
		return "", "", err
	}
	data, err := io.ReadAll(io.LimitReader(r, maxManualUploadBytes+1))
	if err != nil {
		return "", "", fmt.Errorf("failed to read uploaded image: %w", err)
	}
	if len(data) == 0 {
		return "", "", fmt.Errorf("uploaded image file is empty")
	}
	if len(data) > maxManualUploadBytes {
		return "", "", fmt.Errorf("uploaded image exceeds 25MB size limit")
	}
	detectedType := http.DetectContentType(data)
	if !strings.HasPrefix(detectedType, "image/") {
		return "", "", fmt.Errorf("uploaded file content is not a valid image (%s)", detectedType)
	}

	safePrefix := regexp.MustCompile(`[^A-Za-z0-9_-]`).ReplaceAllString(prefix, "_")
	if safePrefix == "" {
		safePrefix = "asset"
	}
	filename := fmt.Sprintf("%s_%s%s", safePrefix, common.GetUUID(), ext)
	fullPath := filepath.Join(ManualUploadDir(), filename)
	if err := os.WriteFile(fullPath, data, 0o644); err != nil {
		return "", "", fmt.Errorf("failed to save manual image file: %w", err)
	}
	return filename, manualAssetURLPrefix + filename, nil
}

// ResolveManualAssetPath validates a single filename under ManualUploadDir.
func ResolveManualAssetPath(filename string) (string, bool) {
	cleaned := strings.TrimSpace(filename)
	if !safeManualFilenameRegex.MatchString(cleaned) || strings.Contains(cleaned, "..") {
		return "", false
	}
	ext := strings.ToLower(filepath.Ext(cleaned))
	if _, ok := allowedManualImageExts[ext]; !ok {
		return "", false
	}
	fullPath := filepath.Join(ManualUploadDir(), cleaned)
	if _, err := os.Stat(fullPath); err != nil {
		return "", false
	}
	return fullPath, true
}

// ParseManualImageTaskData extracts typed manual order payload from Task.Data.
func ParseManualImageTaskData(raw json.RawMessage) ManualImageTaskData {
	var payload ManualImageTaskData
	if len(raw) == 0 {
		return payload
	}
	if err := common.Unmarshal(raw, &payload); err != nil {
		var encoded string
		if common.Unmarshal(raw, &encoded) == nil {
			_ = common.UnmarshalJsonStr(encoded, &payload)
		}
	}
	return payload
}

// ExtractManualAssetFilenameFromURL resolves `/api/task/manual_asset/<filename>` back to disk path.
func ExtractManualAssetFilenameFromURL(assetURL string) string {
	trimmed := strings.TrimSpace(assetURL)
	if !strings.HasPrefix(trimmed, manualAssetURLPrefix) {
		return ""
	}
	return strings.TrimPrefix(trimmed, manualAssetURLPrefix)
}

func ManualImageMimeByURL(assetURL string) string {
	ext := strings.ToLower(filepath.Ext(strings.TrimSpace(assetURL)))
	if mimeType, ok := allowedManualImageExts[ext]; ok {
		return mimeType
	}
	return "image/png"
}

func CountPendingManualImageTasks() int64 {
	var count int64
	_ = model.DB.Model(&model.Task{}).
		Where("platform = ? AND status NOT IN (?, ?)", "manual_image", model.TaskStatusSuccess, model.TaskStatusFailure).
		Count(&count).Error
	return count
}
