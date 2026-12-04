package apperr

import "errors"

var (
	ErrBadRequest  = errors.New("bad request")
	ErrNotFound    = errors.New("not found")
	ErrUpstream    = errors.New("upstream")
	ErrUnavailable = errors.New("unavailable")
)
