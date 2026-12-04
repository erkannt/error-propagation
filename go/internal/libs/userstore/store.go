package userstore

import (
	"encoding/json"
	"errors"
)

type Scenario string

const (
	ScenarioOK             Scenario = "ok"
	ScenarioConnectionLost Scenario = "connection-lost"
	ScenarioCorrupt        Scenario = "corrupt"
)

var ErrConnectionLost = errors.New("userstore: connection lost")

type UserRecord struct {
	ID          string  `json:"id"`
	DisplayName *string `json:"displayName"`
}

var rows = map[string]string{
	"world": `{"id":"world","displayName":"world"}`,
}

type Store struct {
	scenario Scenario
}

func New(scenario Scenario) *Store {
	return &Store{scenario: scenario}
}

func (s *Store) FindByID(id string) (*UserRecord, error) {
	if s.scenario == ScenarioConnectionLost {
		return nil, ErrConnectionLost
	}
	row, ok := rows[id]
	if s.scenario == ScenarioCorrupt {
		row, ok = `{"id":"`+id+`"}`, true
	}
	if !ok {
		return nil, nil
	}
	var record UserRecord
	if err := json.Unmarshal([]byte(row), &record); err != nil {
		return nil, err
	}
	return &record, nil
}
