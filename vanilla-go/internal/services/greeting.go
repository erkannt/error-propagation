package services

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"error-propagation/vanilla-go/internal/apperr"
	"error-propagation/vanilla-go/internal/libs/greetingapi"
	"error-propagation/vanilla-go/internal/validation"
)

type GreetingService struct {
	client *greetingapi.Client
}

func NewGreetingService(client *greetingapi.Client) *GreetingService {
	return &GreetingService{client: client}
}

type greetingBody struct {
	Greeting string `json:"greeting"`
}

func (b greetingBody) Valid(context.Context) map[string]string {
	problems := map[string]string{}
	if strings.TrimSpace(b.Greeting) == "" {
		problems["greeting"] = "is required"
	}
	return problems
}

func (s *GreetingService) GetGreeting(ctx context.Context, language string) (string, error) {
	response, err := s.client.Get(ctx, "/greetings/"+language)
	if netErr, ok := errors.AsType[*greetingapi.NetError](err); ok {
		return "", fmt.Errorf("%w: greeting api unreachable: %w", apperr.ErrUnavailable, netErr)
	}
	if err != nil {
		return "", err
	}

	if response.Status != 200 {
		return "", fmt.Errorf("%w: greeting api responded with status %d: %q", apperr.ErrUpstream, response.Status, response.Body)
	}

	body, err := validation.DecodeValid[greetingBody](ctx, response.Body)
	if err != nil {
		return "", fmt.Errorf("%w: greeting api returned an invalid body: %w", apperr.ErrUpstream, err)
	}
	return strings.TrimSpace(body.Greeting), nil
}
