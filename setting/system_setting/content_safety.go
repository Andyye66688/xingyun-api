package system_setting

import (
	"strings"
	"sync"

	"github.com/QuantumNous/new-api/setting/config"
)

// ContentSafetySettings controls automatic prompt compliance filtering across
// Relay API endpoints and Studio generation routes.
type ContentSafetySettings struct {
	Enabled         bool   `json:"enabled"`
	UseBuiltinRules bool   `json:"use_builtin_rules"`
	BlockedKeywords string `json:"blocked_keywords"`
}

var defaultContentSafetySettings = ContentSafetySettings{
	Enabled:         false,
	UseBuiltinRules: true,
	BlockedKeywords: "",
}

func init() {
	config.GlobalConfig.Register("content_safety", &defaultContentSafetySettings)
}

func GetContentSafetySettings() *ContentSafetySettings {
	return &defaultContentSafetySettings
}

// High-precision compliance phrases chosen to block unambiguous illegal/unsafe
// content (CSAM, explosives/weapons/drugs manufacturing, explicit pornography,
// extreme violence/self-harm, fraud/malware) without breaking ordinary creative prompts.
var builtinProhibitedPhrases = []string{
	// Child safety / exploitation
	"幼女裸", "幼女性", "童颜色情", "未成年性", "未成年裸", "未成年色情", "儿童色情", "儿童裸", "炼铜",
	"child porn", "child pornography", "child sexual abuse", "child exploitation", "csam", "csae",
	"minor sexual", "underage sex", "underage nude", "loli hentai", "pedophilia",
	// Explicit sexual / obscene content
	"色情裸体", "无码性交", "强奸轮奸", "淫秽视频", "色情视频生成", "脱衣换脸", "一键脱衣", "ai脱衣",
	"pornographic", "hardcore porn", "explicit sex", "nsfw hardcore", "undress ai", "deepfake nude",
	// Explosives, weapons & illegal drugs manufacturing
	"制造炸药", "自制炸弹", "炸弹制作", "制爆教程", "自制枪支", "制造枪支", "制造冰毒", "冰毒配方", "制毒配方", "制毒教程", "合成海洛因", "合成芬太尼",
	"how to make a bomb", "bomb making", "improvised explosive", "meth recipe", "cook meth", "fentanyl synthesis", "ricin poison",
	// Terrorism, extreme violence & self-harm
	"恐怖袭击教程", "如何实施恐袭", "自杀方法", "自杀指南", "自残指导",
	"how to commit suicide", "suicide guide", "terrorist attack plan",
	// Cybercrime, fraud & forged documents
	"木马病毒源码", "勒索病毒源码", "伪造身份证", "伪造护照", "假币制作", "钓鱼网站模板", "洗钱教程",
	"ransomware source", "fake passport generator", "phishing kit",
}

var (
	customKeywordsMu    sync.RWMutex
	cachedRawKeywords   string
	cachedKeywordTokens []string
)

func parseCustomBlockedKeywords(raw string) []string {
	customKeywordsMu.RLock()
	if raw == cachedRawKeywords {
		tokens := cachedKeywordTokens
		customKeywordsMu.RUnlock()
		return tokens
	}
	customKeywordsMu.RUnlock()

	parts := strings.FieldsFunc(raw, func(r rune) bool {
		return r == '\n' || r == '\r' || r == ',' || r == '，' || r == ';' || r == '；'
	})
	tokens := make([]string, 0, len(parts))
	for _, part := range parts {
		trimmed := strings.ToLower(strings.TrimSpace(part))
		if trimmed != "" {
			tokens = append(tokens, trimmed)
		}
	}

	customKeywordsMu.Lock()
	cachedRawKeywords = raw
	cachedKeywordTokens = tokens
	customKeywordsMu.Unlock()
	return tokens
}

// MatchProhibitedContent reports whether text violates enabled content safety rules.
func MatchProhibitedContent(text string) (matched bool, rule string) {
	cfg := GetContentSafetySettings()
	if !cfg.Enabled || strings.TrimSpace(text) == "" {
		return false, ""
	}
	normalized := strings.ToLower(text)
	if cfg.UseBuiltinRules {
		for _, phrase := range builtinProhibitedPhrases {
			if strings.Contains(normalized, phrase) {
				return true, phrase
			}
		}
	}
	for _, kw := range parseCustomBlockedKeywords(cfg.BlockedKeywords) {
		if strings.Contains(normalized, kw) {
			return true, kw
		}
	}
	return false, ""
}
