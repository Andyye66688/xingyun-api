package middleware

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"math/big"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/QuantumNous/new-api/common"
)

const (
	builtinCaptchaPrefix     = "builtin:"
	builtinCaptchaTTL        = 5 * time.Minute
	builtinCaptchaMaxEntries = 5000
)

type builtinCaptchaEntry struct {
	answer    string
	expiresAt int64
}

var (
	builtinCaptchaMu          sync.Mutex
	builtinCaptchaStore       = make(map[string]builtinCaptchaEntry)
	builtinCaptchaFallbackKey = makeRandomCaptchaKey()
)

func makeRandomCaptchaKey() []byte {
	key := make([]byte, 32)
	_, _ = rand.Read(key)
	return key
}

func captchaSigningKey() []byte {
	if strings.TrimSpace(common.SessionSecret) != "" {
		return []byte("builtin-captcha:" + common.SessionSecret)
	}
	return builtinCaptchaFallbackKey
}

func signCaptchaPayload(nonce string, expiresAt int64) string {
	mac := hmac.New(sha256.New, captchaSigningKey())
	_, _ = fmt.Fprintf(mac, "%s.%d", nonce, expiresAt)
	return hex.EncodeToString(mac.Sum(nil))
}

func randIntRange(minVal, maxVal int) int {
	span := maxVal - minVal + 1
	if span <= 1 {
		return minVal
	}
	n, err := rand.Int(rand.Reader, big.NewInt(int64(span)))
	if err != nil {
		return minVal
	}
	return minVal + int(n.Int64())
}

// GenerateBuiltinCaptcha creates a single-use SVG math challenge and signed token id.
func GenerateBuiltinCaptcha() (id string, svg string, err error) {
	a := randIntRange(3, 19)
	b := randIntRange(1, 14)
	op := "+"
	ans := a + b
	if randIntRange(0, 1) == 1 {
		if a < b {
			a, b = b, a
		}
		op = "-"
		ans = a - b
	}

	nonceBytes := make([]byte, 12)
	if _, err = rand.Read(nonceBytes); err != nil {
		return "", "", err
	}
	nonce := hex.EncodeToString(nonceBytes)
	expiresAt := time.Now().Add(builtinCaptchaTTL).Unix()
	sig := signCaptchaPayload(nonce, expiresAt)
	id = fmt.Sprintf("%s.%d.%s", nonce, expiresAt, sig)

	nowUnix := time.Now().Unix()
	builtinCaptchaMu.Lock()
	if len(builtinCaptchaStore) >= builtinCaptchaMaxEntries {
		for k, entry := range builtinCaptchaStore {
			if entry.expiresAt <= nowUnix || len(builtinCaptchaStore) >= builtinCaptchaMaxEntries {
				delete(builtinCaptchaStore, k)
			}
		}
	}
	builtinCaptchaStore[nonce] = builtinCaptchaEntry{
		answer:    strconv.Itoa(ans),
		expiresAt: expiresAt,
	}
	builtinCaptchaMu.Unlock()

	svg = renderMathCaptchaSVG(fmt.Sprintf("%d %s %d = ?", a, op, b))
	return id, svg, nil
}

func renderMathCaptchaSVG(expr string) string {
	l1y1, l1y2 := randIntRange(6, 36), randIntRange(6, 36)
	l2y1, l2y2 := randIntRange(6, 36), randIntRange(6, 36)
	cx1, cy1 := randIntRange(20, 115), randIntRange(8, 34)
	cx2, cy2 := randIntRange(20, 115), randIntRange(8, 34)

	var b strings.Builder
	b.WriteString(`<svg xmlns="http://www.w3.org/2000/svg" width="136" height="40" viewBox="0 0 136 40">`)
	b.WriteString(`<rect width="136" height="40" rx="8" fill="#0f172a"/>`)
	fmt.Fprintf(&b, `<path d="M4 %d Q 68 %d 132 %d" stroke="rgba(56,189,248,0.28)" stroke-width="1.3" fill="none"/>`, l1y1, randIntRange(4, 36), l1y2)
	fmt.Fprintf(&b, `<path d="M4 %d Q 68 %d 132 %d" stroke="rgba(129,140,248,0.28)" stroke-width="1.2" fill="none"/>`, l2y1, randIntRange(4, 36), l2y2)
	fmt.Fprintf(&b, `<circle cx="%d" cy="%d" r="1.5" fill="rgba(56,189,248,0.35)"/>`, cx1, cy1)
	fmt.Fprintf(&b, `<circle cx="%d" cy="%d" r="1.5" fill="rgba(129,140,248,0.35)"/>`, cx2, cy2)

	x := 14
	for _, ch := range expr {
		if ch == ' ' {
			x += 6
			continue
		}
		rot := randIntRange(-8, 8)
		y := randIntRange(25, 29)
		fill := "#e2e8f0"
		if ch == '+' || ch == '-' || ch == '=' || ch == '?' {
			fill = "#38bdf8"
		}
		fmt.Fprintf(
			&b,
			`<text x="%d" y="%d" fill="%s" font-family="ui-monospace,Consolas,monospace" font-size="16" font-weight="700" transform="rotate(%d %d %d)">%c</text>`,
			x, y, fill, rot, x+4, y-4, ch,
		)
		x += 12
	}
	b.WriteString(`</svg>`)
	return b.String()
}

// VerifyBuiltinCaptcha validates and consumes a single-use "builtin:<id>:<answer>" token.
func VerifyBuiltinCaptcha(token string) bool {
	if !strings.HasPrefix(token, builtinCaptchaPrefix) {
		return false
	}
	parts := strings.SplitN(token, ":", 3)
	if len(parts) != 3 {
		return false
	}
	id := strings.TrimSpace(parts[1])
	answer := strings.TrimSpace(parts[2])
	if id == "" || answer == "" || len(answer) > 16 {
		return false
	}
	idParts := strings.Split(id, ".")
	if len(idParts) != 3 {
		return false
	}
	nonce, expStr, sig := idParts[0], idParts[1], idParts[2]
	expiresAt, err := strconv.ParseInt(expStr, 10, 64)
	if err != nil || expiresAt < time.Now().Unix() {
		return false
	}
	expectedSig := signCaptchaPayload(nonce, expiresAt)
	if !hmac.Equal([]byte(sig), []byte(expectedSig)) {
		return false
	}

	builtinCaptchaMu.Lock()
	entry, ok := builtinCaptchaStore[nonce]
	if ok {
		delete(builtinCaptchaStore, nonce)
	}
	builtinCaptchaMu.Unlock()
	if !ok || entry.expiresAt < time.Now().Unix() {
		return false
	}
	return hmac.Equal([]byte(entry.answer), []byte(answer))
}
