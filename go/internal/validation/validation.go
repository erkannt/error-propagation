package validation

import (
	"context"
	"encoding/json"
	"fmt"
	"maps"
	"slices"
	"strings"
)

type Validator interface {
	Valid(ctx context.Context) (problems map[string]string)
}

type ProblemsError struct {
	Type     string
	Problems map[string]string
}

func (e *ProblemsError) Error() string {
	parts := make([]string, 0, len(e.Problems))
	for _, field := range slices.Sorted(maps.Keys(e.Problems)) {
		parts = append(parts, field+" "+e.Problems[field])
	}
	return fmt.Sprintf("invalid %s: %s", e.Type, strings.Join(parts, "; "))
}

func Check[T Validator](ctx context.Context, v T) error {
	if problems := v.Valid(ctx); len(problems) > 0 {
		return &ProblemsError{Type: fmt.Sprintf("%T", v), Problems: problems}
	}
	return nil
}

func DecodeValid[T Validator](ctx context.Context, data []byte) (T, error) {
	var v T
	if err := json.Unmarshal(data, &v); err != nil {
		return v, fmt.Errorf("decode json: %w", err)
	}
	return v, Check(ctx, v)
}
