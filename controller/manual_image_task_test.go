package controller

import (
	"bytes"
	"encoding/base64"
	"os"
	"strings"
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/service"
	"github.com/stretchr/testify/require"
)

func TestManualImageChannelConstantsAndAssetStorage(t *testing.T) {
	require.Equal(t, 64, constant.ChannelTypeManualImage)
	require.Equal(t, "Manual Image", constant.GetChannelTypeName(constant.ChannelTypeManualImage))

	apiType, ok := common.ChannelType2APIType(constant.ChannelTypeManualImage)
	require.True(t, ok)
	require.Equal(t, constant.APITypeManualImage, apiType)

	// Minimal 1x1 transparent PNG
	rawPNG, err := base64.StdEncoding.DecodeString(
		"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
	)
	require.NoError(t, err)

	filename, assetURL, saveErr := service.SaveManualImageAsset(
		"manual_img_test",
		"result.png",
		"image/png",
		bytes.NewReader(rawPNG),
	)
	require.NoError(t, saveErr)
	require.True(t, strings.HasSuffix(assetURL, filename))

	resolvedPath, found := service.ResolveManualAssetPath(filename)
	require.True(t, found)
	defer func() { _ = os.Remove(resolvedPath) }()

	// Reject directory traversal attempts
	_, traversalFound := service.ResolveManualAssetPath("../secret.png")
	require.False(t, traversalFound)
}
