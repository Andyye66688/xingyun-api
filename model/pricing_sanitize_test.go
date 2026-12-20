package model

import (
	"testing"

	"github.com/stretchr/testify/require"
)

func TestSanitizeUpstreamPlatformNames(t *testing.T) {
	cases := []struct {
		in   string
		want string
	}{
		{
			in:   "FastAI 官方满血 Token 计费 · Seedance 2.5 Pro",
			want: "官方满血 Token 计费 · Seedance 2.5 Pro",
		},
		{
			in:   "Senjix 稳定按次 · Seedance 2.5。720p，4–30 秒固定 ¥8.00/条",
			want: "稳定按次 · Seedance 2.5。720p，4–30 秒固定 ¥8.00/条",
		},
		{
			in:   "深极云算 / fastai 双线高清通道",
			want: "双线高清通道",
		},
		{
			in:   "Seedance 2.6 · 官方直连",
			want: "Seedance 2.6 · 官方直连",
		},
	}

	for _, tc := range cases {
		require.Equal(t, tc.want, SanitizeUpstreamPlatformNames(tc.in))
	}
}
