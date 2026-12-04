package services

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"error-propagation/vanilla-go/internal/apperr"
	"error-propagation/vanilla-go/internal/libs/userstore"
	"error-propagation/vanilla-go/internal/validation"
)

type UserService struct {
	store *userstore.Store
}

func NewUserService(store *userstore.Store) *UserService {
	return &UserService{store: store}
}

type userRecord userstore.UserRecord

func (r userRecord) Valid(context.Context) map[string]string {
	problems := map[string]string{}
	if strings.TrimSpace(r.ID) == "" {
		problems["id"] = "is required"
	}
	if r.DisplayName == nil || strings.TrimSpace(*r.DisplayName) == "" {
		problems["displayName"] = "is required"
	}
	return problems
}

func (s *UserService) GetDisplayName(ctx context.Context, userID string) (string, error) {
	record, err := s.store.FindByID(userID)
	switch {
	case errors.Is(err, userstore.ErrConnectionLost):
		return "", fmt.Errorf("%w: user store unavailable: %w", apperr.ErrUnavailable, err)
	case err != nil:
		return "", err
	case record == nil:
		return "", fmt.Errorf("%w: user %s", apperr.ErrNotFound, userID)
	}

	user := userRecord(*record)
	if err := validation.Check(ctx, user); err != nil {
		return "", fmt.Errorf("%w: user store returned an invalid record: %w", apperr.ErrUpstream, err)
	}
	return strings.TrimSpace(*user.DisplayName), nil
}
