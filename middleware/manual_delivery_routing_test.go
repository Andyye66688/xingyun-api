package middleware

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestIsManualDeliveryImageModel(t *testing.T) {
	manualModels := []string{
		"seedream-5.5",
		"doubao-seedream-5-0-pro",
		"doubao-seedream-5-0-lite",
		"gpt-image-2.6",
		"gpt-image-2",
		"gpt-image-2-原生2k4k",
		"mj-v8.2",
		"mj-v7",
		"midjourney-v9",
	}
	for _, m := range manualModels {
		assert.True(t, isManualDeliveryImageModel(m), "expected %s to use manual delivery", m)
	}

	apiModels := []string{
		"gemini-nano-banana-3",
		"gemini-3-pro-image-preview",
		"nano-banana-3",
		"nano-banana-pro",
		"dall-e-3",
		"flux-pro",
		"seedance-2.5",
	}
	for _, m := range apiModels {
		assert.False(t, isManualDeliveryImageModel(m), "expected %s to stay on API channel", m)
	}
}
