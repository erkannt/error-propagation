package greetingapi

import (
	"context"
	"fmt"
	"time"
)

type Scenario string

const (
	ScenarioOK          Scenario = "ok"
	ScenarioTimeout     Scenario = "timeout"
	ScenarioServerError Scenario = "server-error"
	ScenarioMalformed   Scenario = "malformed"
)

type Response struct {
	Status int
	Body   []byte
}

type NetError struct {
	Code string
	Msg  string
}

func (e *NetError) Error() string {
	return fmt.Sprintf("greetingapi: %s: %s", e.Code, e.Msg)
}

type Client struct {
	scenario Scenario
}

func NewClient(scenario Scenario) *Client {
	return &Client{scenario: scenario}
}

func (c *Client) Get(ctx context.Context, path string) (*Response, error) {
	select {
	case <-ctx.Done():
		return nil, ctx.Err()
	case <-time.After(10 * time.Millisecond):
	}
	switch c.scenario {
	case ScenarioTimeout:
		return nil, &NetError{Code: "ETIMEDOUT", Msg: fmt.Sprintf("request to %s timed out after 5000ms", path)}
	case ScenarioServerError:
		return &Response{Status: 500, Body: []byte("Internal Server Error")}, nil
	case ScenarioMalformed:
		return &Response{Status: 200, Body: []byte(`{"greting":42}`)}, nil
	default:
		return &Response{Status: 200, Body: []byte(`{"greeting":"hello"}`)}, nil
	}
}
