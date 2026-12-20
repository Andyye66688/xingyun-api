package controller

import (
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service"
	"github.com/gin-gonic/gin"
)

// GetManualImageStats returns pending manual image order counts for the admin queue.
func GetManualImageStats(c *gin.Context) {
	common.ApiSuccess(c, gin.H{
		"pending_count": service.CountPendingManualImageTasks(),
	})
}

// GetManualImageTaskDetail returns full prompt specs, reference image URLs, and delivered images.
func GetManualImageTaskDetail(c *gin.Context) {
	taskID := strings.TrimSpace(c.Param("task_id"))
	if taskID == "" {
		common.ApiError(c, fmt.Errorf("missing task_id"))
		return
	}

	var task *model.Task
	var exists bool
	var err error
	if c.GetInt("role") >= common.RoleAdminUser {
		task, exists, err = model.GetByOnlyTaskId(taskID)
	} else {
		task, exists, err = model.GetByTaskId(c.GetInt("id"), taskID)
	}
	if err != nil {
		common.ApiError(c, err)
		return
	}
	if !exists || task == nil {
		common.ApiError(c, fmt.Errorf("task not found"))
		return
	}

	payload := service.ParseManualImageTaskData(task.Data)
	common.ApiSuccess(c, gin.H{
		"task_id":     task.TaskID,
		"platform":    task.Platform,
		"status":      task.Status,
		"progress":    task.Progress,
		"fail_reason": task.PublicFailReason(),
		"quota":       task.Quota,
		"model":       task.Properties.OriginModelName,
		"submit_time": task.SubmitTime,
		"finish_time": task.FinishTime,
		"detail":      payload,
	})
}

// FulfillManualImageTask uploads one or more finished images from the admin console,
// stores them locally, and transitions the manual order to SUCCESS.
func FulfillManualImageTask(c *gin.Context) {
	taskID := strings.TrimSpace(c.Param("task_id"))
	task, exists, err := model.GetByOnlyTaskId(taskID)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	if !exists || task == nil || task.Platform != constant.TaskPlatformManualImage {
		common.ApiError(c, fmt.Errorf("manual image task not found"))
		return
	}
	if task.Status == model.TaskStatusFailure {
		common.ApiError(c, fmt.Errorf("refunded task cannot be fulfilled"))
		return
	}

	if parseErr := c.Request.ParseMultipartForm(32 << 20); parseErr != nil {
		common.ApiError(c, fmt.Errorf("failed to parse multipart upload: %w", parseErr))
		return
	}
	note := strings.TrimSpace(c.PostForm("note"))

	uploadedURLs := make([]string, 0)
	if c.Request.MultipartForm != nil {
		for _, field := range []string{"files", "file"} {
			headers := c.Request.MultipartForm.File[field]
			for idx, fh := range headers {
				if fh == nil {
					continue
				}
				f, openErr := fh.Open()
				if openErr != nil {
					common.ApiError(c, openErr)
					return
				}
				_, assetURL, saveErr := service.SaveManualImageAsset(
					fmt.Sprintf("%s_out_%d", task.TaskID, idx),
					fh.Filename,
					fh.Header.Get("Content-Type"),
					f,
				)
				_ = f.Close()
				if saveErr != nil {
					common.ApiError(c, saveErr)
					return
				}
				uploadedURLs = append(uploadedURLs, assetURL)
			}
		}
	}

	if len(uploadedURLs) == 0 {
		common.ApiError(c, fmt.Errorf("please upload at least one result image"))
		return
	}

	payload := service.ParseManualImageTaskData(task.Data)
	payload.ResultURLs = uploadedURLs
	if note != "" {
		payload.Note = note
	}
	payload.StageLabel = service.ManualStageFulfilled

	now := time.Now().Unix()
	oldStatus := task.Status
	task.Status = model.TaskStatusSuccess
	task.Progress = "100%"
	task.FinishTime = now
	task.FailReason = ""
	task.PrivateData.ResultURL = uploadedURLs[0]
	task.SetData(payload)

	if won, updErr := task.UpdateWithStatus(oldStatus); updErr != nil {
		common.ApiError(c, updErr)
		return
	} else if !won {
		common.ApiError(c, fmt.Errorf("task state changed concurrently, please refresh"))
		return
	}

	common.ApiSuccess(c, gin.H{
		"task_id":     task.TaskID,
		"status":      task.Status,
		"result_urls": uploadedURLs,
		"note":        payload.Note,
	})
}

type manualRefundRequest struct {
	Reason string `json:"reason"`
}

// RefundManualImageTask cancels a pending manual order and refunds 100% of its quota.
func RefundManualImageTask(c *gin.Context) {
	taskID := strings.TrimSpace(c.Param("task_id"))
	task, exists, err := model.GetByOnlyTaskId(taskID)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	if !exists || task == nil || task.Platform != constant.TaskPlatformManualImage {
		common.ApiError(c, fmt.Errorf("manual image task not found"))
		return
	}
	if task.Status == model.TaskStatusFailure {
		common.ApiError(c, fmt.Errorf("task has already been refunded"))
		return
	}
	if task.Status == model.TaskStatusSuccess {
		common.ApiError(c, fmt.Errorf("fulfilled task cannot be refunded here"))
		return
	}

	var req manualRefundRequest
	_ = c.ShouldBindJSON(&req)
	reason := strings.TrimSpace(req.Reason)
	if reason == "" {
		reason = "当前人工交付队列繁忙，已为您退单并全额退还额度"
	}

	now := time.Now().Unix()
	oldStatus := task.Status
	task.Status = model.TaskStatusFailure
	task.Progress = "100%"
	task.FinishTime = now
	task.FailReason = reason

	payload := service.ParseManualImageTaskData(task.Data)
	payload.StageLabel = service.ManualStageRefunded
	payload.Note = reason
	task.SetData(payload)

	won, updErr := task.UpdateWithStatus(oldStatus)
	if updErr != nil {
		common.ApiError(c, updErr)
		return
	}
	if !won {
		common.ApiError(c, fmt.Errorf("task state changed concurrently, please refresh"))
		return
	}

	if task.Quota > 0 {
		_ = service.RefundTaskQuota(c.Request.Context(), task, reason)
	}

	common.ApiSuccess(c, gin.H{
		"task_id":     task.TaskID,
		"status":      task.Status,
		"fail_reason": reason,
	})
}

// ServeManualImageAsset serves uploaded manual reference and result images safely from local storage.
func ServeManualImageAsset(c *gin.Context) {
	filename := c.Param("filename")
	fullPath, ok := service.ResolveManualAssetPath(filename)
	if !ok {
		c.AbortWithStatus(http.StatusNotFound)
		return
	}
	c.Header("Cache-Control", "public, max-age=31536000")
	c.File(fullPath)
}
