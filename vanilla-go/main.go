package main

import (
	"log"
	"net/http"
	"net/url"

	"error-propagation/vanilla-go/internal/libs/greetingapi"
	"error-propagation/vanilla-go/internal/libs/userstore"
	"error-propagation/vanilla-go/internal/router"
	"error-propagation/vanilla-go/internal/services"
	"error-propagation/vanilla-go/internal/viewmodel"
)

type scenarios struct {
	greetingAPI greetingapi.Scenario
	userStore   userstore.Scenario
}

func parseScenarios(failures []string) scenarios {
	s := scenarios{greetingAPI: greetingapi.ScenarioOK, userStore: userstore.ScenarioOK}
	for _, failure := range failures {
		switch failure {
		case "external-timeout":
			s.greetingAPI = greetingapi.ScenarioTimeout
		case "external-server-error":
			s.greetingAPI = greetingapi.ScenarioServerError
		case "external-malformed":
			s.greetingAPI = greetingapi.ScenarioMalformed
		case "internal-connection-lost":
			s.userStore = userstore.ScenarioConnectionLost
		case "internal-corrupt":
			s.userStore = userstore.ScenarioCorrupt
		}
	}
	return s
}

func resolveDependencies(u *url.URL) viewmodel.Dependencies {
	s := parseScenarios(u.Query()["fail"])
	return viewmodel.Dependencies{
		GreetingService: services.NewGreetingService(greetingapi.NewClient(s.greetingAPI)),
		UserService:     services.NewUserService(userstore.New(s.userStore)),
	}
}

func main() {
	log.Println("listening on http://localhost:8080")
	log.Fatal(http.ListenAndServe(":8080", router.New(resolveDependencies)))
}
