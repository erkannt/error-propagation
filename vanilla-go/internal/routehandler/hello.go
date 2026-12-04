package routehandler

import (
	"context"
	"errors"
	"fmt"
	"regexp"

	"error-propagation/vanilla-go/internal/apperr"
	"error-propagation/vanilla-go/internal/render"
	"error-propagation/vanilla-go/internal/validation"
	"error-propagation/vanilla-go/internal/viewmodel"
)

var ErrWeAreHavingProblems = errors.New("we are having problems")

type Response struct {
	Status int
	Body   string
}

var userIDPattern = regexp.MustCompile(`^[a-z0-9-]{1,64}$`)

type helloRequest struct {
	UserID string
}

func (r helloRequest) Valid(context.Context) map[string]string {
	problems := map[string]string{}
	if !userIDPattern.MatchString(r.UserID) {
		problems["userID"] = "must be 1-64 lowercase letters, digits or dashes"
	}
	return problems
}

func HandleHello(ctx context.Context, deps viewmodel.Dependencies, userID string) (Response, error) {
	request := helloRequest{UserID: userID}
	if err := validation.Check(ctx, request); err != nil {
		return Response{}, fmt.Errorf("%w: %w", apperr.ErrBadRequest, err)
	}

	viewmodel, err := viewmodel.BuildHello(ctx, deps, request.UserID)
	switch {
	case errors.Is(err, apperr.ErrUpstream), errors.Is(err, apperr.ErrUnavailable):
		return Response{}, fmt.Errorf("%w: cannot render hello page for user %s: %w", ErrWeAreHavingProblems, request.UserID, err)
	case err != nil:
		return Response{}, err
	}
	return Response{Status: 200, Body: render.Hello(viewmodel)}, nil
}
