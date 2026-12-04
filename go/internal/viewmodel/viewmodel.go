package viewmodel

import (
	"context"
	"errors"
)

type GreetingService interface {
	GetGreeting(ctx context.Context, language string) (string, error)
}

type UserService interface {
	GetDisplayName(ctx context.Context, userID string) (string, error)
}

type Dependencies struct {
	GreetingService GreetingService
	UserService     UserService
}

type Hello struct {
	Greeting string
	Name     string
}

func BuildHello(ctx context.Context, deps Dependencies, userID string) (Hello, error) {
	greeting, greetingErr := deps.GreetingService.GetGreeting(ctx, "en")
	name, nameErr := deps.UserService.GetDisplayName(ctx, userID)
	if err := errors.Join(greetingErr, nameErr); err != nil {
		return Hello{}, err
	}
	return Hello{Greeting: greeting, Name: name}, nil
}
