package common

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/stretchr/testify/require"
)

func TestLoadOrCreatePersistentSessionSecret(t *testing.T) {
	tmpDir := t.TempDir()
	dbPath := filepath.Join(tmpDir, "data", "one-api.db?_busy_timeout=5000")

	first, err := loadOrCreatePersistentSessionSecret(dbPath)
	require.NoError(t, err)
	require.GreaterOrEqual(t, len(first), 64)

	second, err := loadOrCreatePersistentSessionSecret(dbPath)
	require.NoError(t, err)
	require.Equal(t, first, second)

	secretFile := filepath.Join(tmpDir, "data", ".session_secret")
	raw, err := os.ReadFile(secretFile)
	require.NoError(t, err)
	require.Contains(t, string(raw), first)

	memSecret, err := loadOrCreatePersistentSessionSecret(":memory:")
	require.NoError(t, err)
	require.Empty(t, memSecret)
}
