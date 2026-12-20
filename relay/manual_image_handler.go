package relay

import (
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/logger"
	"github.com/QuantumNous/new-api/model"
	relaycommon "github.com/QuantumNous/new-api/relay/common"
	"github.com/QuantumNous/new-api/relaykit/dto"
	"github.com/QuantumNous/new-api/relaykit/types"
	"github.com/QuantumNous/new-api/service"
	"github.com/gin-gonic/gin"
)

func collectManualReferenceAssets(c *gin.Context, taskID string) ([]string, error) {
	if c == nil || c.Request == nil || c.Request.MultipartForm == nil {
		return nil, nil
	}
	urls := make([]string, 0)
	for _, field := range []string{"image", "image[]"} {
		files := c.Request.MultipartForm.File[field]
		for idx, fh := range files {
			if fh == nil {
				continue
			}
			f, err := fh.Open()
			if err != nil {
				return nil, err
			}
			_, assetURL, saveErr := service.SaveManualImageAsset(
				fmt.Sprintf("%s_ref_%d", taskID, idx),
				fh.Filename,
				fh.Header.Get("Content-Type"),
				f,
			)
			_ = f.Close()
			if saveErr != nil {
				return nil, saveErr
			}
			urls = append(urls, assetURL)
		}
	}
	return urls, nil
}

// HandleManualImageRelay charges/escrows image quota and queues a manual image fulfillment task
// without calling an upstream HTTP API.
func HandleManualImageRelay(c *gin.Context, info *relaycommon.RelayInfo, request *dto.ImageRequest) *types.NewAPIError {
	imageCount, err := request.ImageCount(false)
	if err != nil {
		return types.NewErrorWithStatusCode(err, types.ErrorCodeInvalidRequest, http.StatusBadRequest, types.ErrOptionWithSkipRetry())
	}

	if billingErr := service.PrepareImageBillingForRequest(c, info, imageCount); billingErr != nil {
		return billingErr
	}

	taskID := "manual_img_" + common.GetUUID()
	refURLs, refErr := collectManualReferenceAssets(c, taskID)
	if refErr != nil {
		return types.NewErrorWithStatusCode(refErr, types.ErrorCodeInvalidRequest, http.StatusBadRequest, types.ErrOptionWithSkipRetry())
	}

	quality := request.Quality
	if quality == "" {
		quality = "standard"
	}
	action := constant.TaskActionTextToImage
	if strings.Contains(c.Request.URL.Path, "/edits") || len(refURLs) > 0 {
		action = constant.TaskActionImageToImage
	}
	info.Action = action

	settledQuota := info.PriceData.QuotaToPreConsume
	if settledQuota <= 0 && info.FinalPreConsumedQuota > 0 {
		settledQuota = info.FinalPreConsumedQuota
	}

	var logContent []*common.Message
	if len(request.Size) > 0 {
		logContent = append(logContent, common.NewMessage("Size {{size}}", map[string]any{"size": request.Size}))
	}
	if len(quality) > 0 {
		logContent = append(logContent, common.NewMessage("Quality {{quality}}", map[string]any{"quality": quality}))
	}
	if imageCount > 0 {
		logContent = append(logContent, common.NewMessage("Image count {{count}}", map[string]any{"count": imageCount}))
	}
	logContent = append(logContent, common.NewMessage("Queued for manual fulfillment ({{task_id}})", map[string]any{"task_id": taskID}))

	usage := &dto.Usage{PromptTokens: 1, TotalTokens: 1}
	service.PostTextConsumeQuota(c, info, usage, logContent)

	now := time.Now().Unix()
	payload := service.ManualImageTaskData{
		Prompt:         request.Prompt,
		Model:          info.OriginModelName,
		Size:           request.Size,
		Quality:        quality,
		N:              imageCount,
		RefURLs:        refURLs,
		ResultURLs:     []string{},
		StageLabel:     service.ManualStagePending,
		ResponseFormat: request.ResponseFormat,
	}

	task := &model.Task{
		TaskID:     taskID,
		Platform:   constant.TaskPlatformManualImage,
		UserId:     info.UserId,
		Group:      info.UsingGroup,
		ChannelId:  info.ChannelId,
		Quota:      settledQuota,
		Action:     action,
		Status:     model.TaskStatusInProgress,
		Progress:   "20%",
		SubmitTime: now,
		StartTime:  now,
		Properties: model.Properties{
			Input:             request.Prompt,
			OriginModelName:   info.OriginModelName,
			UpstreamModelName: info.UpstreamModelName,
		},
		PrivateData: model.TaskPrivateData{
			TokenId:        info.TokenId,
			BillingSource:  info.BillingSource,
			SubscriptionId: info.SubscriptionId,
		},
	}
	task.SetData(payload)

	if insertErr := task.Insert(); insertErr != nil {
		logger.LogError(c, fmt.Sprintf("failed to insert manual image task %s: %v", taskID, insertErr))
		return types.NewError(insertErr, types.ErrorCodeDoRequestFailed, types.ErrOptionWithSkipRetry())
	}

	c.JSON(http.StatusOK, gin.H{
		"created":        now,
		"task_id":        taskID,
		"status":         "processing",
		"manual_fulfill": true,
		"stage_label":    service.ManualStagePending,
		"data":           []any{},
	})
	return nil
}
